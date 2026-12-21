import * as THREE from 'three';
import { SELENA_FORMS } from '../core/forms';
import { ActionState, FormId, HitZone } from '../core/types';

export interface EmoteParticle {
  sprite: THREE.Sprite;
  baseX: number;
  baseY: number;
  phase: number;
  speed: number;
  driftX: number;
  kind: 'heart' | 'note';
}

export interface SpriteSelenaRig {
  root: THREE.Group;
  standeeGroup: THREE.Group;
  frontMesh: THREE.Mesh;
  frontMaterial: THREE.ShaderMaterial;
  auraMesh: THREE.Mesh;
  blushGroup: THREE.Group;
  emoteGroup: THREE.Group;
  emotes: EmoteParticle[];
  stageRingGroup: THREE.Group;
  geometry: THREE.PlaneGeometry;
  basePositions: Float32Array;
  aspect: number;
  baseHeight: number;
  baseYOffset: number;
  isFloating: boolean;
  hasHappyExpression: boolean;
  faceAnchor: { u: number; v: number; cheekSpan: number } | null;
  blushOpacity: number;
  happyMix: number;
  isOpaqueAtUV: (u: number, v: number) => boolean;
  classifyUVHitZone: (u: number, v: number) => HitZone;
  dispose: () => void;
}

/** Forms that bundle a pixel-aligned happy/blushing expression sprite (<formId>_happy.webp) */
const FORMS_WITH_HAPPY_SPRITE = new Set<FormId>([
  'tempest',
  'capriccio',
  'pianissimo',
  'opera',
  'melusine_ruler_1',
  'melusine_ruler_2',
  'melusine_ruler_3',
  'draco_beast_1',
  'draco_beast_2',
  'draco_beast_3',
  'draco_alterego',
]);

/** Half-body FGO CharaFigure standing sprites (feathered bottom, lifted slightly to stay centered in stage) */
const HALF_BODY_FORMS = new Set<FormId>([
  'melusine_ruler_1',
  'melusine_ruler_2',
  'melusine_ruler_3',
  'draco_beast_1',
  'draco_beast_2',
  'draco_beast_3',
  'draco_alterego',
  'draco_queen',
]);

const FLOATING_FORMS = new Set<FormId>(['siren', 'draco_queen']);

/** Exact face UV centers & tight eye bands verified visually across all 17 built-in WebP illustrations (v=1 top, v=0 bottom) */
const FORM_FACE_ANCHORS: Record<
  FormId,
  { u: number; v: number; cheekSpan: number; eyeMinV: number; eyeMaxV: number } | null
> = {
  tempest: { u: 0.484, v: 0.858, cheekSpan: 0.04, eyeMinV: 0.869, eyeMaxV: 0.905 },
  capriccio: { u: 0.415, v: 0.876, cheekSpan: 0.036, eyeMinV: 0.876, eyeMaxV: 0.914 },
  pianissimo: { u: 0.635, v: 0.865, cheekSpan: 0.04, eyeMinV: 0.865, eyeMaxV: 0.904 },
  opera: { u: 0.568, v: 0.856, cheekSpan: 0.04, eyeMinV: 0.867, eyeMaxV: 0.908 },
  siren: null,
  melusine_lancer_1: { u: 0.537, v: 0.879, cheekSpan: 0.036, eyeMinV: 0.892, eyeMaxV: 0.928 },
  melusine_lancer_2: { u: 0.55, v: 0.873, cheekSpan: 0.034, eyeMinV: 0.879, eyeMaxV: 0.915 },
  melusine_lancer_3: { u: 0.516, v: 0.648, cheekSpan: 0.026, eyeMinV: 0.658, eyeMaxV: 0.692 },
  melusine_lancer_red: { u: 0.517, v: 0.649, cheekSpan: 0.026, eyeMinV: 0.659, eyeMaxV: 0.693 },
  melusine_ruler_1: { u: 0.49, v: 0.76, cheekSpan: 0.044, eyeMinV: 0.77, eyeMaxV: 0.833 },
  melusine_ruler_2: { u: 0.412, v: 0.618, cheekSpan: 0.038, eyeMinV: 0.635, eyeMaxV: 0.69 },
  melusine_ruler_3: { u: 0.494, v: 0.58, cheekSpan: 0.036, eyeMinV: 0.598, eyeMaxV: 0.652 },
  draco_beast_1: { u: 0.655, v: 0.668, cheekSpan: 0.038, eyeMinV: 0.685, eyeMaxV: 0.741 },
  draco_beast_2: { u: 0.618, v: 0.6, cheekSpan: 0.036, eyeMinV: 0.613, eyeMaxV: 0.665 },
  draco_beast_3: { u: 0.58, v: 0.628, cheekSpan: 0.038, eyeMinV: 0.641, eyeMaxV: 0.684 },
  draco_alterego: { u: 0.652, v: 0.668, cheekSpan: 0.038, eyeMinV: 0.685, eyeMaxV: 0.75 },
  draco_queen: null,
};

function loadImageElement(url: string): Promise<HTMLImageElement> {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    // Avoid CORS taint/errors on local file://, selena-asset://, blob:, data:, or relative bundled paths in Electron .asar
    if (/^https?:\/\//i.test(url)) {
      image.crossOrigin = 'anonymous';
    }
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error(`立绘素材加载失败：${url}`));
    image.src = url;
  });
}

function makeSpriteTexture(img: HTMLImageElement): THREE.Texture {
  const tex = new THREE.Texture(img);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}

function createBlushTexture(): THREE.CanvasTexture {
  const size = 96;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(size * 0.5, size * 0.5, 2, size * 0.5, size * 0.5, size * 0.48);
  grad.addColorStop(0, 'rgba(255, 118, 152, 0.72)');
  grad.addColorStop(0.55, 'rgba(255, 138, 174, 0.34)');
  grad.addColorStop(1, 'rgba(255, 138, 174, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createGlyphTexture(glyph: string, fillColor: string, glowColor: string): THREE.CanvasTexture {
  const size = 96;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, size, size);
  ctx.font = 'bold 54px "Segoe UI Symbol", "Noto Sans CJK SC", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = glowColor;
  ctx.shadowBlur = 16;
  ctx.fillStyle = fillColor;
  ctx.fillText(glyph, size / 2, size / 2 + 2);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function extractAlphaGrid(img: HTMLImageElement): { data: Uint8ClampedArray; width: number; height: number } | null {
  try {
    const maxW = 256;
    const scale = Math.min(1, maxW / Math.max(1, img.naturalWidth || img.width));
    const w = Math.max(1, Math.round((img.naturalWidth || img.width) * scale));
    const h = Math.max(1, Math.round((img.naturalHeight || img.height) * scale));
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return null;
    ctx.drawImage(img, 0, 0, w, h);
    const imgData = ctx.getImageData(0, 0, w, h);
    return { data: imgData.data, width: w, height: h };
  } catch {
    return null;
  }
}

export async function createSpriteSelena(formId: FormId, customImageUrl?: string): Promise<SpriteSelenaRig> {
  const form = SELENA_FORMS[formId];
  const spriteUrl = customImageUrl || `./sprites/${formId}.webp`;
  const shouldLoadHappy = !customImageUrl && FORMS_WITH_HAPPY_SPRITE.has(formId);

  const [img, happyImg] = await Promise.all([
    loadImageElement(spriteUrl),
    shouldLoadHappy ? loadImageElement(`./sprites/${formId}_happy.webp`).catch(() => null) : Promise.resolve(null),
  ]);

  const texture = makeSpriteTexture(img);
  const happyTexture = happyImg ? makeSpriteTexture(happyImg) : null;
  const hasHappyExpression = Boolean(happyTexture);

  const alphaGrid = extractAlphaGrid(img);

  const aspect = (img.naturalWidth || img.width) / Math.max(1, img.naturalHeight || img.height);
  const isHalfBody = !customImageUrl && HALF_BODY_FORMS.has(formId);
  const isFloating = !customImageUrl && FLOATING_FORMS.has(formId);

  // Clamp wide winged/half-body sprites cleanly inside the camera frustum with generous headroom
  const maxPlaneWidth = isHalfBody ? 1.72 : 1.76;
  const maxPlaneHeight = isHalfBody ? 1.72 : 1.94;
  const baseHeight = Math.min(maxPlaneHeight, maxPlaneWidth / Math.max(0.35, aspect));
  const planeWidth = baseHeight * aspect;
  const baseYOffset = isHalfBody
    ? 0.14 + Math.max(0, 1.88 - baseHeight) * 0.34
    : isFloating
      ? 0.08
      : 0.015;

  // Subdivided 16x28 plane enables Live2D-style breathing, head tracking, & breeze wave deformation
  const geometry = new THREE.PlaneGeometry(planeWidth, baseHeight, 16, 28);
  // Shift pivot to bottom edge (y = 0)
  geometry.translate(0, baseHeight * 0.5, 0);
  const basePositions = new Float32Array((geometry.attributes.position as THREE.BufferAttribute).array);

  const faceAnchor = customImageUrl ? null : FORM_FACE_ANCHORS[formId];
  const eyeBand = faceAnchor
    ? new THREE.Vector2(faceAnchor.eyeMinV, faceAnchor.eyeMaxV)
    : new THREE.Vector2(0.86, 0.91);

  // Single-pass dual-texture expression crossfade + tight eye-blink band + alpha-masked sheen
  // Note: depthWrite: false avoids rectangular depth cutouts on soft feathered edges & smoke; colorspace_fragment without ACES keeps crisp anime eye contrast!
  const frontMat = new THREE.ShaderMaterial({
    transparent: true,
    side: THREE.DoubleSide,
    depthWrite: false,
    uniforms: {
      uIdleMap: { value: texture },
      uHappyMap: { value: happyTexture ?? texture },
      uHappyMix: { value: 0 },
      uBlinkMix: { value: 0 },
      uEyeBand: { value: eyeBand },
      uSheenColor: { value: new THREE.Color(form.theme.particleHex) },
      uSheenAmount: { value: 0 },
      uTime: { value: 0 },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform sampler2D uIdleMap;
      uniform sampler2D uHappyMap;
      uniform float uHappyMix;
      uniform float uBlinkMix;
      uniform vec2 uEyeBand;
      uniform vec3 uSheenColor;
      uniform float uSheenAmount;
      uniform float uTime;
      varying vec2 vUv;

      void main() {
        vec4 idleCol = texture2D(uIdleMap, vUv);
        vec4 happyCol = texture2D(uHappyMap, vUv);

        // Smooth narrow eye-band mask for natural blinking without flashing blush or mouth
        float eyeMask = smoothstep(uEyeBand.x - 0.01, uEyeBand.x + 0.006, vUv.y) *
                        (1.0 - smoothstep(uEyeBand.y - 0.006, uEyeBand.y + 0.01, vUv.y));
        float blend = clamp(max(uHappyMix, uBlinkMix * eyeMask), 0.0, 1.0);
        vec4 col = mix(idleCol, happyCol, blend);

        if (col.a < 0.02) discard;

        // Subtle diagonal stage-light sheen masked by alpha so feathered edges never glow like a rectangle
        float sweep = exp(-pow((vUv.x * 0.7 + vUv.y * 0.5 - fract(uTime * 0.24) * 1.6 + 0.25) * 6.0, 2.0));
        col.rgb += uSheenColor * sweep * uSheenAmount * 0.16 * col.a;

        gl_FragColor = col;
        #include <colorspace_fragment>
      }
    `,
  });

  const frontMesh = new THREE.Mesh(geometry, frontMat);
  frontMesh.renderOrder = 2;
  frontMesh.userData.isSpriteStandee = true;

  // Soft tinted rim-aura glow silhouette slightly behind the standee
  const auraMat = new THREE.MeshBasicMaterial({
    map: texture,
    color: form.theme.particleHex,
    transparent: true,
    opacity: 0.2,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const auraMesh = new THREE.Mesh(geometry, auraMat);
  auraMesh.renderOrder = 1;
  auraMesh.position.set(0, 0, -0.045);
  auraMesh.scale.set(1.032, 1.018, 1);

  // Subtle supplementary cheek-blush halo (kept gentler when pixel-aligned happy sprite already has rosy cheeks)
  const blushGroup = new THREE.Group();
  const disposableTextures: THREE.Texture[] = [];

  if (faceAnchor) {
    const blushTex = createBlushTexture();
    disposableTextures.push(blushTex);
    const fx = (faceAnchor.u - 0.5) * planeWidth;
    const fy = faceAnchor.v * baseHeight;
    const span = faceAnchor.cheekSpan * baseHeight;

    for (const side of [-1, 1]) {
      const mat = new THREE.SpriteMaterial({
        map: blushTex,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        depthTest: false,
      });
      const cheek = new THREE.Sprite(mat);
      cheek.position.set(fx + side * span * 0.55, fy, 0.055);
      cheek.scale.set(Math.max(0.052, span * 0.82), Math.max(0.034, span * 0.5), 1);
      cheek.renderOrder = 3;
      blushGroup.add(cheek);
    }
  }

  // Floating character-specific glyphs & rose-gold hearts around head/shoulders during patting & performances
  const emoteGroup = new THREE.Group();
  const emotes: EmoteParticle[] = [];
  const headX = faceAnchor ? (faceAnchor.u - 0.5) * planeWidth : 0;
  const headY = faceAnchor ? faceAnchor.v * baseHeight + 0.14 : baseHeight * 0.86;

  const primaryGlyph = form.emoteGlyph || '♪';
  const secondaryGlyph =
    form.characterId === 'selena' ? '♫' : form.characterId === 'melusine' ? '✧' : '✿';
  const noteTex1 = createGlyphTexture(primaryGlyph, form.theme.accent, form.theme.primary);
  const noteTex2 = createGlyphTexture(secondaryGlyph, '#f8fafc', form.theme.primary);
  const heartTex = createGlyphTexture('♡', '#fda4af', '#fb7185');
  disposableTextures.push(noteTex1, noteTex2, heartTex);

  const emoteSpecs: Array<{
    tex: THREE.Texture;
    kind: 'heart' | 'note';
    dx: number;
    dy: number;
    phase: number;
    speed: number;
  }> = [
    { tex: heartTex, kind: 'heart', dx: -0.18, dy: 0.02, phase: 0.0, speed: 1.25 },
    { tex: heartTex, kind: 'heart', dx: 0.2, dy: 0.06, phase: 2.1, speed: 1.1 },
    { tex: noteTex1, kind: 'note', dx: -0.26, dy: -0.05, phase: 0.8, speed: 1.05 },
    { tex: noteTex2, kind: 'note', dx: 0.27, dy: -0.02, phase: 3.4, speed: 1.18 },
    { tex: noteTex1, kind: 'note', dx: 0.03, dy: 0.12, phase: 4.9, speed: 0.95 },
  ];

  for (const spec of emoteSpecs) {
    const mat = new THREE.SpriteMaterial({
      map: spec.tex,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const sprite = new THREE.Sprite(mat);
    sprite.position.set(headX + spec.dx, headY + spec.dy, 0.08);
    sprite.scale.set(0.11, 0.11, 1);
    sprite.renderOrder = 4;
    emoteGroup.add(sprite);
    emotes.push({
      sprite,
      baseX: headX + spec.dx,
      baseY: headY + spec.dy,
      phase: spec.phase,
      speed: spec.speed,
      driftX: spec.dx >= 0 ? 0.06 : -0.06,
      kind: spec.kind,
    });
  }

  const standeeGroup = new THREE.Group();
  standeeGroup.position.y = baseYOffset;
  standeeGroup.add(auraMesh, frontMesh, blushGroup, emoteGroup);

  // Elegant glowing 3D stage ring beneath the character
  const stageRingGroup = new THREE.Group();
  stageRingGroup.position.set(0, isHalfBody ? Math.max(0.06, baseYOffset - 0.04) : 0.02, 0);

  const outerRing = new THREE.Mesh(
    new THREE.RingGeometry(0.46, 0.5, 48),
    new THREE.MeshBasicMaterial({
      color: form.theme.particleHex,
      transparent: true,
      opacity: 0.45,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  outerRing.rotation.x = -Math.PI / 2;
  outerRing.renderOrder = -1;
  stageRingGroup.add(outerRing);

  const innerRing = new THREE.Mesh(
    new THREE.RingGeometry(0.32, 0.34, 36),
    new THREE.MeshBasicMaterial({
      color: form.theme.secondaryParticleHex,
      transparent: true,
      opacity: 0.32,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  innerRing.rotation.x = -Math.PI / 2;
  innerRing.position.y = 0.004;
  innerRing.renderOrder = -1;
  stageRingGroup.add(innerRing);

  const root = new THREE.Group();
  root.name = `sprite-selena-${formId}`;
  root.add(stageRingGroup, standeeGroup);

  const isOpaqueAtUV = (u: number, v: number): boolean => {
    if (!alphaGrid) return true;
    const px = Math.min(alphaGrid.width - 1, Math.max(0, Math.floor(u * alphaGrid.width)));
    const py = Math.min(alphaGrid.height - 1, Math.max(0, Math.floor((1 - v) * alphaGrid.height)));
    const alpha = alphaGrid.data[(py * alphaGrid.width + px) * 4 + 3];
    return alpha > 24;
  };

  const classifyUVHitZone = (u: number, v: number): HitZone => {
    // Use measured faceAnchor so winged/horned forms (head at v ~ 0.63..0.68) register head pats accurately
    if (faceAnchor) {
      const dx = (u - faceAnchor.u) * Math.min(1.35, aspect);
      const dy = v - faceAnchor.v;
      if (Math.hypot(dx, dy) < 0.165) return 'head';
      if (faceAnchor.v > 0.78 && v >= 0.75) return 'head';
    } else if (v >= 0.68) {
      return 'head';
    }

    // Instrument / weapon / wing zones per form
    if (formId === 'pianissimo' && u < 0.38) return 'instrument';
    if (formId === 'tempest' && (u < 0.3 || u > 0.72)) return 'instrument';
    if (formId === 'capriccio' && u > 0.48 && v > 0.46 && v < 0.8) return 'instrument';
    if (formId === 'opera' && u > 0.56 && v > 0.52 && v < 0.78) return 'instrument';
    if (formId === 'siren' && u > 0.68) return 'instrument';
    if (form.characterId === 'melusine' && (u < 0.32 || u > 0.7)) return 'instrument';
    if (form.characterId === 'draco' && (u < 0.36 || u > 0.78)) return 'instrument';
    return 'body';
  };

  const dispose = () => {
    texture.dispose();
    happyTexture?.dispose();
    disposableTextures.forEach((t) => t.dispose());
    geometry.dispose();
    frontMat.dispose();
    auraMat.dispose();
    blushGroup.traverse((obj) => {
      if (obj instanceof THREE.Sprite) obj.material.dispose();
    });
    emoteGroup.traverse((obj) => {
      if (obj instanceof THREE.Sprite) obj.material.dispose();
    });
    stageRingGroup.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.geometry.dispose();
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        mats.forEach((m) => m.dispose());
      }
    });
  };

  return {
    root,
    standeeGroup,
    frontMesh,
    frontMaterial: frontMat,
    auraMesh,
    blushGroup,
    emoteGroup,
    emotes,
    stageRingGroup,
    geometry,
    basePositions,
    aspect,
    baseHeight,
    baseYOffset,
    isFloating,
    hasHappyExpression,
    faceAnchor,
    blushOpacity: 0,
    happyMix: 0,
    isOpaqueAtUV,
    classifyUVHitZone,
    dispose,
  };
}

/** Smooth Live2D-inspired 2.5D breathing, head tracking, hair/dress breeze wave, cheek blush, and emotes */
export function updateSpriteSelena(
  rig: SpriteSelenaRig,
  _formId: FormId,
  action: ActionState,
  elapsed: number,
  musicEnergy: number,
  lookTarget: { x: number; y: number },
  walkFacing: -1 | 0 | 1,
) {
  const posAttr = rig.geometry.attributes.position as THREE.BufferAttribute;
  const arr = posAttr.array as Float32Array;
  const base = rig.basePositions;
  const h = rig.baseHeight;

  const breath = Math.sin(elapsed * 2.15);
  const breezeSpeed = action === 'perform' || musicEnergy > 0.05 ? 3.8 : action === 'walk' ? 6.5 : 1.9;
  const breezeAmp =
    action === 'perform' || musicEnergy > 0.05 ? 0.022 + musicEnergy * 0.032 : action === 'walk' ? 0.026 : 0.011;

  // Live2D-style subtle head gaze shift toward cursor
  const headShiftX = THREE.MathUtils.clamp(lookTarget.x * 0.018, -0.022, 0.022);
  const headShiftY = THREE.MathUtils.clamp(lookTarget.y * 0.012, -0.015, 0.015);
  const patNod = action === 'pat' ? Math.sin(elapsed * 8.5) * 0.012 : 0;

  // Adapt head/chest vertical bands to each sprite's actual face height (winged/horned forms sit around v ~ 0.63..0.72)
  const headStartNy = rig.faceAnchor ? Math.max(0.48, rig.faceAnchor.v - 0.1) : 0.76;
  const chestCenterNy = rig.faceAnchor ? Math.max(0.32, rig.faceAnchor.v - 0.18) : 0.68;

  // Subtle Live2D vertex breathing + head follow + dress/hair harmonic sway
  for (let i = 0; i < arr.length; i += 3) {
    const bx = base[i];
    const by = base[i + 1];
    const ny = by / h; // 0 at bottom, 1 at top

    const torsoWeight = Math.max(0, Math.min(1, (ny - 0.25) / 0.45));
    const headWeight = Math.max(0, Math.min(1, (ny - headStartNy) / 0.16));
    const chestExpand = Math.exp(-Math.pow((ny - chestCenterNy) / 0.16, 2)) * breath * 0.0085;

    // Gentle side wind sway on hair/skirt/wings
    const edgeFactor = Math.min(1, Math.abs(bx) / 0.38);
    const wave =
      Math.sin(elapsed * breezeSpeed - ny * 4.4 + bx * 2.6) *
      breezeAmp *
      (0.35 + edgeFactor * 0.85) *
      Math.sin(ny * Math.PI);

    // Subtle 2.5D forward curvature so parallax tilt catches depth
    const zCurve = Math.sin(ny * Math.PI) * 0.028 + wave * 0.5;

    arr[i] = bx * (1 + chestExpand) + wave + headWeight * headShiftX;
    arr[i + 1] = by + torsoWeight * breath * 0.014 + headWeight * (headShiftY + patNod);
    arr[i + 2] = zCurve;
  }
  posAttr.needsUpdate = true;

  // Real expression crossfade (idle <-> pixel-aligned smiling/blushing sprite)
  const targetHappy = rig.hasHappyExpression
    ? action === 'pat'
      ? 1.0
      : action === 'greet'
        ? 0.94
        : action === 'perform'
          ? 0.82
          : musicEnergy > 0.16
            ? 0.65
            : 0
    : 0;
  rig.happyMix = THREE.MathUtils.lerp(rig.happyMix, targetHappy, 0.16);

  // Natural periodic eye blink every ~4.4s (160ms smooth blink on eye band only)
  const blinkCycle = elapsed % 4.4;
  const blinkRaw =
    rig.hasHappyExpression && blinkCycle > 4.22 ? Math.sin(((blinkCycle - 4.22) / 0.18) * Math.PI) : 0;

  rig.frontMaterial.uniforms.uHappyMix.value = rig.happyMix;
  rig.frontMaterial.uniforms.uBlinkMix.value = Math.max(0, blinkRaw);
  rig.frontMaterial.uniforms.uSheenAmount.value =
    action === 'perform' ? 0.9 : Math.min(1, musicEnergy * 1.6);
  rig.frontMaterial.uniforms.uTime.value = elapsed;

  // Keep supplementary blush halo anchored with head micro-motion
  rig.blushGroup.position.set(headShiftX, breath * 0.014 + headShiftY + patNod, 0);
  const blushCap = rig.hasHappyExpression ? 0.28 : 0.88;
  const targetBlush = action === 'pat' ? blushCap : action === 'greet' ? blushCap * 0.5 : 0;
  rig.blushOpacity = THREE.MathUtils.lerp(rig.blushOpacity, targetBlush, 0.12);
  for (const child of rig.blushGroup.children) {
    if (child instanceof THREE.Sprite) {
      child.material.opacity = rig.blushOpacity;
    }
  }

  // Animate floating hearts (pat/greet) & character glyphs (perform/music/pat)
  const heartActive = action === 'pat' ? 1 : action === 'greet' ? 0.55 : 0;
  const noteActive =
    action === 'perform' ? 1 : musicEnergy > 0.06 ? Math.min(1, 0.45 + musicEnergy * 1.4) : action === 'pat' ? 0.5 : 0;

  for (const em of rig.emotes) {
    const activeLevel = em.kind === 'heart' ? heartActive : noteActive;
    const cycle = ((elapsed * em.speed + em.phase) % 2.4) / 2.4; // 0..1 loop
    const fade = Math.sin(cycle * Math.PI);
    const targetOp = activeLevel * fade * 0.88;
    const mat = em.sprite.material as THREE.SpriteMaterial;
    mat.opacity = THREE.MathUtils.lerp(mat.opacity, targetOp, 0.18);

    em.sprite.position.x = em.baseX + Math.sin(elapsed * 2.6 + em.phase) * 0.045 + em.driftX * cycle;
    em.sprite.position.y = em.baseY + cycle * 0.28;
    const scale = (0.085 + fade * 0.04) * (em.kind === 'note' ? 1 + musicEnergy * 0.35 : 1);
    em.sprite.scale.set(scale, scale, 1);
  }

  // Expressive whole-body motion per action state
  const targetTiltY = THREE.MathUtils.clamp(lookTarget.x * 0.22, -0.26, 0.26);
  const targetTiltX = THREE.MathUtils.clamp(-lookTarget.y * 0.1, -0.14, 0.14);

  let targetPosY = rig.baseYOffset + (rig.isFloating ? Math.sin(elapsed * 1.9) * 0.03 : 0);
  let targetRotZ = Math.sin(elapsed * 1.1) * 0.012;
  let targetScaleX = walkFacing === -1 ? -1 : 1;
  let targetScaleY = 1;

  if (action === 'pat') {
    const bounce = Math.sin(elapsed * 9.5);
    targetPosY += Math.max(0, bounce) * 0.045;
    targetScaleX *= 1 + bounce * 0.035;
    targetScaleY = 1 - bounce * 0.038;
    targetRotZ = Math.sin(elapsed * 6.5) * 0.065;
  } else if (action === 'greet') {
    const bow = Math.sin(elapsed * 5.2);
    targetPosY += Math.max(0, bow) * 0.03;
    targetRotZ = bow * 0.045;
  } else if (action === 'walk') {
    const stride = elapsed * 7.8;
    targetPosY += Math.abs(Math.sin(stride)) * 0.07;
    targetRotZ = Math.sin(stride) * 0.055;
  } else if (action === 'drag') {
    targetPosY += 0.1 + Math.sin(elapsed * 4.5) * 0.025;
    targetRotZ = Math.sin(elapsed * 7.5) * 0.11;
  } else if (action === 'perform' || musicEnergy > 0.05) {
    const beat = elapsed * (3.2 + musicEnergy * 2.2);
    targetPosY += Math.abs(Math.sin(beat)) * (0.025 + musicEnergy * 0.055);
    targetRotZ = Math.sin(beat * 0.5) * (0.035 + musicEnergy * 0.055);
    targetScaleY = 1 + musicEnergy * 0.03;
  }

  rig.standeeGroup.position.y = THREE.MathUtils.lerp(rig.standeeGroup.position.y, targetPosY, 0.16);
  rig.standeeGroup.rotation.z = THREE.MathUtils.lerp(rig.standeeGroup.rotation.z, targetRotZ, 0.16);
  rig.standeeGroup.rotation.y = THREE.MathUtils.lerp(rig.standeeGroup.rotation.y, targetTiltY, 0.1);
  rig.standeeGroup.rotation.x = THREE.MathUtils.lerp(rig.standeeGroup.rotation.x, targetTiltX, 0.1);
  rig.standeeGroup.scale.x = THREE.MathUtils.lerp(rig.standeeGroup.scale.x, targetScaleX, 0.18);
  rig.standeeGroup.scale.y = THREE.MathUtils.lerp(rig.standeeGroup.scale.y, targetScaleY, 0.18);

  // Aura glow intensifies subtly during pat / performance / music rhythm
  const auraMat = rig.auraMesh.material as THREE.MeshBasicMaterial;
  const targetAuraOpacity =
    action === 'pat' || action === 'perform'
      ? 0.44
      : 0.18 + musicEnergy * 0.35 + Math.sin(elapsed * 2.2) * 0.04;
  auraMat.opacity = THREE.MathUtils.lerp(auraMat.opacity, targetAuraOpacity, 0.12);

  // Stage ring rotation & pulse
  rig.stageRingGroup.rotation.y = elapsed * (0.4 + musicEnergy * 1.6);
  const ringPulse = 1 + musicEnergy * 0.22 + Math.sin(elapsed * 2.4) * 0.025;
  rig.stageRingGroup.scale.set(ringPulse, 1, ringPulse);
}
