import test from 'node:test';
import { request as httpRequest } from 'node:http';
import assert from 'node:assert/strict';
import { mkdtemp,readFile,readdir,rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createAdmin } from '../scripts/admin/server.mjs';

test('owner editor enforces launch capability, origin, CSRF, revisions and private export boundaries',async()=>{
 const temp=await mkdtemp(join(tmpdir(),'world-admin-test-'));
 const commands=[];const {server,listen}=await createAdmin({dataFile:join(temp,'places.json'),output:join(temp,'public.json'),capability:'test-owner-capability',runCommand:async script=>commands.push(script)});
 const origin=await listen(0);
 try {
  const headers={Origin:origin,'Content-Type':'application/json'};
  const call=(path,method='GET',body,extra={})=>fetch(origin+path,{method,headers:{...headers,...extra},...(body?{body:JSON.stringify(body)}:{})});
  assert.equal((await call('/api/places')).status,403);
  assert.equal((await call('/session','POST',{capability:'wrong'})).status,403);
  assert.equal((await call('/session','POST',{capability:'test-owner-capability'},{Origin:'https://attacker.example'})).status,403);
  const badHost=await new Promise((done,reject)=>{
    const req=httpRequest(origin+'/session',{method:'POST',headers:{...headers,Host:'attacker.example'}},res=>{res.resume();res.on('end',()=>done(res.statusCode));});
    req.on('error',reject);req.end(JSON.stringify({capability:'test-owner-capability'}));
  });assert.equal(badHost,403);
  const login=await call('/session','POST',{capability:'test-owner-capability'});assert.equal(login.status,200);
  assert.match(login.headers.get('set-cookie'),/HttpOnly; SameSite=Strict/);
  assert.match(login.headers.get('content-security-policy'),/frame-ancestors 'none'/);
  const cookie=login.headers.get('set-cookie').split(';')[0],csrf=(await login.json()).csrf;
  const owner={Cookie:cookie,'X-CSRF-Token':csrf};
  assert.equal((await call('/api/places','GET',undefined,{Cookie:cookie})).status,403);
  assert.equal((await call('/api/publish','POST',{}, {...owner,Origin:'https://attacker.example'})).status,403);
  assert.deepEqual(commands,[]);
  const initial=await (await call('/api/places','GET',undefined,owner)).json();
  const p={id:'one',name:'Private city',country:'Country',lat:25,lng:-77,color:'#e4bd82',hub:true,connectTo:null};
  const saved=await call('/api/places','PUT',{places:[p]},{...owner,'If-Match':initial.revision});assert.equal(saved.status,200);
  const current=await saved.json();
  assert.equal((await call('/api/places','PUT',{places:[]},{...owner,'If-Match':initial.revision})).status,409);
  assert.equal((await call('/api/places','PUT',{places:[{...p,lat:100}]},{...owner,'If-Match':current.revision})).status,400);
  const output=await readFile(join(temp,'public.json'),'utf8');assert.ok(output.includes('Private city, Country'));assert.ok(!output.includes('\"name\":'));assert.ok(!output.includes('\"country\":'));
  assert.equal((await call('/api/places','PUT',{places:[]},{...owner,'If-Match':current.revision})).status,200);
  assert.equal((await readdir(join(temp,'backups'))).length,1);
  assert.equal(JSON.parse(await readFile(join(temp,'backups',(await readdir(join(temp,'backups')))[0]),'utf8'))[0].name,'Private city');
  assert.equal((await call('/api/build','POST',{},owner)).status,200);assert.deepEqual(commands,['build']);
  assert.equal((await call('/api/publish','POST',{},owner)).status,200);assert.deepEqual(commands,['build','deploy']);
  const resumed=await call('/session','POST',{capability:''},{Cookie:cookie});assert.equal(resumed.status,200);
  assert.equal((await call('/api/places','OPTIONS',undefined,{})).status,403);
 } finally {await new Promise(done=>server.close(done));await rm(temp,{recursive:true,force:true});}
});
