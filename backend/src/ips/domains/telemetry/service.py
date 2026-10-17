from datetime import datetime
from uuid import UUID

from sqlalchemy.ext.asyncio import AsyncSession

from ips.domains.devices.errors import DeviceNotFoundError
from ips.domains.devices.repository import DeviceRepository
from ips.domains.telemetry.messages import SERVICE_TOPIC, ServiceMessage
from ips.domains.telemetry.models import (
  DeviceState,
  DeviceStatus,
  TelemetryMessage,
  TelemetryMessageType,
)
from ips.domains.telemetry.repository import TelemetryRepository
from ips.domains.telemetry.schemas import (
  TelemetryCreate,
  TelemetryMessageResponse,
)
from ips.realtime.ws.hub import WebSocketHub


class TelemetryService:
  # MQTT ingestion creates the service without a hub, so it publishes nothing.
  def __init__(self, session: AsyncSession, hub: WebSocketHub | None = None) -> None:
    self.session = session
    self.hub = hub
    self.telemetry = TelemetryRepository(session)
    self.devices = DeviceRepository(session)

  async def list_telemetry(
    self,
    device_id: UUID,
    message_type: TelemetryMessageType | None,
    limit: int,
    before: datetime | None = None,
  ) -> list[TelemetryMessageResponse]:
    if not await self.devices.exists(device_id):
      raise DeviceNotFoundError(device_id)
    messages = await self.telemetry.list_for_device(device_id, message_type, limit, before)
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

  async def record_service_message(
    self,
    device_id: UUID,
    reported_at: datetime,
    status: DeviceStatus,
    battery_level: int | None,
  ) -> TelemetryMessageResponse:
    response = await self.record(
      device_id,
      TelemetryMessageType.SERVICE,
      reported_at,
      DeviceState(status=status, battery_level=battery_level),
    )
    if self.hub is not None:
      self.hub.publish(SERVICE_TOPIC, ServiceMessage(telemetry=response))
    return response

  # The position computed from the ranging is published, not the message itself
  # (PositioningService.record_tag_position).
  async def record_uwb_message(
    self, device_id: UUID, reported_at: datetime
  ) -> TelemetryMessageResponse:
    return await self.record(device_id, TelemetryMessageType.UWB, reported_at, None)

  async def record(
    self,
    device_id: UUID,
    message_type: TelemetryMessageType,
    reported_at: datetime,
    state: DeviceState | None,
  ) -> TelemetryMessageResponse:
    if not await self.devices.exists(device_id):
      raise DeviceNotFoundError(device_id)
    message = TelemetryMessage(
      device_id=device_id, type=message_type, reported_at=reported_at, state=state
    )
    await self.telemetry.add(message)
    await self.session.commit()
    return TelemetryMessageResponse.model_validate(message)
