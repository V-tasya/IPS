from typing import Annotated

from fastapi import Depends

from ips.db.dependencies import SessionDep
from ips.domains.positioning.service import PositioningService


def get_positioning_service(session: SessionDep) -> PositioningService:
  return PositioningService(session)


PositioningServiceDep = Annotated[PositioningService, Depends(get_positioning_service)]
