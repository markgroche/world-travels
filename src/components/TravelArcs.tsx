import { useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import type { Location } from '../lib/locations';
import { createRoute } from '../lib/route-motion';
import { RouteRibbons } from './RouteRibbons';

export function TravelArcs({locations,paused=false,count=5}:{locations:Location[];paused?:boolean;count?:number}) {
  const [generation,setGeneration]=useState(0);
  const elapsed=useRef(0);
  useFrame((_,delta)=>{
    if(paused||document.hidden||locations.length<2)return;
    elapsed.current+=Math.min(delta,0.1);
    if(elapsed.current>12){elapsed.current=0;setGeneration(n=>n+1);}
  });
  const routes=useMemo(()=>{
    if(locations.length<2)return [];
    return Array.from({length:Math.min(count,locations.length)},(_,i)=>{
      const start=(generation*7+i*11)%locations.length;
      const end=(start+7+i*3)%locations.length;
      const frame=createRoute(locations[start],locations[end]);
      return frame?{...frame,color:i%2?'#9ddbe8':'#a6c9f3',delay:i*0.65}:null;
    }).filter(route=>route!==null);
  },[locations,count,generation]);
  return <RouteRibbons routes={routes} paused={paused} />;
}
