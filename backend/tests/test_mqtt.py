import json
from contextlib import asynccontextmanager
from datetime import UTC, datetime
from unittest.mock import AsyncMock, MagicMock
from uuid import uuid4

import pytest
import pytest_asyncio
from sqlalchemy import event, select
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine
from sqlalchemy.ext.compiler import compiles
from sqlalchemy.orm import selectinload

from ips.db.base import Base
from ips.db.database import Database
from ips.domains.devices.models import Device, DeviceType
from ips.domains.devices.service import DeviceService
from ips.domains.telemetry.models import DeviceStatus, TelemetryMessage, TelemetryMessageType
from ips.domains.wifi_networks.schemas import WifiNetworkResponse
from ips.errors.exceptions import ServiceUnavailableError
from ips.realtime.mqtt.client import MqttClient
from ips.realtime.mqtt.listener import MqttListener
from ips.realtime.mqtt.publisher import MqttPublisher
from ips.realtime.mqtt.topics import scan_command_topic, scan_config_topic, to_wire_mac

try:
  mac_column_type = Device.mac.property.columns[0].type.__class__

  @compiles(mac_column_type, "sqlite")
  def compile_mac_sqlite(element, compiler, **kw):
    return "VARCHAR(17)"
except Exception:
  pass

TEST_DATABASE_URL = "sqlite+aiosqlite:///:memory:"
engine = create_async_engine(TEST_DATABASE_URL, echo=False, future=True)


@event.listens_for(engine.sync_engine, "connect")
def sqlite_add_uuidv7(dbapi_connection, connection_record):
  dbapi_connection.create_function("uuidv7", 0, lambda: str(uuid4()))


@event.listens_for(engine.sync_engine, "connect")
def sqlite_add_functions(dbapi_connection, connection_record):
  dbapi_connection.create_function("uuidv7", 0, lambda: str(uuid4()))
  dbapi_connection.create_function("pg_advisory_xact_lock", 1, lambda _lock_id: None)


async_session_maker = async_sessionmaker(engine, class_=AsyncSession, expire_on_commit=False)


class FakeDatabase(Database):
  def __init__(self, session_factory: async_sessionmaker[AsyncSession]) -> None:
    self._session_factory = session_factory

  @asynccontextmanager
  async def session(self):
    async with self._session_factory() as session:
      try:
        yield session
        await session.commit()
      except Exception:
        await session.rollback()
        raise


@pytest_asyncio.fixture(autouse=True)
async def prepare_database():
  async with engine.begin() as conn:
    await conn.run_sync(Base.metadata.create_all)
  yield
  async with engine.begin() as conn:
    await conn.run_sync(Base.metadata.drop_all)


def _make_listener() -> tuple[MqttListener, MagicMock, MagicMock]:
  fake_hub = MagicMock()
  fake_hub.broadcast = AsyncMock()
  fake_publisher = MagicMock()
  listener = MqttListener(
    database=FakeDatabase(async_session_maker),
    hub=fake_hub,
    publisher=fake_publisher,
  )
  return listener, fake_hub, fake_publisher


@pytest.mark.asyncio
async def test_listener_processes_service_telemetry_from_json():
  wire_mac = to_wire_mac("AA:BB:CC:DD:EE:FF")

  async with async_session_maker() as db_session:
    device = Device(
      id=uuid4(),
      mac=wire_mac,
      name="Sensor-01",
      type=DeviceType.TAG,
      number=1,
    )
    db_session.add(device)
    await db_session.commit()

  listener, _, _ = _make_listener()
  fake_mqtt_client = MagicMock()

  topic = f"ips/v1/device/{wire_mac}/service"
  payload = json.dumps(
    {
      "mac": "AA:BB:CC:DD:EE:FF",
      "type": "tag",
      "ts": 1792242000000,
      "st": "active",
      "bat": 88,
    }
  ).encode("utf-8")

  await listener.on_message(client=fake_mqtt_client, topic=topic, payload=payload, qos=1)

  async with async_session_maker() as db_session:
    query = select(TelemetryMessage).options(selectinload(TelemetryMessage.state))
    messages = (await db_session.scalars(query)).all()

    assert len(messages) == 1
    saved_message = messages[0]
    assert saved_message.device_id == device.id
    assert saved_message.type == TelemetryMessageType.SERVICE
    assert saved_message.state is not None
    assert saved_message.state.status == DeviceStatus.ACTIVE
    assert saved_message.state.battery_level == 88
    assert saved_message.state.telemetry_message_id == saved_message.id


@pytest.mark.asyncio
async def test_listener_ignores_unknown_topic_or_mac_mismatch():
  listener, _, _ = _make_listener()
  fake_mqtt_client = MagicMock()

  await listener.on_message(
    client=fake_mqtt_client,
    topic="ips/v1/device/AABBCCDDEEFF/unknown",
    payload=b"{}",
    qos=0,
  )

  mismatch_payload = json.dumps(
    {
      "mac": "11:22:33:44:55:66",
      "type": "tag",
      "ts": 1792242000000,
      "st": "active",
      "bat": 50,
    }
  ).encode("utf-8")
  await listener.on_message(
    client=fake_mqtt_client,
    topic="ips/v1/device/AABBCCDDEEFF/service",
    payload=mismatch_payload,
    qos=1,
  )

  async with async_session_maker() as db_session:
    messages = (await db_session.scalars(select(TelemetryMessage))).all()
    assert messages == []


def test_publisher_sends_scan_command_and_config():
  mqtt_client = MagicMock(spec=MqttClient)
  mqtt_client.is_connected = True
  publisher = MqttPublisher(mqtt_client)

  mac = "aa:bb:cc:dd:ee:ff"
  publisher.send_scan_command(mac)
  mqtt_client.publish.assert_called_once_with(
    scan_command_topic(mac),
    "{}",
  )

  mqtt_client.publish.reset_mock()
  now = datetime.now(UTC)
  networks = [
    WifiNetworkResponse(
      id=uuid4(),
      mac="11:22:33:44:55:66",
      ssid="OfficeWiFi",
      channel=6,
      created_at=now,
      updated_at=now,
    )
  ]
  publisher.send_scan_config(mac, networks)

  expected_payload = json.dumps(
    {"net": [{"mac": "112233445566", "ssid": "OfficeWiFi", "channel": 6}]}, separators=(",", ":")
  )
  mqtt_client.publish.assert_called_once_with(
    scan_config_topic(mac),
    expected_payload,
    retain=True,
  )


def test_real_mqtt_client_publish_raises_when_disconnected():
  client = MqttClient()
  client.fast_mqtt = MagicMock()
  client.fast_mqtt.client = None

  with pytest.raises(ServiceUnavailableError):
    client.publish("ips/v1/tag/AABBCCDDEEFF/cmd/scan", "{}")


# new
@pytest.mark.asyncio
async def test_listener_ignores_invalid_json_and_schema_errors():
  listener, _, _ = _make_listener()
  fake_mqtt_client = MagicMock()

  await listener.on_message(
    client=fake_mqtt_client,
    topic="ips/v1/device/AABBCCDDEEFF/service",
    payload=b"{not valid json",
    qos=1,
  )

  invalid_schema_payload = json.dumps(
    {
      "mac": "AA:BB:CC:DD:EE:FF",
      "type": "tag",
      "ts": 1792242000000,
      "st": "active",
      "bat": 150,
    }
  ).encode("utf-8")
  await listener.on_message(
    client=fake_mqtt_client,
    topic="ips/v1/device/AABBCCDDEEFF/service",
    payload=invalid_schema_payload,
    qos=1,
  )

  async with async_session_maker() as db_session:
    messages = (await db_session.scalars(select(TelemetryMessage))).all()
    assert messages == []


@pytest.mark.asyncio
async def test_device_service_autocreates_device_by_mac():
  wire_mac = to_wire_mac("11:22:33:44:55:66")

  async with async_session_maker() as db_session:
    service = DeviceService(db_session)
    created = await service.get_or_create_by_mac(wire_mac, DeviceType.TAG)
    await db_session.commit()

    assert created.mac == wire_mac
    assert created.type == DeviceType.TAG
    assert created.name == "T1"
    assert created.number == 1

    same = await service.get_or_create_by_mac(wire_mac, DeviceType.TAG)
    assert same.id == created.id


def test_real_mqtt_client_publish_when_connected():
  client = MqttClient()
  inner_client = MagicMock()
  inner_client.is_connected = True
  client.fast_mqtt = MagicMock()
  client.fast_mqtt.client = inner_client

  topic = "ips/v1/tag/AABBCCDDEEFF/cmd/scan"
  payload = "{}"
  client.publish(topic, payload, qos=1, retain=False)

  inner_client.publish.assert_called_once_with(topic, payload, qos=1, retain=False)


@pytest.mark.asyncio
@pytest.mark.parametrize(
  ("topic_suffix", "body"),
  [
    (
      "scan",
      {
        "mac": "AA:BB:CC:DD:EE:FF",
        "ts": 1792242000000,
        "scans": [
          {
            "mac": "11:22:33:44:55:66",
            "ssid": "TestAP",
            "channel": 1,
            "rssi": -55.0,
          }
        ],
      },
    ),
    (
      "uwb-realtime",
      {
        "mac": "AA:BB:CC:DD:EE:FF",
        "ts": 1792242000000,
        "anc": [
          {
            "mac": "22:33:44:55:66:77",
            "dist": 3.5,
            "rssi": -70.0,
            "fpp": -72.0,
          }
        ],
      },
    ),
    (
      "uwb",
      {
        "mac": "AA:BB:CC:DD:EE:FF",
        "ts": 1792242000000,
        "uwb": [
          {
            "dt": 100,
            "anc": [
              {
                "mac": "22:33:44:55:66:77",
                "dist": 4.2,
                "rssi": -68.0,
                "fpp": -70.0,
              }
            ],
          }
        ],
      },
    ),
    (
      "uwb-scan",
      {
        "mac": "AA:BB:CC:DD:EE:FF",
        "ts": 1792242000000,
        "uwb": [
          {
            "dt": 100,
            "anc": [
              {
                "mac": "22:33:44:55:66:77",
                "dist": 2.8,
                "rssi": -65.0,
                "fpp": -66.0,
              }
            ],
          }
        ],
        "scans": [
          {
            "dt": 200,
            "type": "wifi",
            "net": [
              {
                "mac": "11:22:33:44:55:66",
                "ssid": "TestAP",
                "channel": 6,
                "rssi": -50.0,
              }
            ],
          }
        ],
      },
    ),
  ],
)
async def test_listener_accepts_other_telemetry_topics(topic_suffix: str, body: dict):
  wire_mac = to_wire_mac("AA:BB:CC:DD:EE:FF")
  listener, _, _ = _make_listener()
  fake_mqtt_client = MagicMock()

  await listener.on_message(
    client=fake_mqtt_client,
    topic=f"ips/v1/tag/{wire_mac}/telemetry/{topic_suffix}",
    payload=json.dumps(body).encode("utf-8"),
    qos=1,
  )
