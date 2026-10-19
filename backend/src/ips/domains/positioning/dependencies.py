from typing import Annotated

from fastapi import Depends

from ips.db.dependencies import SessionDep
from ips.domains.positioning.service import PositioningService
from ips.realtime.ws.dependencies import WebSocketHubDep


def get_positioning_service(session: SessionDep, hub: WebSocketHubDep) -> PositioningService:
  return PositioningService(session, hub)


PositioningServiceDep = Annotated[PositioningService, Depends(get_positioning_service)]
