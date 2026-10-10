from typing import Annotated

from fastapi import Depends

from ips.db.dependencies import SessionDep
from ips.domains.devices.service import DeviceService


def get_device_service(session: SessionDep) -> DeviceService:
  return DeviceService(session)


DeviceServiceDep = Annotated[DeviceService, Depends(get_device_service)]
