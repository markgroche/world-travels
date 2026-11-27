import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import type { ThreeEvent } from '@react-three/fiber';
import { Color, InstancedBufferAttribute, InstancedMesh, Object3D, PerspectiveCamera, PlaneGeometry, Quaternion, ShaderMaterial, Vector3 } from 'three';
import { toGlobePoint } from '../lib/orbit';
import { isFacingCamera } from '../lib/place-details';
import type { MapEvent } from '../lib/live-data';

const vertex=`attribute float markerIndex; varying vec2 vUv; varying float vIndex;
void main(){vUv=uv;vIndex=markerIndex;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}`;
const badgeFragment=`varying vec2 vUv;varying float vIndex;uniform vec3 uColor;uniform float uKind;uniform float uSelected;
float line(vec2 p,vec2 a,vec2 b,float w){vec2 pa=p-a,ba=b-a;float d=length(pa-ba*clamp(dot(pa,ba)/dot(ba,ba),0.,1.));return 1.-smoothstep(w,w+.025,d);}
void main(){vec2 p=(vUv-.5)*2.;float r=length(p);float edge=1.-smoothstep(.94,1.,r);if(edge<.01)discard;
 float selected=1.-step(.1,abs(vIndex-uSelected));float rim=1.-smoothstep(.035,.075,abs(r-.85));
 vec3 ink=mix(vec3(.025,.052,.08),uColor,.06+.18*selected);vec3 color=mix(ink,uColor,rim*(.65+.35*selected));float symbol=0.;
 if(uKind>.5){
  float body=1.-smoothstep(0.,.025,max(abs(p.x)-.12,abs(p.y-.02)-.3));
  float nose=(1.-smoothstep(0.,.025,length((p-vec2(0.,.32))/vec2(.12,.21))-1.))*step(.30,p.y);
  float fins=max(line(p,vec2(-.12,-.12),vec2(-.31,-.38),.035),line(p,vec2(.12,-.12),vec2(.31,-.38),.035));
  float flame=line(p,vec2(0.,-.43),vec2(0.,-.58),.035);symbol=max(max(body,nose),max(fins,flame));
  symbol*=smoothstep(.04,.075,length(p-vec2(0.,.18)));
 }else{
  symbol=1.-smoothstep(.10,.15,r);
  float arcs=(1.-smoothstep(.025,.06,abs(r-.36)))*smoothstep(.12,.22,abs(p.x));
  symbol=max(symbol,arcs);
 }
 color=mix(color,mix(uColor,vec3(1.),.25),symbol);gl_FragColor=vec4(color,edge);
}`;
const waveFragment=`varying vec2 vUv;varying float vIndex;uniform vec3 uColor;uniform float uTime;
void main(){float r=length((vUv-.5)*2.);float phase=fract(uTime/6.+vIndex*.173);float phase2=fract(phase+.5);
 float a=(1.-smoothstep(.012,.032,abs(r-(.16+.78*phase))))*pow(1.-phase,2.);
 a+=(1.-smoothstep(.012,.032,abs(r-(.16+.78*phase2))))*pow(1.-phase2,2.);
 if(a<.01)discard;gl_FragColor=vec4(uColor,a*.48);}`;

export function EventMarkers({events,paused,mobile,onSelect,selectedId,clearPlaceHover}:{events:MapEvent[];paused:boolean;mobile:boolean;onSelect:(event:MapEvent)=>void;selectedId?:string;clearPlaceHover:()=>void}) {
 const badges=useRef<InstancedMesh>(null),waves=useRef<InstancedMesh>(null),targets=useRef<InstancedMesh>(null),clock=useRef(0);
 // Repeated launches at one pad share a beacon; every mission remains in the native selector.
 const sites=useMemo(()=>events.filter((event,i)=>event.kind==='quake'||events.findIndex(other=>other.lat.toFixed(1)===event.lat.toFixed(1)&&other.lng.toFixed(1)===event.lng.toFixed(1))===i),[events]);
 const points=useMemo(()=>sites.map(e=>new Vector3(...toGlobePoint(e.lat,e.lng))),[sites]);
 const launch=sites[0]?.kind==='launch';
 const objects=useMemo(()=>({dummy:new Object3D(),up:new Vector3(0,0,1),world:new Vector3(),inverse:new Quaternion(),facing:new Quaternion()}),[]);
 const geometry=useMemo(()=>{const geo=new PlaneGeometry(1,1);geo.setAttribute('markerIndex',new InstancedBufferAttribute(new Float32Array(sites.map((_,i)=>i)),1));return geo;},[sites]);
 const materials=useMemo(()=>{
  const color=new Color(launch?'#c5b4fa':'#ffc298');
  return {badge:new ShaderMaterial({vertexShader:vertex,fragmentShader:badgeFragment,uniforms:{uColor:{value:color},uKind:{value:launch?1:0},uSelected:{value:-1}},transparent:true,depthWrite:false,toneMapped:false}),wave:new ShaderMaterial({vertexShader:vertex,fragmentShader:waveFragment,uniforms:{uColor:{value:color},uTime:{value:0}},transparent:true,depthWrite:false,toneMapped:false})};
 },[launch]);
 useEffect(()=>()=>geometry.dispose(),[geometry]);
 useEffect(()=>()=>{materials.badge.dispose();materials.wave.dispose();},[materials]);
 useFrame(({camera,size},delta)=>{
  if(!badges.current||!waves.current||!targets.current||!(camera instanceof PerspectiveCamera))return;
  if(!paused&&!document.hidden)clock.current+=Math.min(delta,.1);
  materials.wave.uniforms.uTime.value=clock.current;
  const selected=events.find(e=>e.id===selectedId);
  materials.badge.uniforms.uSelected.value=sites.findIndex(e=>e.id===selectedId||(launch&&selected&&e.lat.toFixed(1)===selected.lat.toFixed(1)&&e.lng.toFixed(1)===selected.lng.toFixed(1)));
  const {dummy,up,world,inverse,facing}=objects;
  badges.current.getWorldQuaternion(inverse).invert();facing.copy(inverse).multiply(camera.quaternion);
  sites.forEach((e,i)=>{
   world.copy(points[i]).multiplyScalar(1.018);badges.current!.localToWorld(world);
   const unit=2*camera.position.distanceTo(world)*Math.tan(camera.fov*Math.PI/360)/size.height;
   const pixels=launch?24:Math.min(25,14+(e.magnitude??2.5)*1.6);
   dummy.position.copy(points[i]).multiplyScalar(1.018);dummy.quaternion.copy(facing);dummy.scale.setScalar(unit*pixels);dummy.updateMatrix();badges.current!.setMatrixAt(i,dummy.matrix);
   dummy.scale.setScalar(unit*(mobile?42:30));dummy.updateMatrix();targets.current!.setMatrixAt(i,dummy.matrix);
   dummy.position.copy(points[i]).multiplyScalar(1.012);dummy.quaternion.setFromUnitVectors(up,points[i]);dummy.scale.setScalar(launch ? .065 : .055+(e.magnitude??2.5)*.009);dummy.updateMatrix();waves.current!.setMatrixAt(i,dummy.matrix);
  });
  for(const ref of [badges,waves,targets])ref.current!.instanceMatrix.needsUpdate=true;
 });
 if(!sites.length)return null;
 function inspect(event:ThreeEvent<PointerEvent|MouseEvent>){const i=event.instanceId;if(i===undefined)return null;const p=points[i].clone().applyMatrix4(event.eventObject.matrixWorld);return isFacingCamera(p,event.camera.position)?i:null;}
 function hover(event:ThreeEvent<PointerEvent>){if(inspect(event)===null)return;event.stopPropagation();clearPlaceHover();}
 function pick(event:ThreeEvent<MouseEvent>){const i=event.instanceId;if(i===undefined||event.delta>5)return;const p=points[i].clone().applyMatrix4(event.eventObject.matrixWorld);if(!isFacingCamera(p,event.camera.position))return;event.stopPropagation();onSelect(sites[i]);}
 return <group>
  <instancedMesh ref={waves} args={[geometry,materials.wave,sites.length]} frustumCulled={false}/>
  <instancedMesh ref={badges} args={[geometry,materials.badge,sites.length]} frustumCulled={false}/>
  <instancedMesh ref={targets} userData={{pickLayer:'event',visibleHitRatios:sites.map(e=>(launch?24:Math.min(25,14+(e.magnitude??2.5)*1.6))/(mobile?42:30))}} args={[geometry,undefined,sites.length]} onPointerOver={hover} onPointerMove={hover} onClick={pick} frustumCulled={false}><meshBasicMaterial transparent opacity={0} depthWrite={false} colorWrite={false}/></instancedMesh>
 </group>;
}
