import * as THREE from 'three';
import { SELENA_FORMS } from '../core/forms';
import { FormId } from '../core/types';

interface BurstParticle {
  mesh: THREE.Mesh;
  velocity: THREE.Vector3;
  rotSpeed: THREE.Vector3;
  life: number;
  maxLife: number;
  orbitAngle: number;
  orbitRadius: number;
  spiralSpeed: number;
}

export class FormParticleSystem {
  public readonly group = new THREE.Group();
  private ambientPoints: THREE.Points;
  private ambientPositions: Float32Array;
  private ambientSpeeds: Float32Array;
  private ambientMaterial: THREE.PointsMaterial;

  private burstParticles: BurstParticle[] = [];
  private burstGeometries: THREE.BufferGeometry[] = [];

  // 3D Music Rhythm Visualizer Bars
  private equalizerGroup = new THREE.Group();
  private equalizerBars: THREE.Mesh[] = [];
  private equalizerMaterial: THREE.MeshBasicMaterial;

  private currentFormId: FormId;

  constructor(initialForm: FormId) {
    this.currentFormId = initialForm;
    const theme = SELENA_FORMS[initialForm].theme;

    // 1. Ambient floating luminous motes
    const count = 48;
    this.ambientPositions = new Float32Array(count * 3);
    this.ambientSpeeds = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      const r = 0.45 + Math.random() * 0.75;
      const a = Math.random() * Math.PI * 2;
      this.ambientPositions[i * 3] = Math.cos(a) * r;
      this.ambientPositions[i * 3 + 1] = Math.random() * 2.0;
      this.ambientPositions[i * 3 + 2] = Math.sin(a) * r;
      this.ambientSpeeds[i] = 0.14 + Math.random() * 0.25;
    }

    const ambGeo = new THREE.BufferGeometry();
    ambGeo.setAttribute('position', new THREE.BufferAttribute(this.ambientPositions, 3));
    this.ambientMaterial = new THREE.PointsMaterial({
      color: theme.particleHex,
      size: 0.055,
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.ambientPoints = new THREE.Points(ambGeo, this.ambientMaterial);
    this.group.add(this.ambientPoints);

    // Reusable geometries for bursts (diamond notes, petals, shards)
    this.burstGeometries = [
      new THREE.OctahedronGeometry(0.05, 0),
      new THREE.PlaneGeometry(0.09, 0.055),
      new THREE.TorusGeometry(0.045, 0.012, 6, 12),
    ];

    // 2. 3D Circular Music Spectrum Bars around stage base
    this.equalizerMaterial = new THREE.MeshBasicMaterial({
      color: theme.particleHex,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    const barCount = 24;
    const barGeo = new THREE.BoxGeometry(0.028, 0.35, 0.028);
    barGeo.translate(0, 0.175, 0);
    for (let i = 0; i < barCount; i++) {
      const angle = (i / barCount) * Math.PI * 2;
      const bar = new THREE.Mesh(barGeo, this.equalizerMaterial);
      bar.position.set(Math.cos(angle) * 0.66, 0.04, Math.sin(angle) * 0.66);
      bar.lookAt(0, 0.04, 0);
      bar.scale.y = 0.1;
      this.equalizerGroup.add(bar);
      this.equalizerBars.push(bar);
    }
    this.group.add(this.equalizerGroup);
  }

  public setFormTheme(formId: FormId) {
    this.currentFormId = formId;
    const theme = SELENA_FORMS[formId].theme;
    this.ambientMaterial.color.setHex(theme.particleHex);
    this.equalizerMaterial.color.setHex(theme.particleHex);
  }

  /** Dramatic form-specific 3D particle burst (musical notes, iris/rose petals, dragon feathers, ocean foam, beast embers, crimson waves) */
  public triggerFormTransitionBurst(formId: FormId) {
    this.setFormTheme(formId);
    const form = SELENA_FORMS[formId];
    const theme = form.theme;
    const style = form.particleStyle;

    const count = 34;
    for (let i = 0; i < count; i++) {
      const geoIndex =
        style === 'petals' || style === 'ocean'
          ? 1
          : style === 'crimson_wave'
            ? 2
            : style === 'beast_ember'
              ? i % 2 === 0
                ? 2
                : 0
              : 0;
      const mat = new THREE.MeshBasicMaterial({
        color: i % 3 === 0 ? theme.secondaryParticleHex : theme.particleHex,
        transparent: true,
        opacity: 0.95,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });

      const mesh = new THREE.Mesh(this.burstGeometries[geoIndex], mat);
      const angle = (i / count) * Math.PI * 2 + Math.random() * 0.25;
      const radius = 0.25 + Math.random() * 0.45;
      mesh.position.set(
        Math.cos(angle) * radius,
        0.2 + Math.random() * 1.45,
        Math.sin(angle) * radius,
      );
      const scale = 0.7 + Math.random() * 0.9;
      mesh.scale.setScalar(scale);

      const spiralSpeed =
        style === 'crimson_wave' || style === 'dragon_crimson' || style === 'beast_ember' || formId === 'tempest'
          ? 4.6
          : style === 'dragon_cyan' || style === 'ocean'
            ? 3.4
            : 2.5;

      this.group.add(mesh);
      this.burstParticles.push({
        mesh,
        velocity: new THREE.Vector3(
          Math.cos(angle) * (0.35 + Math.random() * 0.5),
          0.45 + Math.random() * 0.85,
          Math.sin(angle) * (0.35 + Math.random() * 0.5),
        ),
        rotSpeed: new THREE.Vector3(
          (Math.random() - 0.5) * 6,
          (Math.random() - 0.5) * 6,
          (Math.random() - 0.5) * 6,
        ),
        life: 0,
        maxLife: 1.0 + Math.random() * 0.75,
        orbitAngle: angle,
        orbitRadius: radius,
        spiralSpeed,
      });
    }
  }

  /** Soft localized burst when patting head or tapping instrument */
  public triggerInteractionSpark(yHeight = 1.65) {
    const theme = SELENA_FORMS[this.currentFormId].theme;
    for (let i = 0; i < 12; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: i % 2 === 0 ? theme.particleHex : theme.secondaryParticleHex,
        transparent: true,
        opacity: 0.9,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(this.burstGeometries[i % 2], mat);
      const a = Math.random() * Math.PI * 2;
      mesh.position.set(Math.cos(a) * 0.22, yHeight, Math.sin(a) * 0.22);
      mesh.scale.setScalar(0.65);
      this.group.add(mesh);
      this.burstParticles.push({
        mesh,
        velocity: new THREE.Vector3(Math.cos(a) * 0.55, 0.65 + Math.random() * 0.5, Math.sin(a) * 0.55),
        rotSpeed: new THREE.Vector3(2, 3, 2),
        life: 0,
        maxLife: 0.8 + Math.random() * 0.4,
        orbitAngle: a,
        orbitRadius: 0.22,
        spiralSpeed: 1.8,
      });
    }
  }

  public update(dt: number, elapsed: number, spectrumBins: Uint8Array, musicEnergy: number, ecoMode: boolean) {
    // 1. Ambient motes gently rising and orbiting
    this.ambientPoints.visible = !ecoMode;
    if (!ecoMode) {
      const posAttr = this.ambientPoints.geometry.getAttribute('position') as THREE.BufferAttribute;
      const arr = posAttr.array as Float32Array;
      const speedMult = 1 + musicEnergy * 2.2;
      for (let i = 0; i < this.ambientSpeeds.length; i++) {
        arr[i * 3 + 1] += this.ambientSpeeds[i] * dt * speedMult;
        const x = arr[i * 3];
        const z = arr[i * 3 + 2];
        const angle = Math.atan2(z, x) + dt * 0.35 * speedMult;
        const radius = Math.hypot(x, z);
        arr[i * 3] = Math.cos(angle) * radius;
        arr[i * 3 + 2] = Math.sin(angle) * radius;
        if (arr[i * 3 + 1] > 2.2) {
          arr[i * 3 + 1] = 0.05;
        }
      }
      posAttr.needsUpdate = true;
    }

    // 2. Burst particles
    for (let i = this.burstParticles.length - 1; i >= 0; i--) {
      const p = this.burstParticles[i];
      p.life += dt;
      if (p.life >= p.maxLife) {
        this.group.remove(p.mesh);
        (p.mesh.material as THREE.Material).dispose();
        this.burstParticles.splice(i, 1);
        continue;
      }
      const progress = p.life / p.maxLife;
      p.orbitAngle += p.spiralSpeed * dt;
      p.orbitRadius += dt * 0.45;
      p.mesh.position.x = Math.cos(p.orbitAngle) * p.orbitRadius;
      p.mesh.position.z = Math.sin(p.orbitAngle) * p.orbitRadius;
      p.mesh.position.y += p.velocity.y * dt * (1 - progress * 0.4);
      p.mesh.rotation.x += p.rotSpeed.x * dt;
      p.mesh.rotation.y += p.rotSpeed.y * dt;
      p.mesh.rotation.z += p.rotSpeed.z * dt;
      const mat = p.mesh.material as THREE.MeshBasicMaterial;
      mat.opacity = Math.max(0, (1 - progress) * 0.95);
    }

    // 3. Music visualizer 3D circular bars
    const targetOpacity = musicEnergy > 0.03 ? Math.min(0.85, 0.25 + musicEnergy * 0.8) : 0;
    this.equalizerMaterial.opacity = THREE.MathUtils.lerp(this.equalizerMaterial.opacity, targetOpacity, 0.15);
    this.equalizerGroup.visible = this.equalizerMaterial.opacity > 0.02;
    if (this.equalizerGroup.visible) {
      this.equalizerGroup.rotation.y = elapsed * 0.45;
      const len = this.equalizerBars.length;
      for (let i = 0; i < len; i++) {
        const binIdx = Math.floor((i / len) * Math.min(32, spectrumBins.length));
        const val = (spectrumBins[binIdx] ?? 0) / 255;
        const targetScale = Math.max(0.08, val * 2.2);
        this.equalizerBars[i].scale.y = THREE.MathUtils.lerp(this.equalizerBars[i].scale.y, targetScale, 0.3);
      }
    }
  }

  public dispose() {
    this.ambientPoints.geometry.dispose();
    this.ambientMaterial.dispose();
    this.burstGeometries.forEach((g) => g.dispose());
    this.burstParticles.forEach((p) => (p.mesh.material as THREE.Material).dispose());
    this.equalizerBars.forEach((b) => b.geometry.dispose());
    this.equalizerMaterial.dispose();
  }
}
