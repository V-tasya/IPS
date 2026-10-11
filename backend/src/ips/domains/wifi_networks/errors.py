from uuid import UUID

from ips.errors.exceptions import NotFoundError


class WifiNetworkNotFoundError(NotFoundError):
  def __init__(self, network_id: UUID) -> None:
    super().__init__("Wi-Fi network not found", network_id=str(network_id))
