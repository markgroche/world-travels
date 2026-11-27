import { Component, Suspense, useMemo, useRef } from 'react';
import type { ReactNode } from 'react';
import { useFrame, useLoader } from '@react-three/fiber';
import { Box3, Group, Mesh, Vector3 } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';

const decoder=new DRACOLoader().setDecoderPath(import.meta.env.BASE_URL+'draco/').setWorkerLimit(1);
const modelUrl=import.meta.env.BASE_URL+'models/iss-nasa.glb';
function StationDot(){return <mesh><sphereGeometry args={[0.006,12,12]} /><meshBasicMaterial color="#c5e4fb" /></mesh>;}
class ModelBoundary extends Component<{children:ReactNode},{failed:boolean}>{
  state={failed:false};static getDerivedStateFromError(){return {failed:true};}
  render(){return this.state.failed?<StationDot/>:this.props.children;}
}
function Model(){
  const gltf=useLoader(GLTFLoader,modelUrl,loader=>loader.setDRACOLoader(decoder));
  const holder=useRef<Group>(null),world=useMemo(()=>new Vector3(),[]);
  const model=useMemo(()=>{
    const copy=gltf.scene.clone(true);
    const box=new Box3().setFromObject(copy),size=box.getSize(new Vector3()),center=box.getCenter(new Vector3());
    const scale=1/Math.max(size.x,size.y,size.z);
    copy.position.sub(center);const normalized=new Group();normalized.scale.setScalar(scale);normalized.add(copy);
    const thinAxis=size.x<=size.y&&size.x<=size.z?new Vector3(1,0,0):size.y<=size.z?new Vector3(0,1,0):new Vector3(0,0,1);
    const oriented=new Group();oriented.quaternion.setFromUnitVectors(thinAxis,new Vector3(0,0,-1));oriented.add(normalized);
    copy.traverse(node=>{if(node instanceof Mesh)node.frustumCulled=false;});
    return oriented;
  },[gltf.scene]);
  useFrame(({camera,size})=>{
    if(!holder.current||!('fov' in camera))return;
    holder.current.getWorldPosition(world);
    const width=28*2*camera.position.distanceTo(world)*Math.tan(camera.fov*Math.PI/360)/size.height;
    holder.current.scale.setScalar(Math.max(0.075,Math.min(0.15,width)));
  });
  return <group ref={holder} rotation={[0.25,0,0.22]}>
    <ambientLight intensity={1.8}/>
    <directionalLight position={[3,5,-6]} intensity={3}/>
    <primitive object={model} dispose={null}/>
  </group>;
}
export function IssModel(){return <ModelBoundary><Suspense fallback={<StationDot/>}><Model/></Suspense></ModelBoundary>;}
