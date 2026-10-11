import json

from fastapi import APIRouter

from ips.domains.health.router import router as health_router
from ips.domains.mqtt_client.mqtt_listener import mqtt
from ips.errors.schemas import ErrorResponse
from ips.realtime.ws.router import router as ws_router

router = APIRouter(
  prefix="/api",
  responses={"default": {"model": ErrorResponse, "description": "Error"}},
)
router.include_router(health_router)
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
