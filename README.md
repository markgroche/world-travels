# World Travels

A 3D playground for learning cameras, movement, animation and shaders by building an explorable Earth. Built with React, TypeScript, Three.js, React Three Fiber and drei.

[Explore World Travels](https://markgroche.github.io/world-travels/). This is the current display version. The original `hello-world` repository is retained separately as an archive; its history is not imported here.

## Explore

- Drag to orbit; scroll or pinch to zoom.
- Hover a saved place for its city/country and approximate coordinates (two decimals), or tap/click to pin the box. Use **Close**, **Escape** or blank canvas to dismiss it. Labels follow their node and hide behind Earth.
- Keyboard users can select **Place details** in **Scene controls** to read the same place label and coordinates, including places on the far side.
- Follow the ISS using current geographic coordinates and altitude, then drag to regain camera control.
- Open **Scene controls** for clouds, night lights, atmosphere, stars, saved places, optional decorative arcs and meteor trails.
- Disable **Sunlight now** to explore studio lighting. **Pause motion** stops decorative animation; live position updates continue. Reduced-motion preferences start the scene paused.
- Set **Cloud layer** to zero for a clear Earth. Clouds are illustrative, not live weather.

Desktop uses 4096px Earth/cloud textures; phones use 2048px variants and a lower pixel-ratio cap. Clouds rotate separately above the surface. Day/night light follows the provider's solar coordinates, with an approximate UTC/seasonal fallback when data is unavailable.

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

The unit suite checks coordinate orientation/altitude, the ten-sample request window, malformed data, freshness, provider rate limits, abort forwarding and solar positioning. Run `npm run preview` to serve the production build locally. GitHub Pages uses relative assets (`base: './'`). The existing `npm run deploy` command publishes `dist` to `gh-pages`.

## Textures

- Day and night maps are retained from the original repository (`b378fcb5c6c8fdcb1c1e3385077e5bb6bfc0260f`). Their original external attribution was not recorded; this revision does not invent one. Optimized WebP variants derive from those files.
- Cloud coverage: blue channel of [Three.js r179's packed Earth map](https://github.com/mrdoob/three.js/blob/r179/examples/textures/planets/earth_bump_roughness_clouds_4096.jpg), used as in its Earth example.
- Ocean reflectivity: [Three.js r179's specular map](https://github.com/mrdoob/three.js/blob/r179/examples/textures/planets/earth_specular_2048.jpg).
- Three.js example license is included in `public/textures/THREE-LICENSE.txt`. Source provenance is also embedded in each raster.

## Owner-only place editing on your Mac

On your Mac, double-click `Open Place Editor.command`, or run `npm run admin` from this repository. The launcher reopens an existing editor session, or starts the editor and local globe preview. Keep its terminal running while editing; stop it with Ctrl-C when done. No new service or cloud login is needed. The editor is a separate local page at `http://127.0.0.1:3140/`; the public globe has no admin button.

Use **Add place**, or find an existing city/country, then edit its coordinates, hub status, connection and colour. Removing a country removes its saved cities and clears affected connections. Removal asks for confirmation. Saving updates the local preview. **Publish globe** asks for confirmation, builds the site and uses the existing GitHub Pages deployment command with this Mac's Git credentials. Nothing in the browser stores a GitHub token.

Owner records are in `../private/world-travels/places.json`, outside this Git repository. Every edit saves a private backup under `../private/world-travels/backups/`. Keep that folder backed up separately: a Git clone intentionally does not include it. A fresh clone displays the curated public snapshot in `data/places.snapshot.json`; it does not gain access to the owner's editing records. Owner saves refresh that public snapshot and the local preview. Commit snapshot updates when updating source; **Publish globe** deploys the current built data to `markgroche/world-travels`.

The editor listens only on `127.0.0.1:3140`. A random private launch capability unlocks a local HttpOnly/SameSite session; write requests also require the correct origin and CSRF token. Another visitor cannot edit the shared data through the public website because there is no public write endpoint or editor bundle. This boundary assumes your Mac/user account and private launch link remain under your control.

At the user’s request, the public build now contains each marker’s city/country display label, coordinates, appearance and connection indexes. Labels are composed from city and country; private owner IDs, full edit records, backups and launch/session credentials are omitted. **Public labels and drawable coordinates remain inspectable.** This repository starts with a clean release history. The original repository is retained separately; making it private cannot recall copies or forks that were already public.

Nassau is a hub connected to Cork as a decorative arc, not a claim about a particular flight route. Its city-centre coordinates use the [United Nations city database](https://ungegn.un.org/dashboard/cities/details?id=215).

Builds run `check:public` automatically to reject owner/editor files and non-public data fields in the output. Environment files and common key files are ignored by Git; private paths are blocked by the local preview server.

## HDR assessment

The scene already uses WebGL. Its Earth is shaded by custom sun, ocean, cloud and atmosphere calculations. Three.js supports HDR linear colour and HDR environment lighting; environment maps are especially useful for physically based reflective materials. Adding an environment map does not automatically light this custom Earth shader. For this build, preserving the directional sunlight and tuned colour pipeline is more useful than adding an HDR environment texture. No claim of true HDR display output is made. See [Three.js colour management](https://threejs.org/manual/en/color-management.html) and its [HDR environment example](https://threejs.org/examples/webgl_materials_envmaps_hdr.html).

## Route flow and marker contrast

Saved places use dark surface backing so their coloured lenses stay distinct over bright night-map cities. The default night-light intensity is moderated; it remains adjustable in Scene controls.

Configured hub connections and optional **Decorative arcs** use the same instanced ribbon renderer. Trails face the camera, maintain a readable screen width, ease from departure toward the destination, and finish with an arrival pulse. Decorative traffic is limited to five routes on desktop and three on phones. These remain illustrative connections, not live flight data. Pause/reduced-motion defaults hold the animation state; hidden tabs do not advance route clocks.

The renderer uses three shared passes per route batch (contrast backing, coloured ribbon, endpoint pulses), rather than rebuilding tubes every frame. It adds no dependency or HDR/bloom pipeline. Geometry checks include antipodal, polar, short and antimeridian routes and coincident endpoints.

The approach draws on [Shopify Engineering's BFCM globe explanation](https://shopify.engineering/how-we-built-shopifys-bfcm-2023-globe): camera-facing strips, time/UV-driven trails and instancing. The globe's existing visual identity and personal data remain its own.
