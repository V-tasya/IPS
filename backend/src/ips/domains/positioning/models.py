from datetime import datetime
from typing import TYPE_CHECKING
from uuid import UUID

from sqlalchemy import ForeignKey
from sqlalchemy.orm import Mapped, mapped_column, relationship

from ips.db.base import Base, UuidPk

if TYPE_CHECKING:
  from ips.domains.devices.models import Device
  from ips.domains.maps.models import Map, PositioningConfig
  from ips.domains.telemetry.models import TelemetryMessage


class TagPosition(Base):
  __tablename__ = "tag_position"

  id: Mapped[UuidPk]
  telemetry_message_id: Mapped[UUID] = mapped_column(
    ForeignKey("telemetry_message.id", ondelete="CASCADE"), index=True
  )
  device_id: Mapped[UUID] = mapped_column(ForeignKey("device.id", ondelete="CASCADE"), index=True)
  map_id: Mapped[UUID] = mapped_column(ForeignKey("map.id", ondelete="CASCADE"), index=True)
  positioning_config_id: Mapped[UUID] = mapped_column(
    ForeignKey("positioning_config.id", ondelete="CASCADE"), index=True
  )
  measured_at: Mapped[datetime]
  x_m: Mapped[float]
  y_m: Mapped[float]

  telemetry_message: Mapped["TelemetryMessage"] = relationship(back_populates="tag_positions")
  map: Mapped["Map"] = relationship(back_populates="tag_positions")
  positioning_config: Mapped["PositioningConfig"] = relationship(back_populates="tag_positions")

  @property
  def device_id(self) -> UUID:
    return self.telemetry_message.device_id


class UwbMeasurement(Base):
  __tablename__ = "uwb_measurement"

  id: Mapped[UuidPk]
  telemetry_message_id: Mapped[UUID] = mapped_column(
    ForeignKey("telemetry_message.id", ondelete="CASCADE"), index=True
  )
  anchor_device_id: Mapped[UUID] = mapped_column(
    ForeignKey("device.id", ondelete="CASCADE"), index=True
  )
  measured_at: Mapped[datetime]
  distance_m: Mapped[float]
  rssi_dbm: Mapped[float]
  fpp_dbm: Mapped[float]

  telemetry_message: Mapped["TelemetryMessage"] = relationship(back_populates="uwb_measurements")
  anchor_device: Mapped["Device"] = relationship(back_populates="uwb_measurements")
