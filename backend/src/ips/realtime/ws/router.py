import asyncio
import contextlib
import time
import uuid

import structlog
from fastapi import APIRouter, WebSocket
from starlette import status
from starlette.websockets import WebSocketDisconnect, WebSocketDisconnected

from ips.core.config import APP_VERSION, get_settings
from ips.realtime.ws.dependencies import WebSocketHubDep
from ips.realtime.ws.hub import Connection, WebSocketHub
from ips.realtime.ws.protocol import handle
from ips.realtime.ws.schemas import ConnectedMessage

router = APIRouter()

log = structlog.get_logger(__name__)


@router.websocket("/ws")
async def websocket_endpoint(websocket: WebSocket, hub: WebSocketHubDep) -> None:
  connection_id = uuid.uuid4().hex
  # Any log written during this connection includes the id.
  with structlog.contextvars.bound_contextvars(connection_id=connection_id):
    # CORS does not apply to WebSockets, so the browser origin is checked here.
    origin = websocket.headers.get("origin")
    if origin is not None and origin not in get_settings().cors_origins:
      log.warning("ws_rejected", origin=origin)
      await websocket.close(status.WS_1008_POLICY_VIOLATION, "Origin not allowed")
      return

    await websocket.accept()
    connection = Connection(connection_id, websocket)
    hub.register(connection)
    started_at = time.perf_counter()
    log.info("ws_connected", origin=origin, connections=hub.connection_count)
    connection.send(ConnectedMessage(connection_id=connection_id, version=APP_VERSION))

    close_code = status.WS_1006_ABNORMAL_CLOSURE
    try:
      async with asyncio.TaskGroup() as tasks:
        writer = tasks.create_task(connection.run_writer())
        close_code = await receive_until_disconnect(connection, hub)
        writer.cancel()
    except Exception:
      # The WebSocket counterpart of the 500 in RequestContextMiddleware.
      log.exception("ws_unhandled_error")
      close_code = status.WS_1011_INTERNAL_ERROR
      with contextlib.suppress(RuntimeError, WebSocketDisconnect, WebSocketDisconnected):
        await websocket.close(close_code, "Internal server error")
    finally:
      topics = len(connection.topics)
      hub.unregister(connection)
      log.info(
        "ws_disconnected",
        code=close_code,
        topics=topics,
        duration_ms=round((time.perf_counter() - started_at) * 1000, 1),
      )


# Returns the close code once the client is gone. When the server closes (bad frame, slow client,
# error), it keeps reading until the client confirms the close.
async def receive_until_disconnect(connection: Connection, hub: WebSocketHub) -> int:
  while True:
    message = await connection.websocket.receive()
    if message["type"] == "websocket.disconnect":
      return message.get("code", status.WS_1005_NO_STATUS_RCVD)
    if connection.closing:
      continue

    text = message.get("text")
    if text is None:
      log.debug("ws_binary_frame")
      connection.close(status.WS_1003_UNSUPPORTED_DATA, "Only text frames are supported")
      continue

    try:
      reply = handle(text, connection, hub)
    except Exception:
      log.exception("ws_unhandled_error")
      connection.close(status.WS_1011_INTERNAL_ERROR, "Internal server error")
      continue
    connection.send(reply)
