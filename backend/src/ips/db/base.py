from collections.abc import Mapping
from datetime import datetime
from enum import StrEnum
from typing import Annotated, Any, ClassVar
from uuid import UUID

from sqlalchemy import DateTime, Enum, MetaData, func
from sqlalchemy.orm import DeclarativeBase, Mapped, declared_attr, mapped_column

# Templates for constraint and index names
NAMING_CONVENTION = {
  "ix": "ix_%(column_0_label)s",
  "uq": "uq_%(table_name)s_%(column_0_name)s",
  "ck": "ck_%(table_name)s_%(constraint_name)s",
  "fk": "fk_%(table_name)s_%(column_0_name)s_%(referred_table_name)s",
  "pk": "pk_%(table_name)s",
}

# A primary key based on the modern UUID v7 standard
UuidPk = Annotated[UUID, mapped_column(primary_key=True, server_default=func.uuidv7())]


def pg_enum(enum: type[StrEnum], name: str) -> Enum:
  """Postgres enum type `name` that stores the values ("tag"), not the member names ("TAG")."""
  return Enum(enum, name=name, values_callable=lambda members: [member.value for member in members])


class Base(DeclarativeBase):
  """Parent class of every ORM model.
  Each subclass gets the `created_at` and `updated_at` columns and registers its table in
  `Base.metadata`, which `Database.create_tables` reads (see `ips.db.models.import_models`).
  """

  # Every `Mapped[datetime]` is a `timestamptz`
  metadata = MetaData(naming_convention=NAMING_CONVENTION)
  type_annotation_map: ClassVar[Mapping[Any, Any]] = {datetime: DateTime(timezone=True)}

  @declared_attr.directive
  def __mapper_args__(cls) -> dict[str, Any]:
    return {"eager_defaults": True}

  created_at: Mapped[datetime] = mapped_column(server_default=func.now())
  updated_at: Mapped[datetime] = mapped_column(server_default=func.now(), onupdate=func.now())
