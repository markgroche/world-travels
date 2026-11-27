import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { AdditiveBlending, BufferAttribute, BufferGeometry, DataTexture, DoubleSide, LinearFilter, RedFormat, RepeatWrapping, ShaderMaterial, Vector3 } from 'three';
import type { AuroraData } from '../lib/live-data';
function curtain(data:AuroraData,hemisphere:number,mobile:boolean):BufferGeometry {
 const columns=mobile?360:720,rows=mobile?10:18,positions=[],uvs=[],latitudes=[],indices=[];
 for(let c=0;c<=columns;c++){
  const x=Math.floor((c/columns*360)%360);let weighted=0,total=0;
  for(let latitude=50;latitude<=85;latitude++){
   const strength=data.grid[(latitude*hemisphere+90)*360+x]??0,weight=Math.pow(strength,3);
   weighted+=latitude*weight;total+=weight;
  }
  const latitude=(total>0?weighted/total:68)*hemisphere*Math.PI/180;
  for(let r=0;r<=rows;r++){
   positions.push(0,0,0);uvs.push(c/columns,r/rows);latitudes.push(latitude);
   if(c<columns&&r<rows){const a=c*(rows+1)+r,b=a+rows+1;indices.push(a,b,a+1,b,b+1,a+1);}
  }
 }
 const g=new BufferGeometry();g.setAttribute('position',new BufferAttribute(new Float32Array(positions),3));g.setAttribute('uv',new BufferAttribute(new Float32Array(uvs),2));g.setAttribute('aLatitude',new BufferAttribute(new Float32Array(latitudes),1));g.setIndex(indices);return g;
}
const vertex=`attribute float aLatitude;
uniform float uTime; varying vec2 vUv; varying vec3 vNormal; varying float vLatitude;
void main(){
 vUv=uv;float lng=uv.x*6.28318530718;
 float lat=aLatitude+sin(lng*7.0+uTime*0.12)*0.009*uv.y+sin(lng*19.0-uTime*0.07)*0.003*uv.y;
 vec3 n=vec3(cos(lat)*cos(lng),sin(lat),-cos(lat)*sin(lng));
 float height=0.014+uv.y*(0.063+0.012*sin(lng*11.0+uTime*0.09));
 vNormal=n;vLatitude=aLatitude;
 gl_Position=projectionMatrix*modelViewMatrix*vec4(n*(1.0+height),1.0);
}`;
const fragment=`uniform sampler2D uForecast;uniform float uTime;uniform float uOpacity;uniform vec3 uSun;
varying vec2 vUv;varying vec3 vNormal;varying float vLatitude;
void main(){
 float intensity=texture2D(uForecast,vec2(fract(vUv.x),vLatitude/3.14159265359+0.5)).r;
 float night=1.0-smoothstep(-0.18,0.1,dot(normalize(vNormal),normalize(uSun)));
 float beams=0.4+0.6*pow(0.5+0.5*sin(vUv.x*1600.0+sin(vUv.x*63.0+uTime*0.15)*5.0),3.0);
 float folds=0.62+0.38*sin(vUv.x*130.0-uTime*0.2+sin(vUv.x*35.0)*3.0);
 float envelope=smoothstep(0.0,0.08,vUv.y)*pow(1.0-vUv.y,1.9);
 float alpha=intensity*night*envelope*(0.32+beams*0.68)*folds*uOpacity;
 if(alpha<0.004)discard;
 vec3 green=vec3(0.22,0.95,0.57),violet=vec3(0.5,0.3,0.86);
 vec3 color=mix(green,violet,smoothstep(0.22,0.78,vUv.y));
 gl_FragColor=vec4(color,alpha);
}`;
export function Aurora({data,sun,paused,mobile,opacity}:{data:AuroraData;sun:[number,number,number];paused:boolean;mobile:boolean;opacity:number}) {
 const time=useRef(0);
 const texture=useMemo(()=>{
  const t=new DataTexture(new Uint8Array(data.grid.map(x=>Math.round(x*2.55))),360,181,RedFormat);
  t.magFilter=t.minFilter=LinearFilter;t.wrapS=RepeatWrapping;t.needsUpdate=true;return t;
 },[data]);
 const geometry=useMemo(()=>[curtain(data,1,mobile),curtain(data,-1,mobile)],[data,mobile]);
 const material=useMemo(()=>new ShaderMaterial({vertexShader:vertex,fragmentShader:fragment,uniforms:{uForecast:{value:texture},uTime:{value:0},uOpacity:{value:1},uSun:{value:new Vector3()}},transparent:true,depthWrite:false,depthTest:true,side:DoubleSide,forceSinglePass:true,blending:AdditiveBlending}),[texture]);
 useFrame((_,delta)=>{if(!paused&&!document.hidden)time.current+=Math.min(delta,0.1);material.uniforms.uTime.value=time.current;material.uniforms.uOpacity.value=opacity;material.uniforms.uSun.value.set(...sun);});
 useEffect(()=>()=>{texture.dispose();material.dispose();geometry.forEach(g=>g.dispose());},[texture,material,geometry]);
 return <group>{geometry.map((g,i)=><mesh key={i} geometry={g} material={material} frustumCulled={false} />)}</group>;
}
