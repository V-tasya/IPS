from sqlalchemy import String
from sqlalchemy.orm import Mapped, mapped_column

from ips.db.base import Base, UuidPk


class Map(Base):
  __tablename__ = "map"

  id: Mapped[UuidPk]
  name: Mapped[str] = mapped_column(String(100))
  width_m: Mapped[float]
  height_m: Mapped[float]
