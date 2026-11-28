import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
test('all three attributed 3D models are complete self-hosted GLBs with verified provenance',async()=>{
 const base=new URL('../public/spacecraft/',import.meta.url);
 const sources=JSON.parse(await readFile(new URL('sources.json',base),'utf8'));
 assert.deepEqual(sources.map(s=>s.asset).sort(),['models/death-star.glb','models/endurance.glb','models/nostromo.glb']);
 for(const source of sources){
  const b=await readFile(new URL(source.asset,base));
  assert.equal(b.toString('ascii',0,4),'glTF');assert.equal(b.readUInt32LE(4),2);assert.equal(b.readUInt32LE(8),b.length);
  const gltf=JSON.parse(b.toString('utf8',20,20+b.readUInt32LE(12)));
  assert.ok(gltf.meshes.length>0);assert.equal(gltf.asset.extras.provenance.license,'CC BY 4.0');assert.equal(gltf.asset.extras.provenance.author,source.author);
  assert.equal(createHash('sha256').update(b).digest('hex'),source.sha256);
  for(const resource of [...gltf.buffers,...(gltf.images??[])])assert.equal(resource.uri,undefined,'geometry and textures must remain embedded, not fetched from third parties');
 }
});
