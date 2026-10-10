from ips.core.discovery import import_domain_modules


def import_models() -> None:
  """Import every `ips.domains.<name>.models` so its tables get registered in `Base.metadata`.

  A model class adds its table to `Base.metadata` only when its module is imported.
  `Database.create_tables` creates the tables from that metadata, and Alembic autogenerate
  compares it with the real database, so an unimported models module means a missing table.
  Both call this first, so a new domain with tables needs no manual registration.

  Domains without a `models.py` (like `health`) are skipped.
  """
  import_domain_modules("models")
