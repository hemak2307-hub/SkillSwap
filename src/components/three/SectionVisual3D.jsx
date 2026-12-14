import React, { useCallback } from 'react';
import * as THREE from 'three';
import SceneCanvas, { makeTextTexture } from './SceneCanvas.jsx';

const VARIANT_META = {
  marketplace: {
    label: '3D Skill Passes & Global Learning',
    fallbackIcon: '</> • Globe',
  },
  booking: {
    label: '3D 7-Day Slot Scheduler',
    fallbackIcon: '7-Day Slots',
  },
  wallet: {
    label: '3D Escrow Vault & Time Coins',
    fallbackIcon: 'Escrow Coins',
  },
  sessions: {
    label: '3D Books, Laptop & Science Atom',
    fallbackIcon: 'Study Hub',
  },
  mentor: {
    label: '3D Mentor Cap & Idea Lightbulb',
    fallbackIcon: 'Mentor Studio',
  },
  achievements: {
    label: '3D Trophy & Achievement Stars',
    fallbackIcon: 'Trophy Hall',
  },
};

export default function SectionVisual3D({ variant = 'marketplace' }) {
  const meta = VARIANT_META[variant] || VARIANT_META.marketplace;

  const buildScene = useCallback(
    (root) => {
      if (variant === 'wallet') {
        const walletBody = new THREE.Mesh(
          new THREE.BoxGeometry(1.9, 1.2, 0.42),
          new THREE.MeshStandardMaterial({ color: '#211B35', roughness: 0.4, metalness: 0.25 })
        );
        walletBody.castShadow = true;
        const clasp = new THREE.Mesh(
          new THREE.BoxGeometry(0.62, 0.34, 0.48),
          new THREE.MeshStandardMaterial({ color: '#D8FF72', roughness: 0.3, metalness: 0.4 })
        );
        clasp.position.set(0.68, 0, 0.03);
        const coin1 = new THREE.Mesh(
          new THREE.CylinderGeometry(0.42, 0.42, 0.1, 32),
          new THREE.MeshStandardMaterial({ color: '#D8FF72', metalness: 0.55, roughness: 0.22 })
        );
        coin1.rotation.z = Math.PI / 2;
        coin1.position.set(-1.35, 0.2, 0.3);
        const coin2 = new THREE.Mesh(
          new THREE.CylinderGeometry(0.35, 0.35, 0.1, 32),
          new THREE.MeshStandardMaterial({ color: '#E9A18D', metalness: 0.55, roughness: 0.25 })
        );
        coin2.rotation.z = Math.PI / 2;
        coin2.position.set(1.45, 0.25, 0.25);
        root.add(walletBody, clasp, coin1, coin2);
        return (t) => {
          walletBody.rotation.y = Math.sin(t * 0.7) * 0.22;
          clasp.rotation.y = walletBody.rotation.y;
          coin1.rotation.x = t * 1.9;
          coin1.position.y = 0.2 + Math.sin(t * 2) * 0.15;
          coin2.rotation.x = -t * 1.6;
          coin2.position.y = 0.25 + Math.cos(t * 1.8) * 0.15;
        };
      }

      if (variant === 'achievements') {
        const pedestal = new THREE.Mesh(
          new THREE.CylinderGeometry(0.7, 0.85, 0.4, 24),
          new THREE.MeshStandardMaterial({ color: '#211B35', roughness: 0.4 })
        );
        pedestal.position.y = -0.65;
        const cup = new THREE.Mesh(
          new THREE.CylinderGeometry(0.65, 0.32, 0.85, 24),
          new THREE.MeshStandardMaterial({ color: '#D8FF72', metalness: 0.6, roughness: 0.22 })
        );
        cup.position.y = 0.1;
        const star = new THREE.Mesh(
          new THREE.OctahedronGeometry(0.42),
          new THREE.MeshStandardMaterial({ color: '#E9A18D', emissive: '#592B20', roughness: 0.25 })
        );
        star.position.set(-1.35, 0.2, 0);
        const badge = new THREE.Mesh(
          new THREE.OctahedronGeometry(0.38),
          new THREE.MeshStandardMaterial({ color: '#6D62C8', emissive: '#272159', roughness: 0.25 })
        );
        badge.position.set(1.35, 0.2, 0);
        root.add(pedestal, cup, star, badge);
        return (t) => {
          cup.rotation.y = t * 0.8;
          star.rotation.y = t * 1.4;
          star.position.y = 0.2 + Math.sin(t * 2) * 0.14;
          badge.rotation.y = -t * 1.2;
          badge.position.y = 0.2 + Math.cos(t * 2) * 0.14;
        };
      }

      if (variant === 'mentor') {
        const board = new THREE.Mesh(
          new THREE.BoxGeometry(1.4, 0.08, 1.4),
          new THREE.MeshStandardMaterial({ color: '#211B35', roughness: 0.35 })
        );
        board.rotation.y = Math.PI / 4;
        board.position.set(-0.7, 0.2, 0);
        const crown = new THREE.Mesh(
          new THREE.CylinderGeometry(0.42, 0.5, 0.34, 24),
          new THREE.MeshStandardMaterial({ color: '#6D62C8', roughness: 0.45 })
        );
        crown.position.set(-0.7, -0.02, 0);
        const bulb = new THREE.Mesh(
          new THREE.SphereGeometry(0.45, 28, 28),
          new THREE.MeshStandardMaterial({ color: '#D8FF72', emissive: '#D8FF72', emissiveIntensity: 0.65 })
        );
        bulb.position.set(1.05, 0.2, 0);
        const base = new THREE.Mesh(
          new THREE.CylinderGeometry(0.2, 0.16, 0.3, 16),
          new THREE.MeshStandardMaterial({ color: '#E9A18D', metalness: 0.65, roughness: 0.3 })
        );
        base.position.set(1.05, -0.28, 0);
        root.add(board, crown, bulb, base);
        return (t) => {
          board.rotation.y = Math.PI / 4 + Math.sin(t * 0.9) * 0.28;
          bulb.position.y = 0.2 + Math.sin(t * 1.9) * 0.14;
          base.position.y = bulb.position.y - 0.48;
        };
      }

      if (variant === 'sessions') {
        const atomCore = new THREE.Mesh(
          new THREE.SphereGeometry(0.32, 24, 24),
          new THREE.MeshStandardMaterial({ color: '#D8FF72', emissive: '#475914', roughness: 0.25 })
        );
        atomCore.position.set(1.15, 0.1, 0);
        const ring1 = new THREE.Mesh(
          new THREE.TorusGeometry(0.75, 0.04, 12, 48),
          new THREE.MeshStandardMaterial({ color: '#6D62C8', roughness: 0.3 })
        );
        ring1.position.copy(atomCore.position);
        ring1.rotation.x = 1.05;
        const ring2 = new THREE.Mesh(
          new THREE.TorusGeometry(0.75, 0.04, 12, 48),
          new THREE.MeshStandardMaterial({ color: '#E9A18D', roughness: 0.3 })
        );
        ring2.position.copy(atomCore.position);
        ring2.rotation.y = 1.05;

        const book1 = new THREE.Mesh(
          new THREE.BoxGeometry(1.15, 0.24, 0.85),
          new THREE.MeshStandardMaterial({ color: '#6D62C8', roughness: 0.4 })
        );
        book1.position.set(-0.95, -0.3, 0);
        const book2 = new THREE.Mesh(
          new THREE.BoxGeometry(1.05, 0.22, 0.78),
          new THREE.MeshStandardMaterial({ color: '#E9A18D', roughness: 0.4 })
        );
        book2.position.set(-0.9, -0.04, 0);
        book2.rotation.y = 0.25;
        root.add(atomCore, ring1, ring2, book1, book2);
        return (t) => {
          ring1.rotation.z = t * 1.4;
          ring2.rotation.x = t * 1.2;
          book2.rotation.y = 0.25 + Math.sin(t) * 0.15;
        };
      }

      if (variant === 'booking') {
        const calBoard = new THREE.Mesh(
          new THREE.BoxGeometry(1.45, 1.15, 0.22),
          new THREE.MeshStandardMaterial({
            map: makeTextTexture('7 DAYS', { bg: '#211B35', fg: '#D8FF72', font: 'bold 58px Space Grotesk, sans-serif' }),
            roughness: 0.35,
          })
        );
        calBoard.position.set(-0.65, 0.05, 0);
        const coin = new THREE.Mesh(
          new THREE.CylinderGeometry(0.45, 0.45, 0.12, 32),
          new THREE.MeshStandardMaterial({ color: '#E9A18D', metalness: 0.55, roughness: 0.25 })
        );
        coin.rotation.z = Math.PI / 2;
        coin.position.set(1.1, 0.1, 0.1);
        root.add(calBoard, coin);
        return (t) => {
          calBoard.rotation.y = Math.sin(t * 0.8) * 0.24;
          coin.rotation.x = t * 1.6;
          coin.position.y = 0.1 + Math.sin(t * 2) * 0.14;
        };
      }

      // Default: marketplace — 3D Skill Card + Globe + Symbol Cube
      const globe = new THREE.Mesh(
        new THREE.SphereGeometry(0.56, 28, 28),
        new THREE.MeshStandardMaterial({ color: '#6D62C8', roughness: 0.35 })
      );
      globe.position.set(0, 0.05, 0);
      const orbit = new THREE.Mesh(
        new THREE.TorusGeometry(0.84, 0.04, 12, 48),
        new THREE.MeshStandardMaterial({ color: '#D8FF72', roughness: 0.3 })
      );
      orbit.rotation.x = 1.15;
      const codeCube = new THREE.Mesh(
        new THREE.BoxGeometry(0.62, 0.62, 0.62),
        new THREE.MeshStandardMaterial({
          map: makeTextTexture('</>', { bg: '#211B35', fg: '#D8FF72', font: 'bold 92px Space Grotesk, sans-serif' }),
          roughness: 0.3,
        })
      );
      codeCube.position.set(-1.55, 0.1, 0);
      const mathCube = new THREE.Mesh(
        new THREE.BoxGeometry(0.58, 0.58, 0.58),
        new THREE.MeshStandardMaterial({
          map: makeTextTexture('π', { bg: '#E9A18D', fg: '#211B35', font: 'bold 120px Space Grotesk, sans-serif' }),
          roughness: 0.35,
        })
      );
      mathCube.position.set(1.55, 0.1, 0);
      root.add(globe, orbit, codeCube, mathCube);
      return (t) => {
        globe.rotation.y = t * 0.5;
        orbit.rotation.z = t * 0.6;
        codeCube.rotation.x = t * 0.7;
        codeCube.rotation.y = t * 0.9;
        mathCube.rotation.x = -t * 0.6;
        mathCube.rotation.y = t * 0.8;
      };
    },
    [variant]
  );

  return (
    <div className="section-3d-banner">
      <div className="section-3d-caption">
        <span className="badge badge-accent">{meta.label}</span>
      </div>
      <SceneCanvas
        buildScene={buildScene}
        height={168}
        cameraPosition={[0, 0.65, 4.4]}
        fov={38}
        ariaLabel={meta.label}
        fallback={
          <div style={{ padding: '18px', textAlign: 'center', color: 'var(--cream)' }}>
            <strong className="font-heading">{meta.label}</strong>
            <div style={{ fontSize: '0.82rem', opacity: 0.85, marginTop: '4px' }}>
              {meta.fallbackIcon}
            </div>
          </div>
        }
      />
    </div>
  );
}
