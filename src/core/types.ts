export type FormId = 'tempest' | 'capriccio' | 'pianissimo' | 'opera' | 'siren';

export type ModelFormat = 'sprite2d' | 'procedural' | 'pmx' | 'vrm' | 'glb';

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

export interface FormPalette3D {
  hair: number;
  hairTip: number;
  eye: number;
  skin: number;
  dressPrimary: number;
  dressSecondary: number;
  accentMetal: number;
  ribbon: number;
  instrumentPrimary: number;
  instrumentAccent: number;
  aura: number;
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

export interface FormDefinition {
  id: FormId;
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
  palette3D: FormPalette3D;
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
  formId: FormId;
  title: string;
  subtitle: string;
  unlockBond: number;
  paragraphs: string[];
  signOff: string;
}

export interface AppSettings {
  activeFormId: FormId;
  activeCoatingByForm: Record<FormId, string>;
  /** Whether to show hidden/story boss form (Siren) in wheel, top bar, and shortcuts */
  showHiddenForms: boolean;
  /** Automatically watch Windows/OS Downloads folder for newly downloaded Selena model packs */
  autoWatchDownloads: boolean;
  performanceTier: PerformanceTier;
  physicsEnabled: boolean;
  movementMode: MovementMode;
  modelScale: number;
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
