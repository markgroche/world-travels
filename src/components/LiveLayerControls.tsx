import { useId } from 'react';
import type { SceneSettings } from '../lib/scene-settings';
import type { Feed } from '../hooks/usePublicFeed';
import type { AuroraData, EventData, MapEvent, WeatherData } from '../lib/live-data';
import { dateLabel, auroraUsable } from '../lib/live-data';
interface Props {settings:SceneSettings;onChange:(patch:Partial<SceneSettings>)=>void;aurora:Feed<AuroraData>;quakes:Feed<EventData>;launches:Feed<EventData>;selected:MapEvent|null;onSelect:(event:MapEvent|null)=>void;now:number;}
export function PlaceWeather({feed}:{feed:Feed<WeatherData>}) {
 if(!feed.data)return <p className="place-weather" role="status">{feed.status==='loading'?'Loading weather…':'Weather unavailable.'}</p>;
 const w=feed.data;
 return <div className="place-weather" aria-label="Weather at the selected place">
  <p><b>{Math.round(w.temperature)}°C</b> · {w.description}</p><p>Wind {Math.round(w.wind)} km/h · Cloud {Math.round(w.cloud)}%</p>
  <p className="source-note">Open-Meteo · model data<br/>{dateLabel(w.time)}{feed.status==='cached'?' · cached':''}</p>
 </div>;
}
export function LiveLayerControls({settings,onChange,aurora,quakes,launches,selected,onSelect,now}:Props) {
 const id=useId();
 const toggle=(key:'showAurora'|'showWeather'|'showLaunches'|'showQuakes',label:string)=><label className="scene-toggle" htmlFor={id+key}><span>{label}</span><input id={id+key} type="checkbox" checked={settings[key]} onChange={e=>onChange({[key]:e.target.checked})}/></label>;
 const eventSelect=(feed:Feed<EventData>,kind:'quake'|'launch',label:string)=>{
  const events=feed.data?.events??[];
  return <><p className="layer-status" role="status">{feed.status==='loading'?'Connecting…':feed.status==='error'?'Feed unavailable. Try again later.':events.length?events.length+' '+(kind==='quake'?'recent events':'upcoming launches')+(feed.status==='cached'?' · cached':''):'No mapped events in this feed.'}</p>
   {events.length>0&&<><label className="place-select-label" htmlFor={id+kind}>{label}</label><select id={id+kind} className="place-select" value={selected?.kind===kind?selected.id:''} onChange={e=>onSelect(events.find(event=>event.id===e.target.value)??null)}><option value="">Choose an event</option>{events.map(event=><option key={event.id} value={event.id}>{event.label}</option>)}</select></>}
   {feed.updatedAt&&<p className="source-note">Fetched {dateLabel(feed.data?.generated??feed.updatedAt)}. {kind==='quake'?'USGS · M2.5+ · past 24 hours. Epicentre sizes illustrate magnitude.':'The Space Devs · launch times may change. One rocket beacon per site; use Launch details for every mission.'}</p>}
   {feed.error&&<button className="feed-retry" type="button" onClick={feed.retry}>Retry {kind==='quake'?'earthquakes':'launches'}</button>}
  </>;
 };
 return <div className="scene-fields live-fields"><fieldset><legend>Live layers</legend>
  {toggle('showAurora','Aurora curtains')}
  {settings.showAurora&&<>
   <label className="place-select-label" htmlFor={id+'aurora-source'}>Aurora source</label><select id={id+'aurora-source'} className="place-select" value={settings.auroraStudio?'studio':'forecast'} onChange={e=>onChange({auroraStudio:e.target.value==='studio'})}><option value="forecast">NOAA forecast</option><option value="studio">Studio example</option></select>
   <p className="layer-status" role="status">{settings.auroraStudio?'Illustrative studio oval · not a forecast':aurora.status==='loading'?'Loading NOAA forecast…':auroraUsable(aurora.data,now)?'Forecast '+dateLabel(aurora.data!.forecast)+(aurora.status==='cached'?' · cached':''):aurora.data?'Forecast out of date; curtains hidden.':'Forecast unavailable; curtains hidden.'}</p>
   <p className="source-note">NOAA OVATION. Forecast strength guides the curtains; movement and height are illustrative. Best seen on the night side.</p>
   <div className="scene-slider"><label htmlFor={id+'aurora-gain'}>Curtain brightness<output>{settings.auroraBrightness.toFixed(1)}</output></label><input id={id+'aurora-gain'} type="range" min="0.3" max="2" step="0.1" value={settings.auroraBrightness} onChange={e=>onChange({auroraBrightness:Number(e.target.value)})}/></div>
   {!settings.auroraStudio&&aurora.error&&<button className="feed-retry" type="button" onClick={aurora.retry}>Retry aurora forecast</button>}
  </>}
  {toggle('showWeather','Weather in place details')}
  <p className="source-note">Pin a saved place to load its weather. Hovering makes no weather request.</p>
  {toggle('showLaunches','Upcoming launch pads')}{settings.showLaunches&&eventSelect(launches,'launch','Launch details')}
  {toggle('showQuakes','Recent earthquakes')}{settings.showQuakes&&eventSelect(quakes,'quake','Earthquake details')}
  {selected&&<p className="layer-event-readout" role="status"><strong>{selected.label}</strong><br/>{selected.detail}</p>}
 </fieldset>
 </div>;
}
