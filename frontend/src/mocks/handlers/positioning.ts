import { http } from 'msw'

import {
  DeleteWifiScansBody,
  DeleteWifiScansParams,
  GetLatestTagPositionsParams,
  GetTagPositionsHistoryParams,
  GetTagPositionsHistoryQueryParams,
  GetWifiScansParams,
  GetWifiScansQueryParams
} from '@/api/generated/maps/maps.zod'
import { db } from '@/mocks/db/db'
import { latestTagPositionsOf, tagPositionsOf, wifiScansOf } from '@/mocks/db/series'
import { mapNotFound } from '@/mocks/http/errors'
import { page } from '@/mocks/http/paging'
import { json, latency, noContent } from '@/mocks/http/responses'
import { api } from '@/mocks/http/routes'
import { validate } from '@/mocks/http/validation'

export const positioningHandlers = [
  http.get(api('/maps/:map_id/tag-positions/latest'), async ({ params }) => {
    await latency()
    const input = await validate({
      params: { schema: GetLatestTagPositionsParams, value: params }
    })
    if (!input.ok) {
      return input.response
    }

    const mapId = input.params.map_id
    return db.maps.has(mapId) ? json(latestTagPositionsOf(mapId)) : mapNotFound()
  }),

  http.get(api('/maps/:map_id/tag-positions'), async ({ params, request }) => {
    await latency()
    const input = await validate({
      params: { schema: GetTagPositionsHistoryParams, value: params },
      query: { schema: GetTagPositionsHistoryQueryParams, url: new URL(request.url) }
    })
    if (!input.ok) {
      return input.response
    }

    const mapId = input.params.map_id
    if (!db.maps.has(mapId)) {
      return mapNotFound()
    }
    return json(
      page(
        tagPositionsOf(mapId, input.query.device_id ?? null),
        input.query,
        (position) => position.measured_at
      )
    )
  }),

  http.get(api('/maps/:map_id/wifi-scans'), async ({ params, request }) => {
    await latency()
    const input = await validate({
      params: { schema: GetWifiScansParams, value: params },
      query: { schema: GetWifiScansQueryParams, url: new URL(request.url) }
    })
    if (!input.ok) {
      return input.response
    }

    const mapId = input.params.map_id
    if (!db.maps.has(mapId)) {
      return mapNotFound()
    }
    return json(page(wifiScansOf(mapId), input.query, (scan) => scan.measured_at))
  }),

  http.post(api('/maps/:map_id/wifi-scans/delete'), async ({ params, request }) => {
    await latency()
    const input = await validate({
      params: { schema: DeleteWifiScansParams, value: params },
      body: { schema: DeleteWifiScansBody, request }
    })
    if (!input.ok) {
      return input.response
    }

    const mapId = input.params.map_id
    if (!db.maps.has(mapId)) {
      return mapNotFound()
    }
    const onMap = new Set(wifiScansOf(mapId).map((scan) => scan.id))
    for (const id of input.body.ids) {
      if (onMap.has(id)) {
        db.deletedWifiScans.add(id)
      }
    }
    return noContent()
  })
]
