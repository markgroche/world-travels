import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Group, Vector3 } from 'three';
import type { RefObject } from 'react';
import type { Location } from '../lib/locations';
import { toGlobePoint } from '../lib/orbit';
import { isFacingCamera } from '../lib/place-details';

export function PlaceLabelAnchor({place,labelRef,mobile,topInset}:{place:Location|null;labelRef:RefObject<HTMLDivElement|null>;mobile:boolean;topInset:number}) {
  const anchor=useRef<Group>(null);
  const world=useMemo(()=>new Vector3(),[]),screen=useMemo(()=>new Vector3(),[]);
  const position=useMemo(()=>place?toGlobePoint(place.lat,place.lng,178):[0,0,0] as [number,number,number],[place]);
  useFrame(({camera,size})=>{
    const label=labelRef.current;if(!label)return;
    if(!place||!anchor.current){label.dataset.visible='false';return;}
    anchor.current.updateWorldMatrix(true,false);anchor.current.getWorldPosition(world);
    screen.copy(world).project(camera);
    const visible=isFacingCamera(world,camera.position)&&screen.z>-1&&screen.z<1;
    label.dataset.visible=String(visible);
    if(!visible)return;
    const x=(screen.x*0.5+0.5)*size.width,y=(-screen.y*0.5+0.5)*size.height;
    const width=label.offsetWidth,height=label.offsetHeight;
    const safeBottom=size.height-(mobile?96:12);
    const left=Math.max(12,Math.min(x+14,size.width-width-12));
    const top=Math.max(topInset,Math.min(y-height-18,safeBottom-height));
    label.style.transform='translate3d('+Math.round(left)+'px,'+Math.round(top)+'px,0)';
  });
  return <group ref={anchor} position={position} />;
}
