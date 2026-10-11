from typing import Annotated

from fastapi import Depends

from ips.db.dependencies import SessionDep
from ips.domains.telemetry.service import TelemetryService


def get_telemetry_service(session: SessionDep) -> TelemetryService:
  return TelemetryService(session)


TelemetryServiceDep = Annotated[TelemetryService, Depends(get_telemetry_service)]
