import { useCallback, useEffect, useState } from 'react';
export type FeedStatus='idle'|'loading'|'ready'|'cached'|'error';
export interface Feed<T> {data:T|null;status:FeedStatus;updatedAt:number|null;error:string|null;retry:()=>void;}
type Cache={raw:unknown;at:number;};
const memory=new Map<string,Cache>();
const cooldown=new Map<string,number>();
function readCache(key:string,maxAge:number):Cache|null {
 let value=memory.get(key);
 if(!value){try{const stored=localStorage.getItem('world-feed-v1:'+key);if(stored)value=JSON.parse(stored);}catch{/* Storage is optional. */}}
 if(!value||!Number.isFinite(value.at)||value.at>Date.now()+60000||Date.now()-value.at>maxAge)return null;
 return value;
}
export function usePublicFeed<T>(enabled:boolean,key:string,url:string,parse:(v:unknown)=>T,ttl:number,maxAge=24*3600000):Feed<T> {
 const [state,setState]=useState<Omit<Feed<T>,'retry'>&{key:string}>({key:'',data:null,status:'idle',updatedAt:null,error:null});
 const [attempt,setAttempt]=useState(0);
 const retry=useCallback(()=>setAttempt(v=>v+1),[]);
 useEffect(()=>{
  if(!enabled||!url)return;
  let stopped=false,busy=false,controller:AbortController|null=null,timer:ReturnType<typeof setTimeout>|undefined;
  let cached=readCache(key,maxAge);
  const schedule=(delay:number)=>{clearTimeout(timer);timer=setTimeout(()=>void load(),Math.max(delay,1000));};
  async function load(){
   if(stopped||busy)return;
   if(document.hidden){schedule(60000);return;}
   if(cached&&Date.now()-cached.at>maxAge)cached=null;
   if((cooldown.get(key)??0)>Date.now()){setState(current=>current.key===key?current:{key,data:null,status:'error',updatedAt:null,error:'Provider cooling down; retrying automatically.'});schedule(cooldown.get(key)!-Date.now());return;}
   if(cached){try{const data=parse(cached.raw);setState({key,data,status:Date.now()-cached.at<ttl?'ready':'cached',updatedAt:cached.at,error:null});if(Date.now()-cached.at<ttl){schedule(ttl-(Date.now()-cached.at));return;}}catch{cached=null;}}
   setState(current=>({...current,key,data:cached&&current.key===key?current.data:null,status:cached?'cached':'loading',error:null}));
   busy=true;
   controller=new AbortController();const timeout=setTimeout(()=>controller?.abort(),18000);
   try {
    const response=await fetch(url,{signal:controller.signal,credentials:'omit',referrerPolicy:'no-referrer'});
    if(!response.ok){
     const after=response.headers.get('Retry-After');let delay=ttl;
     if(after){const seconds=Number(after);delay=Number.isFinite(seconds)?seconds*1000:Date.parse(after)-Date.now();}
     if(response.status===429)cooldown.set(key,Date.now()+Math.max(delay,ttl));
     throw new Error(response.status===429?'Provider rate limit; retrying later.':'Provider unavailable.');
    }
    const raw:unknown=await response.json(),data=parse(raw);if(stopped)return;
    cached={raw,at:Date.now()};memory.set(key,cached);
    try{localStorage.setItem('world-feed-v1:'+key,JSON.stringify(cached));}catch{/* Quota/private browsing does not block the scene. */}
    setState({key,data,status:'ready',updatedAt:cached.at,error:null});schedule(ttl);
   } catch(error){if(stopped)return;setState(current=>({...current,key,data:cached&&current.key===key?current.data:null,status:cached?'cached':'error',error:error instanceof Error?error.message:'Connection unavailable.'}));cooldown.set(key,Math.max(cooldown.get(key)??0,Date.now()+60000));schedule(Math.max(ttl,60000));}
   finally{busy=false;clearTimeout(timeout);}
  }
  void load();const visible=()=>{if(!document.hidden)void load();};document.addEventListener('visibilitychange',visible);
  return()=>{stopped=true;controller?.abort();clearTimeout(timer);document.removeEventListener('visibilitychange',visible);};
 },[enabled,key,url,parse,ttl,maxAge,attempt]);
 return state.key===key?{...state,retry}:{data:null,status:enabled?'loading':'idle',updatedAt:null,error:null,retry};
}
