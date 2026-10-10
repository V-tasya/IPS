from uuid import UUID

from ips.errors.exceptions import InvalidRequestError, NotFoundError


class MapNotFoundError(NotFoundError):
  def __init__(self, map_id: UUID) -> None:
    super().__init__("Map not found", map_id=str(map_id))


class MapImageNotFoundError(NotFoundError):
  def __init__(self, map_id: UUID) -> None:
    super().__init__("Map has no image", map_id=str(map_id))


class MapImageTooLargeError(InvalidRequestError):
  def __init__(self) -> None:
    super().__init__("Map image is larger than 10 MB")


class MapImageTypeError(InvalidRequestError):
  def __init__(self) -> None:
    super().__init__("Map image must be a PNG, JPEG or SVG")
