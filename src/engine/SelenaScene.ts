import * as THREE from 'three';
import { audioEngine } from '../core/audioEngine';
import { SELENA_FORMS } from '../core/forms';
import { ActionState, CoatingAsset, FormId, HitZone, PerformanceTier } from '../core/types';
import { loadAvatarHandle, LoadedAvatarHandle } from './ModelLoaders';
import { FormParticleSystem } from './ParticleEffects';

export interface SelenaSceneCallbacks {
  onHitZoneClick?: (zone: HitZone) => void;
  onDoubleClickModel?: () => void;
  onPointerOverModelChange?: (isOverModel: boolean) => void;
  onScaleChange?: (newScale: number) => void;
  onModelStatusChange?: (status: { loading: boolean; error: string | null; label: string }) => void;
  onPmxLoadedChange?: (loaded: boolean) => void;
  onFallbackTo2D?: (errorMsg: string) => void;
}

export interface SelenaSceneSyncOptions {
  action?: ActionState;
  walkFacing?: -1 | 0 | 1;
  asleep?: boolean;
  modelScale?: number;
  performanceTier?: PerformanceTier;
  physicsEnabled?: boolean;
}

export class SelenaSceneController {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private avatarAnchor = new THREE.Group();
  private particles: FormParticleSystem;

  // Dynamic Opera Stage Three-Point Lighting
  private keyLight: THREE.DirectionalLight;
  private rimLight: THREE.DirectionalLight;
  private fillLight: THREE.HemisphereLight;

  private avatar: LoadedAvatarHandle | null = null;
  private formId: FormId;
  private actionState: ActionState = 'idle';
  private actionRevertTimer: number | null = null;

  private performanceTier: PerformanceTier = 'balanced';
  private physicsEnabled = true;
  private asleep = false;
  private modelScale = 1.0;

  // Interactive camera / model orbit & drag
  private modelYaw = 0;
  private targetYaw = 0;
  private cameraPitch = 0.06;
  private targetPitch = 0.06;
  private lookTarget = { x: 0, y: 0 };
  private walkFacing: -1 | 0 | 1 = 0;

  // Transition arrival animation
  private transitionProgress = 1;

  // Pointer & Raycasting
  private raycaster = new THREE.Raycaster();
  private pointerNDC = new THREE.Vector2();
  private isOverModel = false;
  private pointerDownPos = { x: 0, y: 0 };
  private lastScreenPos = { x: 0, y: 0 };
  private pointerMoved = false;
  private dragMode: 'none' | 'moveWindow' | 'orbit' = 'none';
  private lastClickTime = 0;

  // Animation loop & FPS throttling
  private rafId: number | null = null;
  private lastFrameTime = performance.now();
  private elapsed = 0;
  private resizeObserver: ResizeObserver;
  private callbacks: SelenaSceneCallbacks;
  private loadNonce = 0;
  private disposed = false;

  // Bound event listeners
  private boundPointerMove: (e: PointerEvent) => void;
  private boundPointerDown: (e: PointerEvent) => void;
  private boundPointerUp: (e: PointerEvent) => void;
  private boundWheel: (e: WheelEvent) => void;
  private boundContextMenu: (e: MouseEvent) => void;

  constructor(container: HTMLElement, initialForm: FormId, callbacks: SelenaSceneCallbacks = {}) {
    this.container = container;
    this.formId = initialForm;
    this.callbacks = callbacks;

    this.scene = new THREE.Scene();

    const width = Math.max(1, container.clientWidth);
    const height = Math.max(1, container.clientHeight);
    this.camera = new THREE.PerspectiveCamera(34, width / height, 0.1, 40);
    this.camera.position.set(0, 1.15, 3.85);
    this.camera.lookAt(0, 0.96, 0);

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      powerPreference: 'default',
      preserveDrawingBuffer: false,
    });
    this.renderer.setClearColor(0x000000, 0);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(width, height);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.04;
    container.appendChild(this.renderer.domElement);

    // Three-point anime cel stage lighting (exclusively for 3D PMX/VRM/GLB models)
    const theme = SELENA_FORMS[initialForm].theme;
    this.fillLight = new THREE.HemisphereLight(0xf6f3ff, 0x261e3d, 1.18);
    this.scene.add(this.fillLight);

    this.keyLight = new THREE.DirectionalLight(theme.lightHex, 1.65);
    this.keyLight.position.set(2.2, 3.6, 3.2);
    this.scene.add(this.keyLight);

    this.rimLight = new THREE.DirectionalLight(theme.rimHex, 1.35);
    this.rimLight.position.set(-2.4, 2.2, -2.5);
    this.scene.add(this.rimLight);

    this.scene.add(this.avatarAnchor);

    this.particles = new FormParticleSystem(initialForm);
    this.scene.add(this.particles.group);

    this.boundPointerMove = this.onPointerMove.bind(this);
    this.boundPointerDown = this.onPointerDown.bind(this);
    this.boundPointerUp = this.onPointerUp.bind(this);
    this.boundWheel = this.onWheel.bind(this);
    this.boundContextMenu = (e: MouseEvent) => e.preventDefault();

    const dom = this.renderer.domElement;
    dom.addEventListener('pointermove', this.boundPointerMove);
    dom.addEventListener('pointerdown', this.boundPointerDown);
    window.addEventListener('pointerup', this.boundPointerUp);
    dom.addEventListener('wheel', this.boundWheel, { passive: false });
    dom.addEventListener('contextmenu', this.boundContextMenu);

    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(container);

    this.startLoop();
  }

  public syncState(opts: SelenaSceneSyncOptions) {
    if (this.disposed) return;
    if (opts.performanceTier !== undefined) {
      this.setPerformanceTier(opts.performanceTier);
    }
    if (opts.physicsEnabled !== undefined) {
      this.setPhysicsEnabled(opts.physicsEnabled);
    }
    if (opts.modelScale !== undefined) {
      this.setModelScale(opts.modelScale);
    }
    if (opts.asleep !== undefined) {
      this.setAsleep(opts.asleep);
    }
    if (opts.action !== undefined) {
      this.setAction(opts.action);
    }
    if (opts.walkFacing !== undefined) {
      this.setWalkDirection(opts.walkFacing);
    }
  }

  private clearCurrentAvatar() {
    if (!this.avatar) return;
    this.avatarAnchor.remove(this.avatar.root);
    this.avatar.dispose();
    this.avatar = null;
  }

  private notifyPmxLoaded() {
    this.callbacks.onPmxLoadedChange?.(this.avatar?.kind === 'pmx');
  }

  public async setAvatar(formId: FormId, coating: CoatingAsset | null, triggerVfx = true) {
    if (this.disposed) return;
    const nonce = ++this.loadNonce;
    this.formId = formId;
    const form = SELENA_FORMS[formId];

    // Update dynamic stage lighting colors
    this.keyLight.color.setHex(form.theme.lightHex);
    this.rimLight.color.setHex(form.theme.rimHex);
    this.particles.setFormTheme(formId);

    this.callbacks.onModelStatusChange?.({
      loading: true,
      error: null,
      label: coating && coating.id !== 'builtin' ? `加载 ${coating.name}...` : `展开 ${form.fullName}...`,
    });

    try {
      const nextHandle = await loadAvatarHandle(formId, coating, this.physicsEnabled);
      if (this.disposed || nonce !== this.loadNonce) {
        nextHandle.dispose();
        return;
      }

      this.clearCurrentAvatar();
      this.avatar = nextHandle;
      this.avatarAnchor.add(nextHandle.root);
      this.notifyPmxLoaded();

      // Reset camera orientation cleanly when loading a new 3D model while preserving active walk facing
      this.targetYaw = this.walkFacing === 0 ? 0 : this.walkFacing > 0 ? 0.52 : -0.52;
      this.targetPitch = 0.06;

      if (triggerVfx) {
        this.transitionProgress = 0;
        this.particles.triggerFormTransitionBurst(formId);
      }

      this.callbacks.onModelStatusChange?.({
        loading: false,
        error: null,
        label: `${form.shortName} · ${coating?.name ?? nextHandle.kind.toUpperCase()} (3D)`,
      });
    } catch (err) {
      if (this.disposed || nonce !== this.loadNonce) return;
      const msg = err instanceof Error ? err.message : '3D 模型加载失败，已自动切回纯 2D 精绘立绘';
      this.clearCurrentAvatar();
      this.notifyPmxLoaded();
      if (this.callbacks.onFallbackTo2D) {
        this.callbacks.onFallbackTo2D(msg);
        return;
      }
      this.callbacks.onModelStatusChange?.({
        loading: false,
        error: msg,
        label: `${form.shortName} · 模型加载失败`,
      });
    }
  }

  public async playVmd(vmdUrl: string): Promise<boolean> {
    const targetAvatar = this.avatar;
    if (this.disposed || !targetAvatar?.applyVmd) return false;
    await targetAvatar.applyVmd(vmdUrl, this.physicsEnabled);
    if (this.disposed || this.avatar !== targetAvatar) return false;
    this.actionState = 'vmd';
    this.particles.triggerInteractionSpark(1.2);
    return true;
  }

  public stopVmd() {
    if (this.disposed) return;
    this.avatar?.clearVmd?.();
    if (this.actionState === 'vmd') {
      this.actionState = 'idle';
    }
  }

  public setAction(action: ActionState, durationMs?: number) {
    if (this.disposed) return;
    if (this.actionRevertTimer !== null) {
      window.clearTimeout(this.actionRevertTimer);
      this.actionRevertTimer = null;
    }
    this.actionState = action;
    if (action === 'pat') {
      this.particles.triggerInteractionSpark(1.62);
    } else if (action === 'perform') {
      this.particles.triggerInteractionSpark(1.1);
    }

    if (durationMs && durationMs > 0) {
      this.actionRevertTimer = window.setTimeout(() => {
        if (!this.disposed && this.actionState === action) {
          this.actionState = 'idle';
        }
        this.actionRevertTimer = null;
      }, durationMs);
    }
  }

  public setWalkDirection(dir: -1 | 0 | 1) {
    if (this.disposed) return;
    this.walkFacing = dir;
    this.targetYaw = dir === 0 ? 0 : dir > 0 ? 0.52 : -0.52;
  }

  public setPerformanceTier(tier: PerformanceTier) {
    if (this.disposed) return;
    this.performanceTier = tier;
    const maxDpr = tier === 'high' ? 2 : tier === 'balanced' ? 1.5 : 1;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxDpr));
  }

  public setPhysicsEnabled(enabled: boolean) {
    if (this.disposed) return;
    this.physicsEnabled = enabled;
  }

  public setModelScale(scale: number) {
    if (this.disposed) return;
    this.modelScale = THREE.MathUtils.clamp(scale, 0.55, 1.65);
  }

  public setAsleep(asleep: boolean) {
    if (this.disposed) return;
    this.asleep = asleep;
  }

  public resetCamera() {
    if (this.disposed) return;
    this.targetYaw = 0;
    this.targetPitch = 0.06;
    this.modelScale = 1.0;
    this.callbacks.onScaleChange?.(1.0);
  }

  public hasPmxLoaded(): boolean {
    return this.avatar?.kind === 'pmx';
  }

  private getEffectiveScale(): number {
    const windowScale = window.selenaAPI?.isElectron
      ? Math.max(1, this.container.clientHeight / 540)
      : 1;
    return this.modelScale / windowScale;
  }

  private getHitInfo(clientX: number, clientY: number): { hit: boolean; zone: HitZone } {
    if (this.disposed || !this.avatar) return { hit: false, zone: 'body' };
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointerNDC.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    this.pointerNDC.y = -((clientY - rect.top) / rect.height) * 2 + 1;

    this.raycaster.setFromCamera(this.pointerNDC, this.camera);

    const hits = this.raycaster.intersectObject(this.avatar.root, true);
    if (hits.length === 0) return { hit: false, zone: 'body' };

    const first = hits[0];
    const explicit = first.object.userData?.hitZone as HitZone | undefined;
    if (explicit) return { hit: true, zone: explicit };

    // Height-based hit zone classification for external PMX/VRM/GLB models
    const h = this.avatar.baseHeight || 1.8;
    const effectiveScale = this.getEffectiveScale();
    const relY = first.point.y / (h * effectiveScale);
    if (relY >= 0.72) return { hit: true, zone: 'head' };
    if (Math.abs(first.point.x) > 0.28 * effectiveScale) return { hit: true, zone: 'instrument' };
    return { hit: true, zone: 'body' };
  }

  private onPointerMove(e: PointerEvent) {
    if (this.disposed) return;
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.lookTarget.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    this.lookTarget.y = -(((e.clientY - rect.top) / rect.height) * 2 - 1);

    if (this.dragMode === 'orbit') {
      const dx = e.clientX - this.pointerDownPos.x;
      const dy = e.clientY - this.pointerDownPos.y;
      if (Math.hypot(dx, dy) > 3) this.pointerMoved = true;
      this.targetYaw += dx * 0.012;
      this.targetPitch = THREE.MathUtils.clamp(this.targetPitch + dy * 0.006, -0.3, 0.45);
      this.pointerDownPos = { x: e.clientX, y: e.clientY };
      return;
    }

    if (this.dragMode === 'moveWindow') {
      const dx = e.clientX - this.pointerDownPos.x;
      const dy = e.clientY - this.pointerDownPos.y;
      if (Math.hypot(dx, dy) > 4) {
        this.pointerMoved = true;
        if (this.actionState !== 'drag') {
          this.setAction('drag');
        }
        if (window.selenaAPI?.isElectron) {
          const sdx = e.screenX - this.lastScreenPos.x;
          const sdy = e.screenY - this.lastScreenPos.y;
          this.lastScreenPos = { x: e.screenX, y: e.screenY };
          if (sdx !== 0 || sdy !== 0) {
            window.selenaAPI.movePetWindowBy(sdx, sdy);
          }
        } else {
          // In web preview mode, left-drag smoothly orbits the 3D model
          this.targetYaw += dx * 0.01;
          this.pointerDownPos = { x: e.clientX, y: e.clientY };
        }
      }
      return;
    }

    const { hit } = this.getHitInfo(e.clientX, e.clientY);
    if (hit !== this.isOverModel) {
      this.isOverModel = hit;
      this.renderer.domElement.style.cursor = hit ? 'grab' : 'default';
      this.callbacks.onPointerOverModelChange?.(hit);
    }
  }

  private onPointerDown(e: PointerEvent) {
    if (this.disposed) return;
    const { hit } = this.getHitInfo(e.clientX, e.clientY);
    if (!hit) return;

    this.pointerDownPos = { x: e.clientX, y: e.clientY };
    this.lastScreenPos = { x: e.screenX, y: e.screenY };
    this.pointerMoved = false;
    if (e.button === 2) {
      this.dragMode = 'orbit';
      this.renderer.domElement.style.cursor = 'ew-resize';
    } else if (e.button === 0) {
      this.dragMode = 'moveWindow';
      this.renderer.domElement.style.cursor = 'grabbing';
    }
  }

  private onPointerUp(e: PointerEvent) {
    if (this.disposed || this.dragMode === 'none') return;
    const prevMode = this.dragMode;
    this.dragMode = 'none';
    this.renderer.domElement.style.cursor = this.isOverModel ? 'grab' : 'default';

    if (this.actionState === 'drag') {
      this.setAction('idle');
    }

    if (!this.pointerMoved && prevMode === 'moveWindow') {
      const now = performance.now();
      if (now - this.lastClickTime < 310) {
        this.lastClickTime = 0;
        this.callbacks.onDoubleClickModel?.();
        return;
      }
      this.lastClickTime = now;
      const { hit, zone } = this.getHitInfo(e.clientX, e.clientY);
      if (hit) {
        this.callbacks.onHitZoneClick?.(zone);
      }
    }
  }

  private onWheel(e: WheelEvent) {
    if (this.disposed || !this.isOverModel) return;
    e.preventDefault();
    const delta = e.deltaY > 0 ? -0.06 : 0.06;
    this.setModelScale(this.modelScale + delta);
    this.callbacks.onScaleChange?.(Number(this.modelScale.toFixed(2)));
  }

  private handleResize() {
    if (this.disposed) return;
    const w = Math.max(1, this.container.clientWidth);
    const h = Math.max(1, this.container.clientHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  private startLoop() {
    const loop = (now: number) => {
      if (this.disposed) return;
      this.rafId = requestAnimationFrame(loop);
      if (this.asleep) return;

      const minInterval =
        this.performanceTier === 'high' ? 0 : this.performanceTier === 'balanced' ? 1000 / 32 : 1000 / 16;
      const rawDtMs = now - this.lastFrameTime;
      if (rawDtMs < minInterval) return;

      const dt = Math.min(0.05, rawDtMs / 1000);
      this.lastFrameTime = now;
      this.elapsed += dt;

      // Smooth orbit & arrival transition spring
      this.modelYaw = THREE.MathUtils.lerp(this.modelYaw, this.targetYaw, 0.14);
      this.cameraPitch = THREE.MathUtils.lerp(this.cameraPitch, this.targetPitch, 0.12);

      let arrivalScale = 1;
      let arrivalSpin = 0;
      if (this.transitionProgress < 1) {
        this.transitionProgress = Math.min(1, this.transitionProgress + dt * 2.1);
        const t = this.transitionProgress;
        const easeOut = 1 - Math.pow(1 - t, 3);
        arrivalScale = 0.82 + 0.18 * easeOut;
        arrivalSpin = (1 - easeOut) * Math.PI * 0.75;
      }

      this.avatarAnchor.scale.setScalar(this.getEffectiveScale() * arrivalScale);
      this.avatarAnchor.rotation.y = this.modelYaw + arrivalSpin;

      const camDist = 4.18;
      this.camera.position.set(
        0,
        1.1 + Math.sin(this.cameraPitch) * 1.1,
        Math.cos(this.cameraPitch) * camDist,
      );
      this.camera.lookAt(0, 1.02, 0);

      const spectrum = audioEngine.getSpectrum();
      const blinkPhase = (this.elapsed % 4.4) / 4.4;

      this.avatar?.update({
        dt,
        elapsed: this.elapsed,
        formId: this.formId,
        action: this.actionState,
        musicEnergy: spectrum.energy,
        lookTarget: this.lookTarget,
        blinkPhase,
        physicsEnabled: this.physicsEnabled && this.performanceTier !== 'eco',
        walkFacing: this.walkFacing,
      });

      this.particles.update(
        dt,
        this.elapsed,
        spectrum.bins,
        spectrum.energy,
        this.performanceTier === 'eco',
      );

      this.renderer.render(this.scene, this.camera);
    };

    this.rafId = requestAnimationFrame(loop);
  }

  public dispose() {
    if (this.disposed) return;
    this.disposed = true;
    this.loadNonce += 1;

    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    if (this.actionRevertTimer !== null) {
      window.clearTimeout(this.actionRevertTimer);
      this.actionRevertTimer = null;
    }
    this.resizeObserver.disconnect();

    const dom = this.renderer.domElement;
    dom.removeEventListener('pointermove', this.boundPointerMove);
    dom.removeEventListener('pointerdown', this.boundPointerDown);
    window.removeEventListener('pointerup', this.boundPointerUp);
    dom.removeEventListener('wheel', this.boundWheel);
    dom.removeEventListener('contextmenu', this.boundContextMenu);

    if (this.isOverModel) {
      this.isOverModel = false;
      this.callbacks.onPointerOverModelChange?.(false);
    }

    this.clearCurrentAvatar();
    this.notifyPmxLoaded();
    this.particles.dispose();
    this.renderer.dispose();
    if (dom.parentElement === this.container) {
      this.container.removeChild(dom);
    }
  }
}
