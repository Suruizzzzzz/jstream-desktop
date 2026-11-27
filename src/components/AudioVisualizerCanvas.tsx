import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';

interface AudioVisualizerCanvasProps {
  theme?: 'dark' | 'light';
  className?: string;
}

/**
 * Calm, Smooth 3D Fluid Wave Landscape (Three.js)
 * Clean, serene ambient undulation with smooth pointer parallax.
 * High-contrast visibility in both Dark and Light (White) modes.
 * Matches jstream-web preview hero section.
 */
export const AudioVisualizerCanvas: React.FC<AudioVisualizerCanvasProps> = ({
  theme = 'dark',
  className = '',
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [isReady, setIsReady] = useState(false);
  const themeRef = useRef(theme);

  useEffect(() => {
    themeRef.current = theme;
  }, [theme]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const initialDark = themeRef.current === 'dark';
    const isMobile = window.innerWidth < 768;

    // 1. Scene, Camera, Renderer
    const scene = new THREE.Scene();
    const fogColor = initialDark ? 0x141414 : 0xf7f7f5;
    const initialFogDensity = initialDark
      ? (isMobile ? 0.0024 : 0.0018)
      : (isMobile ? 0.0014 : 0.0010);
    scene.fog = new THREE.FogExp2(fogColor, initialFogDensity);

    const camera = new THREE.PerspectiveCamera(
      50,
      container.clientWidth / container.clientHeight,
      1,
      2000
    );
    camera.position.set(0, 190, 420);
    camera.lookAt(0, 10, -40);

    const renderer = new THREE.WebGLRenderer({
      alpha: true,
      antialias: !isMobile,
      powerPreference: 'high-performance',
    });
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, isMobile ? 1.5 : 2));
    container.appendChild(renderer.domElement);
    requestAnimationFrame(() => setIsReady(true));

    // 2. Circular Soft Particle Texture
    const particleCanvas = document.createElement('canvas');
    particleCanvas.width = 32;
    particleCanvas.height = 32;
    const pCtx = particleCanvas.getContext('2d');
    if (pCtx) {
      const grad = pCtx.createRadialGradient(16, 16, 0, 16, 16, 16);
      grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
      grad.addColorStop(0.4, 'rgba(255, 255, 255, 0.7)');
      grad.addColorStop(0.8, 'rgba(255, 255, 255, 0.2)');
      grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
      pCtx.fillStyle = grad;
      pCtx.fillRect(0, 0, 32, 32);
    }
    const particleTexture = new THREE.CanvasTexture(particleCanvas);

    // High-contrast particle material
    const particleMaterial = new THREE.PointsMaterial({
      color: initialDark ? 0xf7f7f5 : 0x141416,
      size: isMobile ? (initialDark ? 4.0 : 4.8) : (initialDark ? 5.2 : 6.0),
      map: particleTexture,
      transparent: true,
      opacity: initialDark ? 0.38 : 0.55,
      blending: initialDark ? THREE.AdditiveBlending : THREE.NormalBlending,
      depthWrite: false,
    });

    // 3. Undulating Terrain Grid
    const cols = isMobile ? 54 : 80;
    const rows = isMobile ? 54 : 80;
    const count = cols * rows;
    const spacing = isMobile ? 22 : 18;

    const positions = new Float32Array(count * 3);
    let pIdx = 0;
    for (let ix = 0; ix < cols; ix++) {
      for (let iz = 0; iz < rows; iz++) {
        const x = (ix - cols / 2) * spacing;
        const z = (iz - rows / 2) * spacing;
        positions[pIdx * 3] = x;
        positions[pIdx * 3 + 1] = 0;
        positions[pIdx * 3 + 2] = z;
        pIdx++;
      }
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const points = new THREE.Points(geometry, particleMaterial);
    scene.add(points);

    // 4. Smooth Pointer Parallax (Inertia Damped)
    let mouseX = 0;
    let mouseY = 0;
    let targetMouseX = 0;
    let targetMouseY = 0;

    const onPointerMove = (e: MouseEvent | TouchEvent) => {
      const clientX = 'touches' in e ? e.touches[0].clientX : (e as MouseEvent).clientX;
      const clientY = 'touches' in e ? e.touches[0].clientY : (e as MouseEvent).clientY;
      const halfWidth = window.innerWidth / 2;
      const halfHeight = window.innerHeight / 2;
      targetMouseX = (clientX - halfWidth) * 0.08;
      targetMouseY = (clientY - halfHeight) * 0.08;
    };

    window.addEventListener('mousemove', onPointerMove, { passive: true });
    window.addEventListener('touchmove', onPointerMove, { passive: true });

    // 5. Responsive Resize
    const onResize = () => {
      if (!container) return;
      camera.aspect = container.clientWidth / container.clientHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(container.clientWidth, container.clientHeight);
    };
    window.addEventListener('resize', onResize);

    // 6. Smooth Animation Loop
    let animationFrameId: number;
    let time = 0;
    const currentFogColor = new THREE.Color(initialDark ? 0x0a0a0a : 0xf7f7f5);
    const currentParticleColor = new THREE.Color(initialDark ? 0xf7f7f5 : 0x141414);

    const animate = () => {
      time += 0.006;
      mouseX += (targetMouseX - mouseX) * 0.04;
      mouseY += (targetMouseY - mouseY) * 0.04;

      const currentDark = themeRef.current === 'dark';
      const targetFogHex = currentDark ? 0x141414 : 0xf7f7f5;
      const targetParticleHex = currentDark ? 0xf4f4f2 : 0x1c1c1c;
      const targetOpacity = currentDark ? 0.38 : 0.55;
      const targetFogDensity = currentDark
        ? (isMobile ? 0.0024 : 0.0018)
        : (isMobile ? 0.0014 : 0.0010);

      currentFogColor.lerp(new THREE.Color(targetFogHex), 0.05);
      if (scene.fog) {
        scene.fog.color.copy(currentFogColor);
        (scene.fog as THREE.FogExp2).density +=
          (targetFogDensity - (scene.fog as THREE.FogExp2).density) * 0.05;
      }

      currentParticleColor.lerp(new THREE.Color(targetParticleHex), 0.05);
      particleMaterial.color.copy(currentParticleColor);
      particleMaterial.opacity += (targetOpacity - particleMaterial.opacity) * 0.05;

      camera.position.x = mouseX * 0.7;
      camera.position.y = 190 - mouseY * 0.4;
      camera.lookAt(0, 10, -30);

      const posAttr = geometry.attributes.position as THREE.BufferAttribute;
      const array = posAttr.array as Float32Array;

      let idx = 0;
      for (let ix = 0; ix < cols; ix++) {
        for (let iz = 0; iz < rows; iz++) {
          const index3 = idx * 3;
          const wave1 = Math.sin(ix * 0.065 + time) * 28;
          const wave2 = Math.cos(iz * 0.055 + time * 0.8) * 22;
          const wave3 = Math.sin((ix * 0.035 + iz * 0.04) - time * 0.6) * 14;

          array[index3 + 1] = wave1 + wave2 + wave3;
          idx++;
        }
      }
      posAttr.needsUpdate = true;
      points.rotation.y = time * 0.004 + mouseX * 0.0002;

      renderer.render(scene, camera);
      animationFrameId = requestAnimationFrame(animate);
    };

    animate();

    return () => {
      window.removeEventListener('mousemove', onPointerMove);
      window.removeEventListener('touchmove', onPointerMove);
      window.removeEventListener('resize', onResize);
      cancelAnimationFrame(animationFrameId);

      if (container.contains(renderer.domElement)) {
        container.removeChild(renderer.domElement);
      }
      geometry.dispose();
      particleMaterial.dispose();
      particleTexture.dispose();
      renderer.dispose();
    };
  }, []);

  return (
    <div
      ref={containerRef}
      className={`absolute inset-0 pointer-events-none overflow-hidden z-0 transition-opacity duration-1000 ease-out select-none ${
        isReady ? 'opacity-100' : 'opacity-0'
      } ${className}`}
      style={{
        maskImage: 'radial-gradient(ellipse 95% 85% at 50% 50%, black 40%, transparent 95%)',
        WebkitMaskImage: 'radial-gradient(ellipse 95% 85% at 50% 50%, black 40%, transparent 95%)',
      }}
    />
  );
};

export default AudioVisualizerCanvas;
