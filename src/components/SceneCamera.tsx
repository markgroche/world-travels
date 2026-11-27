import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { Vector3 } from 'three';
import type { Group } from 'three';
import type { RefObject } from 'react';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';

interface Props {
  follow: boolean;
  paused: boolean;
  mobile: boolean;
  cameraDistance: number;
  markerRef: RefObject<Group | null>;
  controlsRef: RefObject<OrbitControlsImpl | null>;
}
export function SceneCamera({ follow, paused, mobile, cameraDistance, markerRef, controlsRef }: Props) {
  const { camera } = useThree();
  const target = useMemo(() => new Vector3(), []);
  const hasFollowed = useRef(false);
  useEffect(() => {
    if ('fov' in camera) {
      camera.fov = mobile ? 58 : 42;
      camera.updateProjectionMatrix();
    }
    camera.position.normalize().multiplyScalar(cameraDistance);
  }, [camera, cameraDistance, mobile]);
  useFrame((_, delta) => {
    if (!follow || !markerRef.current) { hasFollowed.current = false; return; }
    markerRef.current.getWorldPosition(target);
    if (target.lengthSq() < 0.5) return;
    target.normalize().multiplyScalar(cameraDistance);
    if (paused) camera.position.copy(target);
    else camera.position.lerp(target, 1 - Math.exp(-Math.min(delta, 0.1) * (hasFollowed.current ? 2.2 : 0.9)));
    camera.lookAt(0, 0, 0);
    controlsRef.current?.target.set(0, 0, 0);
    hasFollowed.current = true;
  });
  return null;
}
