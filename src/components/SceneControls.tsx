import { useId } from 'react';
import type { ReactNode } from 'react';

import type { Location } from '../lib/locations';
import { placeCoordinates } from '../lib/place-details';
import type { SceneSettings } from '../lib/scene-settings';
type NumericKey = { [K in keyof SceneSettings]: SceneSettings[K] extends number ? K : never }[keyof SceneSettings];
type BooleanKey = { [K in keyof SceneSettings]: SceneSettings[K] extends boolean ? K : never }[keyof SceneSettings];

interface Props {
  weatherDetails?:ReactNode;
  places: Location[];
  selectedPlace:number|null;
  onSelectPlace:(index:number|null)=>void;
  settings: SceneSettings;
  onChange: (patch: Partial<SceneSettings>) => void;
}
export function SceneControls({ settings, onChange, places, selectedPlace, onSelectPlace, weatherDetails }: Props) {
  const prefix = useId();
  function slider(key: NumericKey, label: string, min: number, max: number, step: number, disabled = false) {
    const id = prefix + key;
    const precision = step < 0.01 ? 3 : step < 0.1 ? 2 : step < 1 ? 1 : 0;
    return <div className="scene-slider" data-disabled={disabled || undefined}>
      <label htmlFor={id}>{label}<output htmlFor={id}>{settings[key].toFixed(precision)}</output></label>
      <input id={id} type="range" min={min} max={max} step={step} value={settings[key]} disabled={disabled}
        onChange={event => onChange({ [key]: Number(event.target.value) })} />
    </div>;
  }
  function toggle(key: BooleanKey, label: string) {
    return <label className="scene-toggle" htmlFor={prefix + key}><span>{label}</span>
      <input id={prefix + key} type="checkbox" checked={settings[key]} onChange={event => onChange({ [key]: event.target.checked })} />
    </label>;
  }
  return <div className="scene-fields">
    <fieldset><legend>Earth</legend>
      {slider('rotationSpeed', 'Rotation speed', 0, 0.12, 0.002)}
      {slider('cityLights', 'Night lights', 0, 2.5, 0.05)}
      {slider('clouds', 'Cloud layer', 0, 0.8, 0.05)}
      {toggle('sunlightNow', 'Sunlight now')}
      {slider('timeOfDay', 'Studio time (hours)', 0, 24, 0.1, settings.sunlightNow)}
    </fieldset>
    <fieldset><legend>Places & connections</legend>
      {toggle('showPlaces', 'Saved places')}
      {toggle('showArcs', 'Decorative arcs')}
      {slider('markerScale', 'Marker size', 0.4, 1.6, 0.05, !settings.showPlaces)}
      <label className="place-select-label" htmlFor={prefix+'place'}>Place details</label>
      <select className="place-select" id={prefix+'place'} value={selectedPlace??''} disabled={!settings.showPlaces} onChange={event=>onSelectPlace(event.target.value===''?null:Number(event.target.value))}>
        <option value="">Choose a place</option>
        {places.map((place,index)=>({place,index})).sort((a,b)=>(a.place.label??'').localeCompare(b.place.label??'')).map(({place,index})=><option key={index} value={index}>{place.label??'Saved place '+(index+1)}</option>)}
      </select>
      {selectedPlace!==null&&places[selectedPlace]&&<p className="place-select-coordinates" role="status">{placeCoordinates(places[selectedPlace].lat,places[selectedPlace].lng)}</p>}
      {selectedPlace!==null&&weatherDetails}
    </fieldset>
    <fieldset><legend>Space & camera</legend>
      {slider('cameraDistance', 'Camera distance', 2.5, 7, 0.1)}
      {slider('atmosphereOpacity', 'Atmosphere', 0, 1, 0.05)}
      {slider('starOpacity', 'Stars', 0, 1.5, 0.05)}
      {slider('meteorCount', 'Meteor trails', 0, 12, 1)}
      {slider('meteorSpeed', 'Meteor speed', 0.5, 2, 0.1)}
    </fieldset>
  </div>;
}
