from datetime import datetime
from typing import TYPE_CHECKING
from uuid import UUID

from sqlalchemy import CheckConstraint, ForeignKey, SmallInteger, String, UniqueConstraint
from sqlalchemy.dialects.postgresql import MACADDR
from sqlalchemy.orm import Mapped, mapped_column, relationship

from ips.db.base import Base, UuidPk

if TYPE_CHECKING:
  from ips.domains.telemetry.models import TelemetryMessage


# One row per access point. Several access points can share one SSID.
class WifiNetwork(Base):
  __tablename__ = "wifi_network"
  __table_args__ = (CheckConstraint("channel BETWEEN 1 AND 13", name="channel_range"),)

  id: Mapped[UuidPk]
  mac: Mapped[str] = mapped_column(MACADDR, unique=True)
  ssid: Mapped[str | None] = mapped_column(String(32))
  channel: Mapped[int] = mapped_column(SmallInteger)
  measurements: Mapped[list["WifiMeasurement"]] = relationship(
    back_populates="wifi_network", passive_deletes="all"
  )


class WifiMeasurement(Base):
  __tablename__ = "wifi_measurement"

  id: Mapped[UuidPk]
  telemetry_message_id: Mapped[UUID] = mapped_column(
    ForeignKey("telemetry_message.id", ondelete="CASCADE"), index=True
  )
  wifi_network_id: Mapped[UUID] = mapped_column(
    ForeignKey("wifi_network.id", ondelete="CASCADE"), index=True
  )
  measured_at: Mapped[datetime]
  rssi_dbm: Mapped[float]

  telemetry_message: Mapped["TelemetryMessage"] = relationship(back_populates="wifi_measurements")
  wifi_network: Mapped[WifiNetwork] = relationship(back_populates="measurements")


# The networks a tag is told to scan (sent to it as the retained `config/scan` message).
# No rows means no filter: the tag scans every network.
class TagScanNetwork(Base):
  __tablename__ = "tag_scan_network"
  __table_args__ = (UniqueConstraint("device_id", "wifi_network_id"),)

  id: Mapped[UuidPk]
  device_id: Mapped[UUID] = mapped_column(ForeignKey("device.id", ondelete="CASCADE"), index=True)
  wifi_network_id: Mapped[UUID] = mapped_column(
    ForeignKey("wifi_network.id", ondelete="CASCADE"), index=True
  )
