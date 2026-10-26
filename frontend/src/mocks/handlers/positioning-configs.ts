import { http } from 'msw'

import {
  CreatePositioningConfigBody,
  CreatePositioningConfigParams,
  DeletePositioningConfigParams,
  GetPositioningConfigParams,
  ListPositioningConfigsParams,
  UpdatePositioningConfigBody,
  UpdatePositioningConfigParams
} from '@/api/generated/maps/maps.zod'
import type { PositioningConfigResponse } from '@/api/generated/model'
import { db, now } from '@/mocks/db/db'
import { mapNotFound, positioningConfigNotFound } from '@/mocks/http/errors'
import { created, json, latency, noContent } from '@/mocks/http/responses'
import { api } from '@/mocks/http/routes'
import { validate } from '@/mocks/http/validation'

// find_config of the backend: the map first, then a config of that map.
function findConfig(mapId: string, configId: string) {
  if (!db.maps.has(mapId)) {
    return { response: mapNotFound() }
  }
  const config = db.configs.get(configId)
  return config?.map_id === mapId ? { config } : { response: positioningConfigNotFound() }
}

export const positioningConfigHandlers = [
  http.get(api('/maps/:map_id/positioning-configs'), async ({ params }) => {
    await latency()
    const input = await validate({
      params: { schema: ListPositioningConfigsParams, value: params }
    })
    if (!input.ok) {
      return input.response
    }

    if (!db.maps.has(input.params.map_id)) {
      return mapNotFound()
    }
    return json([...db.configs.values()].filter((config) => config.map_id === input.params.map_id))
  }),

  http.post(api('/maps/:map_id/positioning-configs'), async ({ params, request }) => {
    await latency()
    const input = await validate({
      params: { schema: CreatePositioningConfigParams, value: params },
      body: { schema: CreatePositioningConfigBody, request }
    })
    if (!input.ok) {
      return input.response
    }

    if (!db.maps.has(input.params.map_id)) {
      return mapNotFound()
    }

    const timestamp = now()
    const config: PositioningConfigResponse = {
      id: crypto.randomUUID(),
      map_id: input.params.map_id,
      ...input.body,
      created_at: timestamp,
      updated_at: timestamp
    }
    db.configs.set(config.id, config)
    return created(config)
  }),

  http.get(api('/maps/:map_id/positioning-configs/:config_id'), async ({ params }) => {
    await latency()
    const input = await validate({ params: { schema: GetPositioningConfigParams, value: params } })
    if (!input.ok) {
      return input.response
    }

    const found = findConfig(input.params.map_id, input.params.config_id)
    return found.config ? json(found.config) : found.response
  }),

  // A missing field and `null` both leave the value as it is.
  http.patch(api('/maps/:map_id/positioning-configs/:config_id'), async ({ params, request }) => {
    await latency()
    const input = await validate({
      params: { schema: UpdatePositioningConfigParams, value: params },
      body: { schema: UpdatePositioningConfigBody, request }
    })
    if (!input.ok) {
      return input.response
    }

    const found = findConfig(input.params.map_id, input.params.config_id)
    if (!found.config) {
      return found.response
    }

    const changes = Object.fromEntries(
      Object.entries(input.body).filter(([, value]) => value !== null && value !== undefined)
    )
    const updated: PositioningConfigResponse = { ...found.config, ...changes, updated_at: now() }
    db.configs.set(updated.id, updated)
    return json(updated)
  }),

  http.delete(api('/maps/:map_id/positioning-configs/:config_id'), async ({ params }) => {
    await latency()
    const input = await validate({
      params: { schema: DeletePositioningConfigParams, value: params }
    })
    if (!input.ok) {
      return input.response
    }

    const found = findConfig(input.params.map_id, input.params.config_id)
    if (!found.config) {
      return found.response
    }
    db.configs.delete(found.config.id)
    return noContent()
  })
]
