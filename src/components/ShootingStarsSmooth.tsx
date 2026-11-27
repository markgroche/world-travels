import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { AdditiveBlending, Color, Mesh, ShaderMaterial } from 'three';

interface Props { count?: number; speed?: number; opacity?: number; trailLength?: number; color?: string; thickness?: number; paused?: boolean; }

function Meteor({ index, speed, opacity, trailLength, color, thickness, paused }: Required<Omit<Props, 'count'>> & { index: number }) {
  const mesh = useRef<Mesh>(null);
  const flight = useRef({ initialized: false, start: 0, next: 0, duration: 1.2, x: -0.5, y: 0.7 });
  const material = useMemo(() => new ShaderMaterial({
    uniforms: { uColor: { value: new Color() }, uOpacity: { value: 0 } },
    vertexShader: `
      varying vec2 vUv;
      void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      uniform float uOpacity;
      varying vec2 vUv;
      void main() {
        float width = abs(vUv.y - 0.5) * 2.0;
        float feather = pow(max(0.0, 1.0 - width), 2.0);
        float tail = pow(vUv.x, 2.2);
        float core = pow(vUv.x, 14.0);
        gl_FragColor = vec4(mix(uColor, vec3(1.0), core), feather * (tail + core) * uOpacity);
        #include <colorspace_fragment>
      }
    `,
    blending: AdditiveBlending, transparent: true, depthWrite: false, toneMapped: false,
  }), []);
  useEffect(() => () => material.dispose(), [material]);
  useFrame(({ clock, camera }) => {
    const object = mesh.current;
    if (!object || !('fov' in camera)) return;
    const now = clock.elapsedTime, state = flight.current;
    if (!state.initialized) { state.next = now + 0.7 + index * 1.15; state.initialized = true; }
    if (paused) { object.visible = false; state.start = 0; state.next = now + 1 + index * 0.8; return; }
    if (state.start === 0 && now >= state.next) {
      state.start = now;
      state.duration = (0.9 + Math.random() * 0.8) / speed;
      state.x = -0.95 + Math.random() * 1.05;
      state.y = 0.35 + Math.random() * 0.6;
    }
    const progress = state.start ? (now - state.start) / state.duration : -1;
    if (progress < 0 || progress > 1) {
      object.visible = false;
      if (state.start) { state.start = 0; state.next = now + 4 + Math.random() * 12; }
      return;
    }
    const depth = 12, viewHeight = Math.tan(camera.fov * Math.PI / 360) * depth * 2;
    const viewWidth = viewHeight * camera.aspect;
    object.visible = true;
    object.position.set((state.x + progress * 0.75) * viewWidth / 2, (state.y - progress * 0.55) * viewHeight / 2, -depth)
      .applyQuaternion(camera.quaternion).add(camera.position);
    object.quaternion.copy(camera.quaternion);
    object.rotateZ(-0.42);
    object.scale.set(viewWidth * trailLength, viewHeight * thickness, 1);
    material.uniforms.uColor.value.set(color);
    material.uniforms.uOpacity.value = Math.sin(Math.PI * progress) * opacity;
  });
  return <mesh ref={mesh} material={material} visible={false} frustumCulled={false}><planeGeometry args={[1, 1]} /></mesh>;
}

export function ShootingStarsSmooth({ count = 5, speed = 1, opacity = 0.9, trailLength = 0.13, color = '#d9edff', thickness = 0.003, paused = false }: Props) {
  return <group>{Array.from({ length: count }, (_, index) => <Meteor key={index} {...{ index, speed, opacity, trailLength, color, thickness, paused }} />)}</group>;
}
