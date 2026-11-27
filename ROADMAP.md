# World Travels roadmap

Build order approved by the owner. Items 1–4 are implemented, finish-reviewed and live in v2.1.0:

1. **Implemented:** Forecast-driven aurora curtains — NOAA OVATION, with a clearly labelled studio example.
2. **Implemented:** Weather in pinned place details — Open-Meteo model data, loaded on selection.
3. **Implemented:** Upcoming rocket launch pads — The Space Devs, served through an hourly GitHub-hosted snapshot.
4. **Implemented:** Recent earthquake layer — USGS observations, optional magnitude-scaled rings.
5. **Queued:** Movie spacecraft sprite pack — optional fictional visitors: Nostromo (Alien), Endurance (Interstellar), Death Star (Star Wars). Detailed cinematic transparent cutouts; one selected visitor at a time; separate from the tracked ISS. Asset work is queued; the first built-in generation attempt failed, so there are no placeholder ship controls in the app.

Keep the globe uncluttered, preserve pause/reduced motion, retain private Mac editing and the curated 48-place public list. Earlier source and deployment restore points remain intact. No change to portfolio privacy or the private hello-world archive.

The first [hourly launch refresh run](https://github.com/markgroche/world-travels/actions/runs/46075343647) passed fetch, snapshot publication and Pages rebuild request on 27 November 2026. Layer verification: build/lint/public guard and 24 tests pass; desktop/phone captures and a fresh independent ship review were completed. The v2.1.0 UI is published and its live JavaScript bundle was verified byte-for-byte against the reviewed build.
