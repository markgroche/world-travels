# World Travels roadmap

Build order approved by the owner. The following layers and event-control refinements are implemented and published in v2.2.0:

1. **Forecast-driven aurora curtains** — NOAA OVATION, with a clearly labelled studio example.
2. **Weather in pinned place details** — Open-Meteo model data, loaded on selection.
3. **Upcoming rocket launch pads** — The Space Devs, served through an hourly GitHub-hosted snapshot.
4. **Recent earthquake layer** — USGS observations, optional magnitude-scaled rings.
5. **Movie spacecraft** — optional fictional visitors, default None, with shared pause, Earth occlusion and separate actual ISS observations.

The v2.3.0 spacecraft extension is published, with independent visual review complete (**ship**). Complete GLB models replace the earlier PNG cutouts: Nostromo by doclusifer2, Endurance by devanshujha and Death Star II by N8. CC BY 4.0 credits, source metadata and checksums ship with the assets. Only the selected model loads; local loading/error states and retry keep failures independent. Camera movement reveals real geometry, and lighting follows the Earth's sun frame.

The main-page native **Spacecraft** selector stays visible with Scene controls closed and synchronizes with settings. Initial selection/resize framing preserves the complete model; later camera distance and physical orbit change its apparent scale. Persistent fiction labels and the existing pause, reduced-motion and hidden-tab behavior remain.

Public Launches/Earthquakes switches share state with Scene controls. Purple rocket beacons aggregate sites while retaining all missions in native selection; warm epicentres identify quakes. Visible-event picking supersedes overlapping invisible place targets.

Current verification: build, lint and public-output guard pass, along with 28 unit tests. Production-browser checks cover desktop, phone and compact-window layouts, all three models, None/selected states, a second perspective, synchronized selection and pause, with no warnings or errors in the checked sessions. Hardware FPS, physical touch, assistive technology, OS preference emulation and deliberate offline/model-failure injection remain unmeasured.

Keep the globe uncluttered, preserve private Mac editing and the curated 48-place public list, and retain the excluded personal location. Source/static v2.2.0 restore points and local archives remain intact. Portfolio privacy and the private hello-world archive remain unchanged; Aetheria and broader cleanup are deferred.

The first [hourly launch refresh run](https://github.com/markgroche/world-travels/actions/runs/46075343647) passed fetch, snapshot publication and Pages rebuild request on 27 November 2026.
