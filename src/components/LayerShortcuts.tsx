import type { Feed } from '../hooks/usePublicFeed';
import type { EventData } from '../lib/live-data';

export function LayerIcon({kind}:{kind:'launch'|'quake'}) {
 return <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
  {kind==='launch'?<><path d="M9 15V9c0-3 3-6 3-6s3 3 3 6v6H9Zm0-5-3 4v4l3-2m6-6 3 4v4l-3-2M10 19l2 3 2-3"/><circle cx="12" cy="9" r="1"/></>:<><circle cx="12" cy="12" r="2"/><path d="M7.8 7.8a6 6 0 0 0 0 8.4m8.4 0a6 6 0 0 0 0-8.4M4.5 4.5a10.6 10.6 0 0 0 0 15m15 0a10.6 10.6 0 0 0 0-15"/></>}
 </svg>;
}

export function LayerShortcuts({launches,quakes,showLaunches,showQuakes,onToggle}:{launches:Feed<EventData>;quakes:Feed<EventData>;showLaunches:boolean;showQuakes:boolean;onToggle:(kind:'launch'|'quake')=>void}) {
 const items=[{kind:'launch' as const,label:'Launches',on:showLaunches,feed:launches},{kind:'quake' as const,label:'Earthquakes',on:showQuakes,feed:quakes}];
 return <div className="layer-shortcuts" role="group" aria-label="Map layers">{items.map(({kind,label,on,feed})=>{
  const state=!on?'Off':feed.status==='loading'?'Loading':feed.status==='error'?'Unavailable':feed.status==='cached'?'Cached':feed.data?.events.length===0?'No events':'On';
  return <button type="button" key={kind} className={'layer-shortcut '+kind} aria-pressed={on} aria-label={label} aria-description={state+(on?'. Details and feed options in Scene controls.':'')} title={label+' · '+state} onClick={()=>onToggle(kind)}><LayerIcon kind={kind}/><span>{label}</span><span className="layer-switch" aria-hidden="true"/><span className="sr-only" role="status">{state}</span></button>;
 })}</div>;
}
