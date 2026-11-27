import test from 'node:test';
import assert from 'node:assert/strict';
import { publicPlaces, validatePlaces, validatePublicSnapshot, loadPublicData } from '../scripts/places-store.mjs';
import { mkdtemp,writeFile,rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { parsePublicPlaces } from '../.test-build/locations.js';
const a={id:'a',name:'Example City',country:'Example Country',lat:20,lng:-70,color:'#e4bd82',hub:true,connectTo:'b'};
const b={...a,id:'b',lat:40,lng:-8,hub:false,connectTo:null};
test('public export includes requested display labels while omitting owner identifiers and arbitrary fields',()=>{
 const data=publicPlaces([{...a,notes:'private',token:'never export'},b]);
 assert.equal(data.places[0].connectTo,1);assert.equal(data.places[0].hub,true);
 assert.equal(data.places[0].label,'Example City, Example Country');
 const json=JSON.stringify(data);for(const field of ['\"name\":','\"country\":','\"id\":','notes','token','never export'])assert.ok(!json.includes(field));
 assert.equal(parsePublicPlaces(data).length,2);
});
test('private validation rejects invalid coordinates, duplicate IDs and dangling connections',()=>{
 for(const value of [[{...a,lat:91},b],[{...a,hub:'yes'},b],[a,a],[{...a,connectTo:'missing'},b],[{...a,connectTo:'a'},b]])assert.throws(()=>validatePlaces(value));
});
test('public data rejects malicious colors and invalid connections rather than sending them to WebGL',()=>{
 for(const entry of [{lat:NaN,lng:0},{lat:0,lng:181},{lat:0,lng:0,color:'url(javascript:x)'},{lat:0,lng:0,connectTo:5},{lat:0,lng:0,label:{unexpected:'field'}},{lat:0,lng:0,label:'x'.repeat(243)}])assert.throws(()=>parsePublicPlaces({places:[entry]}));
 assert.deepEqual(parsePublicPlaces({places:[]}),[]);
});
test('fresh clones use the curated public snapshot, while owner removals and errors never fall back to old places',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'world-public-'));
 try {
  const dataFile=join(dir,'owner.json'),snapshot=join(dir,'snapshot.json');
  const curated=publicPlaces([a,b]);await writeFile(snapshot,JSON.stringify(curated));
  assert.deepEqual(await loadPublicData({dataFile,snapshot}),curated);
  await writeFile(dataFile,'[]');assert.deepEqual(await loadPublicData({dataFile,snapshot}),{version:2,places:[]});
  await writeFile(dataFile,'broken');await assert.rejects(loadPublicData({dataFile,snapshot}));
 } finally {await rm(dir,{recursive:true,force:true});}
});
test('public snapshots reject owner fields and invalid or self-referential connections',()=>{
 const data=publicPlaces([a,b]);assert.deepEqual(validatePublicSnapshot(data),data);
 for(const patch of [{id:'private'},{notes:'private'},{token:'secret'},{lat:91},{color:'bad'},{hub:'yes'},{connectTo:0},{connectTo:5}]) {
  assert.throws(()=>validatePublicSnapshot({...data,places:[{...data.places[0],...patch},data.places[1]]}));
 }
});
