import { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import { Euler, Group, LoadingManager, PerspectiveCamera, Quaternion, Vector3 } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { initialVisitorOffset, spacecraft } from '../lib/spacecraft';
import { prepareVisitor } from '../lib/visitor-model';
import type { VisitorModel } from '../lib/visitor-model';
import type { SpacecraftName } from '../lib/spacecraft';
import type { Point3 } from '../lib/orbit';
export type VisitorStatus='loading'|'ready'|'error';
const manager=new LoadingManager();
const decoder=new DRACOLoader(manager).setDecoderPath(import.meta.env.BASE_URL+'draco/').setWorkerLimit(1);

export function SpaceVisitor({name,paused,mobile,sun,onStatus}:{name:SpacecraftName;paused:boolean;mobile:boolean;sun:Point3;onStatus:(status:VisitorStatus)=>void}) {
 const holder=useRef<Group>(null),attitude=useRef<Group>(null),clock=useRef(0),framing=useRef('');
 const [model,setModel]=useState<VisitorModel|null>(null);
 const axes=useMemo(()=>({u:new Vector3(),v:new Vector3(),right:new Vector3(),up:new Vector3(),point:new Vector3(),view:new Vector3(),forward:new Vector3(),sun:new Vector3(),parent:new Quaternion(),inverse:new Quaternion(),base:new Quaternion(),spin:new Quaternion(),euler:new Euler(),asset:new Quaternion().setFromEuler(new Euler(...spacecraft[name].rotation))}),[name]);
 useEffect(()=>{
  const controller=new AbortController();let active=true;let loaded:VisitorModel|null=null;
  onStatus('loading');
  fetch(import.meta.env.BASE_URL+'spacecraft/models/'+name+'.glb',{signal:controller.signal})
   .then(response=>{if(!response.ok)throw new Error('Spacecraft unavailable');return response.arrayBuffer();})
   .then(buffer=>new GLTFLoader(manager).setDRACOLoader(decoder).parseAsync(buffer,import.meta.env.BASE_URL+'spacecraft/models/'))
   .then(gltf=>{loaded=prepareVisitor(gltf.scene,name,axes.sun);if(active){setModel(loaded);onStatus('ready');}else loaded.dispose();})
   .catch(error=>{if(active&&error.name!=='AbortError')onStatus('error');});
  return ()=>{active=false;controller.abort();loaded?.dispose();};
 },[name,axes,onStatus]);
 useFrame(({camera,size},delta)=>{
  if(!model||!holder.current||!attitude.current||!(camera instanceof PerspectiveCamera))return;
  holder.current.parent!.getWorldQuaternion(axes.parent);axes.inverse.copy(axes.parent).invert();
  axes.sun.set(...sun).applyQuaternion(axes.parent).normalize();
  const frame=size.width+'x'+size.height+':'+mobile+':'+camera.fov;
  if(framing.current!==frame){
   axes.right.setFromMatrixColumn(camera.matrixWorld,0);axes.up.setFromMatrixColumn(camera.matrixWorld,1);
   const [right,up,front]=initialVisitorOffset(size.width,size.height,camera.fov,camera.position.length(),mobile?112:168,mobile?.55:.8);
   axes.u.copy(camera.position).normalize().multiplyScalar(front).addScaledVector(axes.right,right).addScaledVector(axes.up,up).normalize().applyQuaternion(axes.inverse);
   axes.v.crossVectors(axes.u,axes.up.applyQuaternion(axes.inverse)).normalize();
   axes.base.copy(axes.inverse).multiply(camera.quaternion).multiply(axes.asset);
   const depth=camera.position.length()-front;
   holder.current.scale.setScalar((mobile?112:168)*2*depth*Math.tan(camera.fov*Math.PI/360)/size.height);
   framing.current=frame;clock.current=0;
  }
  if(!paused&&!document.hidden)clock.current+=Math.min(delta,.1);
  const time=clock.current,angle=time*.045;
  axes.point.copy(axes.u).multiplyScalar(Math.cos(angle)).addScaledVector(axes.v,Math.sin(angle)).multiplyScalar(1.48);
  holder.current.position.copy(axes.point);
  const spin=spacecraft[name].spin;
  axes.spin.setFromEuler(axes.euler.set(time*spin[0],time*spin[1],time*spin[2]));
  attitude.current.quaternion.copy(axes.base).multiply(axes.spin);
 });
 return model?<group ref={holder}><group ref={attitude}><primitive object={model.root} dispose={null}/></group></group>:null;
}
