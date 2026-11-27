import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Color, DoubleSide, Float32BufferAttribute, InstancedBufferAttribute, InstancedBufferGeometry, ShaderMaterial, Vector2 } from 'three';
import type { RouteFrame } from '../lib/route-motion';

export interface RibbonRoute extends RouteFrame { color: string; delay: number; }
const timing = `
  uniform float uTime;
  attribute float aDuration;
  attribute float aDelay;
  attribute vec3 aColor;
  float routeAge() { return mod(max(0.0, uTime - aDelay), aDuration + 2.4); }
  float easeTravel(float x) { x=clamp(x,0.0,1.0);return x*x*(3.0-2.0*x); }
`;
function attributes(geometry: InstancedBufferGeometry, routes: RibbonRoute[], endpoints = false) {
  const count = endpoints ? routes.length * 2 : routes.length;
  const values = Array.from({length:count},(_,i)=>routes[endpoints?Math.floor(i/2):i]);
  geometry.instanceCount=count;
  geometry.setAttribute('aDuration',new InstancedBufferAttribute(new Float32Array(values.map(r=>r.duration)),1));
  geometry.setAttribute('aDelay',new InstancedBufferAttribute(new Float32Array(values.map(r=>r.delay)),1));
  geometry.setAttribute('aColor',new InstancedBufferAttribute(new Float32Array(values.flatMap(r=>new Color(r.color).toArray())),3));
  if(endpoints){
    geometry.setAttribute('aAnchor',new InstancedBufferAttribute(new Float32Array(values.flatMap((r,i)=>i%2?r.end:r.start)),3));
    geometry.setAttribute('aEndpoint',new InstancedBufferAttribute(new Float32Array(values.map((_,i)=>i%2)),1));
  }else{
    geometry.setAttribute('aStart',new InstancedBufferAttribute(new Float32Array(values.flatMap(r=>r.start)),3));
    geometry.setAttribute('aAxis',new InstancedBufferAttribute(new Float32Array(values.flatMap(r=>r.axis)),3));
    geometry.setAttribute('aAngle',new InstancedBufferAttribute(new Float32Array(values.map(r=>r.angle)),1));
    geometry.setAttribute('aHeight',new InstancedBufferAttribute(new Float32Array(values.map(r=>r.height)),1));
  }
}
function ribbonGeometry(routes: RibbonRoute[]) {
  const g=new InstancedBufferGeometry(),positions:number[]=[],uv:number[]=[],indices:number[]=[];
  for(let i=0;i<=96;i++){
    for(const side of [-1,1]){positions.push(side,i/96,0);uv.push(i/96,side);}
    if(i<96){const j=i*2;indices.push(j,j+1,j+2,j+1,j+3,j+2);}
  }
  g.setAttribute('position',new Float32BufferAttribute(positions,3));g.setAttribute('uv',new Float32BufferAttribute(uv,2));g.setIndex(indices);
  attributes(g,routes);return g;
}
function endpointGeometry(routes: RibbonRoute[]) {
  const g=new InstancedBufferGeometry();
  g.setAttribute('position',new Float32BufferAttribute([-1,-1,0,1,-1,0,-1,1,0,1,1,0],3));
  g.setAttribute('uv',new Float32BufferAttribute([0,0,1,0,0,1,1,1],2));g.setIndex([0,1,2,1,3,2]);
  attributes(g,routes,true);return g;
}
function ribbonMaterial(underlay:boolean) {
  return new ShaderMaterial({
    uniforms:{uTime:{value:0},uResolution:{value:new Vector2(1,1)},uWidth:{value:underlay?5.3:3.5},uUnderlay:{value:underlay?1:0}},
    vertexShader:`
      ${timing}
      uniform vec2 uResolution;
      uniform float uWidth;
      attribute vec3 aStart;
      attribute vec3 aAxis;
      attribute float aAngle;
      attribute float aHeight;
      varying vec2 vRibbon;
      varying vec3 vColor;
      varying float vAge;
      varying float vDuration;
      varying float vStarted;
      vec3 pointOnRoute(float t) {
        float angle=aAngle*t;
        vec3 direction=aStart*cos(angle)+cross(aAxis,aStart)*sin(angle)+aAxis*dot(aAxis,aStart)*(1.0-cos(angle));
        return direction*(1.018+sin(3.14159265*t)*aHeight);
      }
      void main(){
        float t=position.y;
        vec4 centre=projectionMatrix*modelViewMatrix*vec4(pointOnRoute(t),1.0);
        float otherT=t<0.999?t+0.001:t-0.001;
        vec4 neighbour=projectionMatrix*modelViewMatrix*vec4(pointOnRoute(otherT),1.0);
        vec2 direction=(neighbour.xy/neighbour.w-centre.xy/centre.w)*uResolution;
        if(t>=0.999)direction=-direction;
        direction=direction/max(length(direction),0.0001);
        vec2 perpendicular=vec2(-direction.y,direction.x);
        centre.xy+=perpendicular*position.x*uWidth*2.0/uResolution*centre.w;
        gl_Position=centre;
        vRibbon=uv;vColor=aColor;vAge=routeAge();vDuration=aDuration;vStarted=step(aDelay,uTime);
      }
    `,
    fragmentShader:`
      uniform float uUnderlay;
      varying vec2 vRibbon;
      varying vec3 vColor;
      varying float vAge;
      varying float vDuration;
      varying float vStarted;
      float easeTravel(float x){x=clamp(x,0.0,1.0);return x*x*(3.0-2.0*x);}
      void main(){
        float t=vRibbon.x,across=abs(vRibbon.y);
        float head=easeTravel(vAge/vDuration);
        float tail=easeTravel((vAge-0.9)/vDuration);
        float live=vStarted*smoothstep(0.0,0.08,vAge)*(1.0-smoothstep(vDuration,vDuration+0.9,vAge));
        float envelope=smoothstep(tail-0.004,tail+0.012,t)*(1.0-smoothstep(head-0.004,head+0.006,t))*live;
        float taper=pow(clamp((t-tail)/max(head-tail,0.001),0.0,1.0),0.65);
        float headLight=exp(-pow((t-head)/0.015,2.0))*live;
        float edge=1.0-smoothstep(0.72,1.0,across);
        float core=exp(-pow(across*4.5,2.0));
        float halo=exp(-pow(across*1.9,2.0))*edge;
        float guide=exp(-pow(across*13.0,2.0))*0.15;
        float flow=envelope*(0.22+0.78*taper);
        float alpha=guide+flow*(halo*0.48+core*0.72)+headLight*halo*0.75;
        vec3 color=mix(vColor,vec3(1.0,0.97,0.88),min(1.0,headLight*core));
        if(uUnderlay>0.5){color=vec3(0.002,0.007,0.014);alpha=(guide*1.5+envelope*0.64)*edge;}
        if(alpha<0.005)discard;
        gl_FragColor=vec4(color,min(alpha,0.98));
        #include <colorspace_fragment>
      }
    `,
    transparent:true,depthWrite:false,side:DoubleSide,forceSinglePass:true,toneMapped:false,
  });
}
function pulseMaterial() {
  return new ShaderMaterial({
    uniforms:{uTime:{value:0}},
    vertexShader:`
      ${timing}
      attribute vec3 aAnchor;
      attribute float aEndpoint;
      varying vec2 vUv;
      varying vec3 vColor;
      varying float vFade;
      void main(){
        float age=routeAge();
        float phase=aEndpoint>0.5?(age-aDuration)/0.95:age/0.6;
        float pulseVisibility=step(0.0,phase)*(1.0-step(1.0,phase))*step(aDelay,uTime);
        phase=clamp(phase,0.0,1.0);
        float size=mix(0.009,0.042,1.0-pow(1.0-phase,2.0));
        vec3 tangent=normalize(cross(aAnchor,abs(aAnchor.y)<0.9?vec3(0,1,0):vec3(1,0,0)));
        vec3 bitangent=cross(aAnchor,tangent);
        vec3 point=aAnchor*1.024+(tangent*position.x+bitangent*position.y)*size;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(point,1.0);
        vUv=uv;vColor=aColor;vFade=pulseVisibility*smoothstep(0.0,0.12,phase)*pow(1.0-phase,1.4);
      }
    `,
    fragmentShader:`
      varying vec2 vUv;
      varying vec3 vColor;
      varying float vFade;
      void main(){
        float radius=length(vUv*2.0-1.0);
        float ring=1.0-smoothstep(0.025,0.12,abs(radius-0.75));
        float alpha=ring*vFade*0.75;
        if(alpha<0.005)discard;
        gl_FragColor=vec4(vColor,alpha);
        #include <colorspace_fragment>
      }
    `,
    transparent:true,depthWrite:false,side:DoubleSide,forceSinglePass:true,toneMapped:false,
  });
}

/** Two shared ribbon passes and one endpoint pass, regardless of route count. */
export function RouteRibbons({routes,paused}:{routes:RibbonRoute[];paused:boolean}) {
  const time=useRef(0.18);
  const geometry=useMemo(()=>ribbonGeometry(routes),[routes]);
  const endpoints=useMemo(()=>endpointGeometry(routes),[routes]);
  const ink=useMemo(()=>ribbonMaterial(true),[]),light=useMemo(()=>ribbonMaterial(false),[]),pulses=useMemo(()=>pulseMaterial(),[]);
  useEffect(()=>{time.current=0.18;},[routes]);
  useEffect(()=>()=>{geometry.dispose();endpoints.dispose();},[geometry,endpoints]);
  useEffect(()=>()=>{ink.dispose();light.dispose();pulses.dispose();},[ink,light,pulses]);
  useFrame(({size},delta)=>{
    if(!paused&&!document.hidden)time.current+=Math.min(delta,0.1);
    for(const material of [ink,light]){material.uniforms.uTime.value=time.current;material.uniforms.uResolution.value.set(size.width,size.height);}
    pulses.uniforms.uTime.value=time.current;
  });
  if(!routes.length)return null;
  return <group>
    <mesh geometry={geometry} material={ink} frustumCulled={false} renderOrder={5} />
    <mesh geometry={geometry} material={light} frustumCulled={false} renderOrder={6} />
    <mesh geometry={endpoints} material={pulses} frustumCulled={false} renderOrder={7} />
  </group>;
}
