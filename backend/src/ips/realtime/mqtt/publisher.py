from ips.domains.wifi_networks.schemas import WifiNetworkResponse
from ips.realtime.mqtt.client import MqttClient
from ips.realtime.mqtt.schemas import ScanCommand, ScanConfig, ScanConfigNet
from ips.realtime.mqtt.topics import scan_command_topic, scan_config_topic, to_wire_mac


class MqttPublisher:
  def __init__(self, mqtt: MqttClient) -> None:
    self.mqtt = mqtt

  @property
  def is_connected(self) -> bool:
    return self.mqtt.is_connected

  def send_scan_command(self, mac: str) -> None:
    # Not retained: a stored command would start a scan again on every reconnect of the tag.
    self.mqtt.publish(scan_command_topic(mac), ScanCommand().model_dump_json())

  def send_scan_config(self, mac: str, networks: list[WifiNetworkResponse]) -> None:
    payload = ScanConfig(
      net=[
        ScanConfigNet(mac=to_wire_mac(n.mac), ssid=n.ssid or "", channel=n.channel)
        for n in networks
      ]
    )
    # Retained, so a tag that connects later still gets its filter.
    self.mqtt.publish(scan_config_topic(mac), payload.model_dump_json(), retain=True)
