import math
from collections.abc import Iterable
from datetime import UTC, datetime
from statistics import median
from uuid import UUID

import structlog
from sqlalchemy.ext.asyncio import AsyncSession

from ips.domains.devices.models import DeviceType
from ips.domains.devices.repository import DeviceRepository
from ips.domains.maps.errors import MapNotFoundError, PositioningConfigNotFoundError
from ips.domains.maps.repository import MapRepository, PositioningConfigRepository
from ips.domains.positioning.kalman import (
  DEFAULT_KALMAN_Q,
  DEFAULT_KALMAN_R,
  KalmanFilterRegistry,
)
from ips.domains.positioning.messages import (
  MapWifiScanMessage,
  UwbMessage,
  map_wifi_scans_topic,
  uwb_topic,
)
from ips.domains.positioning.models import TagPosition, UwbMeasurement
from ips.domains.positioning.repository import PositioningRepository
from ips.domains.positioning.schemas import (
  AnchorRangingResponse,
  ScanMeasurementItem,
  TagPositionResponse,
  UwbMeasurementCreate,
  UwbMeasurementResponse,
  UwbRanging,
  WifiReadingResponse,
  WifiScanDelete,
  WifiScanResponse,
)
from ips.domains.positioning.trilateration import (
  MapBounds,
  Position2D,
  RangeMeasurement,
  horizontal_distance,
  ranging_weight,
  trilaterate,
)
from ips.domains.telemetry.errors import TelemetryMessageNotFoundError
from ips.domains.telemetry.models import TelemetryMessage, TelemetryMessageType
from ips.domains.telemetry.repository import TelemetryRepository
from ips.domains.wifi_networks.repository import WifiNetworkRepository
from ips.domains.wifi_networks.schemas import WifiMeasurementCreate, WifiNetworkCreate
from ips.domains.wifi_networks.service import WifiNetworkService
from ips.realtime.ws.hub import WebSocketHub

log = structlog.get_logger(__name__)


def median_wifi_readings(measurements: Iterable[tuple[UUID, float]]) -> list[WifiReadingResponse]:
  readings_by_network: dict[UUID, list[float]] = {}
  for network_id, rssi_dbm in measurements:
    readings_by_network.setdefault(network_id, []).append(rssi_dbm)
  return [
    WifiReadingResponse(wifi_network_id=network_id, rssi_dbm=median(values))
    for network_id, values in readings_by_network.items()
  ]


def anchor_rangings(
  measurements: Iterable[UwbMeasurement | UwbMeasurementResponse], measured_at: datetime
) -> list[AnchorRangingResponse]:
  return [
    AnchorRangingResponse.model_validate(measurement)
    for measurement in measurements
    if measurement.measured_at == measured_at
  ]


# Expects `telemetry_message.uwb_measurements` to be loaded.
def tag_position_response(position: TagPosition) -> TagPositionResponse:
  response = TagPositionResponse.model_validate(position)
  response.anchors = anchor_rangings(
    position.telemetry_message.uwb_measurements, position.measured_at
  )
  return response


DEFAULT_NLOS_THRESHOLD_DB = 6.0
DEFAULT_NLOS_WEIGHT = 0.3


def positive_positioning_parameter(
  parameters: dict[str, object],
  name: str,
  default: float,
  allow_zero: bool = True,
) -> float:
  value = parameters.get(name)
  if isinstance(value, bool) or not isinstance(value, (int, float)):
    return default
  number = float(value)
  valid = math.isfinite(number) and (number >= 0 if allow_zero else number > 0)
  return number if valid else default


class PositioningService:
  kalman_filters = KalmanFilterRegistry()

  # Without a hub it publishes nothing.
  def __init__(self, session: AsyncSession, hub: WebSocketHub | None = None) -> None:
    self.session = session
    self.hub = hub
    self.positions = PositioningRepository(session)
    self.maps = MapRepository(session)
    self.configs = PositioningConfigRepository(session)
    self.devices = DeviceRepository(session)
    self.networks = WifiNetworkRepository(session)
    self.telemetry = TelemetryRepository(session)
    self.wifi_service = WifiNetworkService(session)

  async def get_latest_tag_positions(self, map_id: UUID) -> list[TagPositionResponse]:
    if await self.maps.get(map_id) is None:
      raise MapNotFoundError(map_id)
    positions = await self.positions.get_latest_for_map(map_id)
    return [tag_position_response(position) for position in positions]

  async def get_tag_positions_history(
    self,
    map_id: UUID,
    device_id: UUID | None,
    limit: int,
    since: datetime | None,
    before: datetime | None,
  ) -> list[TagPositionResponse]:
    if await self.maps.get(map_id) is None:
      raise MapNotFoundError(map_id)
    positions = await self.positions.get_tag_positions_history(
      map_id, device_id, limit, since, before
    )
    return [tag_position_response(position) for position in positions]

  async def get_wifi_scans(
    self, map_id: UUID, limit: int, since: datetime | None, before: datetime | None
  ) -> list[WifiScanResponse]:
    if await self.maps.get(map_id) is None:
      raise MapNotFoundError(map_id)
    positions = await self.positions.get_wifi_scans(map_id, limit, since, before)
    return [
      WifiScanResponse(
        id=position.telemetry_message_id,
        device_id=position.device_id,
        measured_at=position.measured_at,
        x_m=position.x_m,
        y_m=position.y_m,
        readings=median_wifi_readings(
          (measurement.wifi_network_id, measurement.rssi_dbm)
          for measurement in position.telemetry_message.wifi_measurements
        ),
      )
      for position in positions
    ]

  async def delete_wifi_scans(self, map_id: UUID, data: WifiScanDelete) -> None:
    if await self.maps.get(map_id) is None:
      raise MapNotFoundError(map_id)
    await self.positions.delete_wifi_scans(map_id, data.ids)
    await self.session.commit()

  async def record_tag_position(
    self,
    telemetry_message_id: UUID,
    map_id: UUID,
    positioning_config_id: UUID | None,
    measured_at: datetime,
    x_m: float,
    y_m: float,
  ) -> TagPositionResponse:
    if await self.maps.get(map_id) is None:
      raise MapNotFoundError(map_id)
    if positioning_config_id is not None:
      config = await self.configs.get(positioning_config_id)
      if config is None or config.map_id != map_id:
        raise PositioningConfigNotFoundError(map_id, positioning_config_id)
    telemetry_message = await self.telemetry.get(telemetry_message_id)
    if telemetry_message is None:
      raise TelemetryMessageNotFoundError(telemetry_message_id)

    position = TagPosition(
      telemetry_message=telemetry_message,
      device_id=telemetry_message.device_id,
      map_id=map_id,
      positioning_config_id=positioning_config_id,
      measured_at=measured_at,
      x_m=x_m,
      y_m=y_m,
    )
    await self.positions.add_tag_position(position)
    await self.session.commit()

    response = TagPositionResponse.model_validate(position)
    self._publish_position(response)
    return response

  def _publish_position(
    self,
    position: TagPositionResponse,
  ) -> None:
    if self.hub is not None:
      self.hub.publish(uwb_topic(position.map_id), UwbMessage(position=position))

  def _publish_wifi_scan(
    self, position: TagPositionResponse, readings: list[WifiReadingResponse]
  ) -> None:
    if self.hub is None:
      return
    scan = WifiScanResponse(
      id=position.telemetry_message_id,
      device_id=position.device_id,
      measured_at=position.measured_at,
      x_m=position.x_m,
      y_m=position.y_m,
      readings=readings,
    )
    self.hub.publish(map_wifi_scans_topic(position.map_id), MapWifiScanMessage(scan=scan))

  async def create_uwb_scan_telemetry(self, data: UwbMeasurementCreate) -> UwbMeasurementResponse:

    base_ts = data.measured_at

    uwb_measurement = UwbMeasurement(
      telemetry_message_id=data.telemetry_message_id,
      anchor_device_id=data.anchor_device_id,
      distance_m=data.distance_m,
      measured_at=base_ts,
      rssi_dbm=data.rssi_dbm,
      fpp_dbm=data.fpp_dbm,
    )
    await self.positions.add(uwb_measurement)

    return UwbMeasurementResponse.model_validate(uwb_measurement)

  async def record_uwb_ranging(
    self, mac: str, reported_at: datetime, measurements: list[UwbRanging]
  ) -> None:
    await self._record_uwb_message(
      mac=mac,
      reported_at=reported_at,
      measurements=measurements,
      message_type=TelemetryMessageType.UWB,
      publish_positions=False,
    )

  async def record_uwb_scans(
    self,
    mac: str,
    base_ts: datetime,
    uwb_measurements: list[UwbRanging],
    scan_measurements: list[ScanMeasurementItem],
  ) -> None:
    await self._record_uwb_message(
      mac=mac,
      reported_at=base_ts,
      measurements=uwb_measurements,
      message_type=TelemetryMessageType.UWB_WIFI,
      scan_measurements=scan_measurements,
      publish_positions=False,
    )

  async def record_uwb_realtime(
    self, mac: str, reported_at: datetime, measurements: list[UwbRanging]
  ) -> None:
    await self._record_uwb_message(
      mac=mac,
      reported_at=reported_at,
      measurements=measurements,
      message_type=TelemetryMessageType.UWB,
      publish_positions=True,
    )

  async def _record_uwb_message(
    self,
    mac: str,
    reported_at: datetime,
    measurements: list[UwbRanging],
    message_type: TelemetryMessageType,
    scan_measurements: list[ScanMeasurementItem] | None = None,
    publish_positions: bool = False,
  ) -> None:
    device = await self.devices.find_by_mac(mac)
    if device is None:
      log.debug("device_not_found_for_telemetry", mac=mac)
      return

    message = TelemetryMessage(
      device_id=device.id,
      type=message_type,
      reported_at=reported_at,
    )
    await self.telemetry.add(message)
    await self.session.flush()

    anchor_positions_by_map: dict[UUID, dict[str, Position2D]] = {}
    saved_by_map: dict[UUID, list[UwbMeasurementResponse]] = {}
    anchor_heights_by_map: dict[UUID, dict[str, float]] = {}
    for measurement in measurements:
      anchor_device = await self.devices.find_by_mac(measurement.anchor_mac)
      if anchor_device is None:
        log.debug("anchor_device_not_found", anchor_mac=measurement.anchor_mac)
        continue

      uwb_data = UwbMeasurementCreate(
        telemetry_message_id=message.id,
        anchor_device_id=anchor_device.id,
        measured_at=measurement.measured_at,
        distance_m=measurement.distance_m,
        rssi_dbm=measurement.rssi_dbm,
        fpp_dbm=measurement.fpp_dbm,
      )
      saved = await self.create_uwb_scan_telemetry(data=uwb_data)

      placement = anchor_device.pinned_placement
      if anchor_device.type == DeviceType.ANCHOR and placement is not None:
        anchor_positions_by_map.setdefault(placement.map_id, {})[measurement.anchor_mac] = (
          Position2D(x_m=placement.x_m, y_m=placement.y_m)
        )
        saved_by_map.setdefault(placement.map_id, []).append(saved)
        anchor_heights_by_map.setdefault(placement.map_id, {})[measurement.anchor_mac] = (
          placement.z_m
        )
      elif anchor_device.type != DeviceType.ANCHOR:
        log.debug("uwb_device_is_not_anchor", anchor_mac=measurement.anchor_mac)
      else:
        log.debug("anchor_placement_not_found", anchor_mac=measurement.anchor_mac)

    wifi_readings: list[tuple[UUID, float]] = []
    if scan_measurements is not None:
      for item in scan_measurements:
        if item.scan_type.lower() != "wifi":
          continue
        measured_at = datetime.fromtimestamp(
          (int(reported_at.timestamp() * 1000) + item.dt) / 1000, tz=UTC
        )
        scan_data = WifiNetworkCreate(
          mac=item.net_mac,
          ssid=item.ssid,
          channel=item.channel,
          measurements=[
            WifiMeasurementCreate(
              measured_at=measured_at,
              rssi_dbm=item.rssi_dbm,
            )
          ],
        )
        network_id = await self.wifi_service.create_wifi_scan(
          device_id=device.id, data=scan_data, telemetry_message_id=message.id
        )
        wifi_readings.append((network_id, item.rssi_dbm))

    if len(anchor_positions_by_map) > 1:
      map_id = measured_map(anchor_positions_by_map, device.pinned_map_id)
      log.info(
        "uwb_anchors_on_several_maps", mac=mac, map_ids=list(anchor_positions_by_map), map_id=map_id
      )
      anchor_positions_by_map = {map_id: anchor_positions_by_map[map_id]}

    positions = await self._save_trilaterated_positions(
      message=message,
      tag_device_id=device.id,
      tag_height_m=device.height_m,
      measurements=measurements,
      anchor_positions_by_map=anchor_positions_by_map,
      saved_by_map=saved_by_map,
      anchor_heights_by_map=anchor_heights_by_map,
    )
    # Without a position the scan still belongs to the map the tag is pinned to.
    if not positions:
      message.map_id = device.pinned_map_id
    await self.session.commit()

    if publish_positions:
      for position in positions:
        self._publish_position(position)
    if wifi_readings:
      readings = median_wifi_readings(wifi_readings)
      for position in positions:
        self._publish_wifi_scan(position, readings)

  async def _save_trilaterated_positions(
    self,
    message: TelemetryMessage,
    tag_device_id: UUID,
    measurements: list[UwbRanging],
    anchor_positions_by_map: dict[UUID, dict[str, Position2D]],
    saved_by_map: dict[UUID, list[UwbMeasurementResponse]] | None = None,
    anchor_heights_by_map: dict[UUID, dict[str, float]] | None = None,
    tag_height_m: float = 0.0,
  ) -> list[TagPositionResponse]:
    if not measurements:
      log.debug("trilateration_no_uwb_measurements", device_id=str(tag_device_id))
      return []

    latest_measured_at = max(measurement.measured_at for measurement in measurements)
    latest_measurements = [
      measurement for measurement in measurements if measurement.measured_at == latest_measured_at
    ]
    positions: list[TagPositionResponse] = []

    for map_id, anchor_positions in anchor_positions_by_map.items():
      map_ = await self.maps.get(map_id)
      if map_ is None:
        log.debug("trilateration_map_not_found", map_id=str(map_id))
        continue

      if (
        map_.meters_per_pixel is None
        or not math.isfinite(map_.meters_per_pixel)
        or map_.meters_per_pixel <= 0
      ):
        log.debug("trilateration_map_scale_missing", map_id=str(map_id))
        continue

      bounds = MapBounds(
        width_m=map_.image_width_px * map_.meters_per_pixel,
        height_m=map_.image_height_px * map_.meters_per_pixel,
      )
      configs = await self.configs.list_for_map(map_id)
      config = configs[0] if configs else None
      parameters = config.parameters if config is not None else {}
      kalman_q = positive_positioning_parameter(
        parameters,
        "kalman_q",
        DEFAULT_KALMAN_Q,
      )
      # R = 0 can make the Kalman gain's matrix singular.
      kalman_r = positive_positioning_parameter(
        parameters,
        "kalman_r",
        DEFAULT_KALMAN_R,
        allow_zero=False,
      )
      reset_after_seconds = positive_positioning_parameter(
        parameters,
        "kalman_reset_seconds",
        5.0,
      )
      max_residual_m = positive_positioning_parameter(
        parameters,
        "max_trilateration_residual_m",
        2.0,
      )
      nlos_threshold_db = positive_positioning_parameter(
        parameters, "nlos_threshold_db", DEFAULT_NLOS_THRESHOLD_DB
      )
      nlos_weight = min(
        positive_positioning_parameter(
          parameters, "nlos_weight", DEFAULT_NLOS_WEIGHT, allow_zero=False
        ),
        1.0,
      )
      anchor_heights = (anchor_heights_by_map or {}).get(map_id, {})
      map_measurements: list[RangeMeasurement] = []
      for measurement in latest_measurements:
        if not (
          measurement.anchor_mac in anchor_positions
          and math.isfinite(measurement.distance_m)
          and measurement.distance_m >= 0
          and measurement.distance_m <= math.hypot(bounds.width_m, bounds.height_m) * 1.25
        ):
          continue

        height_difference_m = (
          anchor_heights.get(measurement.anchor_mac, tag_height_m) - tag_height_m
        )
        distance_2d_m = horizontal_distance(measurement.distance_m, height_difference_m)
        if distance_2d_m is None:
          log.debug(
            "trilateration_distance_below_vertical_separation",
            anchor_mac=measurement.anchor_mac,
            distance_m=measurement.distance_m,
            height_difference_m=abs(height_difference_m),
          )
          continue

        map_measurements.append(
          RangeMeasurement(
            anchor_mac=measurement.anchor_mac,
            distance_m=distance_2d_m,
            weight=ranging_weight(
              measurement.rssi_dbm, measurement.fpp_dbm, nlos_threshold_db, nlos_weight
            ),
          )
        )

      position = trilaterate(
        anchor_positions,
        map_measurements,
        bounds,
        max_residual_m=max_residual_m,
      )
      if position is None:
        continue

      position = self.kalman_filters.update(
        tag_device_id=tag_device_id,
        map_id=map_id,
        position=position,
        measured_at=latest_measured_at,
        bounds=bounds,
        process_noise=kalman_q,
        measurement_noise=kalman_r,
        reset_after_seconds=reset_after_seconds,
        positioning_config_id=config.id if config is not None else None,
      )

      tag_position = TagPosition(
        telemetry_message_id=message.id,
        device_id=tag_device_id,
        map_id=map_id,
        positioning_config_id=config.id if config is not None else None,
        measured_at=latest_measured_at,
        x_m=position.x_m,
        y_m=position.y_m,
      )
      await self.positions.add_tag_position(tag_position)
      response = TagPositionResponse.model_validate(tag_position)
      response.anchors = anchor_rangings((saved_by_map or {}).get(map_id, []), latest_measured_at)
      positions.append(response)

    return positions


def measured_map(
  anchor_positions_by_map: dict[UUID, dict[str, Position2D]], tag_map_id: UUID | None
) -> UUID:
  """The map of a measurement whose anchors are pinned to several maps.

  The tag's own map wins when its anchors are there, otherwise the map with the most anchors.
  """
  if tag_map_id is not None and tag_map_id in anchor_positions_by_map:
    return tag_map_id
  return max(anchor_positions_by_map, key=lambda map_id: len(anchor_positions_by_map[map_id]))
