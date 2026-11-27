# World Travels roadmap

Build order approved by the owner. Items 1–4 are implemented, finish-reviewed and live in v2.1.0. Item 5 and event-control refinements are implemented for v2.2.0; deployment is pending:

1. **Implemented:** Forecast-driven aurora curtains — NOAA OVATION, with a clearly labelled studio example.
2. **Implemented:** Weather in pinned place details — Open-Meteo model data, loaded on selection.
3. **Implemented:** Upcoming rocket launch pads — The Space Devs, served through an hourly GitHub-hosted snapshot.
4. **Implemented:** Recent earthquake layer — USGS observations, optional magnitude-scaled rings.
5. **Implemented, reviewed; deployment pending:** Sourced Nostromo (Alien), high-fidelity Endurance (Interstellar) and Death Star II (Star Wars) images. Native Space visitor selection defaults to None, one fictional visitor at a time, with persistent labeling, shared pause, Earth occlusion and local load errors. Actual ISS observations stay separate. CC BY 4.0 credits/source metadata ship in `public/spacecraft/`; the full Death Star model is excluded.

Small public Launches/Earthquakes switches share state with Scene controls. Purple rocket beacons aggregate sites while retaining all missions in native selection; warm epicentres identify quakes. Visible-event picking supersedes overlapping invisible place targets. Camera/viewport-aware selection and resize framing preserves complete initial sprites; later motion remains a 3D orbit.

Keep the globe uncluttered, preserve pause/reduced motion, retain private Mac editing and the curated 48-place public list. Earlier source and deployment restore points remain intact. No change to portfolio privacy or the private hello-world archive.

The first [hourly launch refresh run](https://github.com/markgroche/world-travels/actions/runs/46075343647) passed fetch, snapshot publication and Pages rebuild request on 27 November 2026. Layer verification: build/lint/public guard and 24 tests pass; desktop and phone checks and an independent review were completed. The v2.1.0 UI is published and its live JavaScript bundle was verified byte-for-byte against the reviewed build.

Spacecraft verification: build/lint/public guard and 27 tests pass, also in a clean public checkout; desktop/phone/tall-desktop captures are inspected. Provenance 3/0 missing; detector `[]`. Independent review accepted the visuals and cleared the event-picking and initial/resized framing corrections. Hardware FPS, physical touch, assistive technology, OS preference emulation and deliberate offline/image-failure injection remain unmeasured. Root design files are unchanged.
