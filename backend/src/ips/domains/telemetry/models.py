from datetime import datetime
from enum import StrEnum
from typing import TYPE_CHECKING
from uuid import UUID

from sqlalchemy import CheckConstraint, ForeignKey, Index, SmallInteger
from sqlalchemy.orm import Mapped, mapped_column, relationship

from ips.db.base import Base, UuidPk, pg_enum

if TYPE_CHECKING:
  from ips.domains.devices.models import Device
  from ips.domains.positioning.models import TagPosition, UwbMeasurement
  from ips.domains.wifi_networks.models import WifiMeasurement


class TelemetryMessageType(StrEnum):
  SERVICE = "service"
  UWB = "uwb"
  UWB_WIFI = "uwb_wifi"


class DeviceStatus(StrEnum):
  ACTIVE = "active"
  INACTIVE = "inactive"
  ERROR = "error"


class TelemetryMessage(Base):
  __tablename__ = "telemetry_message"
  # For "the latest messages of a device".
  __table_args__ = (
    Index("ix_telemetry_message_device_id_reported_at", "device_id", "reported_at"),
  )

  id: Mapped[UuidPk]
  device_id: Mapped[UUID] = mapped_column(ForeignKey("device.id", ondelete="CASCADE"))
  type: Mapped[TelemetryMessageType] = mapped_column(
    pg_enum(TelemetryMessageType, "telemetry_message_type")
  )
  # When the device sent it. `created_at` is when the backend saved it.
  reported_at: Mapped[datetime]
  # The map of a message that has no position, from the device's pinned map when it arrived.
  map_id: Mapped[UUID | None] = mapped_column(ForeignKey("map.id", ondelete="SET NULL"), index=True)

  state: Mapped["DeviceState | None"] = relationship(
    back_populates="telemetry_message", cascade="all, delete-orphan", passive_deletes=True
  )
  device: Mapped["Device"] = relationship(back_populates="telemetry_messages")
  tag_positions: Mapped[list["TagPosition"]] = relationship(
    back_populates="telemetry_message", cascade="all, delete-orphan", passive_deletes=True
  )
  uwb_measurements: Mapped[list["UwbMeasurement"]] = relationship(
    back_populates="telemetry_message", cascade="all, delete-orphan", passive_deletes=True
  )
  wifi_measurements: Mapped[list["WifiMeasurement"]] = relationship(
    back_populates="telemetry_message", cascade="all, delete-orphan", passive_deletes=True
  )


class DeviceState(Base):
  __tablename__ = "device_state"
  __table_args__ = (CheckConstraint("battery_level BETWEEN 0 AND 100", name="battery_level_range"),)

  id: Mapped[UuidPk]
  telemetry_message_id: Mapped[UUID] = mapped_column(
    ForeignKey("telemetry_message.id", ondelete="CASCADE"), unique=True
  )
  status: Mapped[DeviceStatus] = mapped_column(pg_enum(DeviceStatus, "device_status"))
  battery_level: Mapped[int | None] = mapped_column(SmallInteger)

  telemetry_message: Mapped[TelemetryMessage] = relationship(back_populates="state")
