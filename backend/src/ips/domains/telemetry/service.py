from datetime import datetime
from uuid import UUID

from sqlalchemy.ext.asyncio import AsyncSession

from ips.domains.devices.errors import DeviceNotFoundError
from ips.domains.devices.repository import DeviceRepository
from ips.domains.telemetry.repository import TelemetryRepository
from ips.domains.telemetry.schemas import TelemetryMessageResponse


class TelemetryService:
  def __init__(self, session: AsyncSession) -> None:
    self.session = session
    self.telemetry = TelemetryRepository(session)
    self.devices = DeviceRepository(session)

  async def list_telemetry(
    self, device_id: UUID, limit: int, before: datetime | None = None
  ) -> list[TelemetryMessageResponse]:
    if not await self.devices.exists(device_id):
      raise DeviceNotFoundError(device_id)
    messages = await self.telemetry.list_for_device(device_id, limit, before)
    return [TelemetryMessageResponse.model_validate(message) for message in messages]
