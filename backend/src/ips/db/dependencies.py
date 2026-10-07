from collections.abc import AsyncIterator
from typing import Annotated

from fastapi import Depends, Request
from sqlalchemy.ext.asyncio import AsyncSession

from ips.db.database import Database


def get_database(request: Request) -> Database:
  # The lifespan yields {"database": ...}. Starlette copies that state into request.state
  return request.state.database


DatabaseDep = Annotated[Database, Depends(get_database)]


async def get_session(database: DatabaseDep) -> AsyncIterator[AsyncSession]:
  async with database.session() as session:
    yield session


SessionDep = Annotated[AsyncSession, Depends(get_session, scope="function")]
