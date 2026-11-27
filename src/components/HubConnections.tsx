import { useMemo } from 'react';
import type { Location } from '../lib/locations';
import { createRoute } from '../lib/route-motion';
import { RouteRibbons } from './RouteRibbons';

export function HubConnections({locations,paused}:{locations:Location[];paused:boolean}) {
  const routes=useMemo(()=>locations.flatMap((place,index)=>{
    if(!place.hub||place.connectTo===undefined||place.connectTo===index)return [];
    const target=locations[place.connectTo];if(!target)return [];
    const frame=createRoute(place,target);
    return frame?[{...frame,color:'#e4bd82',delay:index*0.37%1.5}]:[];
  }),[locations]);
  return <RouteRibbons routes={routes} paused={paused} />;
}
