from datetime import datetime
from uuid import UUID

from sqlalchemy.ext.asyncio import AsyncSession

from ips.domains.devices.errors import DeviceNotFoundError
from ips.domains.devices.repository import DeviceRepository
from ips.domains.telemetry.models import DeviceState, TelemetryMessage, TelemetryMessageType
from ips.domains.telemetry.repository import TelemetryRepository
from ips.domains.telemetry.schemas import (
  TelemetryCreate,
  TelemetryMessageResponse,
)


class TelemetryService:
  def __init__(self, session: AsyncSession) -> None:
    self.session = session
    self.telemetry = TelemetryRepository(session)
    self.devices = DeviceRepository(session)

  async def list_telemetry(
    self,
    device_id: UUID,
    limit: int,
    before: datetime | None = None,
    type: TelemetryMessageType | None = None,
  ) -> list[TelemetryMessageResponse]:
    if not await self.devices.exists(device_id):
      raise DeviceNotFoundError(device_id)
    messages = await self.telemetry.list_for_device(device_id, limit, before, type)
    return [TelemetryMessageResponse.model_validate(message) for message in messages]

  async def create_telemetry(
    self, device_id: UUID, data: TelemetryCreate
  ) -> TelemetryMessageResponse:

    if not await self.devices.exists(device_id):
      raise DeviceNotFoundError(device_id)

    device_state = DeviceState(status=data.state.status, battery_level=data.state.battery_level)

    message = TelemetryMessage(
      device_id=device_id,
      type=data.type,
      reported_at=data.reported_at,
      state=device_state,
    )

    await self.telemetry.add(message)
    await self.session.commit()

    return TelemetryMessageResponse.model_validate(message)
