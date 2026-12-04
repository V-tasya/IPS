from enum import StrEnum
from typing import TYPE_CHECKING
from uuid import UUID

from sqlalchemy import ForeignKey, Integer, String, UniqueConstraint
from sqlalchemy.dialects.postgresql import MACADDR
from sqlalchemy.orm import Mapped, mapped_column, relationship

from ips.db.base import Base, UuidPk, pg_enum

if TYPE_CHECKING:
  from ips.domains.maps.models import Map
  from ips.domains.positioning.models import UwbMeasurement
  from ips.domains.telemetry.models import TelemetryMessage


DEFAULT_ANCHOR_HEIGHT_M = 0.0
DEFAULT_TAG_HEIGHT_M = 0.0


class DeviceType(StrEnum):
  TAG = "tag"
  ANCHOR = "anchor"


class Device(Base):
  __tablename__ = "device"

  id: Mapped[UuidPk]
  # Postgres stores it as "aa:bb:cc:dd:ee:ff" and compares addresses, not strings.
  mac: Mapped[str] = mapped_column(MACADDR, unique=True)
  name: Mapped[str] = mapped_column(String(100), nullable=False)
  type: Mapped[DeviceType] = mapped_column(pg_enum(DeviceType, "device_type"))
  number: Mapped[int] = mapped_column(Integer, nullable=False)
  # Only a tag uses it. An anchor's height belongs to its placement.
  height_m: Mapped[float] = mapped_column(default=DEFAULT_TAG_HEIGHT_M)
  # The map the device is pinned to. An anchor is pinned to a map it has a placement on, and only
  # that placement counts for positioning. A tag's positionless Wi-Fi scans belong to this map.
  pinned_map_id: Mapped[UUID | None] = mapped_column(
    ForeignKey("map.id", ondelete="SET NULL"), index=True
  )
  # An anchor remembers where it stood on every map, pinned or not. Postgres deletes them
  # together with the device (ON DELETE CASCADE), so SQLAlchemy does not have to load them first.
  placements: Mapped[list["AnchorPlacement"]] = relationship(
    back_populates="device", cascade="all, delete-orphan", passive_deletes=True
  )
  telemetry_messages: Mapped[list["TelemetryMessage"]] = relationship(
    back_populates="device", cascade="all, delete-orphan", passive_deletes=True
  )
  uwb_measurements: Mapped[list["UwbMeasurement"]] = relationship(
    back_populates="anchor_device", passive_deletes="all"
  )

  __table_args__ = (UniqueConstraint("type", "number", name="uq_device_type_number"),)

  @property
  def pinned_placement(self) -> "AnchorPlacement | None":
    """The placement on the pinned map. Needs `placements` loaded."""
    return next(
      (placement for placement in self.placements if placement.map_id == self.pinned_map_id),
      None,
    )


class AnchorPlacement(Base):
  __tablename__ = "anchor_placement"

  id: Mapped[UuidPk]
  device_id: Mapped[UUID] = mapped_column(ForeignKey("device.id", ondelete="CASCADE"))
  map_id: Mapped[UUID] = mapped_column(ForeignKey("map.id", ondelete="CASCADE"), index=True)
  x_m: Mapped[float]
  y_m: Mapped[float]
  z_m: Mapped[float] = mapped_column(default=DEFAULT_ANCHOR_HEIGHT_M)

  device: Mapped[Device] = relationship(back_populates="placements")
  map: Mapped["Map"] = relationship(back_populates="anchor_placements")

  __table_args__ = (UniqueConstraint("device_id", "map_id", name="uq_anchor_placement_device_map"),)
