from typing import TYPE_CHECKING, Any
from uuid import UUID

from sqlalchemy import JSON, ForeignKey, LargeBinary, String
from sqlalchemy.orm import Mapped, deferred, mapped_column, relationship

from ips.db.base import Base, UuidPk

if TYPE_CHECKING:
  from ips.domains.devices.models import AnchorPlacement
  from ips.domains.positioning.models import TagPosition


class Map(Base):
  __tablename__ = "map"

  id: Mapped[UuidPk]
  name: Mapped[str] = mapped_column(String(100))
  image_width_px: Mapped[int]
  image_height_px: Mapped[int]
  meters_per_pixel: Mapped[float | None]
  # Left out of ordinary queries, so listing maps does not pull the file.
  image: Mapped[bytes] = deferred(mapped_column(LargeBinary))
  image_media_type: Mapped[str] = mapped_column(String(32))

  positioning_configs: Mapped[list["PositioningConfig"]] = relationship(
    back_populates="map", cascade="all, delete-orphan", passive_deletes=True
  )
  anchor_placements: Mapped[list["AnchorPlacement"]] = relationship(
    back_populates="map", cascade="all, delete-orphan", passive_deletes=True
  )
  tag_positions: Mapped[list["TagPosition"]] = relationship(
    back_populates="map", passive_deletes="all"
  )

  @property
  def has_image(self) -> bool:
    return self.image_media_type is not None


class PositioningConfig(Base):
  __tablename__ = "positioning_config"

  id: Mapped[UuidPk]
  map_id: Mapped[UUID] = mapped_column(ForeignKey("map.id", ondelete="CASCADE"), index=True)
  name: Mapped[str] = mapped_column(String(100))
  parameters: Mapped[dict[str, Any]] = mapped_column(JSON)

  map: Mapped["Map"] = relationship(back_populates="positioning_configs")
  tag_positions: Mapped[list["TagPosition"]] = relationship(
    back_populates="positioning_config", passive_deletes="all"
  )
