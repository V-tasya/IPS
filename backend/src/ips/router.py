import json

from fastapi import APIRouter

from ips.domains.devices.router import router as devices_router
from ips.domains.health.router import router as health_router
from ips.domains.maps.router import router as maps_router
from ips.domains.mqtt_client.mqtt_listener import mqtt
from ips.domains.positioning.router import router as positioning_router
from ips.domains.telemetry.router import router as telemetry_router
from ips.domains.wifi_networks.router import router as wifi_networks_router
from ips.errors.schemas import ErrorResponse
from ips.realtime.ws.router import router as ws_router

router = APIRouter(
  prefix="/api",
  responses={"default": {"model": ErrorResponse, "description": "Error"}},
)
router.include_router(health_router)
router.include_router(maps_router)
router.include_router(devices_router)
router.include_router(telemetry_router)
router.include_router(positioning_router)
router.include_router(wifi_networks_router)
router.include_router(ws_router)


@router.get("/test-mqtt")
async def test_mqtt():
  try:
    payload = json.dumps(
      {"mac": "1234567890AB", "ts": 1710000000, "type": "tag", "st": "active", "bat": 95}
    )
    mqtt.publish("ips/coordinates/test", payload)
    return {"status": "success", "message": "Published valid JSON to MQTT"}
  except Exception as e:
    return {"status": "error", "detail": str(e)}
