import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';

export function isWebGLAvailable() {
  try {
    const canvas = document.createElement('canvas');
    return Boolean(
      window.WebGLRenderingContext &&
        (canvas.getContext('webgl2') ||
          canvas.getContext('webgl') ||
          canvas.getContext('experimental-webgl'))
    );
  } catch {
    return false;
  }
}

export function prefersReducedMotion() {
  try {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch {
    return false;
  }
}

export function makeTextTexture(text, { bg = '#211B35', fg = '#D8FF72', size = 256, font = 'bold 96px Space Grotesk, sans-serif' } = {}) {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, size, size);
  ctx.strokeStyle = fg;
  ctx.lineWidth = 10;
  ctx.strokeRect(10, 10, size - 20, size - 20);
  ctx.fillStyle = fg;
  ctx.font = font;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, size / 2, size / 2);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

export default function SceneCanvas({
  buildScene,
  height = 320,
  ariaLabel = 'Interactive 3D educational scene',
  fallback,
  cameraPosition = [0, 2.2, 6.2],
  fov = 42,
}) {
  const containerRef = useRef(null);
  const [canRender3D, setCanRender3D] = useState(true);

  useEffect(() => {
    if (!isWebGLAvailable() || prefersReducedMotion()) {
      setCanRender3D(false);
      return;
    }

    const container = containerRef.current;
    if (!container) return;

    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: 'high-performance',
      });
    } catch {
      setCanRender3D(false);
      return;
    }

    const width = container.clientWidth || 400;
    const h = container.clientHeight || height;

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, h);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.outputColorSpace = THREE.SRGBColorSpace;

    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(fov, width / h, 0.1, 100);
    camera.position.set(...cameraPosition);
    camera.lookAt(0, 0.2, 0);

    // Realistic three-point + hemisphere studio lighting
    const hemiLight = new THREE.HemisphereLight('#F5EBDD', '#211B35', 1.15);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight('#FFFFFF', 1.55);
    keyLight.position.set(4.5, 7, 5.5);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.width = 1024;
    keyLight.shadow.mapSize.height = 1024;
    keyLight.shadow.camera.near = 0.5;
    keyLight.shadow.camera.far = 25;
    scene.add(keyLight);

    const rimLight = new THREE.PointLight('#D8FF72', 1.4, 16);
    rimLight.position.set(-4, 3, -2);
    scene.add(rimLight);

    const fillLight = new THREE.PointLight('#6D62C8', 1.2, 16);
    fillLight.position.set(4, -1, 3);
    scene.add(fillLight);

    const rootGroup = new THREE.Group();
    scene.add(rootGroup);

    const updateFn = buildScene(rootGroup, scene);

    const pointer = { x: 0, y: 0, hovered: false };
    const handlePointerMove = (e) => {
      const rect = container.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      pointer.hovered = true;
    };
    const handlePointerLeave = () => {
      pointer.hovered = false;
    };
    container.addEventListener('pointermove', handlePointerMove);
    container.addEventListener('pointerleave', handlePointerLeave);

    const resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const w = Math.max(1, entry.contentRect.width);
        const nextH = Math.max(1, entry.contentRect.height);
        camera.aspect = w / nextH;
        camera.updateProjectionMatrix();
        renderer.setSize(w, nextH);
      }
    });
    resizeObserver.observe(container);

    let isVisible = true;
    const io = new IntersectionObserver(
      (entries) => {
        isVisible = entries[0]?.isIntersecting ?? true;
      },
      { threshold: 0.05 }
    );
    io.observe(container);

    const clock = new THREE.Clock();
    let animId = 0;

    const animate = () => {
      animId = requestAnimationFrame(animate);
      if (!isVisible) return;
      const elapsed = clock.getElapsedTime();

      const targetRotY = pointer.hovered ? pointer.x * 0.38 : Math.sin(elapsed * 0.45) * 0.14;
      const targetRotX = pointer.hovered ? -pointer.y * 0.18 : Math.cos(elapsed * 0.35) * 0.05;
      rootGroup.rotation.y += (targetRotY - rootGroup.rotation.y) * 0.06;
      rootGroup.rotation.x += (targetRotX - rootGroup.rotation.x) * 0.06;

      if (typeof updateFn === 'function') {
        updateFn(elapsed, pointer);
      }

      renderer.render(scene, camera);
    };
    animate();

    return () => {
      cancelAnimationFrame(animId);
      io.disconnect();
      resizeObserver.disconnect();
      container.removeEventListener('pointermove', handlePointerMove);
      container.removeEventListener('pointerleave', handlePointerLeave);
      scene.traverse((obj) => {
        if (obj.geometry) obj.geometry.dispose();
        if (obj.material) {
          const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
          mats.forEach((m) => {
            if (m.map) m.map.dispose();
            m.dispose();
          });
        }
      });
      renderer.dispose();
    };
  }, [buildScene, height, fov, cameraPosition]);

  if (!canRender3D) {
    return (
      <div
        className="scene-3d-fallback"
        style={{ minHeight: `${height}px` }}
        role="img"
        aria-label={ariaLabel}
      >
        {fallback}
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      className="scene-3d-canvas"
      style={{ height: `${height}px` }}
      role="img"
      aria-label={ariaLabel}
    />
  );
}
