import { http } from 'msw'

import {
  CreateMapBody,
  DeleteMapImageParams,
  DeleteMapParams,
  GetMapImageParams,
  GetMapParams,
  SetMapImageBody,
  SetMapImageParams,
  UpdateMapBody,
  UpdateMapParams
} from '@/api/generated/maps/maps.zod'
import type { MapResponse } from '@/api/generated/model'
import { db, deleteMap, now } from '@/mocks/db/db'
import { mapImageNotFound, mapImageTooLarge, mapImageType, mapNotFound } from '@/mocks/http/errors'
import { created, file, json, latency, noContent } from '@/mocks/http/responses'
import { api } from '@/mocks/http/routes'
import { validate } from '@/mocks/http/validation'

// MAX_IMAGE_BYTES of the backend.
const MAX_IMAGE_BYTES = 50 * 1024 * 1024

// image_media_type of the backend: the type comes from the first bytes, not from the upload.
function imageMediaType(data: ArrayBuffer) {
  const bytes = new Uint8Array(data.slice(0, 2048))
  const png = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]
  if (png.every((byte, index) => bytes[index] === byte)) {
    return 'image/png'
  }
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return 'image/jpeg'
  }

  const text = new TextDecoder().decode(bytes).trimStart().toLowerCase()
  if (text.startsWith('<svg') || (text.startsWith('<?xml') && text.includes('<svg'))) {
    return 'image/svg+xml'
  }
  return null
}

function withImage(map: MapResponse, hasImage: boolean): MapResponse {
  const updated = { ...map, has_image: hasImage, updated_at: now() }
  db.maps.set(map.id, updated)
  return updated
}

export const mapHandlers = [
  http.get(api('/maps'), async () => {
    await latency()
    return json([...db.maps.values()])
  }),

  http.post(api('/maps'), async ({ request }) => {
    await latency()
    const input = await validate({ body: { schema: CreateMapBody, request } })
    if (!input.ok) {
      return input.response
    }

    const timestamp = now()
    const map: MapResponse = {
      id: crypto.randomUUID(),
      ...input.body,
      has_image: false,
      created_at: timestamp,
      updated_at: timestamp
    }
    db.maps.set(map.id, map)
    return created(map)
  }),

  http.get(api('/maps/:map_id'), async ({ params }) => {
    await latency()
    const input = await validate({ params: { schema: GetMapParams, value: params } })
    if (!input.ok) {
      return input.response
    }

    const map = db.maps.get(input.params.map_id)
    return map ? json(map) : mapNotFound()
  }),

  // A missing field and `null` both leave the value as it is.
  http.patch(api('/maps/:map_id'), async ({ params, request }) => {
    await latency()
    const input = await validate({
      params: { schema: UpdateMapParams, value: params },
      body: { schema: UpdateMapBody, request }
    })
    if (!input.ok) {
      return input.response
    }

    const map = db.maps.get(input.params.map_id)
    if (!map) {
      return mapNotFound()
    }

    const changes = Object.fromEntries(
      Object.entries(input.body).filter(([, value]) => value !== null && value !== undefined)
    )
    const updated: MapResponse = { ...map, ...changes, updated_at: now() }
    db.maps.set(map.id, updated)
    return json(updated)
  }),

  http.delete(api('/maps/:map_id'), async ({ params }) => {
    await latency()
    const input = await validate({ params: { schema: DeleteMapParams, value: params } })
    if (!input.ok) {
      return input.response
    }

    if (!db.maps.has(input.params.map_id)) {
      return mapNotFound()
    }
    deleteMap(input.params.map_id)
    return noContent()
  }),

  http.get(api('/maps/:map_id/image'), async ({ params }) => {
    await latency()
    const input = await validate({ params: { schema: GetMapImageParams, value: params } })
    if (!input.ok) {
      return input.response
    }

    if (!db.maps.has(input.params.map_id)) {
      return mapNotFound()
    }
    const image = db.images.get(input.params.map_id)
    if (!image) {
      return mapImageNotFound()
    }

    const { data, mediaType } =
      image.kind === 'upload'
        ? image
        : {
            data: await (await fetch(image.url)).arrayBuffer(),
            mediaType: 'image/png'
          }
    return file(data, mediaType)
  }),

  // The backend checks the size and the type of the file before it looks for the map.
  http.put(api('/maps/:map_id/image'), async ({ params, request }) => {
    await latency()
    const input = await validate({
      params: { schema: SetMapImageParams, value: params },
      body: { schema: SetMapImageBody, request, multipart: true }
    })
    if (!input.ok) {
      return input.response
    }

    const data = await input.body.file.arrayBuffer()
    if (data.byteLength > MAX_IMAGE_BYTES) {
      return mapImageTooLarge()
    }
    const mediaType = imageMediaType(data)
    if (!mediaType) {
      return mapImageType()
    }
    const map = db.maps.get(input.params.map_id)
    if (!map) {
      return mapNotFound()
    }

    db.images.set(map.id, { kind: 'upload', data, mediaType })
    return json(withImage(map, true))
  }),

  http.delete(api('/maps/:map_id/image'), async ({ params }) => {
    await latency()
    const input = await validate({ params: { schema: DeleteMapImageParams, value: params } })
    if (!input.ok) {
      return input.response
    }

    const map = db.maps.get(input.params.map_id)
    if (!map) {
      return mapNotFound()
    }

    db.images.delete(map.id)
    return json(withImage(map, false))
  })
]
