export const spacecraft = {
 nostromo:{name:'Nostromo',film:'Alien',artist:'lee1',source:'https://sketchfab.com/3d-models/uscss-nostromo-568f5de8d07c4c0b9f711ec14e3a97e7',changes:'background matted, cropped and resized',aspect:792/455},
 endurance:{name:'Endurance',film:'Interstellar',artist:'devPilot',source:'https://sketchfab.com/3d-models/interstellar-endurance-high-fidelity-e6c8117c8a994e0e9550f81b2ee8b6fc',changes:'background matted, cropped and resized',aspect:792/789},
 'death-star':{name:'Death Star II',film:'Star Wars',artist:'N8',source:'https://sketchfab.com/3d-models/death-star-ii-17ccca0dbb6b4e338fa999202f9e6685',changes:'model rendered, lighting adjusted and cropped',aspect:709/710},
};
export type SpacecraftName = keyof typeof spacecraft;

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
