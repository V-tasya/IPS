from datetime import datetime
from enum import StrEnum
from uuid import UUID

from sqlalchemy import CheckConstraint, ForeignKey, Index, SmallInteger
from sqlalchemy.orm import Mapped, mapped_column, relationship

from ips.db.base import Base, UuidPk, pg_enum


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

  state: Mapped["DeviceState | None"] = relationship(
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
