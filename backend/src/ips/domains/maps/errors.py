from uuid import UUID

from ips.errors.exceptions import NotFoundError


class MapNotFoundError(NotFoundError):
  def __init__(self, map_id: UUID) -> None:
    super().__init__("Map not found", map_id=str(map_id))
