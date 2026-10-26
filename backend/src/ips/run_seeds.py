import asyncio

from ips.core.config import get_settings
from ips.db.database import Database
from ips.db.seeds import run_seeds


async def main() -> None:
  database = Database(get_settings().database_url)
  try:
    await database.connect()
    await database.create_tables()
    async with database.session() as session, session.begin():
      await run_seeds(session)
  finally:
    await database.dispose()


def run() -> None:
  asyncio.run(main())


if __name__ == "__main__":
  run()
