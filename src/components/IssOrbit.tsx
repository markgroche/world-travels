import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { CatmullRomCurve3, Group, TubeGeometry, Vector3 } from 'three';
import type { RefObject } from 'react';
import { toGlobePoint } from '../lib/orbit';
import type { IssPosition } from '../lib/orbit';
import { IssModel } from './IssModel';

export function IssOrbit({ observation, path, markerRef, paused }: { observation: IssPosition | null; path: IssPosition[]; markerRef: RefObject<Group | null>; paused: boolean }) {
  const positioned = useRef(false);
  const target = useMemo(() => new Vector3(), []);
  const geometry = useMemo(() => {
    if (path.length < 2) return null;
    const points = path.map(p => new Vector3(...toGlobePoint(p.latitude, p.longitude, p.altitude)));
    return new TubeGeometry(new CatmullRomCurve3(points), 180, 0.0013, 4, false);
  }, [path]);
  useEffect(() => () => geometry?.dispose(), [geometry]);
  useFrame((_, delta) => {
    if (!markerRef.current || !observation) return;
    target.set(...toGlobePoint(observation.latitude, observation.longitude, observation.altitude));
    if (!positioned.current || paused) { markerRef.current.position.copy(target); positioned.current = true; }
    else markerRef.current.position.lerp(target, 1 - Math.exp(-Math.min(delta, 0.1) * 3));
    markerRef.current.lookAt(0, 0, 0);
  });
  return <group>
    {geometry && <mesh geometry={geometry}><meshBasicMaterial color="#78c8ff" transparent opacity={0.45} depthWrite={false} /></mesh>}
    <group ref={markerRef} visible={Boolean(observation)}>
      <IssModel />
    </group>
  </group>;
}
