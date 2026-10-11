import asyncio
import socket
import time
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

import structlog
from sqlalchemy import URL, text
from sqlalchemy.exc import InterfaceError, OperationalError
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine

from ips.db.base import Base
from ips.db.models import import_models
from ips.errors.exceptions import ServiceUnavailableError

CONNECT_TIMEOUT_SECONDS = 5
PING_TIMEOUT_SECONDS = 3
CONNECTION_ERRORS = (
  OperationalError,
  InterfaceError,
  ConnectionError,
  TimeoutError,
  socket.gaierror,
)

log = structlog.get_logger(__name__)


class DatabaseUnavailableError(ServiceUnavailableError):
  """Converts any technical error into a clear 503 status message for the client,
  whilst carefully recording the actual cause in the system log
  """

  def __init__(self, cause: BaseException) -> None:
    super().__init__("Database is unavailable", reason=type(cause).__name__, error=str(cause))


class Database:
  """Connection pool and session factory, one instance per process.
  The lifespan creates it and HTTP code gets it through `DatabaseDep`. Code outside HTTP (for
  example an MQTT consumer) uses the same `session()`.
  """

  def __init__(self, url: URL) -> None:
    self.url = url
    self._engine = create_async_engine(
      url,
      pool_pre_ping=True,
      connect_args={
        "timeout": CONNECT_TIMEOUT_SECONDS,
        "server_settings": {"application_name": "ips-api"},
      },
    )
    self._sessionmaker = async_sessionmaker(self._engine, expire_on_commit=False)

  async def connect(self) -> None:
    target = {"host": self.url.host, "port": self.url.port, "database": self.url.database}
    try:
      await self.ping()
    except DatabaseUnavailableError as exc:
      log.error("database_unavailable", **target, context=exc.context)
      raise
    log.info("database_connected", **target)

  async def ping(self) -> float:
    started_at = time.perf_counter()
    try:
      async with asyncio.timeout(PING_TIMEOUT_SECONDS), self._engine.connect() as connection:
        await connection.execute(text("SELECT 1"))
    except CONNECTION_ERRORS as exc:
      raise DatabaseUnavailableError(exc) from exc
    return (time.perf_counter() - started_at) * 1000

  # Early development, so no migrations yet. create_all adds missing tables and enum types but
  # never changes existing ones: after a model change, wipe the database (docker compose down -v).
  async def create_tables(self) -> None:
    import_models()
    async with self._engine.begin() as connection:
      await connection.run_sync(Base.metadata.create_all)

  async def dispose(self) -> None:
    await self._engine.dispose()

  @asynccontextmanager
  async def session(self) -> AsyncIterator[AsyncSession]:
    async with self._sessionmaker() as session:
      try:
        yield session
      except CONNECTION_ERRORS as exc:
        raise DatabaseUnavailableError(exc) from exc
