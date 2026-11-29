import json
from datetime import UTC, datetime, timedelta

import pytest
from pydantic import ValidationError

from ips.realtime.mqtt.handlers import resolve_reported_at
from ips.realtime.mqtt.schemas import SKIPPED_ITEMS, UwbRealtimeTelemetry

RECEIVED_AT = datetime(2026, 11, 29, 12, 0, tzinfo=UTC)


def anchor(mac: str, dist: float = 2.0, rssi: float = -80.0, fpp: float = -82.0) -> dict:
  return {"mac": mac, "dist": dist, "rssi": rssi, "fpp": fpp}


def realtime(anchors: list[dict]) -> str:
  return json.dumps({"mac": "AABBCCDDEEFF", "ts": 1_764_417_600_000, "anc": anchors})


def test_reported_at_keeps_a_real_device_time() -> None:
  ts = int((RECEIVED_AT - timedelta(seconds=3)).timestamp() * 1000)

  assert resolve_reported_at(ts, RECEIVED_AT, "topic") == RECEIVED_AT - timedelta(seconds=3)


@pytest.mark.parametrize(
  "ts",
  [
    0,
    12_345,
    int((RECEIVED_AT + timedelta(hours=1)).timestamp() * 1000),
  ],
)
def test_reported_at_falls_back_to_the_receive_time(ts: int) -> None:
  assert resolve_reported_at(ts, RECEIVED_AT, "topic") == RECEIVED_AT


def test_invalid_anchor_is_skipped_and_reported() -> None:
  context: dict[str, list[str]] = {}

  message = UwbRealtimeTelemetry.model_validate_json(
    realtime([anchor("000000000001"), anchor("000000000002", dist=-1.0), anchor("bad")]),
    context=context,
  )

  assert [item.mac for item in message.anc] == ["000000000001"]
  assert len(context[SKIPPED_ITEMS]) == 2
  assert context[SKIPPED_ITEMS][0].startswith("anc[1].dist")


def test_payload_without_any_valid_anchor_is_invalid() -> None:
  with pytest.raises(ValidationError):
    UwbRealtimeTelemetry.model_validate_json(realtime([anchor("000000000001", rssi=10.0)]))


def test_empty_anchor_list_is_valid() -> None:
  assert UwbRealtimeTelemetry.model_validate_json(realtime([])).anc == []
