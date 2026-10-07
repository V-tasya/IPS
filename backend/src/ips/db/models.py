import importlib
import importlib.util
import pkgutil

import ips.domains


def import_models() -> None:
  """Import every `ips.domains.<name>.models` so its tables get registered in `Base.metadata`.

  A model class adds its table to `Base.metadata` only when its module is imported. Alembic
  autogenerate compares that metadata with the real database, so an unimported models module
  means a new table is never noticed and an existing one shows up as `drop_table`. Calling this
  in `env.py` means a new domain with tables needs no manual registration.

  Domains without a `models.py` (like `health`) are skipped.
  """
  for module in pkgutil.iter_modules(ips.domains.__path__):
    if not module.ispkg:
      continue
    name = f"{ips.domains.__name__}.{module.name}.models"
    if importlib.util.find_spec(name) is not None:
      importlib.import_module(name)
