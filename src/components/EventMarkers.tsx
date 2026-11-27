import { useLayoutEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import type { ThreeEvent } from '@react-three/fiber';
import { InstancedMesh, Object3D, Vector3 } from 'three';
import { toGlobePoint } from '../lib/orbit';
import { isFacingCamera } from '../lib/place-details';
import type { MapEvent } from '../lib/live-data';
export function EventMarkers({events,paused,mobile,onSelect}:{events:MapEvent[];paused:boolean;mobile:boolean;onSelect:(event:MapEvent)=>void}) {
 const base=useRef<InstancedMesh>(null),rings=useRef<InstancedMesh>(null),targets=useRef<InstancedMesh>(null),clock=useRef(0);
 const dummy=useMemo(()=>new Object3D(),[]),up=useMemo(()=>new Vector3(0,0,1),[]);
 const points=useMemo(()=>events.map(e=>new Vector3(...toGlobePoint(e.lat,e.lng))),[events]);
 useLayoutEffect(()=>{
  events.forEach((e,i)=>{const p=points[i];dummy.position.copy(p).multiplyScalar(1.016);dummy.quaternion.setFromUnitVectors(up,p);dummy.scale.setScalar(e.kind==='launch'?1.1:0.8+(e.magnitude??2.5)*0.12);dummy.updateMatrix();base.current?.setMatrixAt(i,dummy.matrix);targets.current?.setMatrixAt(i,dummy.matrix);});
  for(const ref of [base,targets])if(ref.current){ref.current.instanceMatrix.needsUpdate=true;ref.current.computeBoundingSphere();}
 },[events,points,dummy,up]);
 useFrame((_,delta)=>{
  if(!paused&&!document.hidden)clock.current+=Math.min(delta,0.1);
  events.forEach((e,i)=>{const phase=(clock.current/7+i*0.147)%1;dummy.position.copy(points[i]).multiplyScalar(1.017);dummy.quaternion.setFromUnitVectors(up,points[i]);dummy.scale.setScalar((e.kind==='launch'?1:0.8+(e.magnitude??2.5)*0.12)*(1+phase*1.4));dummy.updateMatrix();rings.current?.setMatrixAt(i,dummy.matrix);});
  if(rings.current)rings.current.instanceMatrix.needsUpdate=true;
 });
 if(!events.length)return null;
 const color=events[0].kind==='quake'?'#e8a477':'#b9a4e4';
 function pick(event:ThreeEvent<MouseEvent>){const i=event.instanceId;if(i===undefined||event.delta>5)return;const p=points[i].clone().applyMatrix4(event.eventObject.matrixWorld);if(!isFacingCamera(p,event.camera.position))return;event.stopPropagation();onSelect(events[i]);}
 return <group>
  <instancedMesh ref={base} args={[undefined,undefined,events.length]}><ringGeometry args={[0.007,0.011,24]}/><meshBasicMaterial color={color} toneMapped={false}/></instancedMesh>
  <instancedMesh ref={rings} args={[undefined,undefined,events.length]} frustumCulled={false}><ringGeometry args={[0.013,0.0137,32]}/><meshBasicMaterial color={color} transparent opacity={0.4} depthWrite={false} toneMapped={false}/></instancedMesh>
  <instancedMesh ref={targets} args={[undefined,undefined,events.length]} onClick={pick}><sphereGeometry args={[mobile?0.04:0.022,8,8]}/><meshBasicMaterial transparent opacity={0} depthWrite={false} colorWrite={false}/></instancedMesh>
 </group>;
}
