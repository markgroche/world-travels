import { useLayoutEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Color, InstancedMesh, Object3D, Quaternion, Vector3 } from 'three';
import type { ThreeElements, ThreeEvent } from '@react-three/fiber';
import type { Location } from '../lib/locations';
import { toGlobePoint } from '../lib/orbit';
import { isFacingCamera } from '../lib/place-details';

type Props = ThreeElements['group'] & {
  locations: Location[];
  markerScale?: number;
  paused?: boolean;
  mobile?: boolean;
  onHover?: (index:number|null)=>void;
  onPick?: (index:number)=>void;
};

// Small enamel-like lenses and thin surface collars replace the tall light beams.
// Three shared meshes keep the marker layer inexpensive as places are added.
export default function LocationMarkers({ locations, markerScale = 1, paused = false, mobile = false, onHover, onPick, ...props }: Props) {
  const targets = useRef<InstancedMesh>(null);
  const backing = useRef<InstancedMesh>(null);
  const collars = useRef<InstancedMesh>(null);
  const cores = useRef<InstancedMesh>(null);
  const highlights = useRef<InstancedMesh>(null);
  const hubCollars = useRef<InstancedMesh>(null);
  const time = useRef(0);
  const dummy = useMemo(() => new Object3D(), []);
  const markers = useMemo(() => locations.map(place => {
    const normal = new Vector3(...toGlobePoint(place.lat, place.lng));
    const color = place.color?.toLowerCase() === '#50c878' ? '#8dd5b0'
      : place.color?.toLowerCase() === '#ffd700' ? '#dfc992'
      : place.color?.toLowerCase() === '#4169e1' ? '#9bc9e6' : place.color ?? (place.hub ? '#e4bd82' : '#9bc9e6');
    return { normal, rotation: new Quaternion().setFromUnitVectors(new Vector3(0, 0, 1), normal), color: new Color(color), hub: place.hub };
  }), [locations]);
  const hubs = useMemo(() => markers.filter(marker => marker.hub), [markers]);
  useLayoutEffect(() => {
    if (!targets.current || !backing.current || !collars.current || !cores.current || !highlights.current) return;
    markers.forEach((marker, i) => {
      const scale = markerScale * (marker.hub ? 1.35 : 1);
      dummy.quaternion.copy(marker.rotation);
      dummy.position.copy(marker.normal).multiplyScalar(1.012);
      dummy.scale.setScalar(scale);
      dummy.updateMatrix();
      backing.current!.setMatrixAt(i, dummy.matrix);
      dummy.position.copy(marker.normal).multiplyScalar(1.021);
      dummy.updateMatrix();
      targets.current!.setMatrixAt(i,dummy.matrix);
      dummy.position.copy(marker.normal).multiplyScalar(1.014);
      dummy.scale.setScalar(scale);
      dummy.updateMatrix();
      collars.current!.setMatrixAt(i, dummy.matrix);
      collars.current!.setColorAt(i, marker.color);
      dummy.position.copy(marker.normal).multiplyScalar(1.018);
      dummy.scale.set(scale, scale, scale * 0.65);
      dummy.updateMatrix();
      cores.current!.setMatrixAt(i, dummy.matrix);
      cores.current!.setColorAt(i, marker.color);
      dummy.position.addScaledVector(marker.normal, 0.0035 * scale);
      dummy.scale.setScalar(scale);
      dummy.updateMatrix();
      highlights.current!.setMatrixAt(i, dummy.matrix);
    });
    for (const ref of [targets, backing, collars, cores, highlights]) {
      ref.current!.instanceMatrix.needsUpdate = true;
      if (ref.current!.instanceColor) ref.current!.instanceColor!.needsUpdate = true;
      ref.current!.computeBoundingSphere();
    }
    if (hubCollars.current) {
      hubs.forEach((hub, i) => hubCollars.current!.setColorAt(i, hub.color));
      if (hubCollars.current.instanceColor) hubCollars.current.instanceColor.needsUpdate = true;
    }
  }, [markers, hubs, markerScale, dummy]);
  useFrame((_, delta) => {
    if (!paused && !document.hidden) time.current += Math.min(delta, 0.1);
    if (!hubCollars.current) return;
    hubs.forEach((hub, i) => {
      dummy.position.copy(hub.normal).multiplyScalar(1.016);
      dummy.quaternion.copy(hub.rotation);
      dummy.scale.setScalar(markerScale * (1 + 0.04 * Math.sin(time.current * 1.2)));
      dummy.updateMatrix();
      hubCollars.current!.setMatrixAt(i, dummy.matrix);
    });
    hubCollars.current.instanceMatrix.needsUpdate = true;
  });
  function inspectable(event:ThreeEvent<PointerEvent|MouseEvent>):number|null {
    const index=event.instanceId;if(index===undefined||!markers[index])return null;
    const point=markers[index].normal.clone().multiplyScalar(1.021).applyMatrix4(event.eventObject.matrixWorld);
    return isFacingCamera(point,event.camera.position)?index:null;
  }
  if (!locations.length) return null;
  return <group {...props}>
    <instancedMesh ref={targets} userData={{pickLayer:'place'}} args={[undefined,undefined,markers.length]}
      onPointerOver={event=>{const index=inspectable(event);if(index===null)return;event.stopPropagation();if(event.pointerType!=='touch')onHover?.(index);}}
      onPointerMove={event=>{const index=inspectable(event);if(index===null)return;event.stopPropagation();if(event.pointerType!=='touch')onHover?.(index);}}
      onPointerOut={event=>{event.stopPropagation();onHover?.(null);}}
      onClick={event=>{const index=inspectable(event);if(index===null)return;event.stopPropagation();if(event.delta<=5)onPick?.(index);}}>
      <sphereGeometry args={[mobile?0.060:0.024,10,8]}/><meshBasicMaterial transparent opacity={0} depthWrite={false} colorWrite={false}/>
    </instancedMesh>
    <instancedMesh ref={backing} args={[undefined, undefined, markers.length]}>
      <circleGeometry args={[0.0146, 32]} />
      <meshBasicMaterial color="#03111e" toneMapped={false} />
    </instancedMesh>
    <instancedMesh ref={collars} args={[undefined, undefined, markers.length]}>
      <torusGeometry args={[0.0105, 0.00065, 5, 32]} />
      <meshBasicMaterial transparent opacity={0.75} toneMapped={false} />
    </instancedMesh>
    <instancedMesh ref={cores} args={[undefined, undefined, markers.length]}>
      <sphereGeometry args={[0.0062, 12, 8]} />
      <meshBasicMaterial toneMapped={false} />
    </instancedMesh>
    <instancedMesh ref={highlights} args={[undefined, undefined, markers.length]}>
      <sphereGeometry args={[0.0011, 8, 6]} />
      <meshBasicMaterial color="#eff8ff" toneMapped={false} />
    </instancedMesh>
    {hubs.length > 0 && <instancedMesh ref={hubCollars} args={[undefined, undefined, hubs.length]} frustumCulled={false}>
      <torusGeometry args={[0.021, 0.0007, 5, 40]} />
      <meshBasicMaterial transparent opacity={0.65} toneMapped={false} />
    </instancedMesh>}
  </group>;
}
