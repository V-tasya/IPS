import { http } from 'msw'

import {
  GetWifiNetworkParams,
  ListWifiMeasurementsParams,
  ListWifiMeasurementsQueryParams,
  ListWifiNetworksQueryParams
} from '@/api/generated/wifi-networks/wifi-networks.zod'
import { db } from '@/mocks/db/db'
import { wifiMeasurementsOf, wifiNetworksOf, withLastMeasurement } from '@/mocks/db/series'
import { wifiNetworkNotFound } from '@/mocks/http/errors'
import { page } from '@/mocks/http/paging'
import { json, latency } from '@/mocks/http/responses'
import { api } from '@/mocks/http/routes'
import { validate } from '@/mocks/http/validation'

export const wifiNetworkHandlers = [
  http.get(api('/wifi-networks'), async ({ request }) => {
    await latency()
    const input = await validate({
      query: { schema: ListWifiNetworksQueryParams, url: new URL(request.url) }
    })
    if (!input.ok) {
      return input.response
    }

    return json(wifiNetworksOf(input.query.map_id ?? null))
  }),

  http.get(api('/wifi-networks/:network_id'), async ({ params }) => {
    await latency()
    const input = await validate({ params: { schema: GetWifiNetworkParams, value: params } })
    if (!input.ok) {
      return input.response
    }

    const network = db.networks.get(input.params.network_id)
    return network ? json(withLastMeasurement(network)) : wifiNetworkNotFound()
  }),

  http.get(api('/wifi-networks/:network_id/measurements'), async ({ params, request }) => {
    await latency()
    const input = await validate({
      params: { schema: ListWifiMeasurementsParams, value: params },
      query: { schema: ListWifiMeasurementsQueryParams, url: new URL(request.url) }
    })
    if (!input.ok) {
      return input.response
    }

    const networkId = input.params.network_id
    if (!db.networks.has(networkId)) {
      return wifiNetworkNotFound()
    }
    return json(
      page(wifiMeasurementsOf(networkId), input.query, (measurement) => measurement.measured_at)
    )
  })
]
