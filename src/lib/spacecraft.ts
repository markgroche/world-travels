export type SpacecraftName='nostromo'|'endurance'|'death-star';
interface Spacecraft {name:string;film:string;artist:string;source:string;changes:string;rotation:[number,number,number];spin:[number,number,number];}
export const spacecraft:Record<SpacecraftName,Spacecraft> = {
 nostromo:{name:'Nostromo',film:'Alien',artist:'doclusifer2',source:'https://sketchfab.com/3d-models/9c2dfefc0da04f629c1844bea28b32b9',changes:'geometry joined and Draco-compressed; textures resized to WebP; sun-responsive materials',rotation:[-.25,.4,-1.15],spin:[0,.035,.012]},
 endurance:{name:'Endurance',film:'Interstellar',artist:'devanshujha',source:'https://sketchfab.com/3d-models/1cb4a6772f6148e481ff84a873c7c61d',changes:'geometry joined and Draco-compressed; material palette optimized; sun-responsive materials',rotation:[.15,.4,.12],spin:[0,0,.11]},
 'death-star':{name:'Death Star II',film:'Star Wars',artist:'N8',source:'https://sketchfab.com/3d-models/death-star-ii-17ccca0dbb6b4e338fa999202f9e6685',changes:'geometry Draco-compressed; textures resized to WebP; material alpha/sidedness and sunlight adjusted',rotation:[.12,4.71,-.03],spin:[0,.045,0]},
};

// Seed the physical orbit inside the viewport; subsequent motion stays in 3D.
export function initialVisitorOffset(width:number,height:number,fov:number,distance:number,pixels:number,lateral:number):[number,number,number] {
 const radius=1.48,up=.25,tan=Math.tan(fov*Math.PI/360);
 const budget=Math.max(0,width/2-pixels/2-20);
 let right=lateral;
 for(let i=0;i<10;i++){
  const front=Math.sqrt(radius*radius-right*right-up*up);
  const perUnit=height/(2*Math.max(.1,distance-front)*tan);
  right=Math.min(right,budget/perUnit);
 }
 return [right,up,Math.sqrt(radius*radius-right*right-up*up)];
}
