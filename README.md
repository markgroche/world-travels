# World Travels

A 3D playground for learning cameras, movement, animation and shaders by building an explorable Earth. Built with React, TypeScript, Three.js, React Three Fiber and drei.

[Explore World Travels](https://markgroche.github.io/world-travels/). This is the current display version. The original `hello-world` repository is retained separately as an archive; its history is not imported here.

## Explore

- Drag to orbit; scroll or pinch to zoom.
- Hover a saved place for its city/country and approximate coordinates (two decimals), or tap/click to pin the box. Use **Close**, **Escape** or blank canvas to dismiss it. Labels follow their node and hide behind Earth.
- Keyboard users can select **Place details** in **Scene controls** to read the same place label and coordinates, including places on the far side.
- Follow the ISS using current geographic coordinates and altitude, then drag to regain camera control.
- Open **Scene controls** for clouds, night lights, atmosphere, stars, saved places, optional decorative arcs and meteor trails, plus the **Live layers** controls below.
- Disable **Sunlight now** to explore studio lighting. **Pause motion** stops decorative animation; live position updates continue. Reduced-motion preferences start the scene paused.
- Set **Cloud layer** to zero for a clear Earth. Clouds are illustrative, not live weather.

Desktop uses 4096px Earth/cloud textures; phones use 2048px variants and a lower pixel-ratio cap. Clouds rotate separately above the surface. Day/night light follows the provider's solar coordinates, with an approximate UTC/seasonal fallback when data is unavailable.

## Live layers

Use the small **Launches** and **Earthquakes** switches below the toolbar, or their synchronized checkboxes in **Scene controls → Live layers**. Feed dates, retry controls and native event selectors remain there. Aurora and pinned-place weather start enabled. Purple rocket beacons identify launch sites; duplicate sites share a beacon while every mission remains selectable. Warm epicentres distinguish earthquakes.

| Layer | Use and source |
|---|---|
| Aurora curtains | [NOAA OVATION](https://services.swpc.noaa.gov/json/ovation_aurora_latest.json) forecast geography and strength guide polar curtains, best seen on the night side. Height and shimmer are illustrative. Select **Studio example** to inspect a labelled illustrative oval; it never substitutes for a failed forecast. |
| Place weather | Pin a saved city, or choose **Place details** with the keyboard, to load [Open-Meteo](https://open-meteo.com/en/docs) model temperature, conditions, wind and cloud cover. Units are °C, km/h and %, with UTC timestamps. Hovering makes no weather request; the globe's cloud texture remains illustrative. |
| Upcoming launch pads | Enable the layer and select a marker or **Launch details**. [The Space Devs / Launch Library 2](https://thespacedevs.com/llapi) supplies the next eight launches through a small same-origin snapshot. Launch times may change; missing pad coordinates stay off the map. |
| Recent earthquakes | Enable the layer and select a marker or **Earthquake details**. The [USGS M2.5+ past-day feed](https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/2.5_day.geojson) supplies event observations, UTC times and depth. At most 48 events are mapped; rings illustrate magnitude, not a predicted impact area. |

Enabled feeds refresh while the tab is visible: aurora and earthquakes every five minutes, weather every fifteen minutes, and the launch snapshot hourly. Responses are validated and cached; source dates, cached/empty/unavailable states and retry controls keep failures independent of Earth and ISS. Outdated aurora forecasts hide the curtains; launch snapshots older than 24 hours are rejected. **Pause motion**, reduced-motion defaults and hidden-tab handling share the scene's animation path; pausing does not stop data updates.

The launch provider rejects browser Origin requests, so `scripts/update-launches.mjs` fetches the snapshot on the server side without an API key. `.github/workflows/refresh-launches.yml` refreshes the published snapshot hourly and requests a Pages rebuild. Its [first hosted run](https://github.com/markgroche/world-travels/actions/runs/46075343647) passed on 27 November 2026. A manual refresh is also available through GitHub Actions or `npm run refresh:launches` before a local build. No new hosted backend is needed.

## Movie spacecraft

Choose **Spacecraft** on the main page for Nostromo (Alien), Endurance (Interstellar) or Death Star II (Star Wars). The native selector stays available with **Scene controls** closed and shares its selection with **Movie spacecraft → Space visitor in settings**. **None** is the default; one visitor appears at a time. Its persistent caption identifies fiction; scale, orbit and orientation are illustrative, and actual ISS observations stay separate.

Visitors are complete local glTF/GLB models, with changing visible geometry as you orbit the camera and directional lighting tied to the Earth's sunlight. Earth occludes them naturally. Selection and resizing frame the initial model; later motion and camera distance change its apparent size. **Pause motion**, reduced-motion defaults and hidden-tab handling govern animation. Only the selected model loads; loading and failure messages stay local, with retry beside the page selector.

The assets are `public/spacecraft/models/nostromo.glb`, `endurance.glb` and `death-star.glb`. Nostromo is by **doclusifer2**, Endurance by **devanshujha** and Death Star II by **N8**, under CC BY 4.0. [Credits and modifications](public/spacecraft/CREDITS.md) and [source metadata with checksums](public/spacecraft/sources.json) accompany them. Geometry is Draco-compressed and textures use WebP; optimization preserves the complete geometry. The former PNG cutouts have been removed from this version.

The v2.3.0 model update is live. Its independent visual review is complete (**ship**); the published bundle and all three GLBs match the verified build byte-for-byte. The hosted v2.2.0 release and its image assets remain recoverable through the `v2.2.0` / `deployed-v2.2.0` restore points and local release archives. Earlier restore points remain available.

## ISS data

[Where the ISS at?](https://wheretheiss.at/w/developer) supplies the position, altitude in kilometres and velocity in kilometres/hour. No API key or location permission is needed.

The app polls every 10 seconds while visible. Every five minutes it requests ten orbital samples spanning 30 minutes before and 60 minutes after the request. The line interpolates those samples; it is an approximate ground-relative path, not an inertial orbital simulation. The station model is enlarged for visibility and its orientation is illustrative, not live attitude. Camera transitions interpolate observations without claiming second-by-second telemetry.

Observations older than 45 seconds lose the live label. Failures retain the last known position with its timestamp, disable follow, and back off requests. Rate-limit responses are respected, including manual retry. Returning to the tab resumes polling.

The station uses the unmodified 39,708-byte [NASA ISS(A) model](https://science.nasa.gov/3d-resources/international-space-station-iss-a/), credited to NASA / Ames Research Center, with a local Draco decoder. The local asset is `public/models/iss-nasa.glb`; its source/usage links and SHA-256 checksum are in `public/models/iss-nasa.source.json`. A small dot remains while the model loads or if loading fails; Earth and telemetry are independent of model loading.

Shooting stars and connecting arcs are decorative effects, not tracked astronomical events or actual flights.

## Develop and verify

```sh
npm ci
npm run dev
npm run build
npm run lint
npm run test:unit
```

The 28-test suite checks geographic orientation, ISS sampling/freshness/rate limits, provider data validation and units, NOAA grids, launch snapshot expiry, route geometry, the owner/export boundary, event/place hit arbitration, initial visitor framing and local model integrity/provenance. Run `npm run preview` to serve the production build locally. GitHub Pages uses relative assets (`base: './'`). The existing `npm run deploy` command publishes `dist` to `gh-pages`.

The v2.3.0 implementation passes build, lint, public-output checks and 28 unit tests, including in a clean public checkout. The local owner-server tests require permission to bind localhost. Production-browser checks cover desktop, phone and compact-window layouts, all three models, None/selected controls, a second camera perspective, selection synchronization and pause behavior, with no warnings or errors in the checked sessions. Hardware FPS, physical touch, assistive technology, OS motion-preference emulation and deliberate offline/model-failure injection have not been measured. Independent final review is complete with disposition **ship**; v2.3.0 is published, with its bundle and all three GLBs verified byte-for-byte.

## Textures

- Day and night maps are retained from the original repository (`b378fcb5c6c8fdcb1c1e3385077e5bb6bfc0260f`). Their original external attribution was not recorded; this revision does not invent one. Optimized WebP variants derive from those files.
- Cloud coverage: blue channel of [Three.js r179's packed Earth map](https://github.com/mrdoob/three.js/blob/r179/examples/textures/planets/earth_bump_roughness_clouds_4096.jpg), used as in its Earth example.
- Ocean reflectivity: [Three.js r179's specular map](https://github.com/mrdoob/three.js/blob/r179/examples/textures/planets/earth_specular_2048.jpg).
- Three.js example license is included in `public/textures/THREE-LICENSE.txt`. Source provenance is also embedded in each raster.

## Rollback checkpoint

Before this iteration, the exact source, deployed files and full Git history were saved in the working project's `../backups/world-travels-before-iss-2026-11-27/`, with SHA-256 checksums and `RESTORE.md`.

Original source: `b378fcb5c6c8fdcb1c1e3385077e5bb6bfc0260f`.
Original deployment: `ab5aa3a9b1a629d6e48c102d2cd5f917752b73c1`.

Source/deployment restore points preserve earlier releases, including v2.0.0, v2.1.0 and v2.2.0. The original backup directory and later release archives are local and are not part of the public deployment.

## Owner-only place editing on your Mac

On your Mac, double-click `Open Place Editor.command`, or run `npm run admin` from this repository. The launcher reopens an existing editor session, or starts the editor and local globe preview. Keep its terminal running while editing; stop it with Ctrl-C when done. No new service or cloud login is needed. The editor is a separate local page at `http://127.0.0.1:3140/`; the public globe has no admin button.

Use **Add place**, or find an existing city/country, then edit its coordinates, hub status, connection and colour. Removing a country removes its saved cities and clears affected connections. Removal asks for confirmation. Saving updates the local preview. **Publish globe** asks for confirmation, builds the site and uses the existing GitHub Pages deployment command with this Mac's Git credentials. Nothing in the browser stores a GitHub token.

Owner records are in `../private/world-travels/places.json`, outside this Git repository. Every edit saves a private backup under `../private/world-travels/backups/`. Keep that folder backed up separately: a Git clone intentionally does not include it. A fresh clone displays the curated 48-place public snapshot in `data/places.snapshot.json`; it does not gain access to the owner's editing records. Owner saves refresh that public snapshot and the local preview. Commit snapshot updates when updating source; **Publish globe** deploys the current built data to `markgroche/world-travels`.

The editor listens only on `127.0.0.1:3140`. A random private launch capability unlocks a local HttpOnly/SameSite session; write requests also require the correct origin and CSRF token. Another visitor cannot edit the shared data through the public website because there is no public write endpoint or editor bundle. This boundary assumes your Mac/user account and private launch link remain under your control.

At the user’s request, the public build now contains each marker’s city/country display label, coordinates, appearance and connection indexes. Labels are composed from city and country; private owner IDs, full edit records, backups and launch/session credentials are omitted. **Public labels and drawable coordinates remain inspectable.** The public repository starts with clean history; earlier commits remain in the separate private `hello-world` archive. Previously disclosed locations cannot be recalled from copies others may have retained. A private repository alone would not make a public Pages website private.

Nassau is a hub connected to Cork as a decorative arc, not a claim about a particular flight route. Its city-centre coordinates use the [United Nations city database](https://ungegn.un.org/dashboard/cities/details?id=215).

Builds run `check:public` automatically to reject owner/editor files and non-public data fields in the output. On 27 November 2026, Gitleaks 8.30.1 scanned all fetched Git refs, current working files and the production output with no credential findings. This is a scoped scan, not a guarantee that no secret can ever be introduced. Environment files and common key files are ignored by Git; private paths are blocked by the local preview server.

## HDR assessment

The scene already uses WebGL. Its Earth is shaded by custom sun, ocean, cloud and atmosphere calculations. Three.js supports HDR linear colour and HDR environment lighting; environment maps are especially useful for physically based reflective materials. Adding an environment map does not automatically light this custom Earth shader. For this build, preserving the directional sunlight and tuned colour pipeline is more useful than adding an HDR environment texture. No claim of true HDR display output is made. See [Three.js colour management](https://threejs.org/manual/en/color-management.html) and its [HDR environment example](https://threejs.org/examples/webgl_materials_envmaps_hdr.html).

## Route flow and marker contrast

Saved places use dark surface backing so their coloured lenses stay distinct over bright night-map cities. The default night-light intensity is moderated; it remains adjustable in Scene controls.

Configured hub connections and optional **Decorative arcs** use the same instanced ribbon renderer. Trails face the camera, maintain a readable screen width, ease from departure toward the destination, and finish with an arrival pulse. Decorative traffic is limited to five routes on desktop and three on phones. These remain illustrative connections, not live flight data. Pause/reduced-motion defaults hold the animation state; hidden tabs do not advance route clocks.

The renderer uses three shared passes per route batch (contrast backing, coloured ribbon, endpoint pulses), rather than rebuilding tubes every frame. It adds no dependency or HDR/bloom pipeline. Geometry checks include antipodal, polar, short and antimeridian routes and coincident endpoints.

The approach draws on [Shopify Engineering's BFCM globe explanation](https://shopify.engineering/how-we-built-shopifys-bfcm-2023-globe): camera-facing strips, time/UV-driven trails and instancing. The globe's existing visual identity and personal data remain its own.
