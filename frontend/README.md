# Frontend

IPS web app: React 19, TypeScript, and Vite. UI is Tailwind CSS v4 and Shadcn UI. Routing is TanStack Router. API calls go through Axios and TanStack Query.

Requires **Node 24** and **pnpm** (`packageManager` in `package.json`).

## Setup

```bash
cp .env.example .env
pnpm install
pnpm dev
```

Dev server: [http://localhost:5173](http://localhost:5173).

## Environment variables

`.env` is the source of truth (template: `.env.example`). There are no fallbacks in code: a missing variable stops the app with an error.

| Variable           | Where it runs                | Purpose                                                                            |
| ------------------ | ---------------------------- | ---------------------------------------------------------------------------------- |
| `VITE_API_URL`     | browser (`src/env.ts`)       | origin of the backend, e.g. `http://localhost:8000`; empty for the same origin     |
| `API_PROXY_TARGET` | Vite only (`vite.config.ts`) | backend the dev and preview servers forward `/api` to when `VITE_API_URL` is empty |
| `VITE_API_MOCKS`   | browser (`src/env.ts`)       | `true` answers API reads with mock data (see [Mocks](#mocks)), otherwise `false`   |

`VITE_API_URL` is an origin, not a path: the generated client already starts every path with `/api`.

- **Empty** (the default in `.env.example`): the app calls `/api` on its own origin. `pnpm dev` and `pnpm preview` forward `/api`, the WebSocket included, to `API_PROXY_TARGET`. In Docker, nginx does the same. No CORS is involved.
- **An origin**: the app calls the backend directly. The backend must list the app's origin in `CORS_ORIGINS`.

The `VITE_` prefix is required for Vite to inline the value into the bundle. `API_PROXY_TARGET` intentionally has no prefix so it never reaches the client.

Only `src/env.ts` reads `import.meta.env`. It checks the values when the app loads and exports them as `env`, plus `apiUrl(path)` for addresses the generated client does not build (the map image, the WebSocket). Types live in `src/vite-env.d.ts`. Add a new browser variable to `.env.example`, `src/vite-env.d.ts` and `src/env.ts`.

## Scripts

Run from `frontend/`:

| Script           | Command                | What it does                                 |
| ---------------- | ---------------------- | -------------------------------------------- |
| `pnpm dev`       | `vite`                 | dev server with HMR                          |
| `pnpm build`     | `tsc -b && vite build` | typecheck, then production bundle in `dist/` |
| `pnpm preview`   | `vite preview`         | serve `dist/` locally (same proxy as `dev`)  |
| `pnpm generate`  | `orval`                | API client + Zod from the OpenAPI spec       |
| `pnpm lint`      | `oxlint`               | lint                                         |
| `pnpm fmt`       | `oxfmt`                | format files                                 |
| `pnpm fmt:check` | `oxfmt --check`        | check formatting without writing (CI)        |

`pnpm generate` needs an OpenAPI spec (`ORVAL_SPEC` or `../backend/openapi.json`). Output goes to `src/api/generated/` and should not be edited by hand. It is not committed, so run `pnpm generate` after cloning and whenever the spec changes.

The build keeps Vite's default target: Chrome and Edge 111, Firefox 114, Safari and iOS 16.4. Vite rewrites newer syntax but adds no polyfills, so code uses only browser APIs that Safari 16.4 has (no `URL.canParse` or `Object.groupBy`, for example).

## REST

Domain data stays in the TanStack Query cache. The hooks in `src/hooks/api` call the Orval hooks and refresh the related queries after a mutation. The hooks in `src/hooks/map` join that data with the state of the map. `useSelectionStore` (`src/stores/data/selection-store.ts`) only remembers which map and which device are selected. Query parameters stay `snake_case` (`device_id`, `map_id`).

| Hook                             | What it does                                                                                      |
| -------------------------------- | ------------------------------------------------------------------------------------------------- |
| `useMapList()`                   | The list of maps                                                                                  |
| `useMapMutations()`              | Create, update and delete a map                                                                   |
| `useMap(id)`                     | One map. Does not request without an id                                                           |
| `mapImageUrl(id)`                | The address of a map's floor plan for an `<img>`                                                  |
| `useSelectedMap()`               | The map chosen in the store                                                                       |
| `useActiveMap()`                 | The map the dashboard works on: the chosen one, or the first until one is chosen                  |
| `useDeviceList({ type, mapId })` | The list of devices, each with its status, battery and last message time                          |
| `useDeviceMutations()`           | Set and delete an anchor placement on a map, pin a device to a map, unpin it, delete a device     |
| `useDevice(id)`                  | One device. Does not request without an id                                                        |
| `useSelectedDevice()`            | The device chosen in the store                                                                    |
| `useMapDevices()`                | Devices with a position on the active map, as fractions of its width and height                   |
| `useWifiNetworks()`              | Access points measured on the active map, each with its newest measurement there. For heatmaps    |
| `useWifiNetwork(id)`             | One access point. Does not request without an id                                                  |
| `useAllWifiNetworks(enabled)`    | Every access point any tag has seen, on any map or none. The Networks section lists these         |
| `useWifiScan(deviceId)`          | Asks a tag to scan now: `scan()`, `scanning` and the newest `result` from the WebSocket           |
| `useScanConfig(deviceId)`        | The networks a tag is told to scan. Empty means no filter                                         |
| `useScanConfigMutation()`        | Saves that choice and sends it to the tag                                                         |
| `useHeatmapNetworks()`           | The network chosen for the heatmap, and whether access points with one SSID are merged            |
| `useHeatmapSamples(enabled)`     | Wi-Fi scans of the chosen network as points on the active map                                     |
| `useChannelHeatmap(enabled)`     | Interference on the chosen Wi-Fi channel as points on the active map, and the ranking of channels |

Every API call rejects with `ApiError` (`src/api/error.ts`), so the `error` of each generated hook has that type. The mutator in `src/api/client.ts` builds it from the Axios error, and Orval picks it up as `ErrorType`.

- `kind`: `http` (the server answered), `network`, `timeout` (15 s) or `canceled`
- `status`, plus `body`: the backend's `ErrorResponse` model, or `null` when the answer was something else, such as an HTML page from a proxy
- `code`, `requestId` and `details` come from that body. `requestId` falls back to the `X-Request-ID` header.
- `errorMessage(error)` is the one place that turns an error into text for the user.

Queries are retried twice, and only after a network error, a timeout or a 5xx. A 4xx would fail the same way again. Mutations are not retried. Components do not show API errors yet.

Errors of single fields have one shape whoever found them, `FieldErrors` (field → first message):

- `fieldErrors(error)` reads the `details` the server sent with a 422, or with a WebSocket `validation_error`.
- `zodFieldErrors(zodError)` turns a failed client-side check into the same `FieldError[]`, and `toFieldErrors(details)` makes `FieldErrors` of it. Client-side checks use the Zod schemas Orval generates (`src/api/generated/**/*.zod.ts`), so the rules and limits are the backend's. The longest map name, for example, is `updateMapBodyNameOneMax`.

Errors are not swallowed. What the floor plan actions (upload, open, rename, set the scale, restore after a reload) fail with is kept in `error` in `useFloorPlanStore`, next to `loading`, and cleared when the next action starts. It is also shown in a toast, except after a reload: nobody asked for that one, so a map that is gone is forgotten without a message. Toasts (`toast` from `src/lib/toast.ts`) show at the bottom left: success in green, an error in red, info plain.

Without an open floor plan, the Floor plan section and the middle of the map list the maps of the API. With one open, the folder button opens the same choice in a dialog and the open map stays until another one is picked. Choosing one shows its image (`GET /api/maps/{id}/image`) and sets the scale from the map's `width_m`, so nothing has to be measured by hand. A file picked from disk is named in a dialog, uploaded as a new map (`POST /api/maps`) and opened. A new map has no scale, so it has no `width_m` or `height_m`, and no devices or scans are drawn on it. Marking a known distance on the map saves its scale (`PATCH /api/maps/{id}`). Changing the scale does not change the positions saved in meters, so anchors and tags shift against the image. Clicking the name of the open floor plan renames it, also through `PATCH`. Measure distance in the map's context menu draws a line between two clicks and shows its length (`useMapMeasureStore`). Escape stops the line being drawn. Finished measurements stay on the map until the × on their label, Clear measurements or another floor plan removes them. A label can be dragged away from its line, and a dashed line then joins it to the middle of the measurement.

The open floor plan, the visible layers, the heatmap choices and which sidebar sections and rows are open are kept in the browser, so a reload brings the dashboard back as it was (see [Browser storage](#browser-storage)).

A device has no status or battery of its own. Both come from its service messages: `GET /api/devices` gives each device the `state` of its newest service message and, as `last_seen_at`, the time of its newest message of any type. UWB messages do not change the state. A new service message arrives over the WebSocket (`service`, see [WebSocket](#websocket)) and updates the device in the cached lists when it is newer. The list is also read again after 60 s without an update while the WebSocket is open, and after 15 s while it is not.

The API keeps positions in meters from the top-left corner of the map: the anchor's placement on that map (`placements`), the newest tag position for a tag. A device is pinned to at most one map (`pinned_map_id`). An anchor that is not pinned to the open map but remembers a position there is drawn faded. Under the MAC, a device row and the box of a device on the map show the map it is pinned to (Current, the name of another map or None), with **Unpin** or a green **Pin** next to the label (`PUT` and `DELETE /api/devices/{id}/pin`). Pin pings the marker. An anchor without a placement on the open map is pinned by placing it at a random spot away from the edges, which needs a scale. Unpinning an anchor removes it from that map, and only tags pinned to the open map are drawn. **Delete** at the bottom of a device row asks first and then deletes the device with its history (`DELETE /api/devices/{id}`); one that is still on comes back with its next message. `useMapDevices` reads the newest position of every tag on the map in one request (`GET /api/maps/{id}/tag-positions/latest`). A tag's position arrives over the WebSocket (`uwb:<map_id>`) and replaces its entry in the cache when it is newer. The list is also read again after 60 s without an update while the WebSocket is open, and after 15 s while it is not. TanStack Query restarts `refetchInterval` whenever the data of a query changes, so while events arrive no request is sent. `useMapDevices` turns the positions into fractions of the map's `width_m` and `height_m`, which the map multiplies by the size of the floor plan image. With Smooth tag movement on (Settings, off by default), a tag's marker glides to each new position over about the average time between its last positions (`src/lib/map/marker-motion.ts`), so it arrives as the next one comes in. After a gap of more than 2 s, or when the map changes size, it jumps. With Tag trail on (off by default), a dashed line in the tag color goes through the positions of each tag from the last 10 s and ends at its marker. The positions are kept by the time the browser got them (`useTagTrailStore`). MAC ending (Settings, None by default) adds a small box with the last two characters of the MAC address, such as `:01`, at the top-right corner of the markers of tags, anchors or both, in the color of the marker. With **Show debug info** on, the Positioning section of Settings, above that switch, changes how the backend computes the positions of the active map: the Kalman filter (`kalman_q`, `kalman_r`, `kalman_reset_seconds`), the largest trilateration error of a saved position (`max_trilateration_residual_m`) and how much an anchor with a weak first path counts (`nlos_threshold_db`, `nlos_weight`). The height of an anchor and of a tag, 0 m until set, is changed in a dialog opened by Change next to Height, in its row of the device list or in its popup on the map, an anchor's only while it is pinned to the open map. An anchor saves it with its placement, a tag with `PUT /api/devices/{id}/height`. The backend uses the first positioning config of the map, so a released slider updates it (`PATCH /api/maps/{id}/positioning-configs/{config_id}`) or creates it when the map has none. Unset values show the backend defaults, and Reset clears every value of the config. Each marker keeps where it is drawn in `useDrawnMarkerStore`, so the box with the selected device's details moves along with it. Only anchors can be dragged or placed on the map, and placing needs a scale. When the drag ends, the position is turned into meters and saved (`PUT /api/devices/{id}/placements/{map_id}`), which also pins the anchor to the map. Until then it stays in `useDevicePositionStore`, so the marker does not jump back. If saving fails, the anchor goes back and a toast says why.

An open tag row in the Tags section can scan on demand and choose which networks the tag scans. **Scan**, next to Last scan, sends `POST /api/devices/{id}/scan`, answered with `202`: the tag answers over MQTT, and its scan arrives later as a `wifi_scan` event (see [WebSocket](#websocket)). The command carries no id, so the first scan the tag reports after it ends the wait, whoever started it, and a tag that does not answer within 20 s ends it with a message in the row (`useWifiScanStore`, `src/stores/data/wifi-scan-store.ts`). The row lists the networks of the newest scan the page has received. Such a scan has no tag position. The backend saves it with the map the tag is pinned to, so its networks show up in the Networks section of that map, but not in the heatmaps, which only use scans with a position. The Networks section, the channel list and the heatmaps list the networks of the open map (`GET /api/wifi-networks?map_id=`). **Choose**, next to Scan filter, opens a dialog with the networks of the map the tag is pinned to (every known network while it is not pinned), plus the networks already chosen, and saves the choice with `PUT /api/devices/{id}/scan-config`, at most 50. No network chosen means no filter. Both calls answer `503` when the backend has no MQTT broker, and then nothing is saved.

For the interpolation and channel-scoring formulas and their assumptions, see
[Wi-Fi Heatmap Algorithms](../docs/frontend/wifi-heatmaps.md).

The heatmap shows one network at a time, chosen in the Network heatmap section. A sample is one Wi-Fi scan from `GET /api/maps/{id}/wifi-scans`: where the tag was and how strong each network was there. With Merge same SSID on, the samples of every access point with that SSID are put together, and each point takes its strongest access point. A scan carries every network, so choosing another network redraws the heatmap without a request, and the values on the map can list all networks. The list is read with the largest `limit` of the API, 5000, so older scans are left out for now. A new scan with a tag position arrives over the WebSocket (`map_wifi_scans:<map_id>`) and is added to the list, which is also read again by `useFallbackRefetchInterval`. Delete, right after the Scanned points label, turns the dots on and starts picking scans on the map (`useScanDeleteStore`, `useScanDeleteTool`): a click picks or unpicks a dot, a drag picks every dot in its rectangle, and Delete in the bar over the map sends them to `POST /api/maps/{id}/wifi-scans/delete`. Escape, Cancel, another map, a scale or a measurement ends it.

Only the scans that saw the chosen network count. A scan without it says nothing about it, since the tag may have scanned other networks only, so the heatmap does not fade there. The heatmap reaches only as far from a scan as the reach in Settings (3 m by default, 1 to 15 m): the area farther from every scan is cut out of the drawing (a contour of the distance to the nearest scan, used as a clip), and the cursor values say No data there. With the Floor plan layer off the heatmap is drawn fully opaque, because there is nothing to see through it. **Export PNG** in the map controls saves the whole map at the resolution of its image, whatever part is in view, with the visible layers and a footer that names the map, the network or channel and the time, with the color scale (`src/lib/map/map-export.ts`), and a toast names the saved file. The floor plan image is loaded with `crossOrigin`, so the canvas can be exported when the API is another origin.

The Channel heatmap section answers which channel to put an access point on. For the chosen channel (1 to 13) each scan adds up the networks it saw, each weakened by how little of its band overlaps the channel. Channels are taken as 20 MHz wide and 5 MHz apart, so a network on the same channel counts in full, the next ones 75%, 50% and 25%, and one four or more channels away not at all (`src/lib/wifi/channels.ts`). The signals are added as power in mW and shown in dBm. The scale is reversed: a strong signal is the busy end. The ranking lists the average over all scans of the map and marks the quietest channel.

It is an estimate. A scan reports how strong a network is, not how much it transmits, and the API does not say whether a network uses 20 or 40 MHz. The map shows one heatmap at a time, so the Channel heatmap and Network heatmap layers turn each other off.

## Mocks

With `VITE_API_MOCKS=true` in `.env`, [MSW](https://mswjs.io) answers the whole API in the browser, REST and the WebSocket, so the app runs without a backend:

```bash
VITE_API_MOCKS=true pnpm dev
```

The requests still go through Axios, the Orval hooks and `useWsStore`, and show up in the Network tab as served by the service worker. Nothing else in the app knows about the mocks. They only run on the dev server: a production build leaves them out.

**The backend is the source of truth.** The mocks answer like it does, and a change there is a change here:

- Paths, query parameters and bodies are checked with the Zod schemas Orval generates (`src/api/generated/**/*.zod.ts`). A request the backend would reject gets the same `422` with the same fields in `details`.
- Domain errors (`src/mocks/http/errors.ts`) repeat the status, `code` and `message` of `backend/src/ips/domains/*/errors.py`.
- Writes behave like the backend: what `PATCH` leaves alone and rejects, the checks of an uploaded image, the scale a new image clears, the order of the placement checks, what deleting a map cascades to.
- The WebSocket handler (`src/mocks/handlers/ws.ts`) follows `backend/src/ips/realtime/ws`: `connected`, `ping`/`pong`, subscriptions and the same validation errors. Orval generates no schemas for WebSocket messages, so its rules are copied from there. While a topic is subscribed it sends its events: every 250 ms the newest position of every tag on `uwb:<map_id>`, from the same generator as the REST answers, every 5 s a service message of every device on `service`, every 10 s a scan of every tag on the map, where it stands, on `map_wifi_scans:<map_id>` (kept, so the REST list has it too), every 2 s the service messages again as raw MQTT on `mqtt`, and on `wifi_scans` a scan 1.5 s after `POST /api/devices/{id}/scan`, from where the tag is (`publishMockEvent`). The mock broker is always up, so there is no `503`.

```text
src/mocks/
├── browser.ts        starts the worker with the scenario
├── handlers.ts       every handler, in one list
├── scenario.ts       ?mock= in the address
├── handlers/         one file per domain of the API, plus ws.ts
├── http/             responses, domain errors, request validation, paging, routes
├── db/               the entities in memory (db.ts), their seed, and the time series
├── fixtures/         seed data and the generators of time series, typed with the Orval models
└── assets/           the floor plan of the first mock map
```

Maps, images, positioning configs, devices and Wi-Fi networks live in `db` and change with writes until the page is reloaded. Telemetry, tag positions, Wi-Fi measurements and scans are generated when asked for, so they stay relative to now, and only for entities still in `db`.

Scenarios, picked under Settings → Mock API scenario (shown on the dev server with mocks on), or for one page with `?mock=` in the address. The worker reads the scenario when it starts, so a change reloads the page:

| Scenario  | REST                                       | WebSocket                                          |
| --------- | ------------------------------------------ | -------------------------------------------------- |
| `default` | seed data, 150 ms latency                  | the protocol of the backend                        |
| `empty`   | no maps, devices or networks               | as `default`                                       |
| `slow`    | seed data, 2.5 s latency                   | replies 2.5 s late                                 |
| `error`   | every call fails with `500 internal_error` | closes with `1011`, so the client ends up `failed` |

A call to `/api` that no handler answers is an error in the console instead of a request to the backend. To mock a new endpoint, add it to the file of its domain in `src/mocks/handlers/`: check the input with `validate()` and the generated schema, and answer failures with the functions of `src/mocks/http/errors.ts`.

- The browser stops an idle service worker, for example when the tab stays in the background. `src/mocks/browser.ts` registers the tab with the worker again every few seconds, otherwise the restarted worker would pass every request to the backend.
- `public/mockServiceWorker.js` is generated by `pnpm dlx msw init public/`. Run it again after upgrading `msw`.

## Browser storage

What the app keeps in the browser falls into three kinds, and the kind is part of the key. All keys are listed in `src/lib/storage/keys.ts`.

| Kind      | What belongs there                               | Where it is edited   |
| --------- | ------------------------------------------------ | -------------------- |
| settings  | How the app looks and behaves for this user      | The Settings dialog  |
| view      | Switches and choices of the sidebars and the map | Next to what they do |
| workspace | What is open                                     | Opening a floor plan |

| `localStorage` key         | Written by                              | Holds                                                                   |
| -------------------------- | --------------------------------------- | ----------------------------------------------------------------------- |
| `ips.settings`             | `src/stores/ui/settings-store.ts`       | Theme, debug info, look of the markers, the heatmap and the scan points |
| `ips.view.layers`          | `src/stores/ui/map-layers-store.ts`     | Which map layers are visible                                            |
| `ips.view.heatmap`         | `src/stores/ui/heatmap-store.ts`        | Chosen network and channel, and the switches of the heatmap sections    |
| `ips.view.sidebar`         | `src/stores/ui/sidebar-store.ts`        | Which sections and rows are open                                        |
| `ips.workspace.floor-plan` | `src/lib/storage/floor-plan-storage.ts` | The open floor plan: its map id                                         |

A value added to the Settings dialog goes to `useSettingsStore`, except the Positioning section, which is server data of the map. A switch in a sidebar or on the map goes to the store of its feature. Of server data only ids are stored. Every store checks what it reads back, so a value from an older version falls back to its default. `index.html` reads the theme from `ips.settings` before the app loads.

## WebSocket

There is one native `WebSocket`, owned by `useWsStore` (`src/stores/data/ws-store.ts`). Its URL is `VITE_API_URL` plus `/api/ws`, with `http` replaced by `ws`. Orval generates the message types (`ServerMessage`, `ClientMessage`) but no hooks and no Zod schemas for them. Components use the hooks in `src/hooks/ws`, not the store directly.

| Hook                     | What it does                                                                                                                             |
| ------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------- |
| `useWsTopics(topics)`    | Asks the server for events on these topics while mounted                                                                                 |
| `useWsMessage(type, fn)` | Calls `fn` for every server message of that `type`                                                                                       |
| `useWsRequest()`         | Returns `request(message)`, a Promise of the server's reply                                                                              |
| `useWsStatus()`          | `status` (`idle`, `connecting`, `open`, `reconnecting`, `failed`) and `lastError`, the last error message from the server as a `WsError` |

The connection is lazy. It opens on the first topic or request, and closes with code `1000` five seconds after the last topic is released and the last reply has arrived. Nothing is sent until the server says `connected`. Earlier messages wait in a queue. After every reconnect the client subscribes again, because subscriptions belong to a single connection.

```tsx
useWsTopics([uwbTopic(mapId)])
useWsMessage('uwb', ({ position }) => {
  queryClient.setQueryData(getListTagPositionsQueryKey(params), [position])
})

const request = useWsRequest()
const pong = await request({ type: 'ping' })
```

`useWsTopics` decides what the server sends. `useWsMessage` decides what to do with each `type`. Domain events do not carry the topic name. Topic names are built in `src/lib/ws-topics.ts`, like on the backend.

The server sends four independent events, handled separately:

| Topic                     | Event           | Hook                   | Written to                                                                                           |
| ------------------------- | --------------- | ---------------------- | ---------------------------------------------------------------------------------------------------- |
| `uwb:<map_id>`            | `uwb`           | `useUwbEvents`         | the tag's entry in the newest positions of the map                                                   |
| `service`                 | `service`       | `useServiceEvents`     | `state` and `last_seen_at` of the device in the device lists                                         |
| `wifi_scans`              | `wifi_scan`     | `useWifiScanEvents`    | the tag's newest scan in `useWifiScanStore`; the network lists are read again                        |
| `map_wifi_scans:<map_id>` | `map_wifi_scan` | `useMapWifiScanEvents` | a new point in the heatmap scans of the map, while a heatmap is on; the network lists are read again |

With **Show debug info** on, a bug button in the navbar opens the MQTT messages panel (`MqttDebugSheet`). While it is open, `useMqttDebugEvents` subscribes to `mqtt` and keeps every `mqtt_message` (each raw message the backend got from the broker and what it did with it) in `useMqttDebugStore`, newest 500 first, until the page is reloaded. It can be filtered by topic or payload, paused and cleared.

With **Show debug info** on, the popup of a device on the map also lists the UWB ranging of the newest positions (`anchors` of `TagPositionResponse`, collected by `deviceRangings` in `lib/devices.ts`): a tag its anchors, an anchor the tags that ranged it, with distance, RSSI, FPP and their difference. A difference above 6 dB is marked as a likely non-line-of-sight reading.

An event carries the models of the REST answers, so it goes into the TanStack Query cache of the matching query (except `wifi_scan`: a scan is not tied to a map, so it cannot patch the per-map lists), and the components read it as if it came from REST. The server does not replay events: once a query has data it keeps a refetch from `useFallbackRefetchInterval`, 60 s while the WebSocket is open and 15 s while it is not. Do not put high-frequency events in `useState`.

`request` adds an `id` and waits for the reply with the same `request_id`. It rejects with a `WsError` (`src/api/error.ts`), shaped like `ApiError`: `kind` is `server` (the server answered with an `ErrorMessage`, kept in `body`, with `code` and `details`), `timeout` (no reply within 10 s) or `disconnected`. `messageId` is the `id` the client gave the message, not a request id from the backend logs. `errorMessage(error)` turns it into text, as for REST. It can serve as a `mutationFn` for `useMutation`. Each client message type has a reply type in `WsReplies` in the store. A new client message type will not compile until it gets an entry there.

| Close code                                    | Client                                                           |
| --------------------------------------------- | ---------------------------------------------------------------- |
| `1000`                                        | This client closed on purpose (no topics left). No reconnect     |
| `1003`                                        | The server rejected a frame. A bug on this side, so no reconnect |
| `1006`, `1011`, `1012`, `1013`, anything else | Reconnect with backoff from 0.5 s up to 30 s, jittered by ±20%   |

A rejected `Origin` looks like `1006` in the browser, so it cannot be told apart by its code. After 5 attempts in a row without a `connected`, `status` becomes `failed` and the client tries once a minute instead, until a connection succeeds or nobody needs one. A ping goes out every 25 s. If no pong arrives within 10 s, the socket is closed with `4000` and reconnected. Pending requests are rejected on every close. Incoming events only call handlers, so they do not re-render anything.

One connection can subscribe to at most 50 topics. With an empty `VITE_API_URL` the WebSocket goes through the same proxy as the REST calls.

## Lint and format

- **Oxlint** — `.oxlintrc.json`. `pnpm lint`
- **Oxfmt** — `.oxfmtrc.json`. `pnpm fmt` / `pnpm fmt:check`
- Both run only inside `frontend/`. In VS Code, Oxc format-on-save applies to JS/TS/CSS/HTML in this package, not to the rest of the repo.

Ignored by lint and format:

- `src/components/ui/` — Shadcn components, leave them as generated
- `src/api/generated/` — Orval codegen
- `src/routeTree.gen.ts` — TanStack Router codegen (committed, do not edit)

## Structure

```text
frontend/
├── public/                 # static files
├── src/
│   ├── api/                # HTTP client
│   │   ├── client.ts       # Axios + Orval mutator
│   │   ├── query-client.ts # TanStack Query client
│   │   ├── error.ts        # message of an API error
│   │   └── generated/      # generated client
│   ├── components/
│   │   ├── common/         # building blocks shared by the features
│   │   ├── dashboard/      # the dashboard: map, sidebars, floor plan, heatmaps
│   │   ├── layout/         # navbar
│   │   ├── settings/       # Settings dialog
│   │   └── ui/             # Shadcn
│   ├── hooks/
│   │   ├── api/            # backend endpoints (Orval hooks)
│   │   ├── ws/             # WebSocket
│   │   ├── map/            # the map: viewport, tools, heatmap, floor plan
│   │   └── ui/             # generic UI hooks
│   ├── lib/                # helpers without React state (color.ts, math.ts, format.ts...)
│   │   ├── map/            # geometry, scale, colors, markers
│   │   ├── heatmap/        # contours, samples, inspected values
│   │   ├── wifi/           # network names, channel interference
│   │   └── storage/        # browser storage keys, floor plan file
│   ├── mocks/              # MSW handlers and fixtures
│   ├── routes/             # file-based routes
│   │   ├── __root.tsx      # root layout
│   │   └── index.tsx       # home page
│   ├── stores/
│   │   ├── data/           # domain state
│   │   │   ├── selection-store.ts  # selected map and device
│   │   │   ├── wifi-scan-store.ts  # scans waiting for a tag, newest scan of each tag
│   │   │   └── ws-store.ts         # WebSocket for /api/ws
│   │   └── ui/             # settings and view state
│   ├── env.ts              # checked env values
│   ├── main.tsx            # app bootstrap
│   ├── router.tsx          # router instance
│   ├── routeTree.gen.ts    # generated route tree
│   ├── index.css           # global styles
│   └── vite-env.d.ts       # client env types
├── orval.config.ts
├── vite.config.ts          # Vite config
├── Dockerfile              # production image
└── nginx.conf.template     # SPA server and /api proxy
```

The `@/` alias points at `src/`.

Add new pages as files in `src/routes/` — the Vite plugin updates `routeTree.gen.ts`.

## Docker

The image builds the app and serves it with nginx, which also forwards `/api` and the WebSocket to the backend. The app and the API share one origin, so the image works on any host.

The build generates the API client, so it needs the spec from `backend/`. From this directory:

```bash
docker build --build-context spec=../backend -t ips-frontend .
docker run -p 8080:80 -e API_UPSTREAM=http://host.docker.internal:8000 ips-frontend
```

- `API_UPSTREAM` is where nginx finds the backend, read when the container starts. In Compose it would be the service, e.g. `http://api:8000`.
- The backend checks the origin of WebSocket connections against `CORS_ORIGINS`, so that list must include the address the app is opened at (here `http://localhost:8080`). REST calls do not need it.
- `--build-arg VITE_API_URL=https://api.example.com` builds an image that calls a backend on another origin instead.
