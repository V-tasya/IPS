from ips.domains.wifi_networks.schemas import WifiNetworkResponse
from ips.realtime.mqtt.client import MqttClient
from ips.realtime.mqtt.schemas import ScanConfig, ScanConfigNet


def to_wire_mac(mac: str) -> str:
  return mac.replace(":", "").replace("-", "").upper()


def scan_config_topic(mac: str) -> str:
  wire_mac = to_wire_mac(mac)
  return f"ips/v1/tag/{wire_mac}/config/scan"


class MqttPublisher:
  def __init__(self, mqtt: MqttClient) -> None:
    self.mqtt = mqtt

  def send_scan_config(self, mac: str, networks: list[WifiNetworkResponse]) -> None:
    payload = ScanConfig(
      net=[
        ScanConfigNet(mac=to_wire_mac(n.mac), ssid=n.ssid or "", channel=int(n.channel))
        for n in networks
      ]
    )
    self.mqtt.publish(scan_config_topic(mac), payload.model_dump_json(), retain=True)
    pass
