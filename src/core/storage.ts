import JSZip from 'jszip';
import { ALL_FORMS, DEFAULT_BOND, DEFAULT_SETTINGS, POETIC_LETTERS } from './forms';
import {
  AppSettings,
  BondState,
  CoatingAsset,
  FormId,
  ModelFormat,
  RenderModePreference,
  Sprite2DVariant,
  VmdMotionAsset,
  VoiceAsset,
  VoiceEventType,
} from './types';

const LS_SETTINGS = 'selena_resonance_settings_v1';
const LS_BOND = 'selena_resonance_bond_v1';
const MIN_SCALE = 0.55;
const MAX_SCALE = 1.65;

export interface LoadedAppState {
  settings: AppSettings;
  bond: BondState;
  coatings: CoatingAsset[];
  vmds: VmdMotionAsset[];
  voices: VoiceAsset[];
}

function clampScale(value: unknown, fallback: number): number {
  const num = typeof value === 'number' && Number.isFinite(value) ? value : fallback;
  return Math.min(MAX_SCALE, Math.max(MIN_SCALE, num));
}

function isValidRenderModePreference(value: unknown): value is RenderModePreference {
  return value === 'auto' || value === '2d' || value === '3d';
}

function isValidSprite2DVariant(value: unknown): value is Sprite2DVariant {
  return value === 'portrait' || value === 'fullbody' || value === 'chibi';
}

function mergeSettings(raw: Partial<AppSettings> | null | undefined): AppSettings {
  const legacyScale =
    typeof raw?.modelScale === 'number' && Number.isFinite(raw.modelScale)
      ? raw.modelScale
      : undefined;

  const scale2D = clampScale(
    raw?.scale2D !== undefined ? raw.scale2D : (legacyScale ?? DEFAULT_SETTINGS.scale2D),
    DEFAULT_SETTINGS.scale2D,
  );
  const scale3D = clampScale(
    raw?.scale3D !== undefined ? raw.scale3D : (legacyScale ?? DEFAULT_SETTINGS.scale3D),
    DEFAULT_SETTINGS.scale3D,
  );
  const modelScale = clampScale(
    legacyScale !== undefined ? legacyScale : scale2D,
    DEFAULT_SETTINGS.modelScale,
  );
  const renderModePreference: RenderModePreference = isValidRenderModePreference(raw?.renderModePreference)
    ? raw.renderModePreference
    : 'auto';

  const sprite2DVariant: Sprite2DVariant = isValidSprite2DVariant(raw?.sprite2DVariant)
    ? raw.sprite2DVariant
    : DEFAULT_SETTINGS.sprite2DVariant;

  const sprite2DVariantByForm: Partial<Record<FormId, Sprite2DVariant>> = {};
  if (raw?.sprite2DVariantByForm && typeof raw.sprite2DVariantByForm === 'object') {
    for (const [k, v] of Object.entries(raw.sprite2DVariantByForm)) {
      if (k in ALL_FORMS && isValidSprite2DVariant(v)) {
        sprite2DVariantByForm[k as FormId] = v;
      }
    }
  }

  const merged: AppSettings = {
    ...DEFAULT_SETTINGS,
    ...(raw ?? {}),
    renderModePreference,
    sprite2DVariant,
    sprite2DVariantByForm,
    modelScale,
    scale2D,
    scale3D,
    activeCoatingByForm: {
      ...DEFAULT_SETTINGS.activeCoatingByForm,
      ...(raw?.activeCoatingByForm ?? {}),
    },
  };
  if (!ALL_FORMS[merged.activeFormId]) {
    merged.activeFormId = DEFAULT_SETTINGS.activeFormId;
  }
  return merged;
}

function mergeBond(raw: Partial<BondState> | null | undefined): BondState {
  const merged: BondState = {
    ...DEFAULT_BOND,
    ...(raw ?? {}),
  };
  merged.unlockedLetterIds = computeUnlockedLetters(merged);
  return merged;
}

export async function loadAppState(): Promise<LoadedAppState> {
  if (window.selenaAPI?.isElectron) {
    const res = await window.selenaAPI.loadPersistedState();
    return {
      settings: mergeSettings(res.settings),
      bond: mergeBond(res.bond),
      coatings: res.coatings ?? [],
      vmds: res.vmds ?? [],
      voices: res.voices ?? [],
    };
  }

  let settings = mergeSettings(null);
  let bond = mergeBond(null);
  try {
    const rawS = localStorage.getItem(LS_SETTINGS);
    if (rawS) {
      settings = mergeSettings(JSON.parse(rawS) as Partial<AppSettings>);
    }
    const rawB = localStorage.getItem(LS_BOND);
    if (rawB) {
      bond = mergeBond(JSON.parse(rawB) as Partial<BondState>);
    }
  } catch {
    // Fallback to defaults
  }

  return { settings, bond, coatings: [], vmds: [], voices: [] };
}

export async function persistSettings(settings: AppSettings): Promise<void> {
  if (window.selenaAPI?.isElectron) {
    await window.selenaAPI.saveSettings(settings);
    return;
  }
  try {
    localStorage.setItem(LS_SETTINGS, JSON.stringify(settings));
  } catch {
    // Ignore storage quota errors
  }
}

export async function persistBond(bond: BondState): Promise<void> {
  if (window.selenaAPI?.isElectron) {
    await window.selenaAPI.saveBond(bond);
    return;
  }
  try {
    localStorage.setItem(LS_BOND, JSON.stringify(bond));
  } catch {
    // Ignore storage quota errors
  }
}

export function computeUnlockedLetters(bond: BondState): string[] {
  const set = new Set(bond.unlockedLetterIds);
  for (const letter of POETIC_LETTERS) {
    if (bond.resonance >= letter.unlockBond) {
      set.add(letter.id);
    }
  }
  return Array.from(set);
}

/**
 * Browser / Web-preview importer: unpacks dropped .zip (PMX + textures) or single .vrm/.glb/.pmx files
 * into in-memory ObjectURLs so users can test official Aplaybox models directly in browser preview too!
 */
export async function importWebModelFiles(
  files: File[],
  formId: FormId,
  customName?: string,
): Promise<CoatingAsset | null> {
  if (files.length === 0) return null;

  // Case 1: Single ZIP archive (e.g. Aplaybox official PMX package)
  const zipFile = files.find((f) => f.name.toLowerCase().endsWith('.zip'));
  if (zipFile) {
    const zip = await JSZip.loadAsync(zipFile);
    const entries = Object.values(zip.files).filter((entry) => !entry.dir);

    let mainEntry: JSZip.JSZipObject | null = null;
    let format: ModelFormat = 'pmx';

    // Prefer .pmx, then .vrm, then .glb/.gltf
    const pmxEntries = entries.filter((e) => e.name.toLowerCase().endsWith('.pmx') || e.name.toLowerCase().endsWith('.pmd'));
    const vrmEntries = entries.filter((e) => e.name.toLowerCase().endsWith('.vrm'));
    const glbEntries = entries.filter((e) => e.name.toLowerCase().endsWith('.glb') || e.name.toLowerCase().endsWith('.gltf'));

    if (pmxEntries.length > 0) {
      mainEntry = pmxEntries[0];
      format = 'pmx';
    } else if (vrmEntries.length > 0) {
      mainEntry = vrmEntries[0];
      format = 'vrm';
    } else if (glbEntries.length > 0) {
      mainEntry = glbEntries[0];
      format = 'glb';
    }

    if (!mainEntry) {
      throw new Error('压缩包中未检测到 .pmx / .vrm / .glb 3D 模型文件');
    }

    const baseDir = mainEntry.name.includes('/')
      ? mainEntry.name.slice(0, mainEntry.name.lastIndexOf('/') + 1)
      : '';

    const resourceMap: Record<string, string> = {};
    let modelUrl = '';

    for (const entry of entries) {
      const blob = await entry.async('blob');
      const url = URL.createObjectURL(blob);
      const normalized = entry.name.replace(/\\/g, '/');
      if (entry.name === mainEntry.name) {
        modelUrl = url;
      }
      // Map full path, relative-to-pmx path, and basename lowercase for resilient texture resolution
      resourceMap[normalized] = url;
      resourceMap[normalized.toLowerCase()] = url;
      if (baseDir && normalized.startsWith(baseDir)) {
        const rel = normalized.slice(baseDir.length);
        resourceMap[rel] = url;
        resourceMap[rel.toLowerCase()] = url;
      }
      const base = normalized.split('/').pop();
      if (base) {
        resourceMap[base] = url;
        resourceMap[base.toLowerCase()] = url;
      }
    }

    return {
      id: `coating-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      formId,
      name: customName?.trim() || zipFile.name.replace(/\.zip$/i, ''),
      format,
      modelUrl,
      resourceMap,
      sourceNote: `ZIP 导入 (${entries.length} 文件)`,
      addedAt: Date.now(),
    };
  }

  // Case 2: Multi-file folder drop or single .pmx/.vrm/.glb/.png/.webp file
  const modelFile =
    files.find((f) => /\.(pmx|pmd)$/i.test(f.name)) ||
    files.find((f) => /\.vrm$/i.test(f.name)) ||
    files.find((f) => /\.(glb|gltf)$/i.test(f.name)) ||
    files.find((f) => /\.(png|webp)$/i.test(f.name));

  if (!modelFile) {
    throw new Error('请选择 .zip 压缩包、.pmx / .vrm / .glb 3D 模型或透明 .png 立绘文件');
  }

  const ext = modelFile.name.split('.').pop()?.toLowerCase() ?? '';
  const format: ModelFormat =
    ext === 'vrm'
      ? 'vrm'
      : ext === 'glb' || ext === 'gltf'
        ? 'glb'
        : ext === 'png' || ext === 'webp'
          ? 'sprite2d'
          : 'pmx';

  const resourceMap: Record<string, string> = {};
  let modelUrl = '';
  for (const f of files) {
    const url = URL.createObjectURL(f);
    const rel = ((f as File & { webkitRelativePath?: string }).webkitRelativePath || f.name).replace(/\\/g, '/');
    if (f === modelFile) {
      modelUrl = url;
    }
    resourceMap[rel] = url;
    resourceMap[rel.toLowerCase()] = url;
    resourceMap[f.name] = url;
    resourceMap[f.name.toLowerCase()] = url;
  }

  return {
    id: `coating-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    formId,
    name: customName?.trim() || modelFile.name.replace(/\.[^.]+$/, ''),
    format,
    modelUrl,
    resourceMap,
    sourceNote: `本地 ${format.toUpperCase()} 导入`,
    addedAt: Date.now(),
  };
}

export function importWebVmdFile(file: File): VmdMotionAsset {
  return {
    id: `vmd-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    name: file.name.replace(/\.vmd$/i, ''),
    url: URL.createObjectURL(file),
    addedAt: Date.now(),
  };
}

import { matchFileToOfficialLine } from './officialVoices';

export function importWebVoiceFile(
  file: File,
  target: { event?: VoiceEventType; lineId?: string; formId?: FormId },
): VoiceAsset {
  return {
    id: `voice-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    event: target.event,
    lineId: target.lineId,
    formId: target.formId,
    name: file.name.replace(/\.[^.]+$/, ''),
    url: URL.createObjectURL(file),
    addedAt: Date.now(),
  };
}

export function importWebVoiceBatch(
  files: File[],
  formId: FormId,
): { voices: VoiceAsset[]; matchedCount: number; totalFiles: number } {
  const audioFiles = files.filter((f) => /\.(mp3|wav|ogg|flac|m4a)$/i.test(f.name));
  const voices: VoiceAsset[] = [];
  for (const file of audioFiles) {
    const matched = matchFileToOfficialLine(formId, file.name);
    if (matched) {
      voices.push({
        id: `voice-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        lineId: matched.id,
        formId,
        name: file.name.replace(/\.[^.]+$/, ''),
        url: URL.createObjectURL(file),
        addedAt: Date.now(),
      });
    }
  }
  return { voices, matchedCount: voices.length, totalFiles: audioFiles.length };
}
