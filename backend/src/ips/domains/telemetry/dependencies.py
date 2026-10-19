from typing import Annotated

from fastapi import Depends

from ips.db.dependencies import SessionDep
from ips.domains.telemetry.service import TelemetryService
from ips.realtime.ws.dependencies import WebSocketHubDep


def get_telemetry_service(session: SessionDep, hub: WebSocketHubDep) -> TelemetryService:
  return TelemetryService(session, hub)


TelemetryServiceDep = Annotated[TelemetryService, Depends(get_telemetry_service)]
