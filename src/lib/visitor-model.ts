import { Box3, Color, DoubleSide, Group, Light, Material, Mesh, MeshStandardMaterial, Quaternion, Texture, Vector3 } from 'three';
import type { BufferGeometry } from 'three';
import type { SpacecraftName } from './spacecraft';

export interface VisitorModel {root:Group;dispose:()=>void;}

// Retain glTF maps and the standard material BRDF, but provide only the visitor's
// own geographic sunlight/fill. The ISS's presentation lights stay independent.
export function prepareVisitor(scene:Group,name:SpacecraftName,sun:Vector3):VisitorModel {
 const geometries=new Set<BufferGeometry>(),materials=new Set<Material>(),textures=new Set<Texture>();
 const replacements=new Map<Material,MeshStandardMaterial>();
 const fill=name==='death-star'?new Vector3(1.8,1.95,2.2):new Vector3(.38,.43,.50);
 const lights:Light[]=[];
 scene.traverse(node=>{
  if(node instanceof Light)lights.push(node);
  if(!(node instanceof Mesh))return;
  geometries.add(node.geometry);
  const convert=(source:Material)=>{
   if(replacements.has(source))return replacements.get(source)!;
   materials.add(source);
   for(const value of Object.values(source))if(value instanceof Texture){textures.add(value);value.anisotropy=4;}
   const old=source as MeshStandardMaterial;
   const material=new MeshStandardMaterial({
    vertexColors:old.vertexColors, color:old.color?.clone()??new Color('#b9c0c7'),map:old.map??null,
    normalMap:old.normalMap??null,normalScale:old.normalScale?.clone(),aoMap:old.aoMap??null,aoMapIntensity:old.aoMapIntensity??1,
    roughnessMap:old.roughnessMap??null,metalnessMap:old.metalnessMap??null,
    roughness:Math.max(.55,old.roughness??.7),metalness:Math.min(.28,old.metalness??.1),
    emissive:old.emissive?.clone()??new Color(0),emissiveMap:old.emissiveMap??null,emissiveIntensity:Math.min(.15,old.emissiveIntensity??0),
    side:DoubleSide,transparent:name==='death-star'?false:source.transparent,opacity:source.opacity,
    alphaTest:name==='death-star'?0:source.alphaTest,depthWrite:true,
   });
   material.onBeforeCompile=shader=>{
    shader.uniforms.uVisitorSun={value:sun};
    shader.uniforms.uVisitorFill={value:fill};
    shader.fragmentShader='uniform vec3 uVisitorSun; uniform vec3 uVisitorFill;\n'+shader.fragmentShader;
    shader.fragmentShader=shader.fragmentShader.replace('#include <lights_fragment_begin>',`
     vec3 geometryPosition = -vViewPosition;
     vec3 geometryNormal = normal;
     vec3 geometryViewDir = normalize(vViewPosition);
     vec3 geometryClearcoatNormal = vec3(0.0);
     IncidentLight directLight;
     directLight.direction = normalize((viewMatrix * vec4(uVisitorSun,0.0)).xyz);
     directLight.color = vec3(3.1,3.05,2.95);
     directLight.visible = true;
     RE_Direct(directLight,geometryPosition,geometryNormal,geometryViewDir,geometryClearcoatNormal,material,reflectedLight);
     vec3 irradiance = uVisitorFill;
     vec3 radiance = vec3(0.0);
     vec3 iblIrradiance = vec3(0.0);
     vec3 clearcoatRadiance = vec3(0.0);
    `).replace('#include <lights_fragment_maps>','');
   };
   material.customProgramCacheKey=()=> 'visitor-geographic-sun-v2';
   if(name==='death-star')material.color.multiplyScalar(2);
   materials.add(material);replacements.set(source,material);return material;
  };
  node.material=Array.isArray(node.material)?node.material.map(convert):convert(node.material);
 });
 lights.forEach(light=>light.removeFromParent());
 scene.updateMatrixWorld(true);
 const box=new Box3().setFromObject(scene),center=box.getCenter(new Vector3()),size=box.getSize(new Vector3());
 const point=new Vector3();let radiusSq=0;
 scene.traverse(node=>{
  if(!(node instanceof Mesh))return;
  const positions=node.geometry.attributes.position;
  for(let i=0;i<positions.count;i++){point.fromBufferAttribute(positions,i).applyMatrix4(node.matrixWorld);radiusSq=Math.max(radiusSq,point.distanceToSquared(center));}
 });
 if(!Number.isFinite(radiusSq)||radiusSq<=0)throw new Error('Empty spacecraft geometry');
 scene.position.sub(center);
 const normalized=new Group();normalized.scale.setScalar(1/(2*Math.sqrt(radiusSq)));normalized.add(scene);
 const oriented=new Group();oriented.add(normalized);
 if(name!=='death-star'){
  const thin=size.x<=size.y&&size.x<=size.z?new Vector3(1,0,0):size.y<=size.z?new Vector3(0,1,0):new Vector3(0,0,1);
  oriented.quaternion.copy(new Quaternion().setFromUnitVectors(thin,new Vector3(0,0,1)));
 }
 const root=new Group();root.add(oriented);
 return {root,dispose:()=>{geometries.forEach(g=>g.dispose());materials.forEach(m=>m.dispose());textures.forEach(t=>{t.dispose();const data=t.source.data;if(typeof ImageBitmap!=='undefined'&&data instanceof ImageBitmap)data.close();});}};
}
