import { Component, Suspense, useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { OrbitControls, useProgress } from '@react-three/drei';
import { SceneControls } from './components/SceneControls';
import { initialSettings } from './lib/scene-settings';
import { Group } from 'three';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import Earth from './components/Earth';
import Starfield from './components/Starfield';
import LocationMarkers from './components/LocationMarkers';
import { Atmosphere } from './components/Atmosphere';
import { TravelArcs } from './components/TravelArcs';
import { HubConnections } from './components/HubConnections';
import { ShootingStarsSmooth } from './components/ShootingStarsSmooth';
import { IssOrbit } from './components/IssOrbit';
import { SceneCamera } from './components/SceneCamera';
import { useIss } from './hooks/useIss';
import { useMediaQuery } from './hooks/useMediaQuery';
import { useLocations } from './hooks/useLocations';
import { PlaceLabelAnchor } from './components/PlaceLabelAnchor';
import { placeCoordinates } from './lib/place-details';
import { signalIsFresh, sunPoint, toGlobePoint } from './lib/orbit';
import './App.css';

const showPlaceIndex=(hovered:number|null,pinned:number|null)=>hovered??pinned;

function useClock() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);
  return now;
}

class SceneBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() {
    if (this.state.failed) return <div className="scene-fallback" role="alert">
      <h2>The 3D scene couldn't start.</h2><p>Try reloading, or use a browser with WebGL enabled. Live station data is still available.</p>
      <button onClick={() => location.reload()}>Reload scene</button>
    </div>;
    return this.props.children;
  }
}

function LoadingStatus() {
  const { active, progress } = useProgress();
  return active ? <div className="scene-loading" role="status">Preparing Earth <span>{Math.round(progress)}%</span></div> : null;
}

type WorldProps = {
  paused: boolean; rotation: number;
  children: ReactNode;
};
function World({ paused, rotation, children }: WorldProps) {
  const ref = useRef<Group>(null);
  useFrame((_, delta) => { if (ref.current && !paused) ref.current.rotation.y += Math.min(delta, 0.1) * rotation; });
  // The Earth, saved places, station and orbit share the same geographic frame.
  return <group ref={ref}>{children}</group>;
}

export default function App() {
  const mobile = useMediaQuery('(max-width: 700px)');
  const reducedMotion = useMediaQuery('(prefers-reduced-motion: reduce)');
  const [motionOverride, setMotionOverride] = useState<boolean | null>(null);
  const paused = motionOverride ?? reducedMotion;
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [follow, setFollow] = useState(false);
  const controlsRef = useRef<OrbitControlsImpl>(null);
  const markerRef = useRef<Group>(null);
  const [hoveredPlace,setHoveredPlace]=useState<number|null>(null);
  const [pinnedPlace,setPinnedPlace]=useState<number|null>(null);
  const labelRef=useRef<HTMLDivElement>(null);
  const settingsButton = useRef<HTMLButtonElement>(null);
  const station = useIss();
  const { locations: defaultLocations, failed: placesFailed } = useLocations();
  const activeIndex=showPlaceIndex(hoveredPlace,pinnedPlace);
  const activePlace=activeIndex!==null?defaultLocations[activeIndex]??null:null;
  const now = useClock();
  const fresh = signalIsFresh(station.observation, now.getTime() / 1000) && station.connection === 'connected';

  const [settings, setSettings] = useState(initialSettings);
  const { rotationSpeed, cityLights, clouds, sunlightNow, timeOfDay, showPlaces, showArcs,
    markerScale, cameraDistance, atmosphereOpacity, starOpacity, meteorCount, meteorSpeed } = settings;

  useEffect(() => {
    const key = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {setHoveredPlace(null);setPinnedPlace(null);}
      if (event.key === 'Escape' && settingsOpen) {
        setSettingsOpen(false);
        settingsButton.current?.focus({ preventScroll: true });
      }
    };
    document.addEventListener('keydown', key);
    return () => document.removeEventListener('keydown', key);
  }, [settingsOpen]);

  const sun = sunlightNow
    ? sunPoint(now, station.observation)
    : toGlobePoint(12, (timeOfDay - 12) * 15 - 20);
  const observation = station.observation;
  const age = observation ? Math.max(0, Math.round(now.getTime() / 1000 - observation.timestamp)) : 0;
  const coordinate = (value: number, positive: string, negative: string) => Math.abs(value).toFixed(2) + '° ' + (value < 0 ? negative : positive);
  const status = fresh ? 'Live signal' : observation ? 'Last known position' : station.connection === 'error' ? 'Signal unavailable' : 'Connecting';

  return <main className="observatory">
    <header className="scene-header"><h1>World Travels</h1><p>Earth, light & orbit.</p></header>

    <div className="scene-toolbar" aria-label="Scene actions">
      <button type="button" aria-pressed={paused} onClick={() => setMotionOverride(!paused)}>{paused ? 'Resume motion' : 'Pause motion'}</button>
      <button type="button" ref={settingsButton} aria-expanded={settingsOpen} aria-controls="scene-controls" onClick={() => setSettingsOpen(!settingsOpen)}>Scene controls <span aria-hidden="true">{settingsOpen ? '−' : '+'}</span></button>
    </div>

    <section className="station-panel" aria-labelledby="station-title">
      <div className="station-heading"><h2 id="station-title">International Space Station</h2><span className={'signal ' + (fresh ? 'live' : 'waiting')} role="status">{status}</span></div>
      <dl className="station-measurements">
        <div><dt>Altitude</dt><dd>{observation ? Math.round(observation.altitude) : '—'}<span>km</span></dd></div>
        <div><dt>Speed</dt><dd>{observation ? Math.round(observation.velocity).toLocaleString('en-GB') : '—'}<span>km/h</span></dd></div>
      </dl>
      <p className="station-coordinates">{observation ? coordinate(observation.latitude, 'N', 'S') + ' / ' + coordinate(observation.longitude, 'E', 'W') : 'Waiting for orbital data'}</p>
      <button className="follow-button" type="button" disabled={!fresh} aria-pressed={follow} onClick={() => setFollow(!follow)}>{follow ? 'Release camera' : 'Follow the ISS'}<svg aria-hidden="true" width="18" height="18" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.4"><circle cx="10" cy="10" r="4" /><path d="M10 1v4m0 10v4M1 10h4m10 0h4" /></svg></button>
      <p className="station-time">{observation
        ? 'Updated ' + age + 's ago · ' + new Date(observation.timestamp * 1000).toLocaleTimeString('en-GB', { hour12: false, timeZone: 'UTC' }) + ' UTC'
        : 'Position refreshes every 10 seconds.'}</p>
      {station.connection === 'error' && <p className="station-error">The data connection was interrupted. <button onClick={station.retry}>Try again</button></p>}
      <details className="data-notes"><summary>About this view</summary><p>Orbit line: 30 minutes past and 60 minutes predicted by the provider. The station model is enlarged; its orientation is illustrative. Clouds are illustrative, not live weather. Gold-ringed hubs have decorative connections, not recorded flight routes. Hover or tap a saved place for its public city label and approximate coordinates. Drag the globe to orbit; scroll or pinch to zoom. Following yields when you start dragging.</p><a href="https://science.nasa.gov/3d-resources/international-space-station-iss-a/" target="_blank" rel="noopener">Station model: NASA / Ames</a><br/><a href="https://wheretheiss.at/w/developer" target="_blank" rel="noopener">Position data: Where the ISS at?</a></details>
    </section>

    <aside className="scene-controls" id="scene-controls" hidden={!settingsOpen} aria-label="Scene controls">
      <div className="controls-intro"><h2>Make it your own.</h2><p>Adjust the render, camera and motion. Turn off “Sunlight now” to explore studio lighting.</p></div>
      <SceneControls settings={settings} onChange={patch => setSettings(current => ({ ...current, ...patch }))} places={defaultLocations} selectedPlace={pinnedPlace} onSelectPlace={index=>{setHoveredPlace(null);setPinnedPlace(index);}} />
    </aside>

    <div className="canvas-shell" data-place-hover={hoveredPlace!==null}>
      <SceneBoundary>
        <Canvas aria-label="Interactive Earth; place details are also available in Scene controls" onPointerMissed={()=>{setHoveredPlace(null);setPinnedPlace(null);}} camera={{ position: [2.7, 1.1, 2.3], fov: 42, near: 0.05, far: 180 }} dpr={[1, mobile ? 1.5 : 1.75]} gl={{ antialias: true, powerPreference: 'high-performance' }} fallback={<div className="scene-fallback"><h2>This browser can't display WebGL.</h2><p>Try another browser. Live station data is still available.</p></div>}>
          <Suspense fallback={null}>
            <Starfield count={mobile ? 3500 : 6500} opacity={starOpacity} paused={paused} />
            <World paused={paused||hoveredPlace!==null} rotation={rotationSpeed}>
              <Earth sunDirection={sun} cityIntensity={cityLights} cloudOpacity={clouds} paused={paused} mobile={mobile} onBlankClick={()=>{setHoveredPlace(null);setPinnedPlace(null);}} />
              <Atmosphere sunDirection={sun} atmosphereOpacity={atmosphereOpacity} />
              {showPlaces && <LocationMarkers locations={defaultLocations} markerScale={markerScale} mobile={mobile} paused={paused} onHover={setHoveredPlace} onPick={index=>{setHoveredPlace(null);setPinnedPlace(current=>current===index?null:index);}} />}
              {showPlaces && <HubConnections locations={defaultLocations} paused={paused} />}
              {showArcs && <TravelArcs locations={defaultLocations} paused={paused} count={mobile ? 3 : 5} />}
              <PlaceLabelAnchor place={showPlaces?activePlace:null} labelRef={labelRef} mobile={mobile}/>
              <IssOrbit observation={observation} path={station.path} markerRef={markerRef} paused={paused} />
            </World>
            <ShootingStarsSmooth count={mobile ? Math.min(meteorCount, 4) : meteorCount} speed={meteorSpeed} paused={paused} />
            <OrbitControls ref={controlsRef} makeDefault enablePan={false} minDistance={2.5} maxDistance={7} enableDamping dampingFactor={0.06} rotateSpeed={0.5} zoomSpeed={0.5} onStart={() => setFollow(false)} />
            <SceneCamera follow={follow && fresh} mobile={mobile} cameraDistance={cameraDistance} markerRef={markerRef} controlsRef={controlsRef} paused={paused} />
          </Suspense>
        </Canvas>
        <div ref={labelRef} className="place-tooltip" hidden={!showPlaces||!activePlace} data-pinned={pinnedPlace!==null} role={pinnedPlace!==null?'region':'tooltip'} aria-label="Location details">
          <strong>{activePlace?.label??'Saved place'}</strong>
          <span>{activePlace?placeCoordinates(activePlace.lat,activePlace.lng):''}</span>
          {pinnedPlace!==null&&<button type="button" aria-label="Close location details" onClick={()=>{setHoveredPlace(null);setPinnedPlace(null);}}><svg width="14" height="14" viewBox="0 0 16 16" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.4"><path d="m4 4 8 8M12 4l-8 8"/></svg></button>}
        </div>
      </SceneBoundary>
    </div>
    <LoadingStatus />
    {placesFailed && <p className="places-error" role="status">Saved places could not load. Earth and ISS tracking are still available.</p>}
    <p className="orbit-hint">Drag to orbit <span>·</span> Scroll or pinch to zoom</p>
  </main>;
}
