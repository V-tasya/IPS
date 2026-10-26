import { ErrorCode } from '@/api/generated/model'
import { apiError } from '@/mocks/http/responses'

// The errors of the backend, with its status, code and message
// (backend/src/ips/domains/*/errors.py and the error middleware).

export const internalError = () => apiError(500, ErrorCode.internal_error, 'Internal server error')

export const mapNotFound = () => apiError(404, ErrorCode.not_found, 'Map not found')

export const mapImageNotFound = () => apiError(404, ErrorCode.not_found, 'Map has no image')

// The backend says 10 MB while it takes up to 50 MB. The mock repeats both as they are.
export const mapImageTooLarge = () =>
  apiError(400, ErrorCode.bad_request, 'Map image is larger than 10 MB')

export const mapImageType = () =>
  apiError(400, ErrorCode.bad_request, 'Map image must be a PNG, JPEG or SVG')

export const positioningConfigNotFound = () =>
  apiError(404, ErrorCode.not_found, 'Positioning config not found')

export const deviceNotFound = () => apiError(404, ErrorCode.not_found, 'Device not found')

export const deviceMacTaken = () =>
  apiError(409, ErrorCode.conflict, 'A device with this MAC address already exists')

export const anchorPlacementNotFound = () =>
  apiError(404, ErrorCode.not_found, 'Device is not placed on a map')

export const notAnAnchor = () =>
  apiError(400, ErrorCode.bad_request, 'Only anchors can be placed on a map')

export const placementOutOfBounds = () =>
  apiError(400, ErrorCode.bad_request, 'Placement is outside the map')

export const wifiNetworkNotFound = () =>
  apiError(404, ErrorCode.not_found, 'Wi-Fi network not found')
