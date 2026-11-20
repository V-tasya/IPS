from collections.abc import AsyncIterator
from contextlib import asynccontextmanager
from typing import TypedDict

import structlog
import uvicorn
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.gzip import GZipMiddleware

from ips.core.config import APP_VERSION, Settings, get_settings
from ips.core.logging import configure_logging
from ips.core.middleware import REQUEST_ID_HEADER, RequestContextMiddleware
from ips.db.database import Database
from ips.errors.handlers import register_exception_handlers
from ips.openapi import export_openapi, generate_operation_id
from ips.realtime.mqtt.client import MqttClient
from ips.realtime.mqtt.listener import MqttListener
from ips.realtime.mqtt.publisher import MqttPublisher
from ips.realtime.ws.hub import WebSocketHub
from ips.router import router

# Probes hit these every few seconds, so their request log line is DEBUG instead of INFO.
QUIET_PATH_PREFIXES = ("/api/health",)

log = structlog.get_logger(__name__)


# What the lifespan yields. Starlette copies it into the state of every request and WebSocket.
class AppState(TypedDict):
  database: Database
  mqtt: MqttClient
  mqtt_publisher: MqttPublisher
  websocket_hub: WebSocketHub


@asynccontextmanager
async def lifespan(app: FastAPI) -> AsyncIterator[AppState]:
  settings: Settings = app.state.settings
  if settings.export_openapi:
    export_openapi(app)

  database = Database(settings.database_url)
  websocket_hub = WebSocketHub()

  mqtt_client = MqttClient()
  mqtt_publisher = MqttPublisher(mqtt_client)
  mqtt_listener = MqttListener(database=database, hub=websocket_hub, publisher=mqtt_publisher)

  try:
    # Raises when the database is unreachable, so the app does not start half-working.
    await database.connect()
    await database.create_tables()
    mqtt_client.fast_mqtt.on_message()(mqtt_listener.on_message)
    await mqtt_client.connect()

    log.info("app_started", version=APP_VERSION)
    yield {
      "database": database,
      "websocket_hub": websocket_hub,
      "mqtt": mqtt_client,
      "mqtt_publisher": mqtt_publisher,
    }
  finally:
    try:
      await mqtt_client.disconnect()
    except Exception as e:
      log.warning("mqtt_disconnect_error", error=str(e))
    await database.dispose()
  log.info("app_stopped")


# A factory instead of a module-level `app`: importing ips.main has no side effects.
# uvicorn calls it because of factory=True / --factory.
def create_app(settings: Settings | None = None) -> FastAPI:
  settings = settings or get_settings()
  configure_logging(settings)

  app = FastAPI(
    title="IPS",
    version=APP_VERSION,
    lifespan=lifespan,
    generate_unique_id_function=generate_operation_id,
  )
  app.state.settings = settings
  app.add_middleware(RequestContextMiddleware, quiet_path_prefixes=QUIET_PATH_PREFIXES)
  app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "HEAD", "OPTIONS"],
    allow_headers=["*"],
    expose_headers=[REQUEST_ID_HEADER],
  )
  app.add_middleware(GZipMiddleware, minimum_size=1000)
  register_exception_handlers(app)
  app.include_router(router)
  return app


def run() -> None:
  configure_logging(get_settings())
  uvicorn.run(
    "ips.main:create_app",
    factory=True,
    host="0.0.0.0",
    port=8000,
    reload=True,
    log_config=None,
    access_log=False,
  )


def export_spec() -> None:
  export_openapi(create_app())
