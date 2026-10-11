from typing import Annotated

from fastapi import Depends

from ips.db.dependencies import SessionDep
from ips.domains.maps.service import MapService, PositioningConfigService


def get_map_service(session: SessionDep) -> MapService:
  return MapService(session)


MapServiceDep = Annotated[MapService, Depends(get_map_service)]


def get_positioning_config_service(session: SessionDep) -> PositioningConfigService:
  return PositioningConfigService(session)


PositioningConfigServiceDep = Annotated[
  PositioningConfigService, Depends(get_positioning_config_service)
]
