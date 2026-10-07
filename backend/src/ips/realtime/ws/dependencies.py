from typing import Annotated

from fastapi import Depends
from fastapi.requests import HTTPConnection

from ips.realtime.ws.hub import WebSocketHub


# HTTPConnection, so both HTTP endpoints (to publish) and WebSocket endpoints can use it.
def get_websocket_hub(connection: HTTPConnection) -> WebSocketHub:
  return connection.state.websocket_hub


WebSocketHubDep = Annotated[WebSocketHub, Depends(get_websocket_hub)]
