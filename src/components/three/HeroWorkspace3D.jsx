import React, { useCallback } from 'react';
import * as THREE from 'three';
import SceneCanvas, { makeTextTexture } from './SceneCanvas.jsx';

function makeScreenTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 320;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#211B35';
  ctx.fillRect(0, 0, 512, 320);

  ctx.fillStyle = '#6D62C8';
  ctx.fillRect(24, 24, 464, 38);
  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 20px Space Grotesk, sans-serif';
  ctx.fillText('SkillSwap 3D Studio  •  </>  ∑  π', 40, 49);

  const lines = [
    { w: 280, c: '#D8FF72' },
    { w: 360, c: '#F5EBDD' },
    { w: 210, c: '#E9A18D' },
    { w: 320, c: '#D8FF72' },
    { w: 250, c: '#F5EBDD' },
  ];
  lines.forEach((l, i) => {
    ctx.fillStyle = l.c;
    ctx.fillRect(42, 95 + i * 36, l.w, 16);
  });

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export default function HeroWorkspace3D() {
  const buildScene = useCallback((root) => {
    // Stage desk disc
    const stageGeo = new THREE.CylinderGeometry(2.65, 2.8, 0.22, 48);
    const stageMat = new THREE.MeshStandardMaterial({
      color: '#211B35',
      roughness: 0.45,
      metalness: 0.2,
    });
    const stage = new THREE.Mesh(stageGeo, stageMat);
    stage.position.set(0, -1.15, 0);
    stage.receiveShadow = true;
    root.add(stage);

    const rimRing = new THREE.Mesh(
      new THREE.TorusGeometry(2.72, 0.045, 16, 64),
      new THREE.MeshStandardMaterial({ color: '#D8FF72', emissive: '#3D4D10', roughness: 0.3 })
    );
    rimRing.rotation.x = Math.PI / 2;
    rimRing.position.y = -1.03;
    root.add(rimRing);

    // 1. Centerpiece 3D Laptop
    const laptopGroup = new THREE.Group();
    laptopGroup.position.set(0, -0.92, 0.15);
    const baseMesh = new THREE.Mesh(
      new THREE.BoxGeometry(1.75, 0.08, 1.18),
      new THREE.MeshStandardMaterial({ color: '#E2D9EC', metalness: 0.55, roughness: 0.32 })
    );
    baseMesh.castShadow = true;
    baseMesh.receiveShadow = true;
    laptopGroup.add(baseMesh);

    const lidGroup = new THREE.Group();
    lidGroup.position.set(0, 0.04, -0.56);
    lidGroup.rotation.x = -0.32;
    const lidBack = new THREE.Mesh(
      new THREE.BoxGeometry(1.75, 1.08, 0.06),
      new THREE.MeshStandardMaterial({ color: '#211B35', metalness: 0.4, roughness: 0.35 })
    );
    lidBack.position.set(0, 0.54, 0);
    lidBack.castShadow = true;
    lidGroup.add(lidBack);

    const screenMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(1.58, 0.94),
      new THREE.MeshStandardMaterial({
        map: makeScreenTexture(),
        emissive: '#332859',
        emissiveIntensity: 0.45,
        roughness: 0.2,
      })
    );
    screenMesh.position.set(0, 0.54, 0.036);
    lidGroup.add(screenMesh);
    laptopGroup.add(lidGroup);
    root.add(laptopGroup);

    // 2. Stacked 3D Books (left)
    const booksGroup = new THREE.Group();
    booksGroup.position.set(-1.55, -0.95, 0.45);
    const bookColors = ['#6D62C8', '#E9A18D', '#D8FF72'];
    bookColors.forEach((color, idx) => {
      const book = new THREE.Group();
      book.position.set(idx * 0.04, idx * 0.22, 0);
      book.rotation.y = (idx - 1) * 0.18;
      const cover = new THREE.Mesh(
        new THREE.BoxGeometry(0.92, 0.17, 0.68),
        new THREE.MeshStandardMaterial({ color, roughness: 0.45 })
      );
      cover.castShadow = true;
      const pages = new THREE.Mesh(
        new THREE.BoxGeometry(0.86, 0.13, 0.62),
        new THREE.MeshStandardMaterial({ color: '#F5EBDD', roughness: 0.8 })
      );
      pages.position.x = 0.04;
      book.add(cover, pages);
      booksGroup.add(book);
    });
    root.add(booksGroup);

    // 3. Floating Graduation Cap (top left)
    const capGroup = new THREE.Group();
    capGroup.position.set(-1.45, 0.95, -0.2);
    const board = new THREE.Mesh(
      new THREE.BoxGeometry(1.05, 0.06, 1.05),
      new THREE.MeshStandardMaterial({ color: '#211B35', roughness: 0.35 })
    );
    board.rotation.y = Math.PI / 4;
    board.castShadow = true;
    const crown = new THREE.Mesh(
      new THREE.CylinderGeometry(0.34, 0.4, 0.28, 24),
      new THREE.MeshStandardMaterial({ color: '#6D62C8', roughness: 0.45 })
    );
    crown.position.y = -0.16;
    const tassel = new THREE.Mesh(
      new THREE.SphereGeometry(0.08, 16, 16),
      new THREE.MeshStandardMaterial({ color: '#D8FF72', emissive: '#6D8C18', roughness: 0.3 })
    );
    tassel.position.set(0.42, -0.18, 0.42);
    capGroup.add(board, crown, tassel);
    root.add(capGroup);

    // 4. Glowing 3D Lightbulb (top right)
    const bulbGroup = new THREE.Group();
    bulbGroup.position.set(1.55, 1.0, -0.2);
    const glassBulb = new THREE.Mesh(
      new THREE.SphereGeometry(0.36, 28, 28),
      new THREE.MeshStandardMaterial({
        color: '#D8FF72',
        emissive: '#D8FF72',
        emissiveIntensity: 0.72,
        roughness: 0.15,
      })
    );
    const screwBase = new THREE.Mesh(
      new THREE.CylinderGeometry(0.16, 0.14, 0.24, 18),
      new THREE.MeshStandardMaterial({ color: '#E9A18D', metalness: 0.7, roughness: 0.28 })
    );
    screwBase.position.y = -0.38;
    bulbGroup.add(glassBulb, screwBase);
    root.add(bulbGroup);

    // 5. 3D Globe with Orbital Ring (right desk)
    const globeGroup = new THREE.Group();
    globeGroup.position.set(1.55, -0.45, 0.55);
    const globeSphere = new THREE.Mesh(
      new THREE.SphereGeometry(0.46, 32, 32),
      new THREE.MeshStandardMaterial({ color: '#6D62C8', roughness: 0.35, metalness: 0.15 })
    );
    globeSphere.castShadow = true;
    const globeRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.62, 0.035, 12, 48),
      new THREE.MeshStandardMaterial({ color: '#E9A18D', roughness: 0.3, metalness: 0.4 })
    );
    globeRing.rotation.x = 1.1;
    globeRing.rotation.y = 0.4;
    globeGroup.add(globeSphere, globeRing);
    root.add(globeGroup);

    // 6. Floating Programming & Math Symbol Cubes + Time-Credit Coin
    const codeCube = new THREE.Mesh(
      new THREE.BoxGeometry(0.48, 0.48, 0.48),
      new THREE.MeshStandardMaterial({
        map: makeTextTexture('</>', { bg: '#211B35', fg: '#D8FF72', font: 'bold 104px Space Grotesk, sans-serif' }),
        roughness: 0.3,
      })
    );
    codeCube.position.set(-0.25, 1.35, -0.35);
    codeCube.castShadow = true;
    root.add(codeCube);

    const mathCube = new THREE.Mesh(
      new THREE.BoxGeometry(0.44, 0.44, 0.44),
      new THREE.MeshStandardMaterial({
        map: makeTextTexture('∑ π', { bg: '#E9A18D', fg: '#211B35', font: 'bold 92px Space Grotesk, sans-serif' }),
        roughness: 0.35,
      })
    );
    mathCube.position.set(0.65, 1.25, 0.3);
    mathCube.castShadow = true;
    root.add(mathCube);

    const coin = new THREE.Mesh(
      new THREE.CylinderGeometry(0.32, 0.32, 0.08, 32),
      new THREE.MeshStandardMaterial({
        color: '#D8FF72',
        metalness: 0.5,
        roughness: 0.25,
      })
    );
    coin.rotation.z = Math.PI / 2;
    coin.position.set(0.05, 0.65, 0.95);
    coin.castShadow = true;
    root.add(coin);

    return (t) => {
      capGroup.position.y = 0.95 + Math.sin(t * 1.6) * 0.11;
      capGroup.rotation.y = Math.sin(t * 0.8) * 0.25;

      bulbGroup.position.y = 1.0 + Math.cos(t * 1.4) * 0.1;
      glassBulb.material.emissiveIntensity = 0.62 + Math.sin(t * 2.5) * 0.16;

      globeSphere.rotation.y = t * 0.45;
      globeRing.rotation.z = t * 0.35;

      codeCube.rotation.x = t * 0.6;
      codeCube.rotation.y = t * 0.8;
      codeCube.position.y = 1.35 + Math.sin(t * 1.9 + 1) * 0.09;

      mathCube.rotation.x = -t * 0.5;
      mathCube.rotation.y = t * 0.65;
      mathCube.position.y = 1.25 + Math.cos(t * 1.7) * 0.09;

      coin.rotation.x = t * 1.8;
      coin.position.y = 0.65 + Math.sin(t * 2.2) * 0.08;
    };
  }, []);

  return (
    <div className="hero-3d-frame">
      <div className="hero-3d-badge-row">
        <span className="badge badge-accent">Interactive 3D Workspace</span>
        <span style={{ fontSize: '0.78rem', color: 'var(--cream)' }}>
          Move pointer to orbit
        </span>
      </div>
      <SceneCanvas
        buildScene={buildScene}
        height={320}
        cameraPosition={[0, 1.55, 5.5]}
        ariaLabel="3D learning workspace with laptop, books, graduation cap, lightbulb, globe, code symbol, and time-credit coin"
        fallback={
          <div style={{ padding: '24px', textAlign: 'center', color: 'var(--cream)' }}>
            <div style={{ fontSize: '2rem', marginBottom: '8px' }}>&lt;/&gt; &bull; ∑ &bull; ★</div>
            <strong className="font-heading">SkillSwap 3D Learning Studio</strong>
            <p style={{ margin: '6px 0 0', fontSize: '0.86rem', opacity: 0.88 }}>
              Books, Code, Math &amp; Time-Credit Escrow
            </p>
          </div>
        }
      />
    </div>
  );
}
