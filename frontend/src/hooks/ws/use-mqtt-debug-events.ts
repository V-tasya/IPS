import { useWsMessage } from '@/hooks/ws/use-ws-message'
import { useWsTopics } from '@/hooks/ws/use-ws-topics'
import { MQTT_TOPIC } from '@/lib/ws-topics'
import { useMqttDebugStore } from '@/stores/data/mqtt-debug-store'

const TOPICS = [MQTT_TOPIC]

// Every MQTT message the backend receives, while the component that calls it is mounted.
export function useMqttDebugEvents() {
  const add = useMqttDebugStore((state) => state.add)
  useWsTopics(TOPICS)
  useWsMessage('mqtt_message', add)
}
