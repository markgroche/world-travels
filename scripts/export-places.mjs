import { writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { root, loadPublicData, snapshotFile } from './places-store.mjs';
const data=await loadPublicData();
await writeFile(resolve(root,'public/places.public.json'),JSON.stringify(data)+'\n');
await writeFile(snapshotFile,JSON.stringify(data)+'\n');
console.log('Exported '+data.places.length+' public markers; requested display labels included; private identifiers and edit data omitted.');
