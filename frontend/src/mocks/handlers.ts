import { delay, http, HttpResponse } from 'msw'

import {
  ErrorCode,
  type DeviceResponse,
  type ErrorResponse,
  type MapResponse,
  type MapUpdate,
  type TagPositionResponse,
  type TelemetryMessageResponse,
  type WifiMeasurementResponse,
  type WifiNetworkResponse
} from '@/api/generated/model'
import floorPlanUrl from '@/mocks/assets/floor-plan.png'
import { mockDevices } from '@/mocks/fixtures/devices'
import { mockMaps } from '@/mocks/fixtures/maps'
import { mockTagPositions } from '@/mocks/fixtures/positioning'
import { mockTelemetry } from '@/mocks/fixtures/telemetry'
import { mockWifiMeasurements, mockWifiNetworks } from '@/mocks/fixtures/wifi-networks'

const DEFAULT_LIMIT = 50
const LATENCY_MS = 150

function notFound(message: string): Response {
  const body: ErrorResponse = {
    code: ErrorCode.not_found,
    message,
    request_id: 'mock',
    details: []
  }
  return HttpResponse.json(body, { status: 404 })
}

function page<T>(items: T[], url: URL, timestamp: (item: T) => string) {
  const before = url.searchParams.get('before')
  const limit = Number(url.searchParams.get('limit') ?? DEFAULT_LIMIT)
  const older = before
    ? items.filter((item) => Date.parse(timestamp(item)) < Date.parse(before))
    : items
  return older.slice(0, limit)
}

export const handlers = [
  http.get('*/api/maps', async () => {
    await delay(LATENCY_MS)
    return HttpResponse.json<MapResponse[]>(mockMaps)
  }),

  http.get('*/api/maps/:mapId', async ({ params }) => {
    await delay(LATENCY_MS)
    const map = mockMaps.find((item) => item.id === params.mapId)
    return map ? HttpResponse.json<MapResponse>(map) : notFound('Map not found')
  }),

  http.patch('*/api/maps/:mapId', async ({ params, request }) => {
    await delay(LATENCY_MS)
    const map = mockMaps.find((item) => item.id === params.mapId)
    if (!map) {
      return notFound('Map not found')
    }

    const update = (await request.json()) as MapUpdate
    map.name = update.name ?? map.name
    map.width_m = update.width_m ?? map.width_m
    map.height_m = update.height_m ?? map.height_m
    map.updated_at = new Date().toISOString()
    return HttpResponse.json<MapResponse>(map)
  }),

  http.get('*/api/maps/:mapId/image', async ({ params }) => {
    await delay(LATENCY_MS)
    const map = mockMaps.find((item) => item.id === params.mapId)
    if (!map?.has_image) {
      return notFound(map ? 'Map has no image' : 'Map not found')
    }

    const image = await fetch(floorPlanUrl)
    return new HttpResponse(await image.arrayBuffer(), {
      headers: { 'Content-Type': 'image/png', 'Access-Control-Allow-Origin': '*' }
    })
  }),

  http.get('*/api/devices', async ({ request }) => {
    await delay(LATENCY_MS)
    const url = new URL(request.url)
    const type = url.searchParams.get('type')
    const mapId = url.searchParams.get('map_id')
    return HttpResponse.json<DeviceResponse[]>(
      mockDevices.filter(
        (device) =>
          (type === null || device.type === type) &&
          (mapId === null || device.placement?.map_id === mapId)
      )
    )
  }),

  http.get('*/api/devices/:deviceId', async ({ params }) => {
    await delay(LATENCY_MS)
    const device = mockDevices.find((item) => item.id === params.deviceId)
    return device ? HttpResponse.json<DeviceResponse>(device) : notFound('Device not found')
  }),

  http.get('*/api/telemetry', async ({ request }) => {
    await delay(LATENCY_MS)
    const url = new URL(request.url)
    const device = mockDevices.find((item) => item.id === url.searchParams.get('device_id'))
    if (!device) {
      return notFound('Device not found')
    }

    return HttpResponse.json<TelemetryMessageResponse[]>(
      page(mockTelemetry(device.id), url, (message) => message.reported_at)
    )
  }),

  http.get('*/api/positioning/tag-positions', async ({ request }) => {
    await delay(LATENCY_MS)
    const url = new URL(request.url)
    const map = mockMaps.find((item) => item.id === url.searchParams.get('map_id'))
    if (!map) {
      return notFound('Map not found')
    }

    return HttpResponse.json<TagPositionResponse[]>(
      page(
        mockTagPositions(map.id, url.searchParams.get('device_id')),
        url,
        (position) => position.measured_at
      )
    )
  }),

  http.get('*/api/wifi-networks', async () => {
    await delay(LATENCY_MS)
    return HttpResponse.json<WifiNetworkResponse[]>(mockWifiNetworks)
  }),

  http.get('*/api/wifi-networks/:networkId', async ({ params }) => {
    await delay(LATENCY_MS)
    const network = mockWifiNetworks.find((item) => item.id === params.networkId)
    return network
      ? HttpResponse.json<WifiNetworkResponse>(network)
      : notFound('Wi-Fi network not found')
  }),

  http.get('*/api/wifi-networks/:networkId/measurements', async ({ params, request }) => {
    await delay(LATENCY_MS)
    const network = mockWifiNetworks.find((item) => item.id === params.networkId)
    if (!network) {
      return notFound('Wi-Fi network not found')
    }

    return HttpResponse.json<WifiMeasurementResponse[]>(
      page(
        mockWifiMeasurements(network.id),
        new URL(request.url),
        (measurement) => measurement.measured_at
      )
    )
  })
]
