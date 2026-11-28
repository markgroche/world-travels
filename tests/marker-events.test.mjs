import test from 'node:test';
import assert from 'node:assert/strict';
import {prioritizeMarkerHits} from '../.test-build/marker-events.js';
const hit=(layer,distance,extra={})=>({object:{userData:{pickLayer:layer}},distance,...extra});
const eventHit=(distance,uv={x:.5,y:.5})=>hit('event',distance,{object:{userData:{pickLayer:'event',visibleHitRatios:[.57]}},instanceId:0,uv});
test('a visible event badge wins over an overlapping saved-place hit sphere on desktop or touch',()=>{
 const place=hit('place',2.62),event=eventHit(2.67),earth=hit('earth',2.7);
 assert.deepEqual(prioritizeMarkerHits([place,event,earth]),[event,place,earth]);
 assert.deepEqual(prioritizeMarkerHits([place,earth]),[place,earth]);
});
test('hit priority preserves Earth occlusion and normal picking outside the actual badge',()=>{
 const place=hit('place',2.62),earth=hit('earth',2.7),back=eventHit(4.5),corner=eventHit(2.67,{x:.1,y:.1});
 assert.deepEqual(prioritizeMarkerHits([place,earth,back]),[place,earth,back]);
 assert.deepEqual(prioritizeMarkerHits([place,corner,earth]),[place,corner,earth]);
});

test('initial spacecraft framing reserves the full sprite at tall desktop and phone widths',async()=>{
 const {initialVisitorOffset}=await import('../.test-build/spacecraft.js');
 for(const [width,height,mobile] of [[1600,900,false],[887,1132,false],[667,932,true],[390,644,true]]){
  const fov=mobile?58:42,pixels=mobile?112:168;
  const [right,up,front]=initialVisitorOffset(width,height,fov,3.7,pixels,mobile?.55:.8);
  const projected=right*height/(2*(3.7-front)*Math.tan(fov*Math.PI/360));
  assert.ok(projected+pixels/2+20<=width/2+.01,'complete initial sprite fits at '+width);
  assert.ok(Math.abs(Math.hypot(right,up,front)-1.48)<1e-10,'the illustrative orbit radius is preserved');
 }
});
