import { ErrorCode } from '@/api/generated/model'
import { apiError } from '@/mocks/http/responses'

// The errors of the backend, with its status, code and message
// (backend/src/ips/domains/*/errors.py and the error middleware).

export const internalError = () => apiError(500, ErrorCode.internal_error, 'Internal server error')

export const mapNotFound = () => apiError(404, ErrorCode.not_found, 'Map not found')

export const mapImageTooLarge = () =>
  apiError(400, ErrorCode.bad_request, 'Map image is larger than 10 MB')

export const mapImageType = () =>
  apiError(400, ErrorCode.bad_request, 'Map image must be a PNG, JPEG or SVG')

export const mapImageSize = () =>
  apiError(400, ErrorCode.bad_request, 'Could not read the size of the map image')

export const mapHasNoScale = () => apiError(400, ErrorCode.bad_request, 'Map has no scale')

export const positioningConfigNotFound = () =>
  apiError(404, ErrorCode.not_found, 'Positioning config not found')

export const deviceNotFound = () => apiError(404, ErrorCode.not_found, 'Device not found')

export const anchorPlacementNotFound = () =>
  apiError(404, ErrorCode.not_found, 'Device is not placed on a map')

export const notAnAnchor = () =>
  apiError(400, ErrorCode.bad_request, 'Only anchors can be placed on a map')

export const placementOutOfBounds = () =>
  apiError(400, ErrorCode.bad_request, 'Placement is outside the map')

export const wifiNetworkNotFound = () =>
  apiError(404, ErrorCode.not_found, 'Wi-Fi network not found')

export const tagHeightNotATag = () =>
  apiError(400, ErrorCode.bad_request, 'Only a tag has its own height')

export const notATag = () =>
  apiError(400, ErrorCode.bad_request, 'Only tags can scan Wi-Fi networks')

export const mqttUnavailable = () =>
  apiError(503, ErrorCode.service_unavailable, 'MQTT broker is unavailable')
