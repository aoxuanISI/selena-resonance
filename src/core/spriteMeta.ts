import { SELENA_FORMS } from './forms';
import { FormId, HitZone, Sprite2DVariant } from './types';

/** Forms that bundle a pixel-aligned happy/blushing expression sprite (<formId>_happy.webp) */
export const FORMS_WITH_HAPPY_SPRITE = new Set<FormId>([
  'tempest',
  'capriccio',
  'pianissimo',
  'opera',
  'melusine_lancer_1',
  'melusine_lancer_2',
  'melusine_lancer_3',
  'melusine_lancer_red',
  'melusine_ruler_1',
  'melusine_ruler_2',
  'melusine_ruler_3',
  'draco_beast_1',
  'draco_beast_2',
  'draco_beast_3',
  'draco_alterego',
]);

/** Forms that additionally bundle a full-body 2D standing sprite (<formId>_fullbody.webp) */
export const FORMS_WITH_FULLBODY_SPRITE = new Set<FormId>([
  'melusine_ruler_1',
  'melusine_ruler_2',
  'melusine_ruler_3',
  'draco_beast_1',
  'draco_beast_2',
  'draco_beast_3',
  'draco_alterego',
  'draco_queen',
]);

/** Forms whose full-body 2D sprite bundles a pixel-aligned happy/blink expression (<formId>_fullbody_happy.webp) */
export const FORMS_WITH_FULLBODY_HAPPY_SPRITE = new Set<FormId>([
  'melusine_ruler_1',
  'melusine_ruler_2',
  'melusine_ruler_3',
  'draco_beast_1',
  'draco_beast_2',
  'draco_beast_3',
  'draco_alterego',
]);

/** Forms that bundle a normalized 1024x256 4-frame Q-version chibi walk/hover sprite sheet (chibi/<formId>_walk.webp) */
export const FORMS_WITH_CHIBI_WALK = new Set<FormId>([
  'tempest',
  'capriccio',
  'pianissimo',
  'opera',
  'siren',
  'melusine_lancer_1',
  'melusine_lancer_2',
  'melusine_lancer_3',
  'melusine_lancer_red',
  'melusine_ruler_1',
  'melusine_ruler_2',
  'melusine_ruler_3',
  'draco_beast_1',
  'draco_beast_2',
  'draco_beast_3',
  'draco_alterego',
  'draco_queen',
]);

export const CHIBI_FRAME_COUNT = 4;
export const CHIBI_WALK_FPS = 7.5;

/** Half-body FGO CharaFigure standing sprites (feathered bottom crop) */
export const HALF_BODY_FORMS = new Set<FormId>([
  'melusine_ruler_1',
  'melusine_ruler_2',
  'melusine_ruler_3',
  'draco_beast_1',
  'draco_beast_2',
  'draco_beast_3',
  'draco_alterego',
  'draco_queen',
]);

export const FLOATING_FORMS = new Set<FormId>(['siren', 'draco_queen']);

export interface SpriteFaceAnchor {
  u: number;
  v: number;
  cheekSpan: number;
  eyeMinV: number;
  eyeMaxV: number;
}

/** Exact face UV centers & tight eye bands verified visually across all 17 built-in WebP illustrations (v=1 top, v=0 bottom) */
export const FORM_FACE_ANCHORS: Record<FormId, SpriteFaceAnchor | null> = {
  tempest: { u: 0.484, v: 0.858, cheekSpan: 0.04, eyeMinV: 0.869, eyeMaxV: 0.905 },
  capriccio: { u: 0.415, v: 0.876, cheekSpan: 0.036, eyeMinV: 0.876, eyeMaxV: 0.914 },
  pianissimo: { u: 0.635, v: 0.865, cheekSpan: 0.04, eyeMinV: 0.865, eyeMaxV: 0.904 },
  opera: { u: 0.568, v: 0.856, cheekSpan: 0.04, eyeMinV: 0.867, eyeMaxV: 0.908 },
  siren: null,
  melusine_lancer_1: { u: 0.537, v: 0.879, cheekSpan: 0.036, eyeMinV: 0.878, eyeMaxV: 0.908 },
  melusine_lancer_2: { u: 0.55, v: 0.873, cheekSpan: 0.034, eyeMinV: 0.879, eyeMaxV: 0.915 },
  melusine_lancer_3: { u: 0.516, v: 0.648, cheekSpan: 0.026, eyeMinV: 0.635, eyeMaxV: 0.668 },
  melusine_lancer_red: { u: 0.517, v: 0.649, cheekSpan: 0.026, eyeMinV: 0.636, eyeMaxV: 0.669 },
  melusine_ruler_1: { u: 0.49, v: 0.76, cheekSpan: 0.044, eyeMinV: 0.77, eyeMaxV: 0.833 },
  melusine_ruler_2: { u: 0.412, v: 0.618, cheekSpan: 0.038, eyeMinV: 0.635, eyeMaxV: 0.69 },
  melusine_ruler_3: { u: 0.494, v: 0.58, cheekSpan: 0.036, eyeMinV: 0.598, eyeMaxV: 0.652 },
  draco_beast_1: { u: 0.655, v: 0.668, cheekSpan: 0.038, eyeMinV: 0.685, eyeMaxV: 0.741 },
  draco_beast_2: { u: 0.618, v: 0.6, cheekSpan: 0.036, eyeMinV: 0.613, eyeMaxV: 0.665 },
  draco_beast_3: { u: 0.58, v: 0.628, cheekSpan: 0.038, eyeMinV: 0.641, eyeMaxV: 0.684 },
  draco_alterego: { u: 0.652, v: 0.668, cheekSpan: 0.038, eyeMinV: 0.685, eyeMaxV: 0.75 },
  draco_queen: null,
};

/** Grid-calibrated face UV centers & tight eye bands for full-body 2D standing sprites (v=1 top, v=0 bottom) */
export const FULLBODY_FACE_ANCHORS: Partial<Record<FormId, SpriteFaceAnchor>> = {
  melusine_ruler_1: { u: 0.442, v: 0.865, cheekSpan: 0.056, eyeMinV: 0.850, eyeMaxV: 0.896 },
  melusine_ruler_2: { u: 0.432, v: 0.772, cheekSpan: 0.054, eyeMinV: 0.760, eyeMaxV: 0.806 },
  melusine_ruler_3: { u: 0.494, v: 0.662, cheekSpan: 0.044, eyeMinV: 0.650, eyeMaxV: 0.694 },
  draco_beast_1: { u: 0.592, v: 0.762, cheekSpan: 0.048, eyeMinV: 0.748, eyeMaxV: 0.804 },
  draco_beast_2: { u: 0.584, v: 0.688, cheekSpan: 0.042, eyeMinV: 0.676, eyeMaxV: 0.726 },
  draco_beast_3: { u: 0.548, v: 0.844, cheekSpan: 0.034, eyeMinV: 0.832, eyeMaxV: 0.878 },
  draco_alterego: { u: 0.584, v: 0.688, cheekSpan: 0.042, eyeMinV: 0.672, eyeMaxV: 0.728 },
};

export function getAvailable2DVariants(formId: FormId): Sprite2DVariant[] {
  const list: Sprite2DVariant[] = ['fullbody'];
  if (FORMS_WITH_FULLBODY_SPRITE.has(formId)) list.push('portrait');
  if (FORMS_WITH_CHIBI_WALK.has(formId)) list.push('chibi');
  return list;
}

export function resolveEffectiveSprite2DVariant(
  formId: FormId,
  globalVariant: Sprite2DVariant,
  byForm?: Partial<Record<FormId, Sprite2DVariant>>,
): Sprite2DVariant {
  const override = byForm?.[formId];
  const candidate =
    override === 'portrait' || override === 'fullbody' || override === 'chibi'
      ? override
      : globalVariant;
  if (candidate === 'chibi' && !FORMS_WITH_CHIBI_WALK.has(formId)) return 'fullbody';
  if (candidate === 'portrait' && !FORMS_WITH_FULLBODY_SPRITE.has(formId)) return 'fullbody';
  return candidate;
}

export function isFullbodyActive(formId: FormId, variant: Sprite2DVariant): boolean {
  return variant === 'fullbody' && FORMS_WITH_FULLBODY_SPRITE.has(formId);
}

export function isChibiActive(formId: FormId, variant: Sprite2DVariant): boolean {
  return variant === 'chibi' && FORMS_WITH_CHIBI_WALK.has(formId);
}

export function resolveChibiWalkSheetUrl(formId: FormId): string | null {
  return FORMS_WITH_CHIBI_WALK.has(formId) ? `./sprites/chibi/${formId}_walk.webp` : null;
}

export function resolveSpriteUrl(formId: FormId, variant: Sprite2DVariant): string {
  if (isChibiActive(formId, variant)) {
    return `./sprites/chibi/${formId}_walk.webp`;
  }
  return isFullbodyActive(formId, variant)
    ? `./sprites/${formId}_fullbody.webp`
    : `./sprites/${formId}.webp`;
}

export function resolveHappySpriteUrl(formId: FormId, variant: Sprite2DVariant): string | null {
  if (isChibiActive(formId, variant)) return null;
  if (isFullbodyActive(formId, variant)) {
    return FORMS_WITH_FULLBODY_HAPPY_SPRITE.has(formId)
      ? `./sprites/${formId}_fullbody_happy.webp`
      : null;
  }
  return FORMS_WITH_HAPPY_SPRITE.has(formId) ? `./sprites/${formId}_happy.webp` : null;
}

export interface SpriteAlphaGrid {
  data: Uint8ClampedArray;
  width: number;
  height: number;
}

export function isSpriteOpaqueAtUV(grid: SpriteAlphaGrid | null, u: number, v: number): boolean {
  if (!grid) return true;
  if (u < 0 || u > 1 || v < 0 || v > 1) return false;
  const px = Math.min(grid.width - 1, Math.max(0, Math.floor(u * grid.width)));
  const py = Math.min(grid.height - 1, Math.max(0, Math.floor((1 - v) * grid.height)));
  const alpha = grid.data[(py * grid.width + px) * 4 + 3];
  return alpha > 24;
}

/** Classify head / instrument / body clicks using the sprite's measured UV face anchor */
export function classifySpriteUVHitZone(
  formId: FormId,
  u: number,
  v: number,
  aspect: number,
  faceAnchor: SpriteFaceAnchor | null,
): HitZone {
  const form = SELENA_FORMS[formId];
  if (faceAnchor) {
    const dx = (u - faceAnchor.u) * Math.min(1.35, aspect);
    const dy = v - faceAnchor.v;
    if (Math.hypot(dx, dy) < 0.165) return 'head';
    if (faceAnchor.v > 0.78 && v >= Math.max(0.75, faceAnchor.v - 0.055)) return 'head';
  } else if (v >= 0.68) {
    return 'head';
  }

  if (formId === 'pianissimo' && u < 0.38) return 'instrument';
  if (formId === 'tempest' && (u < 0.3 || u > 0.72)) return 'instrument';
  if (formId === 'capriccio' && u > 0.48 && v > 0.46 && v < 0.8) return 'instrument';
  if (formId === 'opera' && u > 0.56 && v > 0.52 && v < 0.78) return 'instrument';
  if (formId === 'siren' && u > 0.68) return 'instrument';
  if (form.characterId === 'melusine' && (u < 0.32 || u > 0.7)) return 'instrument';
  if (form.characterId === 'draco' && (u < 0.36 || u > 0.78)) return 'instrument';
  return 'body';
}
