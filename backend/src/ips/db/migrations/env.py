import asyncio

from alembic import context
from sqlalchemy import Connection, pool
from sqlalchemy.ext.asyncio import create_async_engine

from ips.core.config import get_settings
from ips.core.logging import configure_logging
from ips.db.base import Base
from ips.db.models import import_models

# Alembic executes this file for every command. Settings, log format and models come from the
# app, so migrations hit the same database and log the same way as the API.
settings = get_settings()
configure_logging(settings)
import_models()

target_metadata = Base.metadata


# Offline mode (`alembic upgrade head --sql`) prints the SQL instead of connecting.
def run_migrations_offline() -> None:
  context.configure(
    url=settings.database_url.render_as_string(hide_password=False),
    target_metadata=target_metadata,
    literal_binds=True,
    dialect_opts={"paramstyle": "named"},
  )

  with context.begin_transaction():
    context.run_migrations()


def run_migrations(connection: Connection) -> None:
  context.configure(connection=connection, target_metadata=target_metadata)

  with context.begin_transaction():
    context.run_migrations()


# Alembic's migration API is synchronous. run_sync calls run_migrations with a sync Connection.
async def run_migrations_online() -> None:
  engine = create_async_engine(settings.database_url, poolclass=pool.NullPool)
  try:
    async with engine.connect() as connection:
      await connection.run_sync(run_migrations)
  finally:
    await engine.dispose()


if context.is_offline_mode():
  run_migrations_offline()
else:
  asyncio.run(run_migrations_online())
