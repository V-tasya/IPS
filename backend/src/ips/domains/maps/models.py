from sqlalchemy import LargeBinary, String
from sqlalchemy.orm import Mapped, deferred, mapped_column

from ips.db.base import Base, UuidPk


class Map(Base):
  __tablename__ = "map"

  id: Mapped[UuidPk]
  name: Mapped[str] = mapped_column(String(100))
  width_m: Mapped[float]
  height_m: Mapped[float]
  # Left out of ordinary queries, so listing maps does not pull the file.
  image: Mapped[bytes | None] = deferred(mapped_column(LargeBinary))
  image_media_type: Mapped[str | None] = mapped_column(String(32))

  @property
  def has_image(self) -> bool:
    return self.image_media_type is not None
