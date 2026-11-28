import { Component, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { Canvas, events as pointerEvents, useFrame } from '@react-three/fiber';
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
import { Aurora } from './components/Aurora';
import { EventMarkers } from './components/EventMarkers';
import { LiveLayerControls, PlaceWeather } from './components/LiveLayerControls';
import { usePublicFeed } from './hooks/usePublicFeed';
import { AURORA_URL, QUAKE_URL, parseAurora, parseQuakes, parseLaunches, parseWeather, weatherUrl, auroraUsable, studioAurora } from './lib/live-data';
import type { MapEvent } from './lib/live-data';
import { LayerShortcuts } from './components/LayerShortcuts';
import { SpaceVisitor } from './components/SpaceVisitor';
import type { VisitorStatus } from './components/SpaceVisitor';
import { spacecraft } from './lib/spacecraft';
import type { SpacecraftName } from './lib/spacecraft';
import { prioritizeMarkerHits } from './lib/marker-events';
import './App.css';

const markerEvents:Parameters<typeof Canvas>[0]['events']=store=>({...pointerEvents(store),filter:prioritizeMarkerHits});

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
  const compactLandscape=useMediaQuery('(max-height:600px) and (min-width:500px) and (max-width:700px)');
  const reducedMotion = useMediaQuery('(prefers-reduced-motion: reduce)');
  const [motionOverride, setMotionOverride] = useState<boolean | null>(null);
  const paused = motionOverride ?? reducedMotion;
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [follow, setFollow] = useState(false);
  const [visitor,setVisitor]=useState<SpacecraftName|'none'>('none');
  const [visitorStatus,setVisitorStatus]=useState<VisitorStatus>('ready');
  const [visitorAttempt,setVisitorAttempt]=useState(0);
  const visitorFailed=visitorStatus==='error';
  const visitorLoadStatus=useCallback((status:VisitorStatus)=>setVisitorStatus(status),[]);
  const chooseVisitor=(name:SpacecraftName|'none')=>{setVisitor(name);setVisitorStatus(name==='none'?'ready':'loading');setVisitorAttempt(0);};
  const controlsRef = useRef<OrbitControlsImpl>(null);
  const markerRef = useRef<Group>(null);
  const [hoveredPlace,setHoveredPlace]=useState<number|null>(null);
  const [pinnedPlace,setPinnedPlace]=useState<number|null>(null);
  const [selectedEvent,setSelectedEvent]=useState<MapEvent|null>(null);
  const labelRef=useRef<HTMLDivElement>(null);
  const settingsButton = useRef<HTMLButtonElement>(null);
  const station = useIss();
  const { locations: defaultLocations, failed: placesFailed } = useLocations();
  const activeIndex=showPlaceIndex(hoveredPlace,pinnedPlace);
  const activePlace=(hoveredPlace===null?selectedEvent:null)??(activeIndex!==null?defaultLocations[activeIndex]??null:null);
  const now = useClock();
  const fresh = signalIsFresh(station.observation, now.getTime() / 1000) && station.connection === 'connected';

  const [settings, setSettings] = useState(initialSettings);
  const { rotationSpeed, cityLights, clouds, sunlightNow, timeOfDay, showPlaces, showArcs,
    markerScale, cameraDistance, atmosphereOpacity, starOpacity, meteorCount, meteorSpeed } = settings;

  const aurora=usePublicFeed(settings.showAurora&&!settings.auroraStudio,'aurora',AURORA_URL,parseAurora,300000,10800000);
  const quakes=usePublicFeed(settings.showQuakes,'quakes',QUAKE_URL,parseQuakes,300000,3600000);
  const launches=usePublicFeed(settings.showLaunches,'launches',import.meta.env.BASE_URL+'data/launches.json',parseLaunches,3600000,86400000);
  const weatherPlace=pinnedPlace!==null?defaultLocations[pinnedPlace]:null;
  const weatherAddress=weatherPlace?weatherUrl(weatherPlace.lat,weatherPlace.lng):'';
  const weather=usePublicFeed(settings.showWeather&&showPlaces&&!!weatherPlace,'weather:'+weatherAddress,weatherAddress,parseWeather,900000,21600000);
  const studio=useMemo(studioAurora,[]);
  const auroraData=settings.auroraStudio?studio:auroraUsable(aurora.data,now.getTime())?aurora.data:null;
  const chooseEvent=(event:MapEvent|null)=>{setHoveredPlace(null);setPinnedPlace(null);setSelectedEvent(event);};
  const clearDetails=()=>{setHoveredPlace(null);setPinnedPlace(null);setSelectedEvent(null);};
  const changeSettings=(patch:Partial<typeof settings>)=>{
    setSettings(current=>({...current,...patch}));
    if((patch.showQuakes===false&&selectedEvent?.kind==='quake')||(patch.showLaunches===false&&selectedEvent?.kind==='launch'))setSelectedEvent(null);
  };

  useEffect(() => {
    const key = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {setHoveredPlace(null);setPinnedPlace(null);setSelectedEvent(null);}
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

    <div className="scene-captions" aria-live="polite">
      {settings.showAurora&&settings.auroraStudio&&<p>Studio aurora · illustrative</p>}
      {visitor!=='none'&&<p className="visitor-caption">{spacecraft[visitor].name} · {visitorFailed?'model unavailable':visitorStatus==='loading'?'loading model…':'fictional orbit'}</p>}
    </div>

    <div className="visitor-controls">
      <label htmlFor="page-space-visitor">Spacecraft{visitor!=='none'&&<span> · fictional</span>}</label>
      <div className="visitor-input-row"><select id="page-space-visitor" aria-label="Space visitor" value={visitor} onChange={e=>chooseVisitor(e.target.value as SpacecraftName|'none')}>
        <option value="none">None</option>{Object.entries(spacecraft).map(([key,ship])=><option key={key} value={key}>{ship.name}</option>)}
      </select>{visitorFailed&&<button type="button" className="visitor-retry" aria-label="Retry spacecraft model" title="Retry spacecraft model" onClick={()=>{setVisitorAttempt(n=>n+1);setVisitorStatus('loading');}}><svg width="16" height="16" viewBox="0 0 20 20" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M16 7a6.5 6.5 0 1 0 .5 5M16 3v4h-4"/></svg></button>}</div>
    </div>

    <div className="scene-toolbar" aria-label="Scene actions">
      <button type="button" aria-pressed={paused} onClick={() => setMotionOverride(!paused)}>{paused ? 'Resume motion' : 'Pause motion'}</button>
      <button type="button" ref={settingsButton} aria-expanded={settingsOpen} aria-controls="scene-controls" onClick={() => setSettingsOpen(!settingsOpen)}>Scene controls <span aria-hidden="true">{settingsOpen ? '−' : '+'}</span></button>
    </div>

    <LayerShortcuts launches={launches} quakes={quakes} showLaunches={settings.showLaunches} showQuakes={settings.showQuakes} onToggle={kind=>changeSettings(kind==='launch'?{showLaunches:!settings.showLaunches}:{showQuakes:!settings.showQuakes})}/>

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
      <details className="data-notes"><summary>About this view</summary><p>Orbit line: 30 minutes past and 60 minutes predicted by the provider. The station model is enlarged; its orientation is illustrative. Clouds are illustrative, not live weather. NOAA aurora data is a forecast; curtain motion and height are illustrative. Studio auroras are illustrative examples. Open-Meteo weather is model data. Launch pads show upcoming schedules; earthquake epicentres show recent USGS events, with illustrative pulses. Purple rocket beacons show launch sites; multiple missions at one pad share a beacon. Movie spacecraft are optional 3D models on illustrative orbits, separate from the ISS. Gold-ringed hubs have decorative connections, not recorded flight routes. Hover or tap a saved place for its public city label and approximate coordinates. Drag the globe to orbit; scroll or pinch to zoom. Following yields when you start dragging.</p><a href="https://science.nasa.gov/3d-resources/international-space-station-iss-a/" target="_blank" rel="noopener">Station model: NASA / Ames</a><br/><a href="https://wheretheiss.at/w/developer" target="_blank" rel="noopener">Position data: Where the ISS at?</a><br/><a href="https://www.spaceweather.gov/products/aurora-30-minute-forecast" target="_blank" rel="noopener">Aurora forecast: NOAA</a><br/><a href="https://open-meteo.com/" target="_blank" rel="noopener">Weather: Open-Meteo</a><br/><a href="https://thespacedevs.com/llapi" target="_blank" rel="noopener">Launches: The Space Devs</a><br/><a href="https://earthquake.usgs.gov/earthquakes/feed/v1.0/geojson.php" target="_blank" rel="noopener">Earthquakes: USGS</a></details>
    </section>

    <aside className="scene-controls" id="scene-controls" hidden={!settingsOpen} aria-label="Scene controls">
      <div className="controls-intro"><h2>Make it your own.</h2><p>Adjust the render, camera and motion. Turn off “Sunlight now” to explore studio lighting.</p></div>
      <LiveLayerControls settings={settings} onChange={changeSettings} aurora={aurora} quakes={quakes} launches={launches} selected={selectedEvent} onSelect={chooseEvent} now={now.getTime()}/>
      <div className="scene-fields visitor-fields"><fieldset><legend>Movie spacecraft</legend>
        <label className="place-select-label" htmlFor="settings-space-visitor">Space visitor in settings</label>
        <select className="place-select" id="settings-space-visitor" value={visitor} onChange={e=>chooseVisitor(e.target.value as SpacecraftName|'none')}>
          <option value="none">None</option>{Object.entries(spacecraft).map(([key,ship])=><option key={key} value={key}>{ship.name} · {ship.film}</option>)}
        </select>
        <p className="source-note">Fictional visitors. Orbit, scale and orientation are illustrative; ISS tracking stays real.</p>
        {visitor!=='none'&&<div className="visitor-credit"><p className="source-note"><a href={spacecraft[visitor].source} target="_blank" rel="noopener">{spacecraft[visitor].name} model by {spacecraft[visitor].artist}</a><br/><a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a> · {spacecraft[visitor].changes}.</p></div>}
        {visitorFailed&&<p className="source-note" role="status">The 3D model could not load. Retry from the page control, or choose another visitor.</p>}
      </fieldset></div>
      <SceneControls weatherDetails={settings.showWeather&&pinnedPlace!==null?<PlaceWeather feed={weather}/>:null} settings={settings} onChange={patch => setSettings(current => ({ ...current, ...patch }))} places={defaultLocations} selectedPlace={pinnedPlace} onSelectPlace={index=>{setHoveredPlace(null);setPinnedPlace(index);setSelectedEvent(null);}} />
    </aside>

    <div className="canvas-shell" data-place-hover={hoveredPlace!==null}>
      <SceneBoundary>
        <Canvas events={markerEvents} aria-label="Interactive Earth; place details are also available in Scene controls" onPointerMissed={clearDetails} camera={{ position: [2.7, 1.1, 2.3], fov: 42, near: 0.05, far: 180 }} dpr={[1, mobile ? 1.5 : 1.75]} gl={{ antialias: true, powerPreference: 'high-performance' }} fallback={<div className="scene-fallback"><h2>This browser can't display WebGL.</h2><p>Try another browser. Live station data is still available.</p></div>}>
          <Suspense fallback={null}>
            <Starfield count={mobile ? 3500 : 6500} opacity={starOpacity} paused={paused} />
            <World paused={paused||hoveredPlace!==null} rotation={rotationSpeed}>
              <Earth sunDirection={sun} cityIntensity={cityLights} cloudOpacity={clouds} paused={paused} mobile={mobile} onBlankClick={clearDetails} />
              {settings.showAurora&&auroraData&&<Aurora data={auroraData} sun={sun} mobile={mobile} opacity={settings.auroraBrightness} paused={paused}/>}
              {settings.showQuakes&&quakes.data&&<EventMarkers events={quakes.data.events} paused={paused} mobile={mobile} onSelect={chooseEvent} selectedId={selectedEvent?.id} clearPlaceHover={()=>setHoveredPlace(null)}/>}
              {settings.showLaunches&&launches.data&&<EventMarkers events={launches.data.events} paused={paused} mobile={mobile} onSelect={chooseEvent} selectedId={selectedEvent?.id} clearPlaceHover={()=>setHoveredPlace(null)}/>}
              <Atmosphere sunDirection={sun} atmosphereOpacity={atmosphereOpacity} />
              {showPlaces && <LocationMarkers locations={defaultLocations} markerScale={markerScale} mobile={mobile} paused={paused} onHover={setHoveredPlace} onPick={index=>{setHoveredPlace(null);setSelectedEvent(null);setPinnedPlace(current=>current===index?null:index);}} />}
              {showPlaces && <HubConnections locations={defaultLocations} paused={paused} />}
              {showArcs && <TravelArcs locations={defaultLocations} paused={paused} count={mobile ? 3 : 5} />}
              <PlaceLabelAnchor place={selectedEvent||showPlaces?activePlace:null} labelRef={labelRef} mobile={mobile} topInset={mobile?(compactLandscape?118:182):134}/>
              {visitor!=='none'&&<SpaceVisitor key={visitor+visitorAttempt} name={visitor} paused={paused} mobile={mobile} sun={sun} onStatus={visitorLoadStatus}/>}
              <IssOrbit observation={observation} path={station.path} markerRef={markerRef} paused={paused} />
            </World>
            <ShootingStarsSmooth count={mobile ? Math.min(meteorCount, 4) : meteorCount} speed={meteorSpeed} paused={paused} />
            <OrbitControls ref={controlsRef} makeDefault enablePan={false} minDistance={2.5} maxDistance={7} enableDamping dampingFactor={0.06} rotateSpeed={0.5} zoomSpeed={0.5} onStart={() => setFollow(false)} />
            <SceneCamera follow={follow && fresh} mobile={mobile} cameraDistance={cameraDistance} markerRef={markerRef} controlsRef={controlsRef} paused={paused} />
          </Suspense>
        </Canvas>
        <div ref={labelRef} className="place-tooltip" hidden={(!showPlaces&&!selectedEvent)||!activePlace} data-pinned={pinnedPlace!==null||selectedEvent!==null} role={pinnedPlace!==null||selectedEvent!==null?'region':'tooltip'} aria-label="Location details">
          <strong>{activePlace?.label??'Saved place'}</strong>
          <span>{activePlace?placeCoordinates(activePlace.lat,activePlace.lng):''}</span>
          {selectedEvent&&<p className="event-detail">{selectedEvent.detail}</p>}
          {!selectedEvent&&pinnedPlace!==null&&activeIndex===pinnedPlace&&settings.showWeather&&<PlaceWeather feed={weather}/>}
          {(pinnedPlace!==null||selectedEvent!==null)&&<button type="button" aria-label="Close location details" onClick={clearDetails}><svg width="14" height="14" viewBox="0 0 16 16" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.4"><path d="m4 4 8 8M12 4l-8 8"/></svg></button>}
        </div>
      </SceneBoundary>
    </div>
    <LoadingStatus />
    {placesFailed && <p className="places-error" role="status">Saved places could not load. Earth and ISS tracking are still available.</p>}
    <p className="orbit-hint">Drag to orbit <span>·</span> Scroll or pinch to zoom</p>
  </main>;
}
