from typing import Annotated

from fastapi import Depends

from ips.db.dependencies import SessionDep
from ips.domains.maps.service import MapService


def get_map_service(session: SessionDep) -> MapService:
  return MapService(session)


MapServiceDep = Annotated[MapService, Depends(get_map_service)]
