import * as THREE from 'three';
import { MMDLoader } from 'three/examples/jsm/loaders/MMDLoader.js';
import { MMDAnimationHelper } from 'three/examples/jsm/animation/MMDAnimationHelper.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { TGALoader } from 'three/examples/jsm/loaders/TGALoader.js';
import { VRM, VRMLoaderPlugin, VRMUtils } from '@pixiv/three-vrm';
import { ActionState, CoatingAsset, FormId } from '../core/types';
import {
  createSpriteSelena,
  SpriteSelenaRig,
  updateSpriteSelena,
} from './SpriteSelena';

export interface LoadedAvatarHandle {
  kind: 'sprite2d' | 'procedural' | 'pmx' | 'vrm' | 'glb';
  root: THREE.Group;
  modelRoot: THREE.Object3D;
  /** Optional PMX SkinnedMesh for VMD playback */
  pmxMesh?: THREE.SkinnedMesh;
  mmdHelper?: MMDAnimationHelper;
  mmdLoader?: MMDLoader;
  vrm?: VRM;
  gltfMixer?: THREE.AnimationMixer;
  spriteRig?: SpriteSelenaRig;
  pmxHeadBone?: THREE.Bone;
  pmxBlinkMorphIndex?: number;
  pmxHappyMorphIndex?: number;
  baseHeight: number;
  applyVmd?: (vmdUrl: string, physicsEnabled: boolean) => Promise<void>;
  clearVmd?: () => void;
  update: (params: {
    dt: number;
    elapsed: number;
    formId: FormId;
    action: ActionState;
    musicEnergy: number;
    lookTarget: { x: number; y: number };
    blinkPhase: number;
    physicsEnabled: boolean;
    walkFacing?: -1 | 0 | 1;
  }) => void;
  dispose: () => void;
}

let ammoReadyPromise: Promise<boolean> | null = null;

/** Lazily load Three.js bundled ammo.wasm.js onto window.Ammo for PMX hair/skirt physics */
export function ensureAmmoLoaded(): Promise<boolean> {
  if (typeof window === 'undefined') return Promise.resolve(false);
  const w = window as unknown as { Ammo?: unknown };
  if (w.Ammo && typeof w.Ammo === 'object') return Promise.resolve(true);
  if (ammoReadyPromise) return ammoReadyPromise;

  ammoReadyPromise = new Promise((resolve) => {
    const script = document.createElement('script');
    script.src = './libs/ammo.wasm.js';
    script.async = true;
    script.onload = async () => {
      try {
        const ammoFactory = (window as unknown as { Ammo?: () => Promise<unknown> }).Ammo;
        if (typeof ammoFactory === 'function') {
          const instance = await ammoFactory();
          (window as unknown as { Ammo: unknown }).Ammo = instance;
          resolve(true);
          return;
        }
        resolve(Boolean(ammoFactory));
      } catch {
        resolve(false);
      }
    };
    script.onerror = () => resolve(false);
    document.head.appendChild(script);
  });

  return ammoReadyPromise;
}

function normalizeAndGroundModel(model: THREE.Object3D, targetHeight = 1.78, customScale = 1, yOffset = 0): number {
  model.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(model);
  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  box.getSize(size);
  box.getCenter(center);

  if (size.y > 0.001) {
    const scale = (targetHeight / size.y) * customScale;
    model.scale.multiplyScalar(scale);
    model.updateMatrixWorld(true);

    const box2 = new THREE.Box3().setFromObject(model);
    const center2 = new THREE.Vector3();
    box2.getCenter(center2);
    model.position.x -= center2.x;
    model.position.z -= center2.z;
    model.position.y -= box2.min.y;
    model.position.y += yOffset;
    return targetHeight * customScale;
  }
  return targetHeight;
}

function createResilientLoadingManager(resourceMap?: Record<string, string>): THREE.LoadingManager {
  const manager = new THREE.LoadingManager();
  manager.addHandler(/\.tga$/i, new TGALoader(manager));

  if (resourceMap && Object.keys(resourceMap).length > 0) {
    manager.setURLModifier((url) => {
      if (url.startsWith('blob:') || url.startsWith('data:')) return url;
      let decoded = url;
      try {
        decoded = decodeURIComponent(url);
      } catch {
        // Keep raw
      }
      const cleaned = decoded.replace(/\\/g, '/').replace(/^\.\//, '');
      if (resourceMap[cleaned]) return resourceMap[cleaned];
      if (resourceMap[cleaned.toLowerCase()]) return resourceMap[cleaned.toLowerCase()];

      const segments = cleaned.split('/');
      for (let i = 0; i < segments.length; i++) {
        const sub = segments.slice(i).join('/');
        if (resourceMap[sub]) return resourceMap[sub];
        if (resourceMap[sub.toLowerCase()]) return resourceMap[sub.toLowerCase()];
      }
      return url;
    });
  } else {
    manager.setURLModifier((url) => url.replace(/\\/g, '/'));
  }

  return manager;
}

export async function loadAvatarHandle(
  formId: FormId,
  coating: CoatingAsset | null,
  physicsEnabled: boolean,
): Promise<LoadedAvatarHandle> {
  if (!coating || coating.format === 'sprite2d' || coating.format === 'procedural' || coating.id === 'builtin') {
    const customUrl = coating && coating.id !== 'builtin' && coating.format === 'sprite2d' ? coating.modelUrl : undefined;
    return createSpriteHandle(formId, customUrl);
  }

  if (coating.format === 'pmx') {
    return loadPmxHandle(coating, physicsEnabled);
  }
  if (coating.format === 'vrm') {
    return loadVrmHandle(coating);
  }
  return loadGlbHandle(coating);
}

async function createSpriteHandle(formId: FormId, customImageUrl?: string): Promise<LoadedAvatarHandle> {
  const rig = await createSpriteSelena(formId, customImageUrl);
  const root = new THREE.Group();
  root.add(rig.root);

  return {
    kind: 'sprite2d',
    root,
    modelRoot: rig.root,
    spriteRig: rig,
    baseHeight: rig.baseHeight,
    update: ({ elapsed, formId: activeForm, action, musicEnergy, lookTarget, walkFacing }) => {
      updateSpriteSelena(rig, activeForm, action, elapsed, musicEnergy, lookTarget, walkFacing ?? 0);
    },
    dispose: () => {
      rig.dispose();
    },
  };
}

async function loadPmxHandle(coating: CoatingAsset, physicsEnabled: boolean): Promise<LoadedAvatarHandle> {
  const manager = createResilientLoadingManager(coating.resourceMap);
  const loader = new MMDLoader(manager);

  const mesh = await new Promise<THREE.SkinnedMesh>((resolve, reject) => {
    loader.load(
      coating.modelUrl,
      (loaded) => resolve(loaded),
      undefined,
      (err) => reject(err instanceof Error ? err : new Error('PMX 模型加载失败，请确认压缩包包含完整贴图与有效 .pmx 文件')),
    );
  });

  // Improve cel-shaded readability & double-sided clothing materials on official PGR PMX models
  const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
  materials.forEach((mat) => {
    mat.side = THREE.DoubleSide;
    if ('shininess' in mat) {
      (mat as THREE.MeshPhongMaterial).shininess = 18;
    }
    mat.needsUpdate = true;
  });

  const root = new THREE.Group();
  const baseHeight = normalizeAndGroundModel(mesh, 1.82, coating.scale ?? 1, coating.yOffset ?? 0);
  root.add(mesh);

  // Locate head bone and blink/happy morphs for living desktop pet feedback
  let pmxHeadBone: THREE.Bone | undefined;
  mesh.skeleton?.bones.forEach((b) => {
    const n = b.name.toLowerCase();
    if (!pmxHeadBone && (b.name === '頭' || b.name === '头' || n === 'head' || n.includes('head'))) {
      pmxHeadBone = b;
    }
  });

  const dict = mesh.morphTargetDictionary ?? {};
  const findMorph = (names: string[]): number | undefined => {
    for (const candidate of names) {
      if (dict[candidate] !== undefined) return dict[candidate];
    }
    const lowerEntries = Object.entries(dict);
    for (const [k, idx] of lowerEntries) {
      const kl = k.toLowerCase();
      if (names.some((c) => kl.includes(c.toLowerCase()))) return idx;
    }
    return undefined;
  };
  const pmxBlinkMorphIndex = findMorph(['まばたき', '眨眼', 'blink']);
  const pmxHappyMorphIndex = findMorph(['笑い', 'にこり', '微笑', '笑', 'smile', 'happy']);

  let mmdHelper: MMDAnimationHelper | undefined;
  let hasActiveVmd = false;
  let physicsActive = false;

  const setupHelperWithPhysics = async (enablePhysics: boolean, animation?: THREE.AnimationClip) => {
    if (mmdHelper) {
      try {
        mmdHelper.remove(mesh);
      } catch {
        // Ignore cleanup errors
      }
    }
    const canPhysics = enablePhysics ? await ensureAmmoLoaded() : false;
    physicsActive = canPhysics;
    mmdHelper = new MMDAnimationHelper({ afterglow: 2.0 });
    mmdHelper.add(mesh, {
      animation,
      physics: canPhysics,
    });
  };

  if (physicsEnabled) {
    await setupHelperWithPhysics(true);
  }

  const applyVmd = async (vmdUrl: string, usePhysics: boolean) => {
    const clip = await new Promise<THREE.AnimationClip>((resolve, reject) => {
      loader.loadAnimation(
        vmdUrl,
        mesh,
        (anim) => resolve(anim as THREE.AnimationClip),
        undefined,
        (err) => reject(err instanceof Error ? err : new Error('VMD 动作文件解析失败')),
      );
    });
    await setupHelperWithPhysics(usePhysics, clip);
    hasActiveVmd = true;
  };

  const clearVmd = () => {
    hasActiveVmd = false;
    if (mmdHelper) {
      try {
        mmdHelper.remove(mesh);
      } catch {
        // Ignore
      }
      mmdHelper = undefined;
    }
  };

  const baseHeadRot = pmxHeadBone ? pmxHeadBone.rotation.clone() : new THREE.Euler();

  return {
    kind: 'pmx',
    root,
    modelRoot: mesh,
    pmxMesh: mesh,
    mmdHelper,
    mmdLoader: loader,
    pmxHeadBone,
    pmxBlinkMorphIndex,
    pmxHappyMorphIndex,
    baseHeight,
    applyVmd,
    clearVmd,
    update: ({ dt, elapsed, action, musicEnergy, lookTarget, blinkPhase, physicsEnabled: wantPhysics }) => {
      if (mmdHelper) {
        try {
          mmdHelper.enable('physics', wantPhysics && physicsActive);
          mmdHelper.update(Math.min(dt, 0.05));
        } catch {
          // Safeguard against malformed physics rigs
        }
      }

      if (!hasActiveVmd) {
        // Gentle living desktop pet idle / perform / walk sway
        const breath = Math.sin(elapsed * 2.1);
        const energyBoost = musicEnergy * 0.06;
        if (action === 'walk') {
          root.position.y = Math.abs(Math.sin(elapsed * 7.2)) * 0.055;
          root.rotation.z = Math.sin(elapsed * 7.2) * 0.03;
        } else if (action === 'pat') {
          root.position.y = Math.max(0, Math.sin(elapsed * 8.5)) * 0.04;
          root.rotation.z = Math.sin(elapsed * 6.5) * 0.04;
        } else if (action === 'drag') {
          root.position.y = 0.08;
          root.rotation.z = Math.sin(elapsed * 7) * 0.11;
        } else {
          root.position.y = breath * 0.014 + energyBoost;
          root.rotation.z = Math.sin(elapsed * (1.2 + musicEnergy * 3)) * (0.015 + musicEnergy * 0.05);
        }

        if (pmxHeadBone) {
          const targetY = baseHeadRot.y + THREE.MathUtils.clamp(lookTarget.x * 0.35, -0.4, 0.4);
          const targetX = baseHeadRot.x + THREE.MathUtils.clamp(-lookTarget.y * 0.22, -0.25, 0.25);
          pmxHeadBone.rotation.y = THREE.MathUtils.lerp(pmxHeadBone.rotation.y, targetY, 0.12);
          pmxHeadBone.rotation.x = THREE.MathUtils.lerp(pmxHeadBone.rotation.x, targetX, 0.12);
        }

        if (mesh.morphTargetInfluences) {
          if (pmxHappyMorphIndex !== undefined) {
            const targetHappy = action === 'pat' || action === 'greet' ? 0.9 : 0;
            mesh.morphTargetInfluences[pmxHappyMorphIndex] = THREE.MathUtils.lerp(
              mesh.morphTargetInfluences[pmxHappyMorphIndex],
              targetHappy,
              0.2,
            );
          }
          if (pmxBlinkMorphIndex !== undefined) {
            const targetBlink = action === 'pat' ? 0 : blinkPhase > 0.96 ? 1 : 0;
            mesh.morphTargetInfluences[pmxBlinkMorphIndex] = THREE.MathUtils.lerp(
              mesh.morphTargetInfluences[pmxBlinkMorphIndex],
              targetBlink,
              0.45,
            );
          }
        }
      }
    },
    dispose: () => {
      clearVmd();
      mesh.geometry.dispose();
      materials.forEach((m) => m.dispose());
    },
  };
}

async function loadVrmHandle(coating: CoatingAsset): Promise<LoadedAvatarHandle> {
  const manager = createResilientLoadingManager(coating.resourceMap);
  const loader = new GLTFLoader(manager);
  loader.register((parser) => new VRMLoaderPlugin(parser));

  const gltf = await loader.loadAsync(coating.modelUrl);
  const vrm = gltf.userData.vrm as VRM | undefined;
  if (!vrm) {
    throw new Error('VRM 文件解析失败：未包含有效的 VRM 元数据');
  }

  VRMUtils.removeUnnecessaryVertices(gltf.scene);
  VRMUtils.removeUnnecessaryJoints(gltf.scene);
  VRMUtils.rotateVRM0(vrm);

  const root = new THREE.Group();
  const baseHeight = normalizeAndGroundModel(vrm.scene, 1.8, coating.scale ?? 1, coating.yOffset ?? 0);
  root.add(vrm.scene);

  // Relax T-pose arms down naturally for desktop pet posture
  const leftUpperArm = vrm.humanoid?.getNormalizedBoneNode('leftUpperArm');
  const rightUpperArm = vrm.humanoid?.getNormalizedBoneNode('rightUpperArm');
  if (leftUpperArm) leftUpperArm.rotation.z = 1.18;
  if (rightUpperArm) rightUpperArm.rotation.z = -1.18;

  const headNode = vrm.humanoid?.getNormalizedBoneNode('head');

  return {
    kind: 'vrm',
    root,
    modelRoot: vrm.scene,
    vrm,
    baseHeight,
    update: ({ dt, elapsed, action, musicEnergy, lookTarget, blinkPhase }) => {
      const breath = Math.sin(elapsed * 2.1);
      if (action === 'walk') {
        root.position.y = Math.abs(Math.sin(elapsed * 7.2)) * 0.05;
        root.rotation.z = Math.sin(elapsed * 7.2) * 0.03;
      } else if (action === 'pat') {
        root.position.y = Math.max(0, Math.sin(elapsed * 8.5)) * 0.04;
      } else if (action === 'drag') {
        root.position.y = 0.08;
        root.rotation.z = Math.sin(elapsed * 7) * 0.11;
      } else {
        root.position.y = breath * 0.016 + musicEnergy * 0.05;
        root.rotation.z = Math.sin(elapsed * (1.2 + musicEnergy * 3)) * (0.015 + musicEnergy * 0.05);
      }

      if (leftUpperArm && rightUpperArm) {
        const sway = (action === 'perform' || musicEnergy > 0.05 ? 0.25 : 0.04) * Math.sin(elapsed * 3.2);
        leftUpperArm.rotation.z = 1.18 + sway;
        rightUpperArm.rotation.z = -1.18 - sway;
      }

      if (headNode) {
        headNode.rotation.y = THREE.MathUtils.lerp(
          headNode.rotation.y,
          THREE.MathUtils.clamp(lookTarget.x * 0.4, -0.45, 0.45),
          0.12,
        );
        headNode.rotation.x = THREE.MathUtils.lerp(
          headNode.rotation.x,
          THREE.MathUtils.clamp(-lookTarget.y * 0.24, -0.25, 0.25),
          0.12,
        );
      }

      if (vrm.expressionManager) {
        vrm.expressionManager.setValue('happy', action === 'pat' || action === 'greet' ? 0.9 : 0);
        vrm.expressionManager.setValue('blink', action === 'pat' ? 0 : blinkPhase > 0.96 ? 1 : 0);
      }
      vrm.update(Math.min(dt, 0.05));
    },
    dispose: () => {
      VRMUtils.deepDispose(vrm.scene);
    },
  };
}

async function loadGlbHandle(coating: CoatingAsset): Promise<LoadedAvatarHandle> {
  const manager = createResilientLoadingManager(coating.resourceMap);
  const loader = new GLTFLoader(manager);
  const gltf = await loader.loadAsync(coating.modelUrl);

  const root = new THREE.Group();
  const baseHeight = normalizeAndGroundModel(gltf.scene, 1.8, coating.scale ?? 1, coating.yOffset ?? 0);
  root.add(gltf.scene);

  let mixer: THREE.AnimationMixer | undefined;
  if (gltf.animations && gltf.animations.length > 0) {
    mixer = new THREE.AnimationMixer(gltf.scene);
    mixer.clipAction(gltf.animations[0]).play();
  }

  return {
    kind: 'glb',
    root,
    modelRoot: gltf.scene,
    gltfMixer: mixer,
    baseHeight,
    update: ({ dt, elapsed, action, musicEnergy }) => {
      mixer?.update(Math.min(dt, 0.05));
      if (action === 'walk') {
        root.position.y = Math.abs(Math.sin(elapsed * 7.2)) * 0.05;
      } else if (action === 'drag') {
        root.rotation.z = Math.sin(elapsed * 7) * 0.1;
      } else {
        root.position.y = Math.sin(elapsed * 2.1) * 0.018 + musicEnergy * 0.05;
        root.rotation.z = THREE.MathUtils.lerp(root.rotation.z, Math.sin(elapsed * 1.4) * (0.015 + musicEnergy * 0.04), 0.1);
      }
    },
    dispose: () => {
      gltf.scene.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.geometry.dispose();
          const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
          mats.forEach((m) => m.dispose());
        }
      });
    },
  };
}
