import asyncio
from collections.abc import Iterable
from dataclasses import dataclass

import structlog
from starlette import status
from starlette.websockets import WebSocket, WebSocketDisconnect, WebSocketDisconnected

from ips.errors.exceptions import InvalidRequestError
from ips.realtime.ws.schemas import MAX_TOPICS, ServerMessageBase

SEND_QUEUE_SIZE = 256

log = structlog.get_logger(__name__)


@dataclass(frozen=True)
class CloseRequest:
  code: int
  reason: str


class Connection:
  """One accepted WebSocket.

  Everything sent to the client goes through a bounded queue, and only `run_writer` touches the
  socket, so two sends never overlap. A client that does not read fast enough fills the queue and
  gets disconnected instead of slowing down the code that publishes.
  """

  def __init__(self, connection_id: str, websocket: WebSocket) -> None:
    self.id = connection_id
    self.websocket = websocket
    self.topics: set[str] = set()
    self.closing = False
    self._queue: asyncio.Queue[str | CloseRequest] = asyncio.Queue(maxsize=SEND_QUEUE_SIZE)

  def send(self, message: ServerMessageBase) -> bool:
    return self.enqueue(message.model_dump_json())

  def enqueue(self, text: str) -> bool:
    if self.closing:
      return False
    try:
      self._queue.put_nowait(text)
    except asyncio.QueueFull:
      # Logged with the id: this runs in the publisher's context, not the connection's.
      log.warning("ws_slow_client", connection_id=self.id, queued=self._queue.qsize())
      self.close(status.WS_1013_TRY_AGAIN_LATER, "Send queue is full")
      return False
    return True

  # The reason shows up in the browser as CloseEvent.reason. At most 123 bytes.
  def close(self, code: int, reason: str) -> None:
    # Queued messages are dropped: the client is being disconnected anyway.
    if self.closing:
      return
    self.closing = True
    while not self._queue.empty():
      self._queue.get_nowait()
    self._queue.put_nowait(CloseRequest(code, reason))

  async def run_writer(self) -> None:
    try:
      while True:
        item = await self._queue.get()
        if isinstance(item, CloseRequest):
          await self.websocket.close(item.code, item.reason)
          return
        await self.websocket.send_text(item)
    except (WebSocketDisconnect, WebSocketDisconnected):
      # The client is already gone. The receive loop sees the disconnect and cleans up.
      return


class WebSocketHub:
  """Open WebSocket connections and the topics they subscribe to, one instance per process.

  The lifespan creates it. HTTP code gets it through `WebSocketHubDep`, code outside HTTP (for
  example an MQTT consumer) gets the same instance from the lifespan. It is not thread-safe: call
  it from the event loop, or through `loop.call_soon_threadsafe` from another thread.
  """

  def __init__(self) -> None:
    self._connections: dict[str, Connection] = {}
    self._subscribers: dict[str, set[Connection]] = {}

  @property
  def connection_count(self) -> int:
    return len(self._connections)

  def register(self, connection: Connection) -> None:
    self._connections[connection.id] = connection

  def unregister(self, connection: Connection) -> None:
    self.unsubscribe(connection, list(connection.topics))
    self._connections.pop(connection.id, None)

  def subscribe(self, connection: Connection, topics: Iterable[str]) -> None:
    new_topics = set(topics) - connection.topics
    if len(connection.topics) + len(new_topics) > MAX_TOPICS:
      raise InvalidRequestError(
        f"A connection can subscribe to at most {MAX_TOPICS} topics",
        subscribed=len(connection.topics),
        requested=len(new_topics),
      )
    for topic in new_topics:
      connection.topics.add(topic)
      self._subscribers.setdefault(topic, set()).add(connection)

  def unsubscribe(self, connection: Connection, topics: Iterable[str]) -> None:
    for topic in set(topics) & connection.topics:
      connection.topics.discard(topic)
      subscribers = self._subscribers.get(topic)
      if subscribers is None:
        continue
      subscribers.discard(connection)
      if not subscribers:
        del self._subscribers[topic]

  def publish(self, topic: str, message: ServerMessageBase) -> int:
    """Queue `message` for every subscriber of `topic` and return how many got it.

    It never waits for a client, so it is safe to call from request handlers and consumers.
    """
    subscribers = self._subscribers.get(topic)
    if not subscribers:
      return 0
    text = message.model_dump_json()
    return sum(connection.enqueue(text) for connection in list(subscribers))
