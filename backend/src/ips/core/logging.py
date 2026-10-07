import logging.config

import structlog
from structlog.types import EventDict, Processor, WrappedLogger

from ips.core.config import Settings


def drop_color_message(_: WrappedLogger, __: str, event_dict: EventDict) -> EventDict:
  event_dict.pop("color_message", None)
  return event_dict


def configure_logging(settings: Settings) -> None:
  """Send structlog and plain stdlib logging (uvicorn, SQLAlchemy, Alembic) to one handler.

  Two kinds of log calls end up in the same `ProcessorFormatter`:
  - `structlog.get_logger()` calls run the processors from `structlog.configure`, and
    `wrap_for_formatter` hands the result to stdlib logging.
  - Plain `logging` records from libraries never saw those processors, so the formatter runs
    `foreign_pre_chain` on them to add the same fields.
  Both then go through `render_processors`, which turn the event into the final console or
  JSON line.
  """
  shared_processors: list[Processor] = [
    structlog.contextvars.merge_contextvars,
    structlog.stdlib.add_log_level,
    structlog.stdlib.add_logger_name,
    structlog.stdlib.ExtraAdder(),
    drop_color_message,
    structlog.processors.TimeStamper(fmt="iso", utc=True),
  ]

  structlog.configure(
    processors=[
      structlog.stdlib.filter_by_level,
      *shared_processors,
      structlog.stdlib.ProcessorFormatter.wrap_for_formatter,
    ],
    logger_factory=structlog.stdlib.LoggerFactory(),
    wrapper_class=structlog.stdlib.BoundLogger,
    cache_logger_on_first_use=True,
  )

  render_processors: list[Processor] = [structlog.stdlib.ProcessorFormatter.remove_processors_meta]
  if settings.log_format == "json":
    render_processors += [structlog.processors.dict_tracebacks, structlog.processors.JSONRenderer()]
  else:
    render_processors.append(structlog.dev.ConsoleRenderer())

  logging.config.dictConfig(
    {
      "version": 1,
      "disable_existing_loggers": False,
      "formatters": {
        "structlog": {
          "()": structlog.stdlib.ProcessorFormatter,
          "processors": render_processors,
          "foreign_pre_chain": shared_processors,
        },
      },
      "handlers": {
        "stdout": {
          "class": "logging.StreamHandler",
          "formatter": "structlog",
          "stream": "ext://sys.stdout",
        },
      },
      "root": {"handlers": ["stdout"], "level": settings.log_level},
      "loggers": {
        "uvicorn": {"handlers": [], "level": "NOTSET", "propagate": True},
        "uvicorn.error": {"handlers": [], "level": "NOTSET", "propagate": True},
        "uvicorn.access": {"handlers": [], "level": "WARNING", "propagate": False},
        "sqlalchemy.engine": {"level": "WARNING"},
        "asyncpg": {"level": "WARNING"},
      },
    }
  )
