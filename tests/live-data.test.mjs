import test from 'node:test';
import assert from 'node:assert/strict';
import {parseAurora,parseWeather,parseQuakes,parseLaunches,weatherUrl,auroraUsable,wrapLongitude} from '../.test-build/live-data.js';
const time='2026-11-27T12:00:00Z';
const aurora=()=>({'Observation Time':time,'Forecast Time':'2026-11-27T13:00:00Z',coordinates:Array.from({length:360*181},(_,i)=>[Math.floor(i/181),i%181-90,i%100])});
test('NOAA longitude/latitude/intensity cells retain geographic orientation, poles and seam',()=>{
 const raw=aurora(),data=parseAurora(raw);
 assert.equal(data.grid[0],0);assert.equal(data.grid[180*360],80);assert.equal(data.grid[90*360+359],raw.coordinates[359*181+90][2]);
 assert.equal(wrapLongitude(359),-1);assert.equal(wrapLongitude(180),-180);
 assert.equal(auroraUsable(data,Date.parse('2026-11-27T12:30:00Z')),true);
 assert.equal(auroraUsable(data,Date.parse('2026-11-27T17:00:00Z')),false);
 assert.equal(auroraUsable(data,Date.parse('2026-11-27T10:00:00Z')),false);
});
test('aurora rejects incomplete, duplicated, out-of-range or reversed forecast cells',()=>{
 for(const mutate of [r=>r.coordinates.splice(0,6000),r=>r.coordinates[1]=r.coordinates[0],r=>r.coordinates[1]=[0,91,50],r=>r.coordinates[1]=[0,-89,101],r=>r['Forecast Time']='2026-11-27T11:00:00Z']) {
  const raw=aurora();mutate(raw);assert.throws(()=>parseAurora(raw));
 }
});
const weather=()=>({utc_offset_seconds:0,current:{time:'2026-11-27T12:00',temperature_2m:12.5,weather_code:61,wind_speed_10m:10,cloud_cover:70},current_units:{temperature_2m:'°C',wind_speed_10m:'km/h',cloud_cover:'%'}});
test('weather uses explicit metric UTC model data and city-level request precision',()=>{
 const w=parseWeather(weather());assert.equal(w.time,Date.parse(time));assert.equal(w.description,'Rain');assert.equal(w.temperature,12.5);
 const url=new URL(weatherUrl(30.5728,104.0668));assert.equal(url.searchParams.get('latitude'),'30.57');assert.equal(url.searchParams.get('longitude'),'104.07');assert.equal(url.searchParams.get('timezone'),'UTC');
 for(const mutate of [r=>r.current_units.temperature_2m='°F',r=>r.current.wind_speed_10m=-1,r=>r.utc_offset_seconds=3600,r=>r.current.time='bad']){const raw=weather();mutate(raw);assert.throws(()=>parseWeather(raw));}
});
test('USGS coordinates stay longitude first, depth remains km and magnitude drives ordering',()=>{
 const feature=(id,mag)=>({id,geometry:{type:'Point',coordinates:[120,14,20]},properties:{type:'earthquake',mag,place:'Synthetic test event',time:Date.parse(time)}});
 const data=parseQuakes({type:'FeatureCollection',metadata:{generated:Date.parse(time)},features:[feature('a',3),feature('b',5)]});
 assert.equal(data.events[0].id,'b');assert.equal(data.events[0].lat,14);assert.equal(data.events[0].lng,120);assert.match(data.events[0].detail,/20 km deep/);
 const invalid=feature('a',3);invalid.geometry.coordinates[1]=91;assert.throws(()=>parseQuakes({type:'FeatureCollection',metadata:{generated:1},features:[invalid]}));
});
test('launch snapshots retain provenance and skip unannounced pad locations without inventing them',()=>{
 const launch={id:'fixture',name:'Synthetic launch',net:'2026-11-27T13:00:00Z',pad:{name:'Synthetic pad',latitude:28.5,longitude:-80.6},status:{name:'To Be Determined'}};
 const data=parseLaunches({fetchedAt:time,results:[launch,{...launch,id:'missing',pad:{name:'Not announced',latitude:null,longitude:null}}]},Date.parse('2026-11-27T12:30:00Z'));
 assert.equal(data.events.length,1);assert.equal(data.events[0].lat,28.5);assert.equal(data.generated,Date.parse(time));assert.match(data.events[0].detail,/To Be Determined/);
 assert.throws(()=>parseLaunches({results:[launch]}));assert.throws(()=>parseLaunches({fetchedAt:time,results:[{...launch,pad:{latitude:100,longitude:0}}]},Date.parse(time)));
 assert.throws(()=>parseLaunches({fetchedAt:time,results:[launch]},Date.parse(time)+86400001));
});
