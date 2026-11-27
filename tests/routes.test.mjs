import test from 'node:test';
import assert from 'node:assert/strict';
import {createRoute,sampleRoute} from '../.test-build/route-motion.js';
import {toGlobePoint} from '../.test-build/orbit.js';
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,a+' != '+b);
const pointNear=(a,b)=>a.forEach((v,i)=>near(v,b[i]));
test('route endpoints align with geographic markers and the complete ribbon stays above Earth',()=>{
 const from={lat:25,lng:-77},to={lat:52,lng:-8};const route=createRoute(from,to);
 pointNear(sampleRoute(route,0),toGlobePoint(from.lat,from.lng).map(v=>v*1.018));
 pointNear(sampleRoute(route,1),toGlobePoint(to.lat,to.lng).map(v=>v*1.018));
 for(let i=0;i<=200;i++){const p=sampleRoute(route,i/200);assert.ok(p.every(Number.isFinite));assert.ok(Math.hypot(...p)>=1.018-1e-9);}
 near(Math.hypot(...sampleRoute(route,0.5)),1.018+route.height);
});
test('antipodal, polar, short and antimeridian routes remain finite and reach their actual destination',()=>{
 for(const [from,to] of [[{lat:0,lng:0},{lat:0,lng:180}],[{lat:90,lng:0},{lat:-90,lng:0}],[{lat:0,lng:179.9},{lat:0,lng:-179.9}],[{lat:51,lng:1},{lat:51.0001,lng:1.0001}]]){
  const route=createRoute(from,to);assert.ok(route);
  for(let i=0;i<=96;i++)assert.ok(sampleRoute(route,i/96).every(Number.isFinite));
  pointNear(sampleRoute(route,1),toGlobePoint(to.lat,to.lng).map(v=>v*1.018));
 }
});
test('coincident locations produce no degenerate ribbon, and sampling clamps safely to its endpoints',()=>{
 assert.equal(createRoute({lat:20,lng:30},{lat:20,lng:30}),null);
 const r=createRoute({lat:20,lng:30},{lat:40,lng:50});
 pointNear(sampleRoute(r,-10),sampleRoute(r,0));pointNear(sampleRoute(r,3),sampleRoute(r,1));
});
