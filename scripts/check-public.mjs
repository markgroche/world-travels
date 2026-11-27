import { readFile,readdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import { execFileSync } from 'node:child_process';
import { root,loadPublicData,validatePublicSnapshot } from './places-store.mjs';
const files=execFileSync('git',['ls-files','-z'],{cwd:root,encoding:'utf8'}).split('\0').filter(Boolean);
if(files.some(file=>/(^|\/)(private\/|\.env($|\.))|\.(pem|key|p12|pfx)$/.test(file)&&!file.endsWith('.env.example')))throw new Error('Private files are tracked. Remove them from the Git index before publishing.');
const output=JSON.parse(await readFile(resolve(root,'dist/places.public.json'),'utf8'));
const expected=await loadPublicData();
validatePublicSnapshot(output);
if(JSON.stringify(output)!==JSON.stringify(expected))throw new Error('Published marker data differs from the explicit public export.');
const allowedKeys=new Set(['lat','lng','label','color','hub','connectTo']);
for(const place of output.places)if(Object.keys(place).some(key=>!allowedKeys.has(key)))throw new Error('Public data includes an unapproved field.');
async function inspect(dir){for(const entry of await readdir(dir,{withFileTypes:true})){if(/^(private|scripts|admin-session\.url|\.env.*)$/.test(entry.name))throw new Error('Private editor files reached the build.');if(entry.isDirectory())await inspect(resolve(dir,entry.name));}}
await inspect(resolve(root,'dist'));
console.log('Public boundary verified: display labels/geometry only; no owner identifiers, credentials or editor files.');
