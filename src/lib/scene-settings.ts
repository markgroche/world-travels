export const initialSettings = {
  rotationSpeed: 0.012, cityLights: 0.85, clouds: 0.4, sunlightNow: true, timeOfDay: 12,
  showAurora: true, auroraStudio: false, auroraBrightness: 1.2, showWeather: true, showLaunches: false, showQuakes: false,
  showPlaces: true, showArcs: false, markerScale: 1,
  cameraDistance: 3.7, atmosphereOpacity: 0.6, starOpacity: 0.85, meteorCount: 5, meteorSpeed: 1,
};
export type SceneSettings = typeof initialSettings;
