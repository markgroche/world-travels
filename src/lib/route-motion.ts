import { toGlobePoint } from './orbit.js';
import type { Point3 } from './orbit.js';

export interface RouteFrame { start: Point3; end: Point3; axis: Point3; angle: number; height: number; duration: number; }
const cross = (a: Point3, b: Point3): Point3 => [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]];
const normalized = (a: Point3): Point3 => { const length=Math.hypot(...a);return a.map(v=>v/length) as Point3; };
export function createRoute(from: {lat:number;lng:number}, to: {lat:number;lng:number}): RouteFrame | null {
  const start=toGlobePoint(from.lat,from.lng),end=toGlobePoint(to.lat,to.lng);
  const angle=Math.acos(Math.max(-1,Math.min(1,start.reduce((sum,v,i)=>sum+v*end[i],0))));
  if(angle<1e-6)return null;
  let axis=cross(start,end);
  if(Math.hypot(...axis)<1e-6)axis=cross(start,Math.abs(start[1])<0.9?[0,1,0]:[1,0,0]);
  return {start,end,axis:normalized(axis),angle,height:Math.min(0.29,0.055+angle*0.13),duration:2.5+angle*0.55};
}
export function sampleRoute(route: RouteFrame,t:number): Point3 {
  const progress=Math.max(0,Math.min(1,t));
  const c=Math.cos(route.angle*progress),s=Math.sin(route.angle*progress);
  const tangent=cross(route.axis,route.start);
  const dot=route.axis.reduce((sum,v,i)=>sum+v*route.start[i],0);
  const radius=1.018+Math.sin(Math.PI*progress)*route.height;
  return route.start.map((v,i)=>(v*c+tangent[i]*s+route.axis[i]*dot*(1-c))*radius) as Point3;
}
