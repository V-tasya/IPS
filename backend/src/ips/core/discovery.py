import importlib
import importlib.util
import pkgutil

import ips.domains


def import_domain_modules(name: str) -> None:
  """Import `ips.domains.<domain>.<name>` for every domain that has such a module.

  Some classes register themselves only when their module is imported: SQLAlchemy models add
  their tables to `Base.metadata`, WebSocket messages become subclasses of `ServerMessageBase`.
  Code that needs all of them calls this first, so a new domain needs no manual registration.
  Domains without that module are skipped.
  """
  for module in pkgutil.iter_modules(ips.domains.__path__):
    if not module.ispkg:
      continue
    qualified_name = f"{ips.domains.__name__}.{module.name}.{name}"
    if importlib.util.find_spec(qualified_name) is not None:
      importlib.import_module(qualified_name)
