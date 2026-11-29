import { http } from 'msw'

import {
  CreateMapBody,
  DeleteMapParams,
  GetMapImageParams,
  GetMapParams,
  SetMapImageBody,
  SetMapImageParams,
  UpdateMapBody,
  UpdateMapParams
} from '@/api/generated/maps/maps.zod'
import { db, deleteMap, now, removeAnchors } from '@/mocks/db/db'
import { withMapSize } from '@/mocks/fixtures/maps'
import { mapImageSize, mapImageTooLarge, mapImageType, mapNotFound } from '@/mocks/http/errors'
import { created, file, json, latency, noContent } from '@/mocks/http/responses'
import { api } from '@/mocks/http/routes'
import { validate, validationFailed } from '@/mocks/http/validation'

// MAX_IMAGE_BYTES of the backend.
const MAX_IMAGE_BYTES = 10 * 1024 * 1024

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

async function imageSize(data: ArrayBuffer, mediaType: string) {
  const url = URL.createObjectURL(new Blob([data], { type: mediaType }))
  try {
    const image = new Image()
    image.src = url
    await image.decode()
    return { width: image.naturalWidth, height: image.naturalHeight }
  } catch {
    return null
  } finally {
    URL.revokeObjectURL(url)
  }
}

// What the backend reads from an upload, or the response it fails with.
async function readImage(upload: Blob) {
  const data = await upload.arrayBuffer()
  if (data.byteLength > MAX_IMAGE_BYTES) {
    return mapImageTooLarge()
  }
  const mediaType = imageMediaType(data)
  if (!mediaType) {
    return mapImageType()
  }
  const size = await imageSize(data, mediaType)
  return size ? { data, mediaType, ...size } : mapImageSize()
}

export const mapHandlers = [
  http.get(api('/maps'), async () => {
    await latency()
    return json([...db.maps.values()])
  }),

  http.post(api('/maps'), async ({ request }) => {
    await latency()
    const input = await validate({ body: { schema: CreateMapBody, request, multipart: true } })
    if (!input.ok) {
      return input.response
    }

    const image = await readImage(input.body.file)
    if (image instanceof Response) {
      return image
    }

    const timestamp = now()
    const map = withMapSize({
      id: crypto.randomUUID(),
      name: input.body.name,
      image_width_px: image.width,
      image_height_px: image.height,
      meters_per_pixel: null,
      created_at: timestamp,
      updated_at: timestamp
    })
    db.maps.set(map.id, map)
    db.images.set(map.id, { kind: 'upload', data: image.data, mediaType: image.mediaType })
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

  // PatchBody of the backend: a field left out keeps its value, and `null` is an error.
  http.patch(api('/maps/:map_id'), async ({ params, request }) => {
    await latency()
    const input = await validate({
      params: { schema: UpdateMapParams, value: params },
      body: { schema: UpdateMapBody, request }
    })
    if (!input.ok) {
      return input.response
    }

    const nulls = Object.entries(input.body).filter(([, value]) => value === null)
    if (nulls.length > 0) {
      return validationFailed(
        nulls.map(([field]) => ({
          field,
          message: 'Value error, Must not be null',
          type: 'value_error'
        }))
      )
    }

    const map = db.maps.get(input.params.map_id)
    if (!map) {
      return mapNotFound()
    }

    const updated = withMapSize({
      ...map,
      name: input.body.name ?? map.name,
      meters_per_pixel: input.body.meters_per_pixel ?? map.meters_per_pixel,
      updated_at: now()
    })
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

    const image = db.images.get(input.params.map_id)
    if (!image) {
      return mapNotFound()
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

  // The backend checks the file before it looks for the map, and a new image clears the scale. An
  // image of another size removes the anchors from the map.
  http.put(api('/maps/:map_id/image'), async ({ params, request }) => {
    await latency()
    const input = await validate({
      params: { schema: SetMapImageParams, value: params },
      body: { schema: SetMapImageBody, request, multipart: true }
    })
    if (!input.ok) {
      return input.response
    }

    const image = await readImage(input.body.file)
    if (image instanceof Response) {
      return image
    }
    const map = db.maps.get(input.params.map_id)
    if (!map) {
      return mapNotFound()
    }

    const updated = withMapSize({
      ...map,
      image_width_px: image.width,
      image_height_px: image.height,
      meters_per_pixel: null,
      updated_at: now()
    })
    db.maps.set(map.id, updated)
    db.images.set(map.id, { kind: 'upload', data: image.data, mediaType: image.mediaType })
    if (image.width !== map.image_width_px || image.height !== map.image_height_px) {
      removeAnchors(map.id)
    }
    return json(updated)
  })
]
