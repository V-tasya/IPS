from datetime import datetime, timezone
from uuid import uuid4

import pytest
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine
from sqlalchemy.ext.compiler import compiles
from sqlalchemy.orm import selectinload

from ips.domains.devices.models import Device, DeviceType

try:
  mac_column_type = Device.mac.property.columns[0].type.__class__

  @compiles(mac_column_type, "sqlite")
  def compile_mac_sqlite(element, compiler, **kw):
    return "VARCHAR(17)"
except Exception:
  pass

from ips.db.base import Base
from ips.domains.mqtt_client.service import MqttService
from ips.domains.telemetry.models import DeviceStatus, TelemetryMessage, TelemetryMessageType

TEST_DATABASE_URL = "sqlite+aiosqlite:///:memory:"
engine = create_async_engine(TEST_DATABASE_URL, echo=False, future=True)

import uuid

from sqlalchemy import event


@event.listens_for(engine.sync_engine, "connect")
def sqlite_add_uuidv7(dbapi_connection, connection_record):

  dbapi_connection.create_function("uuidv7", 0, lambda: str(uuid.uuid4()))


async_session_maker = async_sessionmaker(engine, class_=AsyncSession, expire_on_commit=False)


@pytest.mark.asyncio
async def test_process_service_telemetry_from_json():
  async with engine.begin() as conn:
    await conn.run_sync(Base.metadata.create_all)

  async with async_session_maker() as db_session:
    test_mac = "AA:BB:CC:DD:EE:FF"
    device = Device(id=uuid4(), mac=test_mac, name="Sensor-01", type=DeviceType.TAG)
    db_session.add(device)
    await db_session.commit()

    incoming_json = {
      "mac": test_mac,
      "type": "service",
      "ts": "2026-10-17T12:00:00Z",
      "st": "active",
      "bat": 88,
    }

    mqtt_service = MqttService(db_session)
    await mqtt_service.process_incoming_message(payload_dict=incoming_json, message_type="service")

    query = select(TelemetryMessage).options(selectinload(TelemetryMessage.state))
    result = await db_session.scalars(query)
    messages = result.all()

    assert len(messages) == 1
    saved_message = messages[0]

    assert saved_message.device_id == device.id
    assert saved_message.type == TelemetryMessageType.SERVICE
    assert saved_message.state is not None
    assert saved_message.state.status == DeviceStatus.ACTIVE
    assert saved_message.state.battery_level == 88
    assert saved_message.state.telemetry_message_id == saved_message.id

  async with engine.begin() as conn:
    await conn.run_sync(Base.metadata.drop_all)
