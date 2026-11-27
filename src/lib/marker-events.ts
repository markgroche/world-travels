interface MarkerHit {
 distance:number;
 object:{userData:Record<string,unknown>};
 instanceId?:number;
 uv?:{x:number;y:number};
}

// The visible event disc wins over an enlarged invisible place target, but
// never over the Earth itself. Outside the disc, normal depth order remains.
export function prioritizeMarkerHits<T extends MarkerHit>(hits:T[]):T[] {
 const earthDepth=hits.find(hit=>hit.object.userData.pickLayer==='earth')?.distance??Infinity;
 const visible=(hit:T)=>{
  if(hit.object.userData.pickLayer!=='event'||hit.distance>earthDepth+0.0001||!hit.uv||hit.instanceId===undefined)return false;
  const ratios=hit.object.userData.visibleHitRatios;
  const ratio=Array.isArray(ratios)?ratios[hit.instanceId]:null;
  return typeof ratio==='number'&&Math.hypot(hit.uv.x-.5,hit.uv.y-.5)<=ratio*.47;
 };
 const priority=hits.filter(visible);
 return priority.length?[...priority,...hits.filter(hit=>!visible(hit))]:hits;
}
