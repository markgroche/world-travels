export type RecordData = Record<string, unknown>;
const object=(value:unknown):RecordData=>{if(!value||typeof value!=='object'||Array.isArray(value))throw new Error('Invalid response');return value as RecordData;};
const number=(value:unknown,min:number,max:number):number=>{if(typeof value!=='number'||!Number.isFinite(value)||value<min||value>max)throw new Error('Invalid number');return value;};
const text=(value:unknown,max=180):string=>{if(typeof value!=='string'||!value.trim()||value.length>max)throw new Error('Invalid text');return value;};
const timestamp=(value:unknown):number=>{const time=Date.parse(text(value));if(!Number.isFinite(time))throw new Error('Invalid date');return time;};
export const AURORA_URL='https://services.swpc.noaa.gov/json/ovation_aurora_latest.json';
export const QUAKE_URL='https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/2.5_day.geojson';
export const LAUNCH_URL='https://ll.thespacedevs.com/2.3.0/launches/upcoming/?limit=8&mode=normal&hide_recent_previous=true';
export interface AuroraData {observation:number;forecast:number;grid:number[];}
export interface MapEvent {id:string;lat:number;lng:number;label:string;detail:string;time:number;kind:'quake'|'launch';magnitude?:number;}
export interface EventData {events:MapEvent[];generated:number;}
export interface WeatherData {time:number;temperature:number;wind:number;cloud:number;description:string;}
export const wrapLongitude=(lng:number)=>((lng+180)%360+360)%360-180;
export function parseAurora(value:unknown):AuroraData {
 const p=object(value),observation=timestamp(p['Observation Time']),forecast=timestamp(p['Forecast Time']);
 if(!Array.isArray(p.coordinates)||p.coordinates.length<1000||p.coordinates.length>70000)throw new Error('Incomplete aurora grid');
 const grid=new Array<number>(360*181).fill(0),seen=new Set<number>();
 for(const value of p.coordinates){if(!Array.isArray(value)||value.length!==3)throw new Error('Invalid aurora cell');
  const lng=number(value[0],-180,360),lat=number(value[1],-90,90),intensity=number(value[2],0,100);
  const x=((Math.round(lng)%360)+360)%360,y=Math.round(lat)+90,index=y*360+x;
  if(seen.has(index))throw new Error('Duplicate aurora cell');seen.add(index);grid[index]=intensity;
 }
 if(seen.size<60000)throw new Error('Incomplete aurora grid');
 if(forecast<observation||forecast-observation>6*3600000)throw new Error('Invalid forecast window');
 return {observation,forecast,grid};
}
export function weatherDescription(code:number):string {
 if(code===0)return 'Clear sky';if(code<=2)return 'Partly cloudy';if(code===3)return 'Overcast';
 if([45,48].includes(code))return 'Fog';if(code>=51&&code<=57)return 'Drizzle';
 if(code>=61&&code<=67)return 'Rain';if(code>=71&&code<=77)return 'Snow';
 if(code>=80&&code<=82)return 'Rain showers';if(code>=85&&code<=86)return 'Snow showers';
 if(code>=95&&code<=99)return 'Thunderstorms';return 'Conditions unavailable';
}
export function weatherUrl(lat:number,lng:number):string {
 number(lat,-90,90);number(lng,-180,180);
 return 'https://api.open-meteo.com/v1/forecast?latitude='+lat.toFixed(2)+'&longitude='+lng.toFixed(2)+'&current=temperature_2m,weather_code,wind_speed_10m,cloud_cover&timezone=UTC&wind_speed_unit=kmh';
}
export function parseWeather(value:unknown):WeatherData {
 const p=object(value),c=object(p.current),units=object(p.current_units);
 if(units.temperature_2m!=='°C'||units.wind_speed_10m!=='km/h'||units.cloud_cover!=='%'||p.utc_offset_seconds!==0)throw new Error('Unexpected weather units');
 return {time:timestamp(text(c.time)+'Z'),temperature:number(c.temperature_2m,-100,65),wind:number(c.wind_speed_10m,0,500),cloud:number(c.cloud_cover,0,100),description:weatherDescription(number(c.weather_code,0,99))};
}
export function parseQuakes(value:unknown):EventData {
 const p=object(value),metadata=object(p.metadata);if(p.type!=='FeatureCollection'||!Array.isArray(p.features)||p.features.length>2000)throw new Error('Invalid earthquake feed');
 const events:MapEvent[]=[];
 for(const value of p.features){const f=object(value),props=object(f.properties),geo=object(f.geometry);
  if(props.type!=='earthquake'||props.mag===null)continue;
  if(geo.type!=='Point'||!Array.isArray(geo.coordinates))throw new Error('Invalid earthquake location');
  const [lng,lat,depth]=geo.coordinates,magnitude=number(props.mag,-2,10),time=number(props.time,1,9999999999999);
  events.push({id:text(f.id,100),lat:number(lat,-90,90),lng:number(lng,-180,180),label:'M'+magnitude.toFixed(1)+' · '+text(props.place),detail:new Date(time).toLocaleString('en-GB',{timeZone:'UTC'})+' UTC · '+number(depth,-20,1000).toFixed(0)+' km deep',time,kind:'quake',magnitude});
 }
 return {events:events.sort((a,b)=>(b.magnitude??0)-(a.magnitude??0)).slice(0,48),generated:number(metadata.generated,1,9999999999999)};
}
export function parseLaunches(value:unknown,now=Date.now()):EventData {
 const p=object(value),generated=timestamp(p.fetchedAt);
 if(generated>now+300000||now-generated>86400000)throw new Error('Launch snapshot is out of date');
 if(!Array.isArray(p.results)||p.results.length>50)throw new Error('Invalid launches');
 const events:MapEvent[]=[];
 for(const value of p.results){const l=object(value),pad=object(l.pad),status=object(l.status);
  // The provider may omit coordinates for an unannounced pad. Such launches stay off the map.
  if(pad.latitude===null||pad.longitude===null||pad.latitude===undefined||pad.longitude===undefined)continue;
  const lat=Number(pad.latitude),lng=Number(pad.longitude),time=timestamp(l.net);
  if(time<now)continue;
  events.push({id:text(l.id,100),lat:number(lat,-90,90),lng:number(lng,-180,180),label:text(l.name),detail:text(pad.name)+' · '+new Date(time).toLocaleString('en-GB',{timeZone:'UTC'})+' UTC · '+text(status.name,60),time,kind:'launch'});
 }
 return {events,generated};
}
export const dateLabel=(time:number)=>new Date(time).toLocaleString('en-GB',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit',timeZone:'UTC'})+' UTC';
export function auroraUsable(data:AuroraData|null,now:number):boolean{return !!data&&data.observation<=now+300000&&now-data.observation<3*3600000&&Math.abs(data.forecast-now)<6*3600000;}

export function studioAurora():AuroraData {
 const grid=new Array<number>(360*181).fill(0);
 for(let x=0;x<360;x++)for(let y=0;y<181;y++){
  const lat=y-90,lng=x*Math.PI/180,oval=67+4*Math.sin(lng+0.8)+2*Math.sin(lng*3);
  grid[y*360+x]=Math.exp(-Math.pow((Math.abs(lat)-oval)/2.5,2))*70;
 }
 return {observation:0,forecast:0,grid};
}
