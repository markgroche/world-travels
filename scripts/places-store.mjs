import { readFile, writeFile, rename, mkdir } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { resolve, dirname } from 'node:path';

export const root = resolve(import.meta.dirname, '..');
export const ownerDir = resolve(root, '../private/world-travels');
export const defaultDataFile = resolve(ownerDir, 'places.json');
export const snapshotFile = resolve(root, 'data/places.snapshot.json');
export function validatePlaces(data) {
  if (!Array.isArray(data) || data.length > 500) throw new Error('Provide at most 500 places.');
  const ids = new Set();
  const result = data.map(p => {
    if (!p || typeof p !== 'object' || typeof p.id !== 'string' || !/^[a-zA-Z0-9-]{1,80}$/.test(p.id) || ids.has(p.id)) throw new Error('Each place needs a unique ID.');
    ids.add(p.id);
    for (const key of ['name','country']) if (typeof p[key] !== 'string' || !p[key].trim() || p[key].length > 120) throw new Error('City and country are required (maximum 120 characters).');
    if (typeof p.lat !== 'number' || !Number.isFinite(p.lat) || Math.abs(p.lat) > 90 || typeof p.lng !== 'number' || !Number.isFinite(p.lng) || Math.abs(p.lng) > 180) throw new Error('Use latitude −90 to 90 and longitude −180 to 180.');
    if (typeof p.hub !== 'boolean' || typeof p.color !== 'string' || !/^#[0-9a-f]{6}$/i.test(p.color)) throw new Error('Invalid marker settings.');
    if (p.connectTo !== null && typeof p.connectTo !== 'string') throw new Error('Invalid connection.');
    return {id:p.id,name:p.name.trim(),country:p.country.trim(),lat:p.lat,lng:p.lng,color:p.color,hub:p.hub,connectTo:p.connectTo};
  });
  for (const p of result) if (p.connectTo !== null && (!ids.has(p.connectTo) || p.connectTo === p.id)) throw new Error('Choose a different saved place for the connection.');
  return result;
}
export const revision = data => createHash('sha256').update(JSON.stringify(data)).digest('hex');
export async function loadPlaces(file = defaultDataFile) {
  try { return validatePlaces(JSON.parse(await readFile(file,'utf8'))); }
  catch(error) { if (error.code === 'ENOENT') return []; throw error; }
}
export function publicPlaces(data) {
  return { version:2, places:validatePlaces(data).map(p => ({
    lat:p.lat,lng:p.lng,label:p.name+', '+p.country,color:p.color,...(p.hub ? {hub:true}:{}),
    ...(p.hub && p.connectTo ? {connectTo:data.findIndex(target=>target.id===p.connectTo)}:{})
  })) };
}
export function validatePublicSnapshot(value) {
  if (!value || value.version !== 2 || Object.keys(value).some(key=>!['version','places'].includes(key)) || !Array.isArray(value.places) || value.places.length>500) throw new Error('Invalid public snapshot.');
  const allowed=new Set(['lat','lng','label','color','hub','connectTo']);
  value.places.forEach((p,index)=>{
    if (!p || typeof p!=='object' || Object.keys(p).some(key=>!allowed.has(key))) throw new Error('Unapproved public field.');
    if (typeof p.lat!=='number' || !Number.isFinite(p.lat) || Math.abs(p.lat)>90 || typeof p.lng!=='number' || !Number.isFinite(p.lng) || Math.abs(p.lng)>180) throw new Error('Invalid public coordinates.');
    if (typeof p.label!=='string' || !p.label.trim() || p.label.length>242 || typeof p.color!=='string' || !/^#[0-9a-f]{6}$/i.test(p.color)) throw new Error('Invalid public appearance.');
    if (p.hub!==undefined && typeof p.hub!=='boolean') throw new Error('Invalid public hub.');
    if (p.connectTo!==undefined && (!p.hub || !Number.isInteger(p.connectTo) || p.connectTo<0 || p.connectTo>=value.places.length || p.connectTo===index)) throw new Error('Invalid public connection.');
  });
  return value;
}
export async function loadPublicData({dataFile=defaultDataFile,snapshot=snapshotFile}={}) {
  try { return publicPlaces(validatePlaces(JSON.parse(await readFile(dataFile,'utf8')))); }
  catch(error) { if(error.code!=='ENOENT')throw error; }
  return validatePublicSnapshot(JSON.parse(await readFile(snapshot,'utf8')));
}
export async function exportPlaces(data, output = resolve(root,'public/places.public.json')) {
  await mkdir(dirname(output),{recursive:true});
  await writeFile(output+'.tmp',JSON.stringify(publicPlaces(data))+'\n');
  await rename(output+'.tmp',output);
  if(output===resolve(root,'public/places.public.json')) {
    await mkdir(dirname(snapshotFile),{recursive:true});
    await writeFile(snapshotFile+'.tmp',JSON.stringify(publicPlaces(data))+'\n');
    await rename(snapshotFile+'.tmp',snapshotFile);
  }
}
export async function savePlaces(data,file=defaultDataFile) {
  const clean=validatePlaces(data);
  await mkdir(dirname(file),{recursive:true,mode:0o700});
  try {
    const before=await readFile(file);
    const backup=resolve(dirname(file),'backups');await mkdir(backup,{recursive:true,mode:0o700});
    await writeFile(resolve(backup,Date.now()+'-'+revision(clean).slice(0,8)+'.json'),before,{mode:0o600});
  } catch(error) { if(error.code!=='ENOENT') throw error; }
  await writeFile(file+'.tmp',JSON.stringify(clean,null,2)+'\n',{mode:0o600});
  await rename(file+'.tmp',file);
  return clean;
}
