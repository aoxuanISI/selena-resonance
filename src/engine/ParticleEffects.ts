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

function createSoftOrbTexture(): THREE.CanvasTexture {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const g = ctx.createRadialGradient(size / 2, size / 2, 1, size / 2, size / 2, size / 2);
  g.addColorStop(0, 'rgba(255, 255, 255, 1)');
  g.addColorStop(0.28, 'rgba(255, 255, 255, 0.85)');
  g.addColorStop(0.6, 'rgba(255, 255, 255, 0.25)');
  g.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createSparkleTexture(): THREE.CanvasTexture {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.translate(size / 2, size / 2);
  const g = ctx.createRadialGradient(0, 0, 1, 0, 0, 26);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.4, 'rgba(255,255,255,0.65)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, 24, 0, Math.PI * 2);
  ctx.fill();

  // Delicate 4-point star flare
  ctx.fillStyle = 'rgba(255,255,255,0.95)';
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const r = i % 2 === 0 ? 28 : 5;
    const a = (i * Math.PI) / 4;
    if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  ctx.closePath();
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createPetalTexture(): THREE.CanvasTexture {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.translate(size / 2, size / 2);
  const g = ctx.createRadialGradient(0, -4, 2, 0, 0, 26);
  g.addColorStop(0, 'rgba(255,255,255,0.96)');
  g.addColorStop(0.65, 'rgba(255,255,255,0.72)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(0, -24);
  ctx.bezierCurveTo(18, -14, 18, 12, 0, 24);
  ctx.bezierCurveTo(-18, 12, -18, -14, 0, -24);
  ctx.closePath();
  ctx.fill();
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createRingTexture(): THREE.CanvasTexture {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.translate(size / 2, size / 2);
  ctx.strokeStyle = 'rgba(255,255,255,0.92)';
  ctx.lineWidth = 4;
  ctx.shadowColor = 'rgba(255,255,255,0.85)';
  ctx.shadowBlur = 8;
  ctx.beginPath();
  ctx.arc(0, 0, 20, 0, Math.PI * 2);
  ctx.stroke();
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class FormParticleSystem {
  public readonly group = new THREE.Group();
  private ambientPoints: THREE.Points;
  private ambientPositions: Float32Array;
  private ambientSpeeds: Float32Array;
  private ambientMaterial: THREE.PointsMaterial;

  private burstParticles: BurstParticle[] = [];
  private burstPlaneGeo: THREE.PlaneGeometry;
  private softOrbTex: THREE.CanvasTexture;
  private sparkleTex: THREE.CanvasTexture;
  private petalTex: THREE.CanvasTexture;
  private ringTex: THREE.CanvasTexture;

  // Sleek low-profile stage-floor music spectrum ticks (never cuts across character waist/legs)
  private equalizerGroup = new THREE.Group();
  private equalizerBars: THREE.Mesh[] = [];
  private equalizerMaterial: THREE.MeshBasicMaterial;

  private currentFormId: FormId;

  constructor(initialForm: FormId) {
    this.currentFormId = initialForm;
    const theme = SELENA_FORMS[initialForm].theme;

    this.softOrbTex = createSoftOrbTexture();
    this.sparkleTex = createSparkleTexture();
    this.petalTex = createPetalTexture();
    this.ringTex = createRingTexture();

    // 1. Ambient soft glowing starlight orbs (textured circular glow — zero hard squares!)
    const count = 42;
    this.ambientPositions = new Float32Array(count * 3);
    this.ambientSpeeds = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      const r = 0.52 + Math.random() * 0.72;
      const a = Math.random() * Math.PI * 2;
      this.ambientPositions[i * 3] = Math.cos(a) * r;
      this.ambientPositions[i * 3 + 1] = 0.08 + Math.random() * 1.95;
      this.ambientPositions[i * 3 + 2] = Math.sin(a) * r - 0.12;
      this.ambientSpeeds[i] = 0.12 + Math.random() * 0.22;
    }

    const ambGeo = new THREE.BufferGeometry();
    ambGeo.setAttribute('position', new THREE.BufferAttribute(this.ambientPositions, 3));
    this.ambientMaterial = new THREE.PointsMaterial({
      color: theme.particleHex,
      map: this.softOrbTex,
      size: 0.095,
      sizeAttenuation: true,
      transparent: true,
      opacity: 0.78,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.ambientPoints = new THREE.Points(ambGeo, this.ambientMaterial);
    this.ambientPoints.renderOrder = 0;
    this.group.add(this.ambientPoints);

    this.burstPlaneGeo = new THREE.PlaneGeometry(0.11, 0.11);

    // 2. Sleek floor-level circular harmonic spectrum ticks tucked beneath the character ring
    this.equalizerMaterial = new THREE.MeshBasicMaterial({
      color: theme.particleHex,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });

    const barCount = 28;
    const barGeo = new THREE.PlaneGeometry(0.018, 0.09);
    barGeo.translate(0, 0.045, 0);
    for (let i = 0; i < barCount; i++) {
      const angle = (i / barCount) * Math.PI * 2;
      const bar = new THREE.Mesh(barGeo, this.equalizerMaterial);
      bar.position.set(Math.cos(angle) * 0.54, 0.015, Math.sin(angle) * 0.54);
      bar.rotation.y = -angle + Math.PI / 2;
      bar.scale.y = 0.25;
      bar.renderOrder = -1;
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

  /** Form-specific soft glowing particle burst (sparkles, petals, halo rings — zero untextured squares) */
  public triggerFormTransitionBurst(formId: FormId) {
    this.setFormTheme(formId);
    const form = SELENA_FORMS[formId];
    const theme = form.theme;
    const style = form.particleStyle;

    const count = 28;
    for (let i = 0; i < count; i++) {
      const tex =
        style === 'petals' || style === 'ocean'
          ? this.petalTex
          : style === 'crimson_wave'
            ? i % 2 === 0
              ? this.ringTex
              : this.sparkleTex
            : style === 'beast_ember'
              ? i % 3 === 0
                ? this.ringTex
                : this.softOrbTex
              : i % 3 === 0
                ? this.softOrbTex
                : this.sparkleTex;

      const mat = new THREE.MeshBasicMaterial({
        map: tex,
        color: i % 3 === 0 ? theme.secondaryParticleHex : theme.particleHex,
        transparent: true,
        opacity: 0.9,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });

      const mesh = new THREE.Mesh(this.burstPlaneGeo, mat);
      const angle = (i / count) * Math.PI * 2 + Math.random() * 0.25;
      const radius = 0.34 + Math.random() * 0.42;
      mesh.position.set(
        Math.cos(angle) * radius,
        0.18 + Math.random() * 1.48,
        Math.sin(angle) * radius - 0.1,
      );
      const scale = 0.55 + Math.random() * 0.7;
      mesh.scale.setScalar(scale);
      mesh.renderOrder = 3;

      const spiralSpeed =
        style === 'crimson_wave' || style === 'dragon_crimson' || style === 'beast_ember' || formId === 'tempest'
          ? 3.8
          : style === 'dragon_cyan' || style === 'ocean'
            ? 2.8
            : 2.1;

      this.group.add(mesh);
      this.burstParticles.push({
        mesh,
        velocity: new THREE.Vector3(
          Math.cos(angle) * (0.3 + Math.random() * 0.4),
          0.35 + Math.random() * 0.65,
          Math.sin(angle) * (0.3 + Math.random() * 0.4),
        ),
        rotSpeed: new THREE.Vector3(
          (Math.random() - 0.5) * 3,
          (Math.random() - 0.5) * 3,
          (Math.random() - 0.5) * 4,
        ),
        life: 0,
        maxLife: 0.95 + Math.random() * 0.65,
        orbitAngle: angle,
        orbitRadius: radius,
        spiralSpeed,
      });
    }
  }

  /** Soft localized sparkle burst when patting head or tapping instrument/weapon */
  public triggerInteractionSpark(yHeight = 1.55) {
    const theme = SELENA_FORMS[this.currentFormId].theme;
    for (let i = 0; i < 10; i++) {
      const mat = new THREE.MeshBasicMaterial({
        map: i % 2 === 0 ? this.sparkleTex : this.softOrbTex,
        color: i % 2 === 0 ? theme.particleHex : theme.secondaryParticleHex,
        transparent: true,
        opacity: 0.88,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(this.burstPlaneGeo, mat);
      const a = Math.random() * Math.PI * 2;
      mesh.position.set(Math.cos(a) * 0.24, yHeight, Math.sin(a) * 0.16);
      mesh.scale.setScalar(0.55);
      mesh.renderOrder = 3;
      this.group.add(mesh);
      this.burstParticles.push({
        mesh,
        velocity: new THREE.Vector3(Math.cos(a) * 0.42, 0.5 + Math.random() * 0.4, Math.sin(a) * 0.28),
        rotSpeed: new THREE.Vector3(0, 0, (Math.random() - 0.5) * 4),
        life: 0,
        maxLife: 0.72 + Math.random() * 0.35,
        orbitAngle: a,
        orbitRadius: 0.24,
        spiralSpeed: 1.4,
      });
    }
  }

  public update(dt: number, elapsed: number, spectrumBins: Uint8Array, musicEnergy: number, ecoMode: boolean) {
    // 1. Ambient soft orbs gently rising and orbiting
    this.ambientPoints.visible = !ecoMode;
    if (!ecoMode) {
      const posAttr = this.ambientPoints.geometry.getAttribute('position') as THREE.BufferAttribute;
      const arr = posAttr.array as Float32Array;
      const speedMult = 1 + musicEnergy * 1.8;
      for (let i = 0; i < this.ambientSpeeds.length; i++) {
        arr[i * 3 + 1] += this.ambientSpeeds[i] * dt * speedMult;
        const x = arr[i * 3];
        const z = arr[i * 3 + 2] + 0.12;
        const angle = Math.atan2(z, x) + dt * 0.3 * speedMult;
        const radius = Math.hypot(x, z);
        arr[i * 3] = Math.cos(angle) * radius;
        arr[i * 3 + 2] = Math.sin(angle) * radius - 0.12;
        if (arr[i * 3 + 1] > 2.15) {
          arr[i * 3 + 1] = 0.08;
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
      p.orbitRadius += dt * 0.42;
      p.mesh.position.x = Math.cos(p.orbitAngle) * p.orbitRadius;
      p.mesh.position.z = Math.sin(p.orbitAngle) * p.orbitRadius - 0.08;
      p.mesh.position.y += p.velocity.y * dt * (1 - progress * 0.4);
      p.mesh.rotation.z += p.rotSpeed.z * dt;
      const mat = p.mesh.material as THREE.MeshBasicMaterial;
      mat.opacity = Math.max(0, (1 - progress) * 0.9);
    }

    // 3. Sleek base-ring music visualizer ticks
    const targetOpacity = musicEnergy > 0.03 ? Math.min(0.68, 0.22 + musicEnergy * 0.55) : 0;
    this.equalizerMaterial.opacity = THREE.MathUtils.lerp(this.equalizerMaterial.opacity, targetOpacity, 0.15);
    this.equalizerGroup.visible = this.equalizerMaterial.opacity > 0.02;
    if (this.equalizerGroup.visible) {
      this.equalizerGroup.rotation.y = elapsed * 0.35;
      const len = this.equalizerBars.length;
      for (let i = 0; i < len; i++) {
        const binIdx = Math.floor((i / len) * Math.min(32, spectrumBins.length));
        const val = (spectrumBins[binIdx] ?? 0) / 255;
        const targetScale = Math.max(0.2, 0.25 + val * 1.35);
        this.equalizerBars[i].scale.y = THREE.MathUtils.lerp(this.equalizerBars[i].scale.y, targetScale, 0.3);
      }
    }
  }

  public dispose() {
    this.ambientPoints.geometry.dispose();
    this.ambientMaterial.dispose();
    this.softOrbTex.dispose();
    this.sparkleTex.dispose();
    this.petalTex.dispose();
    this.ringTex.dispose();
    this.burstPlaneGeo.dispose();
    this.burstParticles.forEach((p) => (p.mesh.material as THREE.Material).dispose());
    this.equalizerBars.forEach((b) => b.geometry.dispose());
    this.equalizerMaterial.dispose();
  }
}
