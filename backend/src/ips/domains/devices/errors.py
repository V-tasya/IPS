from uuid import UUID

from ips.errors.exceptions import ConflictError, InvalidRequestError, NotFoundError


class DeviceNotFoundError(NotFoundError):
  def __init__(self, device_id: UUID) -> None:
    super().__init__("Device not found", device_id=str(device_id))


class DeviceNoneError(NotFoundError):
  def __init__(self, mac: str) -> None:
    super().__init__("Device not found", mac=mac)


class DeviceMacTakenError(ConflictError):
  def __init__(self, mac: str) -> None:
    super().__init__("A device with this MAC address already exists", mac=mac)


class AnchorPlacementNotFoundError(NotFoundError):
  def __init__(self, device_id: UUID) -> None:
    super().__init__("Device is not placed on a map", device_id=str(device_id))


class NotAnAnchorError(InvalidRequestError):
  def __init__(self, device_id: UUID) -> None:
    super().__init__("Only anchors can be placed on a map", device_id=str(device_id))


class PlacementOutOfBoundsError(InvalidRequestError):
  def __init__(self, map_id: UUID, x_m: float, y_m: float) -> None:
    super().__init__("Placement is outside the map", map_id=str(map_id), x_m=x_m, y_m=y_m)


class TagHeightNotATagError(InvalidRequestError):
  def __init__(self, device_id: UUID) -> None:
    super().__init__("Only a tag has its own height", device_id=str(device_id))


class NotATagError(InvalidRequestError):
  def __init__(self, device_id: UUID) -> None:
    super().__init__("Only tags can scan Wi-Fi networks", device_id=str(device_id))
