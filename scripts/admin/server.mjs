import { createServer } from 'node:http';
import { randomBytes, timingSafeEqual } from 'node:crypto';
import { readFile, writeFile, mkdir, chmod } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawn } from 'node:child_process';
import { root, ownerDir, defaultDataFile, loadPlaces, savePlaces, exportPlaces, revision } from '../places-store.mjs';

const equal=(a,b)=>typeof a==='string' && typeof b==='string' && Buffer.byteLength(a)===Buffer.byteLength(b) && timingSafeEqual(Buffer.from(a),Buffer.from(b));
export async function createAdmin({ dataFile=defaultDataFile, output=resolve(root,'public/places.public.json'), runCommand, capability=randomBytes(32).toString('hex') }={}) {
  const session=randomBytes(32).toString('hex'), csrf=randomBytes(32).toString('hex');
  let busy=false, authenticating=0, attempts=0;
  let origin;
  const assets=new Map([['/','index.html'],['/admin.js','admin.js'],['/admin.css','admin.css']]);
  const send=(res,status,value)=>{res.writeHead(status,{'Content-Type':'application/json'});res.end(JSON.stringify(value));};
  async function body(req) {
    if(req.headers['content-type']!=='application/json') throw new Error('Expected JSON.');
    let content='';
    for await(const chunk of req){content+=chunk;if(Buffer.byteLength(content)>262144)throw new Error('Request too large.');}
    return JSON.parse(content);
  }
  const command=runCommand ?? (script=>new Promise((resolveCommand,reject)=>{
    const child=spawn('npm',['run',script],{cwd:root,stdio:['ignore','pipe','pipe'],shell:false});
    let output='';for(const stream of [child.stdout,child.stderr])stream.on('data',data=>{output=(output+data).slice(-8000);});
    child.on('error',reject);child.on('close',code=>code===0?resolveCommand():reject(new Error('Command failed. Check your terminal credentials and build configuration.')));
  }));
  const server=createServer(async(req,res)=>{
    for(const [name,value] of Object.entries({
      'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer',
      'Content-Security-Policy':"default-src 'none'; script-src 'self'; style-src 'self'; connect-src 'self'; img-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'",
      'Cross-Origin-Resource-Policy':'same-origin','X-Frame-Options':'DENY',
    }))res.setHeader(name,value);
    if(!['127.0.0.1','::ffff:127.0.0.1'].includes(req.socket.remoteAddress) || req.headers.host!==new URL(origin).host)return send(res,403,{error:'Local access only.'});
    const path=new URL(req.url,origin).pathname;
    if(req.method==='GET' && assets.has(path)){
      const file=assets.get(path);const data=await readFile(resolve(import.meta.dirname,file));
      res.writeHead(200,{'Content-Type':file.endsWith('.html')?'text/html; charset=utf-8':file.endsWith('.css')?'text/css; charset=utf-8':'text/javascript; charset=utf-8'});return res.end(data);
    }
    if((req.method!=='GET' && req.headers.origin!==origin)||(req.headers.origin && req.headers.origin!==origin))return send(res,403,{error:'Same-origin access required.'});
    try {
      if(path==='/session' && req.method==='POST'){
        const now=Date.now();if(now-authenticating>60000){attempts=0;authenticating=now;}
        if(++attempts>10)return send(res,429,{error:'Too many unlock attempts. Wait a minute.'});
        const value=await body(req);const existing=(req.headers.cookie??'').split(';').map(x=>x.trim()).find(x=>x.startsWith('world_admin='))?.slice(12);if(!equal(value.capability,capability)&&!equal(existing,session))return send(res,403,{error:'Open the private launch link on your Mac.'});
        res.setHeader('Set-Cookie','world_admin='+session+'; HttpOnly; SameSite=Strict; Path=/');
        return send(res,200,{csrf});
      }
      const cookie=(req.headers.cookie??'').split(';').map(x=>x.trim()).find(x=>x.startsWith('world_admin='))?.slice(12);
      if(!equal(cookie,session)||!equal(req.headers['x-csrf-token'],csrf))return send(res,403,{error:'Owner session required. Reopen the editor from your terminal.'});
      if(path==='/api/places' && req.method==='GET'){
        const places=await loadPlaces(dataFile);return send(res,200,{places,revision:revision(places)});
      }
      if(path==='/api/places' && req.method==='PUT'){
        if(busy)return send(res,409,{error:'An update is already running.'});busy=true;
        try{
          const value=await body(req),current=await loadPlaces(dataFile);
          if(req.headers['if-match']!==revision(current))return send(res,409,{error:'Places changed in another window. Reload before saving.'});
          const places=await savePlaces(value.places,dataFile);await exportPlaces(places,output);
          return send(res,200,{places,revision:revision(places)});
        }finally{busy=false;}
      }
      if(['/api/build','/api/publish'].includes(path)&&req.method==='POST'){
        if(busy)return send(res,409,{error:'An update is already running.'});busy=true;
        try{await command(path.endsWith('publish')?'deploy':'build');return send(res,200,{ok:true});}finally{busy=false;}
      }
      return send(res,404,{error:'Unknown action.'});
    }catch(error){return send(res,400,{error:error.message || 'Could not complete this action.'});}
  });
  server.requestTimeout=15000;server.headersTimeout=10000;
  return {server,capability,async listen(port=3140){await new Promise((done,reject)=>{server.once('error',reject);server.listen(port,'127.0.0.1',done);});origin='http://127.0.0.1:'+server.address().port;return origin;}};
}
if(process.argv[1] && resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const admin=await createAdmin();const origin=await admin.listen();
  const launch=origin+'/#'+admin.capability;
  await mkdir(ownerDir,{recursive:true,mode:0o700});
  await chmod(ownerDir,0o700);
  await writeFile(resolve(ownerDir,'admin-session.url'),launch,{mode:0o600});
  await exportPlaces(await loadPlaces());
  // Start the globe preview too; an existing preview keeps its port unchanged.
  const preview=spawn(process.execPath,[resolve(root,'node_modules/vite/bin/vite.js'),'--host','127.0.0.1','--port','3130','--strictPort'],{cwd:root,stdio:'ignore',shell:false});
  preview.on('error',()=>console.log('Preview could not start. Run npm run dev separately.'));
  const stop=()=>{preview.kill('SIGTERM');admin.server.close(()=>process.exit(0));};
  process.once('SIGINT',stop);process.once('SIGTERM',stop);
  console.log('Owner editor ready at '+origin+'. The private launch link is in ../private/world-travels/admin-session.url. Stop with Ctrl-C.');
  if(process.env.WORLD_ADMIN_NO_OPEN!=='1')spawn('open',[launch],{stdio:'ignore',shell:false});
}
