from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Query, status
from pydantic import AwareDatetime

from ips.domains.devices.dependencies import DeviceServiceDep
from ips.domains.devices.models import DeviceType
from ips.domains.devices.schemas import (
  AnchorPlacementResponse,
  AnchorPlacementUpsert,
  DevicePin,
  DeviceResponse,
  TagHeightUpdate,
)
from ips.domains.telemetry.dependencies import TelemetryServiceDep
from ips.domains.telemetry.models import TelemetryMessageType
from ips.domains.telemetry.schemas import TelemetryMessageResponse
from ips.domains.wifi_networks.dependencies import WifiScanServiceDep
from ips.domains.wifi_networks.schemas import ScanConfigUpdate, WifiNetworkResponse

router = APIRouter(prefix="/devices", tags=["devices"])


@router.get("")
async def list_devices(
  service: DeviceServiceDep,
  device_type: Annotated[DeviceType | None, Query(alias="type")] = None,
  map_id: Annotated[UUID | None, Query(description="Only devices pinned to this map")] = None,
) -> list[DeviceResponse]:
  return await service.list_devices(device_type, map_id)


@router.get("/{device_id}")
async def get_device(device_id: UUID, service: DeviceServiceDep) -> DeviceResponse:
  return await service.get_device(device_id)


@router.delete("/{device_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_device(device_id: UUID, service: DeviceServiceDep) -> None:
  """Delete a device with its telemetry, positions, placements and Wi-Fi readings.

  A device that is still on is created again by its next message.
  """
  await service.delete_device(device_id)


@router.put("/{device_id}/height")
async def set_tag_height(
  device_id: UUID, data: TagHeightUpdate, service: DeviceServiceDep
) -> DeviceResponse:
  """Set how high a tag is carried above the floor. Its next positions use it."""
  return await service.set_tag_height(device_id, data)


@router.put("/{device_id}/placements/{map_id}")
async def set_device_placement(
  device_id: UUID, map_id: UUID, data: AnchorPlacementUpsert, service: DeviceServiceDep
) -> AnchorPlacementResponse:
  """Place an anchor on a map and pin it there."""
  return await service.set_placement(device_id, map_id, data)


@router.delete("/{device_id}/placements/{map_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_device_placement(device_id: UUID, map_id: UUID, service: DeviceServiceDep) -> None:
  """Forget where an anchor stood on a map. Unpins it when it was pinned there."""
  await service.delete_placement(device_id, map_id)


@router.put("/{device_id}/pin")
async def pin_device(device_id: UUID, data: DevicePin, service: DeviceServiceDep) -> DeviceResponse:
  """Pin a device to a map. An anchor goes back to the position it remembers there."""
  return await service.pin(device_id, data)


@router.delete("/{device_id}/pin")
async def unpin_device(device_id: UUID, service: DeviceServiceDep) -> DeviceResponse:
  """Unpin a device. An anchor also loses its position on the map it was pinned to."""
  return await service.unpin(device_id)


@router.get("/{device_id}/telemetry")
async def list_device_telemetry(
  device_id: UUID,
  service: TelemetryServiceDep,
  type: Annotated[
    TelemetryMessageType | None, Query(description="Filter by telemetry message type")
  ] = None,
  limit: Annotated[int, Query(ge=1, le=500)] = 50,
  before: Annotated[
    AwareDatetime | None,
    Query(description="Only messages reported before this time, for the next page"),
  ] = None,
) -> list[TelemetryMessageResponse]:
  return await service.list_telemetry(device_id, limit, before, type)


@router.post("/{device_id}/scan", status_code=status.HTTP_202_ACCEPTED)
async def request_wifi_scan(device_id: UUID, service: WifiScanServiceDep) -> None:
  """Ask a tag to scan the Wi-Fi networks around it.

  The tag answers over MQTT. The result arrives as a `wifi_scan` event on the `wifi_scans`
  WebSocket topic and is saved like any other scan. 503 when the MQTT broker is unavailable.
  """
  await service.request_scan(device_id)


@router.get("/{device_id}/scan-config")
async def get_scan_config(
  device_id: UUID, service: WifiScanServiceDep
) -> list[WifiNetworkResponse]:
  """The networks a tag scans. An empty list means it scans every network."""
  return await service.get_scan_config(device_id)


@router.put("/{device_id}/scan-config")
async def set_scan_config(
  device_id: UUID, data: ScanConfigUpdate, service: WifiScanServiceDep
) -> list[WifiNetworkResponse]:
  """Choose the networks a tag scans and send the choice to it over MQTT.

  An empty list removes the filter. 503 when the MQTT broker is unavailable, and then nothing
  is saved.
  """
  return await service.set_scan_config(device_id, data.wifi_network_ids)
