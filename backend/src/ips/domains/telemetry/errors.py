from uuid import UUID

from ips.errors.exceptions import NotFoundError


class TelemetryMessageNotFoundError(NotFoundError):
  def __init__(self, telemetry_message_id: UUID) -> None:
    super().__init__("Telemetry message not found", telemetry_message_id=str(telemetry_message_id))
