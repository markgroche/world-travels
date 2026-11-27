import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useLoader } from '@react-three/fiber';
import { Mesh, ShaderMaterial, SRGBColorSpace, TextureLoader, Vector3 } from 'three';
import type { ThreeEvent } from '@react-three/fiber';
import type { Point3 } from '../lib/orbit';

interface EarthProps {
  sunDirection: Point3;
  cityIntensity: number;
  cloudOpacity: number;
  paused: boolean;
  mobile: boolean;
  onBlankClick?:()=>void;
}

const vertex = `
  uniform vec3 uSun;
  varying vec2 vUv;
  varying vec3 vNormal;
  varying vec3 vWorldNormal;
  varying vec3 vWorldPosition;
  varying vec3 vWorldSun;
  void main() {
    vUv = uv;
    vNormal = normalize(normal);
    vec4 world = modelMatrix * vec4(position, 1.0);
    vWorldPosition = world.xyz;
    vWorldNormal = normalize(mat3(modelMatrix) * normal);
    vWorldSun = normalize(mat3(modelMatrix) * uSun);
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`;

export default function Earth({ sunDirection, cityIntensity, cloudOpacity, paused, mobile, onBlankClick }: EarthProps) {
  const [day, night, ocean, clouds] = useLoader(TextureLoader, [
    mobile ? 'textures/earth-day-mobile.webp' : 'textures/earth-day.webp',
    mobile ? 'textures/earth-night-mobile.webp' : 'textures/earth-night.webp',
    'textures/earth-ocean-mask.jpg', mobile ? 'textures/earth-clouds-mobile.webp' : 'textures/earth-clouds.webp',
  ]);
  const cloudMesh = useRef<Mesh>(null);
  useEffect(() => {
    day.colorSpace = night.colorSpace = SRGBColorSpace;
    day.anisotropy = night.anisotropy = clouds.anisotropy = 4;
    day.needsUpdate = night.needsUpdate = true;
  }, [day, night, clouds]);

  const surface = useMemo(() => new ShaderMaterial({
    uniforms: {
      uDay: { value: day }, uNight: { value: night }, uOcean: { value: ocean },
      uSun: { value: new Vector3() }, uCities: { value: 1 },
    },
    vertexShader: vertex,
    fragmentShader: `
      uniform sampler2D uDay;
      uniform sampler2D uNight;
      uniform sampler2D uOcean;
      uniform vec3 uSun;
      uniform float uCities;
      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vWorldNormal;
      varying vec3 vWorldPosition;
      varying vec3 vWorldSun;
      void main() {
        vec3 normal = normalize(vNormal);
        float sunlight = dot(normal, normalize(uSun));
        float daySide = smoothstep(-0.12, 0.18, sunlight);
        vec3 land = texture2D(uDay, vUv).rgb;
        vec3 lights = texture2D(uNight, vUv).rgb;
        float diffuse = 0.2 + 0.8 * max(sunlight, 0.0);
        vec3 result = land * (0.018 + daySide * diffuse);
        result += lights * (1.0 - daySide) * uCities * 1.35;
        vec3 viewDirection = normalize(cameraPosition - vWorldPosition);
        vec3 halfDirection = normalize(normalize(vWorldSun) + viewDirection);
        float glint = pow(max(dot(normalize(vWorldNormal), halfDirection), 0.0), 70.0);
        result += vec3(0.72, 0.84, 1.0) * glint * texture2D(uOcean, vUv).r * daySide * 0.65;
        float rim = pow(1.0 - max(dot(normalize(vWorldNormal), viewDirection), 0.0), 4.0);
        result = mix(result, vec3(0.16, 0.38, 0.72), rim * daySide * 0.25);
        gl_FragColor = vec4(result, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  }), [day, night, ocean]);

  const cloudMaterial = useMemo(() => new ShaderMaterial({
    uniforms: {
      uClouds: { value: clouds }, uSun: { value: new Vector3() }, uOpacity: { value: 0.55 },
    },
    vertexShader: vertex,
    fragmentShader: `
      uniform sampler2D uClouds;
      uniform vec3 uSun;
      uniform float uOpacity;
      varying vec2 vUv;
      varying vec3 vNormal;
      void main() {
        float mask = smoothstep(0.2, 1.0, texture2D(uClouds, vUv).r);
        float light = smoothstep(-0.08, 0.45, dot(normalize(vNormal), normalize(uSun)));
        gl_FragColor = vec4(vec3(0.84, 0.9, 1.0) * (0.08 + light), mask * uOpacity * (0.18 + 0.82 * light));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
    transparent: true, depthWrite: false,
  }), [clouds]);

  useEffect(() => () => { surface.dispose(); cloudMaterial.dispose(); }, [surface, cloudMaterial]);
  useFrame((_, delta) => {
    surface.uniforms.uSun.value.set(...sunDirection);
    surface.uniforms.uCities.value = cityIntensity;
    cloudMaterial.uniforms.uSun.value.set(...sunDirection);
    cloudMaterial.uniforms.uOpacity.value = cloudOpacity;
    if (cloudMesh.current && !paused) cloudMesh.current.rotation.y += Math.min(delta, 0.1) * 0.003;
  });

  return (
    <group>
      <mesh userData={{pickLayer:'earth'}} onPointerOver={(event:ThreeEvent<PointerEvent>)=>event.stopPropagation()}
        onPointerMove={(event:ThreeEvent<PointerEvent>)=>event.stopPropagation()}
        onClick={(event:ThreeEvent<MouseEvent>)=>{event.stopPropagation();if(event.delta<=5)onBlankClick?.();}}>
        <sphereGeometry args={[1, 96, 64]} />
        <primitive object={surface} attach="material" />
      </mesh>
      <mesh ref={cloudMesh} scale={1.009}>
        <sphereGeometry args={[1, 80, 48]} />
        <primitive object={cloudMaterial} attach="material" />
      </mesh>
    </group>
  );
}
