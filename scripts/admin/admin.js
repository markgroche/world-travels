'use strict';
const $=id=>document.getElementById(id);
let places=[],version='',selected=null,csrf='',confirmAction='';
const status=(text,error=false)=>{$('message').textContent=text;$('message').classList.toggle('error',error);};
async function request(path,method='GET',data){
 const response=await fetch(path,{method,headers:{'Content-Type':'application/json','X-CSRF-Token':csrf,'If-Match':version},...(data?{body:JSON.stringify(data)}:{})});
 const value=await response.json();if(!response.ok)throw new Error(value.error || 'Could not complete this action.');return value;
}
function option(value,text){const o=document.createElement('option');o.value=value;o.textContent=text;return o;}
function render(){
 const countries=[...new Set(places.map(p=>p.country))].sort();const previous=$('country-filter').value;
 $('country-filter').replaceChildren(option('','All countries'),...countries.map(c=>option(c,c)));if(countries.includes(previous))$('country-filter').value=previous;
 $('country-options').replaceChildren(...countries.map(c=>option(c,c)));
 const query=$('search').value.toLowerCase(),country=$('country-filter').value;
 const shown=places.filter(p=>(!country||p.country===country)&&(!query||(p.name+' '+p.country).toLowerCase().includes(query))).sort((a,b)=>a.name.localeCompare(b.name));
 $('count').textContent=shown.length+' of '+places.length+' saved places';
 $('list').replaceChildren(...shown.map(p=>{const b=document.createElement('button');b.type='button';b.className='place-row';b.setAttribute('aria-pressed',String(p.id===selected));b.append(document.createTextNode(p.name));const s=document.createElement('span');s.textContent=p.country+(p.hub?' · Hub':'');b.append(s);b.addEventListener('click',()=>edit(p.id));return b;}));
 $('remove-country').hidden=!country;$('remove-country').textContent='Remove '+(country||'selected country');
}
function edit(id=null){
 selected=id;confirmAction='';const p=places.find(p=>p.id===id);
 $('form-title').textContent=p?'Edit '+p.name:'Add a place';
 for(const field of ['name','country','lat','lng'])$(field).value=p?.[field]??'';
 $('hub').checked=p?.hub??false;$('color').value=p?.color??'#9bc9e6';
 $('connection').replaceChildren(option('','No arc'),...places.filter(p=>p.id!==id).sort((a,b)=>a.name.localeCompare(b.name)).map(p=>option(p.id,p.name+' · '+p.country)));
 $('connection').value=p?.connectTo??'';$('connection').disabled=!$('hub').checked;
 $('remove').hidden=!p;$('remove').textContent='Remove place';render();
}
async function persist(next,message){
 const data=await request('/api/places','PUT',{places:next});places=data.places;version=data.revision;edit(null);status(message);
}
$('place-form').addEventListener('submit',async event=>{
 event.preventDefault();const item={id:selected??crypto.randomUUID(),name:$('name').value,country:$('country').value,lat:Number($('lat').value),lng:Number($('lng').value),color:$('color').value,hub:$('hub').checked,connectTo:$('hub').checked?$('connection').value||null:null};
 const next=selected?places.map(p=>p.id===selected?item:p):[...places,item];
 $('save').disabled=true;try{await persist(next,item.name+' saved. Local preview updated; publish when ready.');}catch(error){status(error.message,true);}finally{$('save').disabled=false;}
});
function without(ids){return places.filter(p=>!ids.has(p.id)).map(p=>({...p,connectTo:ids.has(p.connectTo)?null:p.connectTo}));}
$('remove').addEventListener('click',async()=>{
 if(confirmAction!=='place') {confirmAction='place';$('remove').textContent='Confirm removal';return;}
 try{const name=places.find(p=>p.id===selected).name;await persist(without(new Set([selected])),name+' removed. A private backup was saved.');}catch(error){status(error.message,true);}
});
$('remove-country').addEventListener('click',async()=>{
 const country=$('country-filter').value;if(!country)return;
 if(confirmAction!=='country:'+country){confirmAction='country:'+country;$('remove-country').textContent='Confirm removal of '+country;return;}
 try{await persist(without(new Set(places.filter(p=>p.country===country).map(p=>p.id))),country+' removed. A private backup was saved.');}catch(error){status(error.message,true);}
});
$('hub').addEventListener('change',()=>{$('connection').disabled=!$('hub').checked;});
$('add').addEventListener('click',()=>{edit();$('name').focus();});
$('search').addEventListener('input',render);$('country-filter').addEventListener('change',()=>{confirmAction='';render();});
for(const action of ['build','publish'])$(action).addEventListener('click',async()=>{
 if(action==='publish'&&confirmAction!=='publish'){confirmAction='publish';$('publish').textContent='Confirm publish';status('This updates the public GitHub Pages globe. Click Confirm publish to continue.');return;}
 $('build').disabled=$('publish').disabled=true;status(action==='publish'?'Building and publishing…':'Building the public site…');
 try{await request('/api/'+action,'POST',{});status(action==='publish'?'Published. GitHub Pages may take a moment to refresh.':'Build ready in dist. The public deployment is unchanged.');}catch(error){status(error.message,true);}finally{$('build').disabled=$('publish').disabled=false;$('publish').textContent='Publish globe';confirmAction='';}
});
(async()=>{
 try{
  const capability=location.hash.slice(1);history.replaceState(null,'','/');
  const session=await request('/session','POST',{capability});csrf=session.csrf;
  const data=await request('/api/places');places=data.places;version=data.revision;
  $('editor').hidden=false;edit();status('Owner session unlocked. Changes stay local until you publish.');
 }catch(error){status(error.message,true);}
})();
