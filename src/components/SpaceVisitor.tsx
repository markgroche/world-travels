import { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import { PerspectiveCamera, Sprite, SRGBColorSpace, TextureLoader, Vector3 } from 'three';
import type { Texture } from 'three';
import { initialVisitorOffset, spacecraft } from '../lib/spacecraft';
import type { SpacecraftName } from '../lib/spacecraft';

// Fictional camera-facing cutouts. Their orbit, orientation and scale are illustrative.
export function SpaceVisitor({name,paused,mobile,onError}:{name:SpacecraftName;paused:boolean;mobile:boolean;onError:()=>void}) {
 const ref=useRef<Sprite>(null),clock=useRef(0),framing=useRef('');
 const [texture,setTexture]=useState<Texture|null>(null);
 const axes=useMemo(()=>({u:new Vector3(),v:new Vector3(),right:new Vector3(),up:new Vector3(),point:new Vector3(),view:new Vector3(),forward:new Vector3()}),[]);
 useEffect(()=>{
  let active=true;let loaded:Texture|undefined;
  new TextureLoader().load(import.meta.env.BASE_URL+'spacecraft/'+name+'.png',map=>{
   loaded=map;map.colorSpace=SRGBColorSpace;if(active)setTexture(map);else map.dispose();
  },undefined,()=>{if(active)onError();});
  return ()=>{active=false;loaded?.dispose();};
 },[name,onError]);
 useFrame(({camera,size},delta)=>{
  if(!ref.current||!(camera instanceof PerspectiveCamera))return;
  const frame=size.width+'x'+size.height+':'+mobile+':'+camera.fov;
  if(framing.current!==frame){
   axes.right.setFromMatrixColumn(camera.matrixWorld,0);axes.up.setFromMatrixColumn(camera.matrixWorld,1);
   const [right,up,front]=initialVisitorOffset(size.width,size.height,camera.fov,camera.position.length(),mobile?78:102,mobile?.55:.8);
   axes.u.copy(camera.position).normalize().multiplyScalar(front).addScaledVector(axes.right,right).addScaledVector(axes.up,up).normalize();
   axes.v.crossVectors(axes.u,axes.up).normalize();framing.current=frame;clock.current=0;
  }
  if(!paused&&!document.hidden)clock.current+=Math.min(delta,.1);
  const angle=clock.current*.065;
  axes.point.copy(axes.u).multiplyScalar(Math.cos(angle)).addScaledVector(axes.v,Math.sin(angle)).multiplyScalar(1.48);
  ref.current.position.copy(axes.point);
  camera.getWorldDirection(axes.forward);
  const depth=axes.view.copy(axes.point).sub(camera.position).dot(axes.forward);
  const width=(mobile?78:102)*2*Math.max(.01,depth)*Math.tan(camera.fov*Math.PI/360)/size.height;
  ref.current.scale.set(width,width/spacecraft[name].aspect,1);
 });
 return texture?<sprite ref={ref}><spriteMaterial map={texture} transparent alphaTest={0.05} depthTest depthWrite={false} toneMapped={false}/></sprite>:null;
}
