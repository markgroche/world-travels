export function placeCoordinates(lat:number,lng:number): string {
  const coordinate=(value:number,positive:string,negative:string)=>Math.abs(value).toFixed(2)+'° '+(value<0?negative:positive);
  return coordinate(lat,'N','S')+' · '+coordinate(lng,'E','W');
}
export function isFacingCamera(point:{x:number;y:number;z:number},camera:{x:number;y:number;z:number}):boolean {
  const x=camera.x-point.x,y=camera.y-point.y,z=camera.z-point.z;
  return point.x*x+point.y*y+point.z*z > 0.04*Math.hypot(point.x,point.y,point.z)*Math.hypot(x,y,z);
}
