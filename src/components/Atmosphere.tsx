import { useEffect, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import { BackSide, Color, ShaderMaterial, Vector3 } from 'three';
import type { Point3 } from '../lib/orbit';

interface Props { sunDirection: Point3; atmosphereColor?: string; atmosphereOpacity?: number; atmosphereIntensity?: number; }
export function Atmosphere({ sunDirection, atmosphereColor = '#77b9ff', atmosphereOpacity = 0.62, atmosphereIntensity = 1 }: Props) {
  const material = useMemo(() => new ShaderMaterial({
    uniforms: { uSun: { value: new Vector3() }, uColor: { value: new Color() }, uOpacity: { value: 0.6 } },
    vertexShader: `
      varying vec3 vWorldNormal;
      varying vec3 vWorldPosition;
      varying vec3 vLocalNormal;
      void main() {
        vec4 world = modelMatrix * vec4(position, 1.0);
        vWorldPosition = world.xyz;
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        vLocalNormal = normalize(normal);
        gl_Position = projectionMatrix * viewMatrix * world;
      }
    `,
    fragmentShader: `
      uniform vec3 uSun;
      uniform vec3 uColor;
      uniform float uOpacity;
      varying vec3 vWorldNormal;
      varying vec3 vWorldPosition;
      varying vec3 vLocalNormal;
      void main() {
        vec3 viewDirection = normalize(cameraPosition - vWorldPosition);
        float edge = pow(1.0 - abs(dot(normalize(vWorldNormal), viewDirection)), 3.0);
        float sun = dot(normalize(vLocalNormal), normalize(uSun));
        float light = 0.1 + 0.9 * smoothstep(-0.35, 0.7, sun);
        vec3 color = mix(vec3(0.8, 0.32, 0.12), uColor, smoothstep(-0.12, 0.18, sun));
        gl_FragColor = vec4(color, edge * uOpacity * light);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
    side: BackSide, transparent: true, depthWrite: false,
  }), []);
  useEffect(() => () => material.dispose(), [material]);
  useFrame(() => {
    material.uniforms.uSun.value.set(...sunDirection);
    material.uniforms.uColor.value.set(atmosphereColor);
    material.uniforms.uOpacity.value = atmosphereOpacity * atmosphereIntensity;
  });
  return <mesh scale={1.045}><sphereGeometry args={[1, 80, 64]} /><primitive object={material} attach="material" /></mesh>;
}
