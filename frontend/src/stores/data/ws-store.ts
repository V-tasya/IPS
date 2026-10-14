import { create } from 'zustand'

import { WsError } from '@/api/error'
import type {
  ClientMessage,
  PongMessage,
  ServerMessage,
  SubscriptionsMessage
} from '@/api/generated/model'
import { apiUrl } from '@/env'

export type WsStatus = 'idle' | 'connecting' | 'open' | 'reconnecting' | 'failed'
export type ServerMessageType = ServerMessage['type']
export type ServerMessageOf<T extends ServerMessageType> = Extract<ServerMessage, { type: T }>
export type ClientMessageType = ClientMessage['type']

// The reply the server sends for each client message. A new client message needs a line here.
type WsReplies = {
  subscribe: SubscriptionsMessage
  unsubscribe: SubscriptionsMessage
  ping: PongMessage
}

export type WsRequest<T extends ClientMessageType> = Omit<
  Extract<ClientMessage, { type: T }>,
  'id' | 'type'
> & { type: T }
export type WsReply<T extends ClientMessageType> = WsReplies[T]

type MessageHandler = (message: ServerMessage) => void

type PendingRequest = {
  resolve: (message: ServerMessage) => void
  reject: (error: WsError) => void
  timer: number
}

type WsState = {
  status: WsStatus
  lastError: WsError | null
  socket: WebSocket | null
  attempt: number
  nextId: number
  topics: Record<string, number>
  subscribed: string[]
  syncing: boolean
  requests: Record<string, PendingRequest>
  outbox: ClientMessage[]
  handlers: Partial<Record<ServerMessageType, MessageHandler[]>>
  idleTimer: number | null
  reconnectTimer: number | null
  heartbeatTimer: number | null
  syncTimer: number | null
  retainTopics: (topics: readonly string[]) => () => void
  onMessage: <T extends ServerMessageType>(
    type: T,
    handler: (message: ServerMessageOf<T>) => void
  ) => () => void
  request: <T extends ClientMessageType>(message: WsRequest<T>) => Promise<WsReply<T>>
}

const IDLE_CLOSE_MS = 5_000
const REQUEST_TIMEOUT_MS = 10_000
const HEARTBEAT_INTERVAL_MS = 25_000
const RECONNECT_BASE_MS = 500
const RECONNECT_MAX_MS = 30_000
// After this many attempts in a row without a `connected`, the server counts as unreachable (for
// example it rejects the origin, which the browser reports as 1006) and retries slow down.
const MAX_RECONNECT_ATTEMPTS = 5
const FAILED_RETRY_MS = 60_000
const NORMAL_CLOSURE = 1000
// Close the browser reports for a binary frame. Retrying would fail the same way.
const UNSUPPORTED_DATA = 1003
// Our own close when a ping goes unanswered.
const HEARTBEAT_TIMEOUT = 4000

function websocketUrl() {
  const url = new URL(apiUrl('/api/ws'), window.location.origin)
  url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:'
  return url.toString()
}

function reconnectDelay(retry: number) {
  if (retry >= MAX_RECONNECT_ATTEMPTS) {
    return FAILED_RETRY_MS
  }

  const base = Math.min(RECONNECT_MAX_MS, RECONNECT_BASE_MS * 2 ** retry)
  return base * (0.8 + Math.random() * 0.4)
}

function connectingStatus(attempt: number): WsStatus {
  if (attempt >= MAX_RECONNECT_ATTEMPTS) {
    return 'failed'
  }
  return attempt > 0 ? 'reconnecting' : 'connecting'
}

function countTopics(counts: Record<string, number>, topics: readonly string[], delta: number) {
  const next = { ...counts }
  for (const topic of topics) {
    const count = (next[topic] ?? 0) + delta
    if (count > 0) {
      next[topic] = count
    } else {
      delete next[topic]
    }
  }
  return next
}

export const useWsStore = create<WsState>((set, get) => {
  // The socket stays open while someone listens to a topic or waits for a reply.
  function isNeeded() {
    const { topics, requests } = get()
    return Object.keys(topics).length > 0 || Object.keys(requests).length > 0
  }

  function connect() {
    const socket = new WebSocket(websocketUrl())
    socket.addEventListener('message', (event) => {
      if (get().socket === socket) {
        handleFrame(event)
      }
    })
    socket.addEventListener('close', (event) => {
      if (get().socket === socket) {
        handleClose(event)
      }
    })
    set((state) => ({
      socket,
      subscribed: [],
      status: connectingStatus(state.attempt)
    }))
  }

  function ensureConnected() {
    const { socket, reconnectTimer } = get()
    if (!socket && reconnectTimer === null) {
      connect()
    }
  }

  function handleFrame(event: MessageEvent) {
    if (typeof event.data !== 'string') {
      return
    }

    let message: ServerMessage
    try {
      message = JSON.parse(event.data) as ServerMessage
    } catch {
      console.warn('WebSocket frame is not JSON', event.data)
      return
    }

    if (message.type === 'connected') {
      set({ status: 'open', attempt: 0, lastError: null })
      flushOutbox()
      startHeartbeat()
      scheduleSync()
    }

    if (message.type === 'error') {
      set({ lastError: new WsError(message.message, { kind: 'server', body: message }) })
      if (!message.request_id) {
        console.warn('WebSocket error', message)
      }
    }

    if ('request_id' in message && message.request_id) {
      const reply = message
      settle(message.request_id, (pending) => {
        if (reply.type === 'error') {
          pending.reject(new WsError(reply.message, { kind: 'server', body: reply }))
        } else {
          pending.resolve(reply)
        }
      })
    }

    for (const handler of get().handlers[message.type] ?? []) {
      handler(message)
    }
  }

  function handleClose(event: CloseEvent) {
    stopHeartbeat()
    const { requests, syncTimer } = get()
    if (syncTimer !== null) {
      window.clearTimeout(syncTimer)
    }
    for (const pending of Object.values(requests)) {
      window.clearTimeout(pending.timer)
      pending.reject(new WsError('WebSocket closed', { kind: 'disconnected' }))
    }
    set({ socket: null, requests: {}, outbox: [], subscribed: [], syncing: false, syncTimer: null })

    if (event.code === UNSUPPORTED_DATA) {
      console.error('WebSocket closed: the server rejected a frame', event.reason)
    }
    if (event.code === UNSUPPORTED_DATA || !isNeeded()) {
      set({ status: 'idle', attempt: 0 })
      return
    }

    const reconnectTimer = window.setTimeout(() => {
      set({ reconnectTimer: null })
      connect()
    }, reconnectDelay(get().attempt))
    set((state) => ({
      status: connectingStatus(state.attempt + 1),
      attempt: state.attempt + 1,
      reconnectTimer
    }))
  }

  function transmit(message: ClientMessage) {
    const { socket, status } = get()
    if (status === 'open' && socket?.readyState === WebSocket.OPEN) {
      socket.send(JSON.stringify(message))
    } else {
      set((state) => ({ outbox: [...state.outbox, message] }))
    }
  }

  function flushOutbox() {
    const { socket, outbox } = get()
    set({ outbox: [] })
    for (const message of outbox) {
      socket?.send(JSON.stringify(message))
    }
  }

  // Removes a request (answered, timed out) and closes the socket later if nobody needs it.
  function settle(id: string, finish: (pending: PendingRequest) => void) {
    const pending = get().requests[id]
    if (!pending) {
      return
    }

    window.clearTimeout(pending.timer)
    set((state) => {
      const { [id]: _, ...requests } = state.requests
      return { requests, outbox: state.outbox.filter((message) => message.id !== id) }
    })
    finish(pending)
    if (!isNeeded()) {
      scheduleIdleClose()
    }
  }

  function request<T extends ClientMessageType>(message: WsRequest<T>) {
    const id = String(get().nextId + 1)
    set((state) => ({ nextId: state.nextId + 1 }))

    return new Promise<WsReply<T>>((resolve, reject) => {
      const timer = window.setTimeout(() => {
        settle(id, (pending) => {
          pending.reject(new WsError('WebSocket request timed out', { kind: 'timeout' }))
        })
      }, REQUEST_TIMEOUT_MS)
      const pending: PendingRequest = {
        resolve: resolve as (message: ServerMessage) => void,
        reject,
        timer
      }
      set((state) => ({ requests: { ...state.requests, [id]: pending } }))
      cancelIdleClose()
      ensureConnected()
      transmit({ ...message, id } as ClientMessage)
    })
  }

  // Sends one subscribe or unsubscribe at a time until the server matches `topics`.
  async function syncTopics() {
    const { status, syncing, topics, subscribed } = get()
    if (status !== 'open' || syncing) {
      return
    }

    const subscribe = Object.keys(topics).filter((topic) => !subscribed.includes(topic))
    const unsubscribe = subscribed.filter((topic) => !(topic in topics))
    let reply: Promise<SubscriptionsMessage>
    if (subscribe.length > 0) {
      reply = request({ type: 'subscribe', topics: subscribe })
    } else if (unsubscribe.length > 0) {
      reply = request({ type: 'unsubscribe', topics: unsubscribe })
    } else {
      return
    }

    set({ syncing: true })
    try {
      const message = await reply
      set({ subscribed: message.topics, syncing: false })
      scheduleSync()
    } catch (error) {
      set({ syncing: false })
      // A dropped socket subscribes again on reconnect, so only the other failures are kept.
      if (error instanceof WsError && error.kind !== 'disconnected') {
        set({ lastError: error })
        console.warn('WebSocket subscription failed', error)
      }
    }
  }

  // Batches topic changes from one render into a single message.
  function scheduleSync() {
    if (get().syncTimer !== null) {
      return
    }

    const syncTimer = window.setTimeout(() => {
      set({ syncTimer: null })
      void syncTopics()
    }, 0)
    set({ syncTimer })
  }

  function startHeartbeat() {
    stopHeartbeat()
    const heartbeatTimer = window.setInterval(() => {
      const socket = get().socket
      request({ type: 'ping' }).catch((error: unknown) => {
        if (error instanceof WsError && error.kind === 'timeout' && get().socket === socket) {
          socket?.close(HEARTBEAT_TIMEOUT, 'Heartbeat timeout')
        }
      })
    }, HEARTBEAT_INTERVAL_MS)
    set({ heartbeatTimer })
  }

  function stopHeartbeat() {
    const { heartbeatTimer } = get()
    if (heartbeatTimer !== null) {
      window.clearInterval(heartbeatTimer)
      set({ heartbeatTimer: null })
    }
  }

  function scheduleIdleClose() {
    if (get().idleTimer !== null) {
      return
    }

    const idleTimer = window.setTimeout(() => {
      set({ idleTimer: null })
      if (isNeeded()) {
        return
      }

      const { socket, reconnectTimer } = get()
      if (reconnectTimer !== null) {
        window.clearTimeout(reconnectTimer)
        set({ reconnectTimer: null, status: 'idle', attempt: 0 })
      }
      socket?.close(NORMAL_CLOSURE)
    }, IDLE_CLOSE_MS)
    set({ idleTimer })
  }

  function cancelIdleClose() {
    const { idleTimer } = get()
    if (idleTimer !== null) {
      window.clearTimeout(idleTimer)
      set({ idleTimer: null })
    }
  }

  return {
    status: 'idle',
    lastError: null,
    socket: null,
    attempt: 0,
    nextId: 0,
    topics: {},
    subscribed: [],
    syncing: false,
    requests: {},
    outbox: [],
    handlers: {},
    idleTimer: null,
    reconnectTimer: null,
    heartbeatTimer: null,
    syncTimer: null,
    retainTopics: (topics) => {
      const unique = [...new Set(topics)]
      if (unique.length === 0) {
        return () => {}
      }

      set((state) => ({ topics: countTopics(state.topics, unique, 1) }))
      cancelIdleClose()
      ensureConnected()
      scheduleSync()

      let released = false
      return () => {
        if (released) {
          return
        }

        released = true
        set((state) => ({ topics: countTopics(state.topics, unique, -1) }))
        scheduleSync()
        if (!isNeeded()) {
          scheduleIdleClose()
        }
      }
    },
    onMessage: (type, handler) => {
      const listener = handler as MessageHandler
      set((state) => ({
        handlers: { ...state.handlers, [type]: [...(state.handlers[type] ?? []), listener] }
      }))

      return () => {
        set((state) => ({
          handlers: {
            ...state.handlers,
            [type]: (state.handlers[type] ?? []).filter((item) => item !== listener)
          }
        }))
      }
    },
    request
  }
})
