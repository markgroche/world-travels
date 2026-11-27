import { useEffect, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import { AdditiveBlending, BufferAttribute, BufferGeometry, ShaderMaterial } from 'three';

export default function Starfield({ count = 6500, opacity = 0.75, paused = false }) {
  const { geometry, material } = useMemo(() => {
    const positions = new Float32Array(count * 3), colors = new Float32Array(count * 3), sizes = new Float32Array(count), phases = new Float32Array(count);
    let seed = 6127;
    const random = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
    for (let i = 0; i < count; i++) {
      const azimuth = random() * Math.PI * 2, z = random() * 2 - 1;
      const radial = Math.sqrt(1 - z * z), radius = 55 + random() * 35;
      positions.set([Math.cos(azimuth) * radial * radius, z * radius, Math.sin(azimuth) * radial * radius], i * 3);
      const brightness = 0.3 + random() * 0.7, warmth = random();
      colors.set([brightness * (warmth > 0.8 ? 1 : 0.72), brightness * 0.84, brightness * (warmth > 0.8 ? 0.68 : 1)], i * 3);
      sizes[i] = 0.45 + Math.pow(random(), 4) * 2.5;
      phases[i] = random() * Math.PI * 2;
    }
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new BufferAttribute(positions, 3));
    geometry.setAttribute('aColor', new BufferAttribute(colors, 3));
    geometry.setAttribute('aSize', new BufferAttribute(sizes, 1));
    geometry.setAttribute('aPhase', new BufferAttribute(phases, 1));
    const material = new ShaderMaterial({
      uniforms: { uTime: { value: 0 }, uOpacity: { value: 0.8 }, uRatio: { value: 1 } },
      vertexShader: `
        attribute vec3 aColor;
        attribute float aSize;
        attribute float aPhase;
        uniform float uRatio;
        varying vec3 vColor;
        varying float vPhase;
        void main() {
          vColor = aColor; vPhase = aPhase;
          vec4 view = modelViewMatrix * vec4(position, 1.0);
          gl_Position = projectionMatrix * view;
          gl_PointSize = aSize * uRatio;
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform float uOpacity;
        varying vec3 vColor;
        varying float vPhase;
        void main() {
          float distance = length(gl_PointCoord - 0.5) * 2.0;
          if (distance > 1.0) discard;
          float glow = exp(-distance * distance * 3.4);
          float twinkle = 0.85 + 0.15 * sin(uTime * 0.55 + vPhase);
          gl_FragColor = vec4(vColor, glow * twinkle * uOpacity);
          #include <colorspace_fragment>
        }
      `,
      blending: AdditiveBlending, transparent: true, depthWrite: false, toneMapped: false,
    });
    return { geometry, material };
  }, [count]);
  useEffect(() => () => { geometry.dispose(); material.dispose(); }, [geometry, material]);
  useFrame(({ gl }, delta) => {
    if (!paused) material.uniforms.uTime.value += Math.min(delta, 0.1);
    material.uniforms.uOpacity.value = opacity;
    material.uniforms.uRatio.value = Math.min(gl.getPixelRatio(), 1.75);
  });
  return <points geometry={geometry} material={material} frustumCulled={false} />;
}
