from datetime import datetime
from typing import Any

from sqlalchemy import DateTime, MetaData, func
from sqlalchemy.orm import DeclarativeBase, Mapped, declared_attr, mapped_column

# Templates for constraint and index names, so they are never left for Postgres to invent.
NAMING_CONVENTION = {
  "ix": "ix_%(column_0_label)s",
  "uq": "uq_%(table_name)s_%(column_0_name)s",
  "ck": "ck_%(table_name)s_%(constraint_name)s",
  "fk": "fk_%(table_name)s_%(column_0_name)s_%(referred_table_name)s",
  "pk": "pk_%(table_name)s",
}


class Base(DeclarativeBase):
  """Parent class of every ORM model.

  Each subclass gets the `created_at` and `updated_at` columns and registers its table in
  `Base.metadata`, which Alembic reads for autogenerate (see `ips.db.models.import_models`).
  """

  metadata = MetaData(naming_convention=NAMING_CONVENTION)

  @declared_attr.directive
  def __mapper_args__(cls) -> dict[str, Any]:
    return {"eager_defaults": True}

  created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
  updated_at: Mapped[datetime] = mapped_column(
    DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
  )
