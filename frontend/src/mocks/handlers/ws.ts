import { ws } from 'msw'

import {
  ErrorCode,
  type ErrorMessage,
  type FieldError,
  type ServerMessage
} from '@/api/generated/model'
import { websocketUrl } from '@/env'
import {
  MQTT_TOPIC,
  SERVICE_TOPIC,
  mapIdOfMapWifiScansTopic,
  mapIdOfUwbTopic
} from '@/lib/ws-topics'
import { db } from '@/mocks/db/db'
import { latestTagPositionsOf, serviceMessageOf, takeWifiScans } from '@/mocks/db/series'
import { MOCK_API_VERSION } from '@/mocks/handlers/health'
import { LATENCY_MS, scenario } from '@/mocks/scenario'

// The protocol of backend/src/ips/realtime/ws (schemas.py, protocol.py, hub.py). Orval generates
// no Zod schemas for WebSocket messages, so these rules are copied from there.
const TOPIC_PATTERN = /^[a-z][a-z0-9_]*(:[A-Za-z0-9_-]+)?$/
const TOPIC_MAX_LENGTH = 64
const REQUEST_ID_MAX_LENGTH = 64
const MAX_TOPICS = 50
const MESSAGE_TYPES = ['subscribe', 'unsubscribe', 'ping']
const UNSUPPORTED_DATA = 1003
const INTERNAL_ERROR = 1011
const UWB_EVERY_MS = 250
const SERVICE_EVERY_MS = 5_000
const MQTT_EVERY_MS = 2_000
const MAP_WIFI_SCAN_EVERY_MS = 10_000

type ClientFrame = { id: string | null; type: string; topics: string[] }
type TopicEvents = { everyMs: number; read: () => ServerMessage[] }

// The service messages of the devices as the firmware would send them over MQTT.
function mqttServiceMessages(): ServerMessage[] {
  return [...db.devices.values()].flatMap((device): ServerMessage[] => {
    const telemetry = serviceMessageOf(device.id)
    if (!telemetry?.state) {
      return []
    }
    const mac = device.mac.replaceAll(':', '').toUpperCase()
    return [
      {
        type: 'mqtt_message',
        mqtt_topic: `ips/v1/device/${mac}/service`,
        payload: {
          mac,
          ts: Date.parse(telemetry.reported_at),
          type: device.type,
          st: telemetry.state.status,
          bat: telemetry.state.battery_level
        },
        received_at: new Date().toISOString(),
        result: 'handled',
        error: null
      }
    ]
  })
}

// What the backend publishes on a topic: the newest position of every tag on the map (`uwb`), a
// new scan of every tag on the map (`map_wifi_scan`), a service message of every device
// (`service`) and the same as raw MQTT messages (`mqtt`). `wifi_scans` only gets the scans asked
// for, through publishMockEvent. Other topics get no events, as on the backend.
function topicEvents(topic: string): TopicEvents | null {
  const mapId = mapIdOfUwbTopic(topic)
  if (mapId !== null) {
    return {
      everyMs: UWB_EVERY_MS,
      read: () =>
        latestTagPositionsOf(mapId).map((position): ServerMessage => ({ type: 'uwb', position }))
    }
  }

  const scansMapId = mapIdOfMapWifiScansTopic(topic)
  if (scansMapId !== null) {
    return {
      everyMs: MAP_WIFI_SCAN_EVERY_MS,
      read: () =>
        takeWifiScans(scansMapId).map((scan): ServerMessage => ({ type: 'map_wifi_scan', scan }))
    }
  }

  if (topic === MQTT_TOPIC) {
    return { everyMs: MQTT_EVERY_MS, read: mqttServiceMessages }
  }

  if (topic === SERVICE_TOPIC) {
    return {
      everyMs: SERVICE_EVERY_MS,
      read: () =>
        [...db.devices.keys()].flatMap((deviceId): ServerMessage[] => {
          const telemetry = serviceMessageOf(deviceId)
          return telemetry ? [{ type: 'service', telemetry }] : []
        })
    }
  }

  return null
}

function readId(value: unknown) {
  return typeof value === 'string' && value.length >= 1 && value.length <= REQUEST_ID_MAX_LENGTH
    ? value
    : null
}

function idErrors(id: unknown): FieldError[] {
  if (id === undefined || id === null) {
    return []
  }
  if (typeof id !== 'string') {
    return [{ field: 'id', message: 'Input should be a valid string', type: 'string_type' }]
  }
  if (id.length === 0) {
    return [
      { field: 'id', message: 'String should have at least 1 character', type: 'string_too_short' }
    ]
  }
  return id.length > REQUEST_ID_MAX_LENGTH
    ? [
        {
          field: 'id',
          message: `String should have at most ${REQUEST_ID_MAX_LENGTH} characters`,
          type: 'string_too_long'
        }
      ]
    : []
}

function topicErrors(topics: unknown): FieldError[] {
  if (topics === undefined) {
    return [{ field: 'topics', message: 'Field required', type: 'missing' }]
  }
  if (!Array.isArray(topics)) {
    return [{ field: 'topics', message: 'Input should be a valid list', type: 'list_type' }]
  }

  const errors: FieldError[] = topics.flatMap((topic, index): FieldError[] => {
    const field = `topics.${index}`
    if (typeof topic !== 'string') {
      return [{ field, message: 'Input should be a valid string', type: 'string_type' }]
    }
    if (topic.length > TOPIC_MAX_LENGTH) {
      return [
        {
          field,
          message: `String should have at most ${TOPIC_MAX_LENGTH} characters`,
          type: 'string_too_long'
        }
      ]
    }
    return TOPIC_PATTERN.test(topic)
      ? []
      : [
          {
            field,
            message: `String should match pattern '${TOPIC_PATTERN.source}'`,
            type: 'string_pattern_mismatch'
          }
        ]
  })
  if (topics.length === 0) {
    errors.push({
      field: 'topics',
      message: 'List should have at least 1 item after validation, not 0',
      type: 'too_short'
    })
  }
  if (topics.length > MAX_TOPICS) {
    errors.push({
      field: 'topics',
      message: `List should have at most ${MAX_TOPICS} items after validation, not ${topics.length}`,
      type: 'too_long'
    })
  }
  return errors
}

// Like pydantic on the ClientMessage union: the type picks the model, then its fields are checked.
function parseFrame(text: string): { frame: ClientFrame } | { error: ErrorMessage } {
  let raw: unknown
  try {
    raw = JSON.parse(text)
  } catch {
    return {
      error: validationError(null, [{ field: '', message: 'Invalid JSON', type: 'json_invalid' }])
    }
  }

  const message = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {}
  const id = readId(message.id)
  const details: FieldError[] = idErrors(message.id)

  if (typeof message.type !== 'string' || !MESSAGE_TYPES.includes(message.type)) {
    details.push(
      message.type === undefined
        ? {
            field: 'type',
            message: "Unable to extract tag using discriminator 'type'",
            type: 'union_tag_not_found'
          }
        : {
            field: 'type',
            message: `Input tag '${String(message.type)}' found using 'type' does not match any of the expected tags: 'subscribe', 'unsubscribe', 'ping'`,
            type: 'union_tag_invalid'
          }
    )
    return { error: validationError(id, details) }
  }

  if (message.type !== 'ping') {
    details.push(...topicErrors(message.topics))
  }
  if (details.length > 0) {
    return { error: validationError(id, details) }
  }

  return {
    frame: { id, type: message.type, topics: (message.topics as string[] | undefined) ?? [] }
  }
}

function validationError(requestId: string | null, details: FieldError[]): ErrorMessage {
  return {
    type: 'error',
    request_id: requestId,
    code: ErrorCode.validation_error,
    message: 'Message validation failed',
    details
  }
}

const link = ws.link(websocketUrl())

type MockConnection = { topics: Set<string>; reply: (message: ServerMessage) => void }

const connections = new Set<MockConnection>()

// Sends an event to every connection subscribed to the topic, like hub.publish of the backend.
export function publishMockEvent(topic: string, message: ServerMessage) {
  for (const connection of connections) {
    if (connection.topics.has(topic)) {
      connection.reply(message)
    }
  }
}

export const wsHandlers = [
  link.addEventListener('connection', ({ client }) => {
    if (scenario === 'error') {
      client.close(INTERNAL_ERROR, 'Internal server error')
      return
    }

    const topics = new Set<string>()
    const timers = new Map<string, number>()
    const reply = (message: ServerMessage) => {
      window.setTimeout(() => client.send(JSON.stringify(message)), LATENCY_MS)
    }
    const startEvents = (topic: string) => {
      const events = topicEvents(topic)
      if (events && !timers.has(topic)) {
        const timer = window.setInterval(() => {
          for (const message of events.read()) {
            reply(message)
          }
        }, events.everyMs)
        timers.set(topic, timer)
      }
    }
    const stopEvents = (topic: string) => {
      window.clearInterval(timers.get(topic))
      timers.delete(topic)
    }

    const connection: MockConnection = { topics, reply }
    connections.add(connection)

    client.addEventListener('close', () => {
      connections.delete(connection)
      for (const topic of timers.keys()) {
        stopEvents(topic)
      }
    })

    reply({
      type: 'connected',
      connection_id: crypto.randomUUID().replaceAll('-', ''),
      version: MOCK_API_VERSION
    })

    client.addEventListener('message', (event) => {
      if (typeof event.data !== 'string') {
        client.close(UNSUPPORTED_DATA, 'Only text frames are supported')
        return
      }

      const parsed = parseFrame(event.data)
      if ('error' in parsed) {
        reply(parsed.error)
        return
      }

      const { frame } = parsed
      if (frame.type === 'ping') {
        reply({ type: 'pong', request_id: frame.id })
        return
      }

      if (frame.type === 'subscribe') {
        const added = frame.topics.filter((topic) => !topics.has(topic))
        if (topics.size + new Set(added).size > MAX_TOPICS) {
          reply({
            type: 'error',
            request_id: frame.id,
            code: ErrorCode.bad_request,
            message: `A connection can subscribe to at most ${MAX_TOPICS} topics`,
            details: []
          })
          return
        }
        for (const topic of added) {
          topics.add(topic)
          startEvents(topic)
        }
      } else {
        for (const topic of frame.topics) {
          topics.delete(topic)
          stopEvents(topic)
        }
      }
      reply({ type: 'subscriptions', request_id: frame.id, topics: [...topics].toSorted() })
    })
  })
]
