from sqlalchemy import String
from sqlalchemy.dialects.postgresql import MACADDR
from sqlalchemy.orm import Mapped, mapped_column

from ips.db.base import Base, UuidPk


# One row per access point. Several access points can share one SSID.
class WifiNetwork(Base):
  __tablename__ = "wifi_network"

  id: Mapped[UuidPk]
  mac: Mapped[str] = mapped_column(MACADDR, unique=True)
  ssid: Mapped[str | None] = mapped_column(String(32))
