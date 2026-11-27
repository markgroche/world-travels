import test from 'node:test';
import assert from 'node:assert/strict';
import {placeCoordinates,isFacingCamera} from '../.test-build/place-details.js';
test('place coordinate labels use general two-decimal coordinates with correct hemispheres',()=>{
 assert.equal(placeCoordinates(30.5728,104.0668),'30.57° N · 104.07° E');
 assert.equal(placeCoordinates(14.5995,120.9842),'14.60° N · 120.98° E');
 assert.equal(placeCoordinates(-25.0574,-77.3518),'25.06° S · 77.35° W');
 assert.equal(placeCoordinates(-0,0),'0.00° N · 0.00° E');
});
test('labels disappear behind the globe and at the tangent rather than identifying far-side nodes',()=>{
 const camera={x:3.7,y:0,z:0};
 assert.equal(isFacingCamera({x:1.028,y:0,z:0},camera),true);
 assert.equal(isFacingCamera({x:-1.028,y:0,z:0},camera),false);
 assert.equal(isFacingCamera({x:0,y:1.028,z:0},camera),false);
 assert.equal(isFacingCamera({x:0,y:0,z:1.028},{x:0,y:0,z:3.7}),true);
});
