export type CharacterId = 'selena' | 'melusine' | 'draco';

export type ClassSeriesId = 'pgr_frame' | 'lancer' | 'ruler' | 'beast' | 'alterego';

export type FormId =
  // 赛琳娜 · 战双帕弥什
  | 'tempest'
  | 'capriccio'
  | 'pianissimo'
  | 'opera'
  | 'siren'
  // 妖精骑士兰斯洛特 / 梅柳齐娜 · FGO
  | 'melusine_lancer_1'
  | 'melusine_lancer_2'
  | 'melusine_lancer_3'
  | 'melusine_lancer_red'
  | 'melusine_ruler_1'
  | 'melusine_ruler_2'
  | 'melusine_ruler_3'
  // 所多玛之兽／德拉科 · FGO
  | 'draco_beast_1'
  | 'draco_beast_2'
  | 'draco_beast_3'
  | 'draco_alterego'
  | 'draco_queen';

export type ModelFormat = 'sprite2d' | 'pmx' | 'vrm' | 'glb';

export type RenderModePreference = 'auto' | '2d' | '3d';

export type Sprite2DVariant = 'portrait' | 'fullbody' | 'chibi';

export type PerformanceTier = 'high' | 'balanced' | 'eco';

export type MovementMode = 'stationed' | 'stroll';

export type ActionState =
  | 'idle'
  | 'perform'
  | 'walk'
  | 'pat'
  | 'drag'
  | 'greet'
  | 'transition'
  | 'vmd';

export type HitZone = 'head' | 'body' | 'instrument';

export type VoiceEventType =
  | 'switch_form'
  | 'switch_tempest'
  | 'switch_capriccio'
  | 'switch_pianissimo'
  | 'switch_opera'
  | 'switch_siren'
  | 'pat_head'
  | 'touch_body'
  | 'touch_instrument'
  | 'pomodoro_done'
  | 'reminder';

export type ParticleStyle =
  | 'musical'
  | 'petals'
  | 'dragon_cyan'
  | 'dragon_crimson'
  | 'ocean'
  | 'beast_ember'
  | 'crimson_wave';

export interface FormTheme {
  primary: string;
  accent: string;
  glow: string;
  secondary: string;
  surface: string;
  border: string;
  particleHex: number;
  secondaryParticleHex: number;
  lightHex: number;
  rimHex: number;
}

export interface FormDialogueSet {
  switchIn: string[];
  patHead: string[];
  touchBody: string[];
  touchInstrument: string[];
  dragLift: string[];
  morning: string;
  afternoon: string;
  evening: string;
  night: string;
  pomodoroDone: string;
  waterReminder: string;
}

export interface ClassGroupDefinition {
  id: ClassSeriesId;
  label: string;
  subtitle: string;
  formIds: FormId[];
}

export interface CharacterDefinition {
  id: CharacterId;
  name: string;
  shortName: string;
  englishName: string;
  sourceGame: string;
  masterTitle: string;
  keepsakeSectionTitle: string;
  defaultFormId: FormId;
  accentColor: string;
  glowColor: string;
  classes: ClassGroupDefinition[];
  hiddenFormIds: FormId[];
}

export interface FormDefinition {
  id: FormId;
  characterId: CharacterId;
  classId: ClassSeriesId;
  classLabel: string;
  ascensionLabel: string;
  hidden?: boolean;
  particleStyle: ParticleStyle;
  emoteGlyph: string;
  shortName: string;
  fullName: string;
  englishName: string;
  classification: string;
  instrumentName: string;
  motif: string;
  vfxLabel: string;
  shortcutHint: string;
  description: string;
  aplayboxSearchQuery: string;
  aplayboxHint: string;
  aplayboxOfficialPage: string;
  aplayboxFeaturedUrl?: string;
  theme: FormTheme;
  dialogues: FormDialogueSet;
}

export interface CoatingAsset {
  id: string;
  formId: FormId;
  name: string;
  format: ModelFormat;
  modelUrl: string;
  /** Optional relative-path -> object/asset URL map for multi-file PMX zips in web mode */
  resourceMap?: Record<string, string>;
  /** Local directory path in Electron userData */
  localDir?: string;
  scale?: number;
  yOffset?: number;
  sourceNote?: string;
  /** Deduplication key for files auto-imported from the Downloads folder */
  sourceFileKey?: string;
  addedAt: number;
}

export interface VmdMotionAsset {
  id: string;
  name: string;
  url: string;
  formId?: FormId;
  addedAt: number;
}

export interface VoiceAsset {
  id: string;
  event?: VoiceEventType;
  /** Optional exact official voice line ID (e.g. 'pianissimo-10') for 1:1 official VA binding */
  lineId?: string;
  formId?: FormId;
  name: string;
  url: string;
  addedAt: number;
}

export interface PoeticLetter {
  id: string;
  characterId: CharacterId;
  formId: FormId;
  title: string;
  subtitle: string;
  unlockBond: number;
  paragraphs: string[];
  signOff: string;
}

export interface AppSettings {
  activeFormId: FormId;
  activeCoatingByForm: Partial<Record<FormId, string>>;
  /** Preferred rendering mode: 'auto' (3D when a 3D coating is active, else 2D), '2d', or '3d' */
  renderModePreference: RenderModePreference;
  /** Default 2D illustration variant ('fullbody' prefers full-body when available, else standard sprite) */
  sprite2DVariant: Sprite2DVariant;
  /** Optional per-form override so portrait/fullbody preference is remembered independently */
  sprite2DVariantByForm: Partial<Record<FormId, Sprite2DVariant>>;
  /** Whether to show hidden/story boss forms (Siren / Queen Draco) in wheel, top bar, and shortcuts */
  showHiddenForms: boolean;
  /** Automatically watch Windows/OS Downloads folder for newly downloaded model packs */
  autoWatchDownloads: boolean;
  /** Optional scheduled companion shift (Morning Selena, Afternoon Melusine, Evening/Night Draco) */
  autoRotateShift: boolean;
  performanceTier: PerformanceTier;
  physicsEnabled: boolean;
  movementMode: MovementMode;
  /** Legacy/synced active scale for backward compatibility */
  modelScale: number;
  /** Independent scale factor for 2D sprite stage [0.55, 1.65] */
  scale2D: number;
  /** Independent scale factor for 3D WebGL stage [0.55, 1.65] */
  scale3D: number;
  soundEnabled: boolean;
  soundVolume: number;
  voiceLanguage: 'zh' | 'jp';
  ttsFallbackEnabled: boolean;
  autoSleepOnFullscreen: boolean;
  pomodoroFocusMin: number;
  pomodoroBreakMin: number;
  waterReminderMin: number;
  launchOnStartup: boolean;
}

export interface BondState {
  resonance: number;
  interactions: number;
  completedPomodoros: number;
  companionMinutes: number;
  unlockedLetterIds: string[];
}

export interface ImportedPackageResult {
  coating: CoatingAsset;
}

export interface SelenaElectronAPI {
  isElectron: true;
  platform: string;
  setIgnoreMouseEvents: (ignore: boolean, options?: { forward?: boolean }) => void;
  movePetWindowBy: (dx: number, dy: number) => void;
  setPetWindowSize: (width: number, height: number) => void;
  openWardrobeWindow: (tab?: string) => void;
  closeWardrobeWindow: () => void;
  hidePetWindow: () => void;
  openExternalUrl: (url: string) => void;
  setMovementMode: (mode: MovementMode) => void;
  setStrollAllowed: (allowed: boolean) => void;
  setStrollPaused: (paused: boolean) => void;
  setLaunchOnStartup: (enabled: boolean) => void;
  setAutoSleepOnFullscreen: (enabled: boolean) => void;
  setShowHiddenForms: (show: boolean) => void;
  setAutoWatchDownloads: (enabled: boolean) => void;
  scanDownloadsNow: () => Promise<{ imported: CoatingAsset[]; scannedFiles: number }>;
  loadPersistedState: () => Promise<{
    settings: Partial<AppSettings> | null;
    bond: Partial<BondState> | null;
    coatings: CoatingAsset[];
    vmds: VmdMotionAsset[];
    voices: VoiceAsset[];
  }>;
  saveSettings: (settings: AppSettings) => Promise<void>;
  saveBond: (bond: BondState) => Promise<void>;
  importModelDialog: (formId: FormId, customName?: string) => Promise<CoatingAsset | null>;
  importModelFromPath: (filePath: string, formId: FormId, customName?: string) => Promise<CoatingAsset | null>;
  deleteCoating: (coatingId: string) => Promise<void>;
  importVmdDialog: () => Promise<VmdMotionAsset | null>;
  deleteVmd: (vmdId: string) => Promise<void>;
  importVoiceDialog: (target: { event?: VoiceEventType; lineId?: string; formId?: FormId }) => Promise<VoiceAsset | null>;
  importVoiceBatchDialog: (formId: FormId) => Promise<{ voices: VoiceAsset[]; matchedCount: number; totalFiles: number }>;
  deleteVoice: (voiceId: string) => Promise<void>;
  broadcastStateSync: (payload: { type: string; data?: unknown }) => void;
  onMainEvent: (callback: (event: { type: string; payload?: unknown }) => void) => () => void;
}

declare global {
  interface Window {
    selenaAPI?: SelenaElectronAPI;
  }
}
