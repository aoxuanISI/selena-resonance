import React, { useCallback, useEffect, useRef, useState } from 'react';
import { audioEngine } from '../core/audioEngine';
import { SELENA_FORMS } from '../core/forms';
import {
  CHIBI_FRAME_COUNT,
  CHIBI_WALK_FPS,
  classifySpriteUVHitZone,
  FLOATING_FORMS,
  FORM_FACE_ANCHORS,
  FULLBODY_FACE_ANCHORS,
  HALF_BODY_FORMS,
  isChibiActive,
  isFullbodyActive,
  isSpriteOpaqueAtUV,
  resolveHappySpriteUrl,
  resolveSpriteUrl,
  SpriteAlphaGrid,
  SpriteFaceAnchor,
} from '../core/spriteMeta';
import { ActionState, FormId, HitZone, PerformanceTier, Sprite2DVariant } from '../core/types';

export interface SpriteStage2DProps {
  formId: FormId;
  sprite2DVariant?: Sprite2DVariant;
  customImageUrl?: string;
  action: ActionState;
  walkFacing: -1 | 0 | 1;
  modelScale: number;
  performanceTier: PerformanceTier;
  asleep: boolean;
  isElectron: boolean;
  checkerBackdrop?: boolean;
  onHitZoneClick?: (zone: HitZone) => void;
  onDoubleClickModel?: () => void;
  onOpenWheel?: () => void;
  onPointerOverModelChange?: (isOver: boolean) => void;
  onScaleChange?: (newScale: number) => void;
  onModelStatusChange?: (status: { loading: boolean; error: string | null; label: string }) => void;
  onCustomImageFailed?: (errorMsg: string) => void;
}

interface LoadedSpriteLayer {
  key: string;
  formId: FormId;
  spriteUrl: string;
  happyUrl: string | null;
  baseImg: HTMLImageElement;
  happyImg: HTMLImageElement | null;
  blinkPatchCanvas: HTMLCanvasElement | null;
  aspect: number;
  isHalfBody: boolean;
  isFloating: boolean;
  isChibi: boolean;
  chibiImg?: HTMLImageElement;
  chibiFrameGrids?: (SpriteAlphaGrid | null)[];
  faceAnchor: SpriteFaceAnchor | null;
  alphaGrid: SpriteAlphaGrid | null;
}

interface AmbientOrb {
  nx: number;
  ny: number;
  r: number;
  speedY: number;
  driftPhase: number;
  driftAmp: number;
  alpha: number;
}

interface BurstParticle2D {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  rotation: number;
  rotSpeed: number;
  life: number;
  maxLife: number;
  color: string;
  kind: 'orb' | 'sparkle' | 'petal' | 'ring';
}

interface EmoteParticle2D {
  glyph: string;
  color: string;
  glow: string;
  kind: 'heart' | 'note';
  dx: number;
  dy: number;
  phase: number;
  speed: number;
  driftX: number;
  opacity: number;
}

function extractSpriteAlphaGrid(img: HTMLImageElement): SpriteAlphaGrid | null {
  try {
    const natW = Math.max(1, img.naturalWidth || img.width);
    const natH = Math.max(1, img.naturalHeight || img.height);
    const maxW = 256;
    const scale = Math.min(1, maxW / natW);
    const w = Math.max(1, Math.round(natW * scale));
    const h = Math.max(1, Math.round(natH * scale));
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

function extractChibiFrameAlphaGrids(
  img: HTMLImageElement,
  frameCount = CHIBI_FRAME_COUNT,
): (SpriteAlphaGrid | null)[] {
  const grids: (SpriteAlphaGrid | null)[] = [];
  const natW = Math.max(frameCount, img.naturalWidth || img.width);
  const natH = Math.max(1, img.naturalHeight || img.height);
  const cellW = Math.floor(natW / frameCount);
  const targetSize = 128;
  for (let i = 0; i < frameCount; i++) {
    try {
      const canvas = document.createElement('canvas');
      canvas.width = targetSize;
      canvas.height = targetSize;
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      if (!ctx) {
        grids.push(null);
        continue;
      }
      ctx.drawImage(img, i * cellW, 0, cellW, natH, 0, 0, targetSize, targetSize);
      const imgData = ctx.getImageData(0, 0, targetSize, targetSize);
      grids.push({ data: imgData.data, width: targetSize, height: targetSize });
    } catch {
      grids.push(null);
    }
  }
  return grids;
}

function loadImageElement(url: string): Promise<HTMLImageElement> {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    // Avoid CORS taint/errors on local file://, selena-asset://, blob:, data:, or relative bundled paths in Electron .asar
    if (/^https?:\/\//i.test(url)) {
      img.crossOrigin = 'anonymous';
    }
    img.onload = () => {
      if (typeof img.decode === 'function') {
        img.decode().catch(() => undefined).finally(() => resolve(img));
      } else {
        resolve(img);
      }
    };
    img.onerror = () => reject(new Error(`立绘素材加载失败：${url}`));
    img.src = url;
  });
}

function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
  const num = Number.parseInt(full, 16);
  const r = (num >> 16) & 255;
  const g = (num >> 8) & 255;
  const b = num & 255;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function hexNumToCss(hexNum: number, alpha = 1): string {
  const r = (hexNum >> 16) & 255;
  const g = (hexNum >> 8) & 255;
  const b = hexNum & 255;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function buildBlinkPatchCanvas(
  happyImg: HTMLImageElement | null,
  anchor: SpriteFaceAnchor | null,
): HTMLCanvasElement | null {
  if (!happyImg || !anchor) return null;
  const w = happyImg.naturalWidth || happyImg.width;
  const h = happyImg.naturalHeight || happyImg.height;
  if (w <= 0 || h <= 0) return null;
  try {
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.drawImage(happyImg, 0, 0, w, h);

    const cx = anchor.u * w;
    const cy = (1 - (anchor.eyeMinV + anchor.eyeMaxV) / 2) * h;
    const rx = Math.max(w * 0.085, anchor.cheekSpan * w * 1.65);
    const ry = Math.max(h * 0.018, ((anchor.eyeMaxV - anchor.eyeMinV) / 2) * h * 1.25);

    ctx.globalCompositeOperation = 'destination-in';
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(rx, ry);
    const grad = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
    grad.addColorStop(0, 'rgba(0, 0, 0, 1)');
    grad.addColorStop(0.62, 'rgba(0, 0, 0, 1)');
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, 1, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    ctx.globalCompositeOperation = 'source-over';
    return canvas;
  } catch {
    return null;
  }
}

function drawSparkle(ctx: CanvasRenderingContext2D, r: number) {
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const rad = i % 2 === 0 ? r : r * 0.22;
    const a = (i * Math.PI) / 4;
    if (i === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
    else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
  }
  ctx.closePath();
  ctx.fill();
}

function drawPetal(ctx: CanvasRenderingContext2D, r: number) {
  ctx.beginPath();
  ctx.moveTo(0, -r);
  ctx.bezierCurveTo(r * 0.72, -r * 0.52, r * 0.72, r * 0.52, 0, r);
  ctx.bezierCurveTo(-r * 0.72, r * 0.52, -r * 0.72, -r * 0.52, 0, -r);
  ctx.closePath();
  ctx.fill();
}

/**
 * Pure 2D Desktop Pet Stage (zero Three.js / WebGL / PerspectiveCamera involvement).
 * Guarantees pixel-crisp anime illustrations with zero perspective distortion, vertex warping,
 * mouse-tracking tilt, drag lift/sway, or stale 3D rotation leakage.
 */
export const SpriteStage2D: React.FC<SpriteStage2DProps> = ({
  formId,
  sprite2DVariant = 'fullbody',
  customImageUrl,
  action,
  walkFacing,
  modelScale,
  performanceTier,
  asleep,
  isElectron,
  checkerBackdrop = false,
  onHitZoneClick,
  onDoubleClickModel,
  onOpenWheel,
  onPointerOverModelChange,
  onScaleChange,
  onModelStatusChange,
  onCustomImageFailed,
}) => {
  const stageRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const chibiCanvasRef = useRef<HTMLCanvasElement>(null);
  const spriteCanvasRef = useRef<HTMLCanvasElement>(null);
  const imgBoxRef = useRef<HTMLDivElement>(null);
  const breatheWrapRef = useRef<HTMLDivElement>(null);
  const blushLeftRef = useRef<HTMLDivElement>(null);
  const blushRightRef = useRef<HTMLDivElement>(null);
  const needsSpritePaintRef = useRef(false);
  const spritePaintStateRef = useRef({ key: '', w: 0, h: 0, happyQ: -1, blinkQ: -1 });

  const [stageSize, setStageSize] = useState({ width: isElectron ? 420 : 1280, height: isElectron ? 540 : 720 });
  const [activeLayer, setActiveLayer] = useState<LoadedSpriteLayer | null>(null);
  const [prevLayer, setPrevLayer] = useState<LoadedSpriteLayer | null>(null);
  const [activeEntered, setActiveEntered] = useState(true);

  // Refs synced for the RAF loop & pointer handlers without forcing re-renders
  const activeLayerRef = useRef<LoadedSpriteLayer | null>(null);
  activeLayerRef.current = activeLayer;
  const actionRef = useRef<ActionState>(action);
  actionRef.current = action;
  const walkFacingRef = useRef<-1 | 0 | 1>(walkFacing);
  const needsChibiPaintRef = useRef(false);
  if (walkFacingRef.current !== walkFacing) {
    needsChibiPaintRef.current = true;
  }
  walkFacingRef.current = walkFacing;
  const chibiWalkClockRef = useRef(0);
  const chibiFrameIdxRef = useRef(0);
  const chibiLastFacingRef = useRef<1 | -1>(1);
  if (walkFacing !== 0) {
    chibiLastFacingRef.current = walkFacing;
  }
  const performanceRef = useRef<PerformanceTier>(performanceTier);
  performanceRef.current = performanceTier;
  const asleepRef = useRef<boolean>(asleep);
  asleepRef.current = asleep;
  const modelScaleRef = useRef<number>(modelScale);
  modelScaleRef.current = modelScale;
  const formIdRef = useRef<FormId>(formId);
  formIdRef.current = formId;
  const isElectronRef = useRef<boolean>(isElectron);
  isElectronRef.current = isElectron;

  const callbacksRef = useRef({
    onHitZoneClick,
    onDoubleClickModel,
    onOpenWheel,
    onPointerOverModelChange,
    onScaleChange,
    onModelStatusChange,
    onCustomImageFailed,
  });
  callbacksRef.current = {
    onHitZoneClick,
    onDoubleClickModel,
    onOpenWheel,
    onPointerOverModelChange,
    onScaleChange,
    onModelStatusChange,
    onCustomImageFailed,
  };

  // Animation & grounded micro-physics state refs
  const happyMixRef = useRef(0);
  const blushOpacityRef = useRef(0);
  const bounceAmpRef = useRef(0);
  const bouncePhaseRef = useRef(0);
  const prevActionRef = useRef<ActionState>(action);
  const swayAngleRef = useRef(0);
  const eqSmoothRef = useRef<Float32Array>(new Float32Array(24));
  const ambientOrbsRef = useRef<AmbientOrb[]>([]);
  const burstsRef = useRef<BurstParticle2D[]>([]);
  const emotesRef = useRef<EmoteParticle2D[]>([]);
  const lastSparkRef = useRef(0);

  // Pointer & drag refs (screenX/screenY absolute deltas eliminate Electron IPC jitter)
  const isOverModelRef = useRef(false);
  const isDraggingRef = useRef(false);
  const pointerMovedRef = useRef(false);
  const pointerDownClientRef = useRef({ x: 0, y: 0 });
  const lastScreenRef = useRef({ x: 0, y: 0 });
  const lastClickTimeRef = useRef(0);
  const loadNonceRef = useRef(0);
  const prevClearTimerRef = useRef<number | null>(null);
  const enterRafRef = useRef<number | null>(null);

  // Seed subtle ambient orbs once
  useEffect(() => {
    const orbs: AmbientOrb[] = [];
    for (let i = 0; i < 20; i++) {
      orbs.push({
        nx: 0.1 + Math.random() * 0.8,
        ny: Math.random(),
        r: 1.5 + Math.random() * 2.8,
        speedY: 0.015 + Math.random() * 0.025,
        driftPhase: Math.random() * Math.PI * 2,
        driftAmp: 0.012 + Math.random() * 0.02,
        alpha: 0.2 + Math.random() * 0.35,
      });
    }
    ambientOrbsRef.current = orbs;
  }, []);

  // Track stage size precisely via ResizeObserver
  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const update = () => {
      setStageSize({
        width: Math.max(1, el.clientWidth),
        height: Math.max(1, el.clientHeight),
      });
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Compute exact pixel dimensions of the 2D illustration box (zero distortion, zero clipping against header/dock)
  const computeSpriteRect = useCallback(
    (layer: LoadedSpriteLayer | null, sw: number, sh: number) => {
      if (!layer) return { width: 0, height: 0, bottomOffset: 0 };
      const topPad = isElectron ? 12 : 76;
      const bottomPad = isElectron ? 18 : 68;
      const sidePad = isElectron ? 10 : 32;
      const availW = Math.max(120, sw - sidePad * 2);
      const availH = Math.max(120, sh - topPad - bottomPad);
      if (layer.isChibi) {
        const size = Math.min(availH * 0.56, availW * 0.82);
        const bottomOffset = layer.isFloating ? bottomPad + Math.round(availH * 0.05) : bottomPad;
        return { width: size, height: size, bottomOffset };
      }
      const maxH = layer.isHalfBody ? availH * 0.94 : availH * 0.98;
      const maxW = availW * 0.94;
      const height = Math.min(maxH, maxW / Math.max(0.35, layer.aspect));
      const width = height * layer.aspect;
      let bottomOffset = bottomPad;
      if (layer.isFloating) {
        bottomOffset = bottomPad + Math.round(availH * 0.04);
      } else if (layer.isHalfBody && isElectron) {
        // Keep half-body legless illustrations gracefully centered above the 52px bottom hover dock
        const maxBottom = Math.max(bottomPad, Math.floor(sh - topPad - height));
        bottomOffset = Math.min(maxBottom, Math.max(58, Math.round((sh - height) * 0.36)));
      }
      return { width, height, bottomOffset };
    },
    [isElectron],
  );

  // Trigger soft 2D transition sparkles / petals
  const spawnBurst = useCallback((fId: FormId, count = 20, origin?: { x: number; y: number }) => {
    const form = SELENA_FORMS[fId];
    const theme = form.theme;
    const style = form.particleStyle;
    const el = stageRef.current;
    const box = imgBoxRef.current?.getBoundingClientRect();
    const stageRect = el?.getBoundingClientRect();
    const cx = origin ? origin.x : box && stageRect ? box.left - stageRect.left + box.width * 0.5 : (el?.clientWidth ?? 420) * 0.5;
    const cy = origin ? origin.y : box && stageRect ? box.top - stageRect.top + box.height * 0.48 : (el?.clientHeight ?? 540) * 0.48;
    const spread = box ? Math.max(90, Math.min(box.width, box.height) * 0.45) : 130;

    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2 + Math.random() * 0.35;
      const r = origin ? 12 + Math.random() * 24 : 24 + Math.random() * spread;
      const speed = origin ? 28 + Math.random() * 44 : 18 + Math.random() * 40;
      const kind: BurstParticle2D['kind'] =
        style === 'petals' || style === 'ocean'
          ? i % 3 === 0
            ? 'orb'
            : 'petal'
          : style === 'crimson_wave' || style === 'beast_ember'
            ? i % 4 === 0
              ? 'ring'
              : i % 2 === 0
                ? 'sparkle'
                : 'orb'
            : i % 3 === 0
              ? 'orb'
              : 'sparkle';

      burstsRef.current.push({
        x: cx + Math.cos(angle) * r,
        y: cy + Math.sin(angle) * r * (origin ? 0.85 : 1.05),
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed * 0.5 - (18 + Math.random() * 26),
        size: kind === 'ring' ? 7 + Math.random() * 6 : 4 + Math.random() * 5,
        rotation: Math.random() * Math.PI * 2,
        rotSpeed: (Math.random() - 0.5) * 2.4,
        life: 0,
        maxLife: origin ? 0.65 + Math.random() * 0.3 : 0.9 + Math.random() * 0.45,
        color: i % 3 === 0 ? hexNumToCss(theme.secondaryParticleHex, 0.95) : hexNumToCss(theme.particleHex, 0.95),
        kind,
      });
    }
    if (burstsRef.current.length > 90) {
      burstsRef.current.splice(0, burstsRef.current.length - 90);
    }
  }, []);

  // Refresh character-specific floating hearts/glyphs specs whenever form changes
  const resetEmotesForForm = useCallback((fId: FormId) => {
    const form = SELENA_FORMS[fId];
    const primaryGlyph = form.emoteGlyph || '♪';
    const secondaryGlyph =
      form.characterId === 'selena' ? '♫' : form.characterId === 'melusine' ? '✧' : '✿';
    emotesRef.current = [
      { glyph: '♡', color: '#fda4af', glow: '#fb7185', kind: 'heart', dx: -0.14, dy: -0.04, phase: 0.0, speed: 0.52, driftX: -18, opacity: 0 },
      { glyph: '♡', color: '#fda4af', glow: '#fb7185', kind: 'heart', dx: 0.16, dy: -0.02, phase: 0.45, speed: 0.48, driftX: 20, opacity: 0 },
      { glyph: primaryGlyph, color: form.theme.accent, glow: form.theme.primary, kind: 'note', dx: -0.22, dy: 0.04, phase: 0.18, speed: 0.44, driftX: -22, opacity: 0 },
      { glyph: secondaryGlyph, color: '#f8fafc', glow: form.theme.primary, kind: 'note', dx: 0.22, dy: 0.02, phase: 0.68, speed: 0.5, driftX: 22, opacity: 0 },
      { glyph: primaryGlyph, color: form.theme.accent, glow: form.theme.primary, kind: 'note', dx: 0.02, dy: -0.09, phase: 0.85, speed: 0.42, driftX: 10, opacity: 0 },
    ];
  }, []);

  // Load sprite images & alpha mask cleanly with race-free nonce & zero blank flicker
  useEffect(() => {
    const nonce = ++loadNonceRef.current;
    const form = SELENA_FORMS[formId];
    const chibiActive = !customImageUrl && isChibiActive(formId, sprite2DVariant);
    const fullbodyActive = !customImageUrl && !chibiActive && isFullbodyActive(formId, sprite2DVariant);
    const spriteUrl = customImageUrl || resolveSpriteUrl(formId, sprite2DVariant);
    const happyUrl = customImageUrl || chibiActive ? null : resolveHappySpriteUrl(formId, sprite2DVariant);
    const key = `${formId}::${spriteUrl}`;

    callbacksRef.current.onModelStatusChange?.({
      loading: true,
      error: null,
      label: `展开 ${form.fullName}...`,
    });

    Promise.all([
      loadImageElement(spriteUrl),
      happyUrl ? loadImageElement(happyUrl).catch(() => null) : Promise.resolve(null),
    ])
      .then(([img, happyImg]) => {
        if (nonce !== loadNonceRef.current) return;

        const aspect = chibiActive
          ? 1
          : (img.naturalWidth || img.width) / Math.max(1, img.naturalHeight || img.height);
        const chibiFrameGrids = chibiActive ? extractChibiFrameAlphaGrids(img, CHIBI_FRAME_COUNT) : undefined;
        const faceAnchor = customImageUrl
          ? null
          : chibiActive
            ? { u: 0.5, v: 0.62, cheekSpan: 0.14, eyeMinV: 0.56, eyeMaxV: 0.68 }
            : fullbodyActive
              ? (FULLBODY_FACE_ANCHORS[formId] ?? FORM_FACE_ANCHORS[formId])
              : FORM_FACE_ANCHORS[formId];
        const blinkPatchCanvas =
          !chibiActive && happyImg ? buildBlinkPatchCanvas(happyImg, faceAnchor) : null;
        const layer: LoadedSpriteLayer = {
          key,
          formId,
          spriteUrl,
          happyUrl: happyImg ? happyUrl : null,
          baseImg: img,
          happyImg: happyImg ?? null,
          blinkPatchCanvas,
          aspect,
          isHalfBody: !customImageUrl && !fullbodyActive && !chibiActive && HALF_BODY_FORMS.has(formId),
          isFloating: !customImageUrl && FLOATING_FORMS.has(formId),
          isChibi: chibiActive,
          chibiImg: chibiActive ? img : undefined,
          chibiFrameGrids,
          faceAnchor,
          alphaGrid: chibiActive ? (chibiFrameGrids?.[0] ?? null) : extractSpriteAlphaGrid(img),
        };

        happyMixRef.current = 0;
        blushOpacityRef.current = 0;
        bounceAmpRef.current = 0;
        swayAngleRef.current = 0;
        chibiWalkClockRef.current = 0;
        chibiFrameIdxRef.current = 0;
        needsChibiPaintRef.current = chibiActive;
        needsSpritePaintRef.current = !chibiActive;
        spritePaintStateRef.current.key = '';
        resetEmotesForForm(formId);

        setActiveLayer((current) => {
          if (current && current.key !== layer.key) {
            setPrevLayer(current);
            if (prevClearTimerRef.current !== null) window.clearTimeout(prevClearTimerRef.current);
            prevClearTimerRef.current = window.setTimeout(() => {
              setPrevLayer(null);
              prevClearTimerRef.current = null;
            }, 310);
          }
          return layer;
        });

        setActiveEntered(false);
        if (enterRafRef.current !== null) cancelAnimationFrame(enterRafRef.current);
        enterRafRef.current = requestAnimationFrame(() => {
          enterRafRef.current = requestAnimationFrame(() => setActiveEntered(true));
        });

        if (activeLayerRef.current && activeLayerRef.current.key !== layer.key) {
          spawnBurst(formId, 20);
        }

        callbacksRef.current.onModelStatusChange?.({
          loading: false,
          error: null,
          label: chibiActive
            ? `${form.shortName} · Q 版萌系小人`
            : fullbodyActive
              ? `${form.shortName} · 2D 官方全身立绘`
              : `${form.shortName} · 纯 2D 精绘立绘`,
        });
      })
      .catch((err) => {
        if (nonce !== loadNonceRef.current) return;
        const msg = err instanceof Error ? err.message : '立绘加载失败';
        if (customImageUrl && callbacksRef.current.onCustomImageFailed) {
          callbacksRef.current.onCustomImageFailed(msg);
          return;
        }
        callbacksRef.current.onModelStatusChange?.({
          loading: false,
          error: msg,
          label: `${form.shortName} · 立绘加载失败`,
        });
      });
  }, [formId, sprite2DVariant, customImageUrl, resetEmotesForForm, spawnBurst]);

  // Spawn soft localized sparkle when entering pat or Selena-exclusive perform action
  useEffect(() => {
    const isSelenaPerform = action === 'perform' && SELENA_FORMS[formId].characterId === 'selena';
    if (action === 'pat' || isSelenaPerform) {
      const now = performance.now();
      if (now - lastSparkRef.current > 600) {
        lastSparkRef.current = now;
        const el = stageRef.current;
        const box = imgBoxRef.current?.getBoundingClientRect();
        const sr = el?.getBoundingClientRect();
        const anchor = activeLayerRef.current?.faceAnchor;
        if (box && sr) {
          const u = anchor ? anchor.u : 0.5;
          const v = anchor ? anchor.v : 0.78;
          spawnBurst(formId, 9, {
            x: box.left - sr.left + u * box.width,
            y: box.top - sr.top + (1 - v) * box.height,
          });
        }
      }
    }
  }, [action, formId, spawnBurst]);

  // Cleanup timers on unmount + clear hover state so Electron click-through never sticks
  useEffect(() => {
    return () => {
      if (prevClearTimerRef.current !== null) window.clearTimeout(prevClearTimerRef.current);
      if (enterRafRef.current !== null) cancelAnimationFrame(enterRafRef.current);
      if (isOverModelRef.current) {
        isOverModelRef.current = false;
        callbacksRef.current.onPointerOverModelChange?.(false);
      }
    };
  }, []);

  // Pure 2D Animation & Particle Canvas Loop (throttled by performanceTier, paused when asleep)
  useEffect(() => {
    let rafId = 0;
    let lastTime = performance.now();
    let elapsed = 0;

    const tick = (now: number) => {
      rafId = requestAnimationFrame(tick);
      if (asleepRef.current) return;

      const tier = performanceRef.current;
      const minInterval = tier === 'high' ? 0 : tier === 'balanced' ? 1000 / 32 : 1000 / 16;
      const rawDtMs = now - lastTime;
      if (rawDtMs < minInterval && !needsChibiPaintRef.current && !needsSpritePaintRef.current) return;

      const dt = Math.min(0.05, Math.max(0, rawDtMs / 1000));
      lastTime = now;
      elapsed += dt;

      const layer = activeLayerRef.current;
      const act = actionRef.current;
      const fId = formIdRef.current;
      const form = SELENA_FORMS[fId];
      const isSelena = form.characterId === 'selena';
      const effectivePerform = isSelena && act === 'perform';
      const spectrum = audioEngine.getSpectrum();
      const musicEnergy = spectrum.energy;

      // 1. Ultra-gentle in-place breathing + Phase 3A/3B grounded & chibi micro-physics
      if (act !== prevActionRef.current) {
        if (
          (act === 'pat' || act === 'greet') &&
          layer &&
          (layer.isChibi || (!layer.isHalfBody && !layer.isFloating))
        ) {
          bounceAmpRef.current = layer.isChibi
            ? act === 'pat'
              ? 0.055
              : 0.032
            : act === 'pat'
              ? 0.022
              : 0.014;
          bouncePhaseRef.current = 0;
        }
        prevActionRef.current = act;
      }

      if (bounceAmpRef.current > 0.0004) {
        bounceAmpRef.current *= Math.exp(-dt * 5.2);
        bouncePhaseRef.current += dt * 16.5;
      } else {
        bounceAmpRef.current = 0;
      }

      // Advance chibi 4-frame sprite sheet & draw hiDPI cropped frame
      let hopY = 0;
      let chibiDrawFacing: 1 | -1 = chibiLastFacingRef.current;
      if (layer?.isChibi && layer.chibiImg) {
        const wf = walkFacingRef.current;
        if (wf !== 0) {
          chibiLastFacingRef.current = wf;
          chibiDrawFacing = wf;
          chibiWalkClockRef.current += dt;
          const frameIdx = Math.floor(chibiWalkClockRef.current * CHIBI_WALK_FPS) % CHIBI_FRAME_COUNT;
          chibiFrameIdxRef.current = frameIdx;
          hopY = layer.isFloating
            ? Math.sin(elapsed * 2.6) * 5.5
            : -Math.abs(Math.sin(chibiWalkClockRef.current * CHIBI_WALK_FPS * Math.PI * 0.5)) * 4.5;
        } else {
          chibiFrameIdxRef.current = 0;
          hopY = layer.isFloating ? Math.sin(elapsed * 2.2) * 5.0 : 0;
        }

        const chibiCanvas = chibiCanvasRef.current;
        if (chibiCanvas) {
          const rectW = Math.max(1, chibiCanvas.clientWidth || 256);
          const rectH = Math.max(1, chibiCanvas.clientHeight || 256);
          const maxDpr = tier === 'high' ? 2 : tier === 'balanced' ? 1.5 : 1;
          const dpr = Math.min(window.devicePixelRatio || 1, maxDpr);
          const tw = Math.round(rectW * dpr);
          const th = Math.round(rectH * dpr);
          if (chibiCanvas.width !== tw || chibiCanvas.height !== th) {
            chibiCanvas.width = tw;
            chibiCanvas.height = th;
          }
          const cCtx = chibiCanvas.getContext('2d');
          if (cCtx) {
            const img = layer.chibiImg;
            const natW = Math.max(CHIBI_FRAME_COUNT, img.naturalWidth || img.width);
            const natH = Math.max(1, img.naturalHeight || img.height);
            const cellW = Math.floor(natW / CHIBI_FRAME_COUNT);
            const frameIdx = chibiFrameIdxRef.current;
            cCtx.setTransform(1, 0, 0, 1, 0, 0);
            cCtx.clearRect(0, 0, tw, th);
            cCtx.imageSmoothingEnabled = true;
            cCtx.imageSmoothingQuality = 'high';
            if (chibiDrawFacing === -1) {
              cCtx.translate(tw, 0);
              cCtx.scale(-1, 1);
            }
            cCtx.drawImage(img, frameIdx * cellW, 0, cellW, natH, 0, 0, tw, th);
            needsChibiPaintRef.current = false;
          }
        }
      }

      const bouncy = Boolean(layer && (layer.isChibi || (!layer.isHalfBody && !layer.isFloating)));
      const elastic = bouncy ? bounceAmpRef.current * Math.sin(bouncePhaseRef.current) : 0;
      const targetSway =
        layer && !layer.isHalfBody && isSelena && (effectivePerform || musicEnergy > 0.05)
          ? Math.sin(elapsed * 2.6) * (0.45 + Math.min(0.55, musicEnergy * 1.1))
          : 0;
      swayAngleRef.current += (targetSway - swayAngleRef.current) * 0.12;

      if (breatheWrapRef.current) {
        const breath = Math.sin(elapsed * 2.05);
        const sy = 1 + breath * 0.005 + elastic;
        const sx = 1 + breath * 0.002 - elastic * 0.45;
        const floatFullbodyY = layer && !layer.isChibi && layer.isFloating ? Math.sin(elapsed * 1.8) * 4.5 : 0;
        const totalY = layer?.isChibi ? hopY : floatFullbodyY;
        const translatePart = Math.abs(totalY) > 0.01 ? `translateY(${totalY.toFixed(2)}px) ` : '';
        breatheWrapRef.current.style.transform = `${translatePart}scale(${sx.toFixed(5)}, ${sy.toFixed(5)}) rotate(${swayAngleRef.current.toFixed(3)}deg)`;
      }

      // 2. Single-canvas zero-flicker expression crossfade + crisp anime eye blink
      const hasHappy = Boolean(layer?.happyImg);
      const targetHappy =
        hasHappy && (act === 'pat' || act === 'greet' || effectivePerform || (isSelena && musicEnergy > 0.16))
          ? 1.0
          : 0;
      const step = dt / 0.085;
      if (happyMixRef.current < targetHappy) {
        happyMixRef.current = Math.min(targetHappy, happyMixRef.current + step);
      } else if (happyMixRef.current > targetHappy) {
        happyMixRef.current = Math.max(targetHappy, happyMixRef.current - step);
      }

      const blinkCycle = elapsed % 4.6;
      let blinkOpacity = 0;
      if (hasHappy && tier !== 'eco' && happyMixRef.current <= 0.02 && blinkCycle > 4.43) {
        const u = blinkCycle - 4.43;
        if (u < 0.04) {
          blinkOpacity = u / 0.04;
        } else if (u < 0.115) {
          blinkOpacity = 1.0;
        } else {
          blinkOpacity = Math.max(0, (0.17 - u) / 0.055);
        }
      }

      if (layer && !layer.isChibi) {
        const spriteCanvas = spriteCanvasRef.current;
        if (spriteCanvas) {
          const rectW = Math.max(1, spriteCanvas.clientWidth || 1);
          const rectH = Math.max(1, spriteCanvas.clientHeight || 1);
          const dpr = Math.min(window.devicePixelRatio || 1, 2);
          const tw = Math.round(rectW * dpr);
          const th = Math.round(rectH * dpr);
          const happyQ = Math.round(happyMixRef.current * 100);
          const blinkQ = Math.round(blinkOpacity * 100);
          const ps = spritePaintStateRef.current;

          if (
            needsSpritePaintRef.current ||
            ps.key !== layer.key ||
            ps.w !== tw ||
            ps.h !== th ||
            ps.happyQ !== happyQ ||
            ps.blinkQ !== blinkQ
          ) {
            if (spriteCanvas.width !== tw || spriteCanvas.height !== th) {
              spriteCanvas.width = tw;
              spriteCanvas.height = th;
            }
            const sCtx = spriteCanvas.getContext('2d');
            if (sCtx) {
              sCtx.setTransform(1, 0, 0, 1, 0, 0);
              sCtx.clearRect(0, 0, tw, th);
              sCtx.imageSmoothingEnabled = true;
              sCtx.imageSmoothingQuality = 'high';
              sCtx.globalAlpha = 1;
              sCtx.drawImage(layer.baseImg, 0, 0, tw, th);
              if (happyMixRef.current > 0.005 && layer.happyImg) {
                sCtx.globalAlpha = happyMixRef.current;
                sCtx.drawImage(layer.happyImg, 0, 0, tw, th);
              } else if (blinkOpacity > 0.005 && (layer.blinkPatchCanvas ?? layer.happyImg)) {
                sCtx.globalAlpha = blinkOpacity;
                sCtx.drawImage(layer.blinkPatchCanvas ?? layer.happyImg!, 0, 0, tw, th);
              }
              sCtx.globalAlpha = 1;
              ps.key = layer.key;
              ps.w = tw;
              ps.h = th;
              ps.happyQ = happyQ;
              ps.blinkQ = blinkQ;
              needsSpritePaintRef.current = false;
            }
          }
        }
      }

      // 3. Supplementary cheek blush locked strictly inside the same coordinate frame
      const blushCap = hasHappy ? 0.24 : 0.78;
      const targetBlush = act === 'pat' ? blushCap : act === 'greet' ? blushCap * 0.5 : 0;
      blushOpacityRef.current += (targetBlush - blushOpacityRef.current) * 0.12;
      const bStr = blushOpacityRef.current.toFixed(3);
      if (blushLeftRef.current) blushLeftRef.current.style.opacity = bStr;
      if (blushRightRef.current) blushRightRef.current.style.opacity = bStr;

      // 4. Pure-2D Canvas Overlay: soft orbs, transition sparkles, hearts/glyphs, & bottom music spectrum arc
      const canvas = canvasRef.current;
      const stage = stageRef.current;
      if (!canvas || !stage) return;
      const cw = Math.max(1, stage.clientWidth);
      const ch = Math.max(1, stage.clientHeight);
      const maxDpr = tier === 'high' ? 2 : tier === 'balanced' ? 1.5 : 1;
      const dpr = Math.min(window.devicePixelRatio || 1, maxDpr);
      const targetW = Math.round(cw * dpr);
      const targetH = Math.round(ch * dpr);
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }

      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, cw, ch);

      // (a) Subtle ambient floating starlight orbs (skipped in eco mode)
      if (tier !== 'eco') {
        const speedMult = 1 + musicEnergy * 1.4;
        for (const orb of ambientOrbsRef.current) {
          orb.ny -= orb.speedY * dt * speedMult;
          if (orb.ny < 0.06) orb.ny = 0.94;
          const ox = (orb.nx + Math.sin(elapsed * 0.7 + orb.driftPhase) * orb.driftAmp) * cw;
          const oy = orb.ny * ch;
          const twinkle = 0.65 + 0.35 * Math.sin(elapsed * 2.1 + orb.driftPhase);
          const rad = orb.r * (1 + musicEnergy * 0.35);
          const grad = ctx.createRadialGradient(ox, oy, 0, ox, oy, rad * 2.6);
          grad.addColorStop(0, hexNumToCss(form.theme.particleHex, orb.alpha * twinkle));
          grad.addColorStop(0.5, hexNumToCss(form.theme.secondaryParticleHex, orb.alpha * twinkle * 0.38));
          grad.addColorStop(1, 'rgba(255,255,255,0)');
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(ox, oy, rad * 2.6, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // (b) Subtle bottom 2D music spectrum arc aligned right along the sprite's baseline (no 3D ring!)
      const box = imgBoxRef.current?.getBoundingClientRect();
      const sr = stage.getBoundingClientRect();
      const eqArr = eqSmoothRef.current;
      const eqCount = eqArr.length;
      let anyEqVisible = false;
      for (let i = 0; i < eqCount; i++) {
        const binIdx = Math.floor((i / eqCount) * Math.min(32, spectrum.bins.length));
        const targetVal = musicEnergy > 0.03 ? (spectrum.bins[binIdx] ?? 0) / 255 : 0;
        eqArr[i] += (targetVal - eqArr[i]) * 0.25;
        if (eqArr[i] > 0.015) anyEqVisible = true;
      }

      if (anyEqVisible && box) {
        const cx = box.left - sr.left + box.width * 0.5;
        const baseY = box.bottom - sr.top - 2;
        const arcHalfW = Math.min(cw * 0.42, Math.max(90, box.width * 0.44));
        ctx.save();
        ctx.lineCap = 'round';
        ctx.shadowColor = form.theme.primary;
        ctx.shadowBlur = 10;
        for (let i = 0; i < eqCount; i++) {
          const t = eqCount > 1 ? i / (eqCount - 1) : 0.5;
          const x = cx + (t - 0.5) * 2 * arcHalfW;
          const curve = Math.sin(t * Math.PI);
          const barH = 2 + eqArr[i] * 18 * (0.55 + curve * 0.45);
          const yBottom = baseY + (1 - curve) * 6;
          ctx.strokeStyle = hexNumToCss(
            i % 2 === 0 ? form.theme.particleHex : form.theme.secondaryParticleHex,
            Math.min(0.85, 0.2 + eqArr[i] * 0.85) * (0.45 + curve * 0.55),
          );
          ctx.lineWidth = 2.6;
          ctx.beginPath();
          ctx.moveTo(x, yBottom);
          ctx.lineTo(x, yBottom - barH);
          ctx.stroke();
        }
        ctx.restore();
      }

      // (c) Burst particles (sparkles / petals / soft orbs / rings)
      const bursts = burstsRef.current;
      for (let i = bursts.length - 1; i >= 0; i--) {
        const p = bursts[i];
        p.life += dt;
        if (p.life >= p.maxLife) {
          bursts.splice(i, 1);
          continue;
        }
        const progress = p.life / p.maxLife;
        const fade = Math.max(0, 1 - progress);
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vx *= 0.96;
        p.vy *= 0.97;
        p.rotation += p.rotSpeed * dt;

        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rotation);
        ctx.globalAlpha = fade * 0.92;
        if (p.kind === 'ring') {
          ctx.strokeStyle = p.color;
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.arc(0, 0, p.size * (0.7 + progress * 0.8), 0, Math.PI * 2);
          ctx.stroke();
        } else if (p.kind === 'petal') {
          ctx.fillStyle = p.color;
          drawPetal(ctx, p.size);
        } else if (p.kind === 'sparkle') {
          ctx.fillStyle = p.color;
          drawSparkle(ctx, p.size * 1.15);
        } else {
          const grad = ctx.createRadialGradient(0, 0, 0, 0, 0, p.size * 1.5);
          grad.addColorStop(0, p.color);
          grad.addColorStop(1, 'rgba(255,255,255,0)');
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(0, 0, p.size * 1.5, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      // (d) Floating hearts & character glyphs anchored to the actual face coordinates
      if (box) {
        const anchor = layer?.faceAnchor;
        const u = anchor ? anchor.u : 0.5;
        const v = anchor ? anchor.v : 0.8;
        const headX = box.left - sr.left + u * box.width;
        const headY = box.top - sr.top + (1 - v) * box.height;
        const scaleRef = Math.max(120, Math.min(box.width, box.height));

        const heartActive = act === 'pat' ? 1 : act === 'greet' ? 0.55 : 0;
        const noteActive =
          effectivePerform
            ? 1
            : isSelena && musicEnergy > 0.06
              ? Math.min(1, 0.45 + musicEnergy * 1.35)
              : act === 'pat'
                ? 0.5
                : 0;

        for (const em of emotesRef.current) {
          const activeLevel = em.kind === 'heart' ? heartActive : noteActive;
          const cycle = (elapsed * em.speed + em.phase) % 1;
          const fade = Math.sin(cycle * Math.PI);
          const targetOp = activeLevel * fade * 0.92;
          em.opacity += (targetOp - em.opacity) * 0.18;
          if (em.opacity < 0.02) continue;

          const ex = headX + em.dx * scaleRef + em.driftX * cycle + Math.sin(elapsed * 2.4 + em.phase * 6.28) * 6;
          const ey = headY + em.dy * scaleRef - cycle * (scaleRef * 0.28);
          const fontSize = Math.round(15 + fade * 6);

          ctx.save();
          ctx.globalAlpha = em.opacity;
          ctx.font = `bold ${fontSize}px "Segoe UI Symbol", "Noto Sans CJK SC", sans-serif`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.shadowColor = em.glow;
          ctx.shadowBlur = 12;
          ctx.fillStyle = em.color;
          ctx.fillText(em.glyph, ex, ey);
          ctx.restore();
        }
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, []);

  // Pixel-accurate alpha hit-testing mapped directly onto the rendered <img> rectangle
  const hitTestPoint = useCallback((clientX: number, clientY: number): { hit: boolean; zone: HitZone } => {
    const layer = activeLayerRef.current;
    const box = imgBoxRef.current;
    if (!layer || !box) return { hit: false, zone: 'body' };

    const rect = box.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return { hit: false, zone: 'body' };

    const uRaw = (clientX - rect.left) / rect.width;
    const v = 1 - (clientY - rect.top) / rect.height;
    if (uRaw < 0 || uRaw > 1 || v < 0 || v > 1) return { hit: false, zone: 'body' };

    const sampleGrid =
      layer.isChibi && layer.chibiFrameGrids
        ? (layer.chibiFrameGrids[chibiFrameIdxRef.current] ?? layer.alphaGrid)
        : layer.alphaGrid;
    const sampleU = layer.isChibi && chibiLastFacingRef.current === -1 ? 1 - uRaw : uRaw;

    if (!isSpriteOpaqueAtUV(sampleGrid, sampleU, v)) {
      return { hit: false, zone: 'body' };
    }
    const zone = classifySpriteUVHitZone(layer.formId, sampleU, v, layer.aspect, layer.faceAnchor);
    return { hit: true, zone };
  }, []);

  const setHovered = useCallback((next: boolean) => {
    if (next !== isOverModelRef.current) {
      isOverModelRef.current = next;
      if (stageRef.current) {
        stageRef.current.style.cursor = isDraggingRef.current
          ? 'grabbing'
          : next
            ? isElectronRef.current
              ? 'grab'
              : 'pointer'
            : 'default';
      }
      callbacksRef.current.onPointerOverModelChange?.(next);
    }
  }, []);

  const handlePointerMove = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (isDraggingRef.current) {
        const moveDist = Math.hypot(
          e.clientX - pointerDownClientRef.current.x,
          e.clientY - pointerDownClientRef.current.y,
        );
        if (moveDist > 4) {
          pointerMovedRef.current = true;
        }
        // Only drag window in Electron using absolute screenX/screenY deltas (zero IPC feedback jitter, zero upward jump!)
        // In Web preview, left-drag stays locked in place so the 2D art never tilts or drifts.
        if (pointerMovedRef.current && isElectronRef.current && window.selenaAPI?.isElectron) {
          const dx = e.screenX - lastScreenRef.current.x;
          const dy = e.screenY - lastScreenRef.current.y;
          lastScreenRef.current = { x: e.screenX, y: e.screenY };
          if (dx !== 0 || dy !== 0) {
            window.selenaAPI.movePetWindowBy(dx, dy);
          }
        }
        return;
      }

      const { hit } = hitTestPoint(e.clientX, e.clientY);
      setHovered(hit);
    },
    [hitTestPoint, setHovered],
  );

  const handlePointerDown = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (e.button !== 0) return;
      const { hit } = hitTestPoint(e.clientX, e.clientY);
      if (!hit) return;

      isDraggingRef.current = true;
      pointerMovedRef.current = false;
      pointerDownClientRef.current = { x: e.clientX, y: e.clientY };
      lastScreenRef.current = { x: e.screenX, y: e.screenY };
      if (stageRef.current) {
        stageRef.current.style.cursor = isElectronRef.current ? 'grabbing' : 'pointer';
      }
      e.currentTarget.setPointerCapture?.(e.pointerId);
    },
    [hitTestPoint],
  );

  const handlePointerUp = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (!isDraggingRef.current) return;
      isDraggingRef.current = false;
      if (e.currentTarget.hasPointerCapture?.(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
      if (stageRef.current) {
        stageRef.current.style.cursor = isOverModelRef.current
          ? isElectronRef.current
            ? 'grab'
            : 'pointer'
          : 'default';
      }

      if (!pointerMovedRef.current && e.button === 0) {
        const now = performance.now();
        if (now - lastClickTimeRef.current < 310) {
          lastClickTimeRef.current = 0;
          callbacksRef.current.onDoubleClickModel?.();
          return;
        }
        lastClickTimeRef.current = now;

        const { hit, zone } = hitTestPoint(e.clientX, e.clientY);
        if (hit) {
          const sr = stageRef.current?.getBoundingClientRect();
          if (sr) {
            spawnBurst(formIdRef.current, 10, {
              x: e.clientX - sr.left,
              y: e.clientY - sr.top,
            });
          }
          callbacksRef.current.onHitZoneClick?.(zone);
        }
      }
    },
    [hitTestPoint, spawnBurst],
  );

  const handlePointerLeave = useCallback(() => {
    if (!isDraggingRef.current) {
      setHovered(false);
    }
  }, [setHovered]);

  const handleContextMenu = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      e.preventDefault();
      const { hit } = hitTestPoint(e.clientX, e.clientY);
      if (hit || isOverModelRef.current) {
        callbacksRef.current.onOpenWheel?.();
      }
    },
    [hitTestPoint],
  );

  // Attach native non-passive wheel listener so zooming over opaque sprite pixels works smoothly
  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      const { hit } = hitTestPoint(e.clientX, e.clientY);
      if (!hit && !isOverModelRef.current) return;
      e.preventDefault();
      const delta = e.deltaY > 0 ? -0.06 : 0.06;
      const next = Math.min(1.65, Math.max(0.55, Number((modelScaleRef.current + delta).toFixed(2))));
      callbacksRef.current.onScaleChange?.(next);
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [hitTestPoint]);

  const activeTheme = SELENA_FORMS[formId].theme;
  const activeRect = computeSpriteRect(activeLayer, stageSize.width, stageSize.height);
  const prevRect = computeSpriteRect(prevLayer, stageSize.width, stageSize.height);
  // In Electron, growing the pet window beyond 420x540 already scales activeRect proportionally;
  // divide visual CSS scale by windowScale so scale > 1.0 stays linear instead of quadratic (scale^2).
  const windowScale = isElectron ? Math.max(1, stageSize.height / 540) : 1;
  const visualScale = modelScale / windowScale;

  // Soft ambient halo glow (replaces 3D ring & offset auraMesh; fades completely inside window edges!)
  const haloOpacity = checkerBackdrop ? 0.06 : isElectron ? 0.14 : 0.22;

  // Blush oval percentages relative to the exact image box (zero parallax; skipped on side-profile chibi)
  const renderBlushCoords = (layer: LoadedSpriteLayer | null) => {
    if (!layer?.faceAnchor || layer.isChibi) return null;
    const fa = layer.faceAnchor;
    const heightNorm = Math.max(0.02, fa.cheekSpan * 0.5);
    const widthNorm = Math.max(0.032, (fa.cheekSpan * 0.82) / Math.max(0.35, layer.aspect));
    const offsetX = ((fa.cheekSpan * 0.55) / Math.max(0.35, layer.aspect)) * 100;
    const topPct = (1 - fa.v) * 100;
    return {
      leftPct: fa.u * 100 - offsetX,
      rightPct: fa.u * 100 + offsetX,
      topPct,
      wPct: widthNorm * 100,
      hPct: heightNorm * 100,
    };
  };

  const blushCoords = renderBlushCoords(activeLayer);

  return (
    <div
      ref={stageRef}
      className="relative w-full h-full select-none overflow-hidden"
      data-render-mode="pure-2d"
      onPointerMove={handlePointerMove}
      onPointerDown={handlePointerDown}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      onPointerLeave={handlePointerLeave}
      onContextMenu={handleContextMenu}
    >
      {/* Ultra-soft radial ambient character glow — fades cleanly to transparent well inside edges */}
      <div
        className="absolute inset-0 pointer-events-none transition-opacity duration-500"
        style={{
          background: `radial-gradient(ellipse 46% 44% at 50% 56%, ${hexToRgba(activeTheme.primary, haloOpacity)} 0%, ${hexToRgba(activeTheme.glow, haloOpacity * 0.45)} 38%, rgba(0,0,0,0) 70%)`,
        }}
      />

      {/* Previous sprite layer held briefly beneath during 280ms crossfade (prevents any blank flash) */}
      {prevLayer && (
        <div
          className="absolute left-1/2 pointer-events-none"
          style={{
            width: `${prevRect.width}px`,
            height: `${prevRect.height}px`,
            bottom: `${prevRect.bottomOffset}px`,
            transform: `translateX(-50%) scale(${visualScale})`,
            transformOrigin: 'center bottom',
          }}
        >
          {prevLayer.isChibi ? (
            <div
              className="w-full h-full pointer-events-none select-none"
              style={{
                backgroundImage: `url("${prevLayer.spriteUrl}")`,
                backgroundSize: '400% 100%',
                backgroundPosition: '0% 0%',
                backgroundRepeat: 'no-repeat',
              }}
            />
          ) : (
            <img
              src={prevLayer.spriteUrl}
              alt=""
              draggable={false}
              className="w-full h-full object-contain pointer-events-none select-none"
            />
          )}
        </div>
      )}

      {/* Active pure 2D sprite box — strict bottom-center anchoring, zero 3D perspective/tilt/warp */}
      {activeLayer && (
        <div
          ref={imgBoxRef}
          className="absolute left-1/2 pointer-events-none"
          style={{
            width: `${activeRect.width}px`,
            height: `${activeRect.height}px`,
            bottom: `${activeRect.bottomOffset}px`,
            transform: `translateX(-50%) scale(${visualScale})`,
            transformOrigin: 'center bottom',
            opacity: activeEntered ? 1 : 0,
            transition: activeEntered ? 'opacity 280ms cubic-bezier(0.22, 1, 0.36, 1)' : 'none',
          }}
        >
          {/* Soft ground contact shadow for grounded full-body 2D sprites & chibi characters */}
          {((!activeLayer.isHalfBody && !activeLayer.isFloating) || activeLayer.isChibi) && (
            <div
              className="absolute left-1/2 -bottom-1 -translate-x-1/2 pointer-events-none rounded-full"
              style={{
                width: activeLayer.isChibi && activeLayer.isFloating ? '38%' : '56%',
                height: activeLayer.isChibi ? '10px' : '12px',
                background: activeLayer.isChibi && activeLayer.isFloating
                  ? 'radial-gradient(ellipse at center, rgba(6,8,18,0.26) 0%, rgba(6,8,18,0.10) 52%, rgba(6,8,18,0) 78%)'
                  : 'radial-gradient(ellipse at center, rgba(6,8,18,0.44) 0%, rgba(6,8,18,0.16) 52%, rgba(6,8,18,0) 78%)',
                filter: 'blur(2px)',
              }}
            />
          )}

          {/* Inner breathing box keeps sprite/chibi canvas & blush locked in the exact same coordinate space */}
          <div
            ref={breatheWrapRef}
            className="relative w-full h-full pointer-events-none"
            style={{
              transformOrigin: 'center bottom',
              willChange: 'transform',
            }}
          >
            {activeLayer.isChibi ? (
              <canvas
                ref={chibiCanvasRef}
                aria-label={`${SELENA_FORMS[activeLayer.formId].fullName} Q版小人`}
                className="absolute inset-0 w-full h-full pointer-events-none select-none"
              />
            ) : (
              <canvas
                ref={spriteCanvasRef}
                aria-label={SELENA_FORMS[activeLayer.formId].fullName}
                className="absolute inset-0 w-full h-full pointer-events-none select-none"
              />
            )}

            {/* Soft cheek-blush ovals anchored in exact image-percentage coordinates */}
            {blushCoords && (
              <>
                <div
                  ref={blushLeftRef}
                  className="absolute pointer-events-none"
                  style={{
                    left: `${blushCoords.leftPct}%`,
                    top: `${blushCoords.topPct}%`,
                    width: `${blushCoords.wPct}%`,
                    height: `${blushCoords.hPct}%`,
                    transform: 'translate(-50%, -50%)',
                    background:
                      'radial-gradient(ellipse at center, rgba(255,118,152,0.72) 0%, rgba(255,138,174,0.34) 55%, rgba(255,138,174,0) 100%)',
                    opacity: 0,
                  }}
                />
                <div
                  ref={blushRightRef}
                  className="absolute pointer-events-none"
                  style={{
                    left: `${blushCoords.rightPct}%`,
                    top: `${blushCoords.topPct}%`,
                    width: `${blushCoords.wPct}%`,
                    height: `${blushCoords.hPct}%`,
                    transform: 'translate(-50%, -50%)',
                    background:
                      'radial-gradient(ellipse at center, rgba(255,118,152,0.72) 0%, rgba(255,138,174,0.34) 55%, rgba(255,138,174,0) 100%)',
                    opacity: 0,
                  }}
                />
              </>
            )}
          </div>
        </div>
      )}

      {/* Pure 2D hiDPI Canvas Overlay: ambient orbs, transition bursts, floating hearts/glyphs & music spectrum arc */}
      <canvas ref={canvasRef} className="absolute inset-0 w-full h-full pointer-events-none" />
    </div>
  );
};
