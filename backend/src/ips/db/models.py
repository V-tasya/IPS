from ips.core.discovery import import_domain_modules


def import_models() -> None:
  """Import every `ips.domains.<name>.models` so its tables get registered in `Base.metadata`.

  A model class adds its table to `Base.metadata` only when its module is imported. Alembic
  autogenerate compares that metadata with the real database, so an unimported models module
  means a new table is never noticed and an existing one shows up as `drop_table`. Calling this
  in `env.py` means a new domain with tables needs no manual registration.

  Domains without a `models.py` (like `health`) are skipped.
  """
  import_domain_modules("models")
