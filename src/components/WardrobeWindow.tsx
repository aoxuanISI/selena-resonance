import React, { useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Check,
  ChevronDown,
  ChevronRight,
  ExternalLink,
  EyeOff,
  Film,
  FolderUp,
  Heart,
  Layers,
  Lock,
  Play,
  Search,
  Settings,
  Sparkles,
  Square,
  Trash2,
  Upload,
  Volume2,
  X,
} from 'lucide-react';
import { audioEngine } from '../core/audioEngine';
import {
  ALL_FORMS,
  APLAYBOX_OFFICIAL_PROFILE,
  CHARACTERS,
  CHARACTER_ORDER,
  FGO_MMD_COMMUNITY_GUIDE,
  getCharacterOfForm,
  HIDDEN_FORM_IDS,
  POETIC_LETTERS,
  SELENA_FORMS,
} from '../core/forms';
import { getBundledVoiceMeta, hasBundledVoice } from '../core/bundledVoices';
import {
  OFFICIAL_VA_INFO,
  OFFICIAL_VOICE_LINES,
  OfficialVoiceCategory,
  OfficialVoiceLine,
  VOICE_CATEGORY_LABELS,
} from '../core/officialVoices';
import {
  FORMS_WITH_CHIBI_WALK,
  FORMS_WITH_FULLBODY_SPRITE,
  isChibiActive,
  resolveChibiWalkSheetUrl,
  resolveEffectiveSprite2DVariant,
  resolveSpriteUrl,
} from '../core/spriteMeta';
import {
  importWebModelFiles,
  importWebVmdFile,
  importWebVoiceBatch,
  importWebVoiceFile,
} from '../core/storage';
import {
  ActionState,
  AppSettings,
  BondState,
  CharacterId,
  CoatingAsset,
  FormId,
  PerformanceTier,
  RenderModePreference,
  VmdMotionAsset,
  VoiceAsset,
} from '../core/types';

export type WardrobeTab = 'forms' | 'motions' | 'voices' | 'letters' | 'settings';

interface WardrobeWindowProps {
  standalone?: boolean;
  initialTab?: WardrobeTab;
  settings: AppSettings;
  bond: BondState;
  coatings: CoatingAsset[];
  vmds: VmdMotionAsset[];
  voices: VoiceAsset[];
  hasPmxLoaded?: boolean;
  is3DMode?: boolean;
  onSelectForm: (formId: FormId) => void;
  onSelectCoating: (formId: FormId, coatingId: string) => void;
  onAddCoating: (coating: CoatingAsset) => void;
  onDeleteCoating: (coatingId: string) => void;
  onAddVmd: (vmd: VmdMotionAsset) => void;
  onDeleteVmd: (vmdId: string) => void;
  onPlayVmd: (vmd: VmdMotionAsset) => void;
  onStopVmd: () => void;
  onTriggerAction: (action: ActionState) => void;
  onSpeakOfficialLine: (line: OfficialVoiceLine) => void;
  onAddVoice: (voice: VoiceAsset) => void;
  onAddVoicesBatch: (voices: VoiceAsset[]) => void;
  onDeleteVoice: (voiceId: string) => void;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onResetView?: () => void;
  onClose?: () => void;
}

const VOICE_CATEGORIES: Array<OfficialVoiceCategory | 'all'> = [
  'all',
  'entry',
  'greeting',
  'affection',
  'interact',
  'companion',
  'combat',
  'system',
];

export const WardrobeWindow: React.FC<WardrobeWindowProps> = ({
  standalone = false,
  initialTab = 'forms',
  settings,
  bond,
  coatings,
  vmds,
  voices,
  hasPmxLoaded = false,
  is3DMode = false,
  onSelectForm,
  onSelectCoating,
  onAddCoating,
  onDeleteCoating,
  onAddVmd,
  onDeleteVmd,
  onPlayVmd,
  onStopVmd,
  onTriggerAction,
  onSpeakOfficialLine,
  onAddVoice,
  onAddVoicesBatch,
  onDeleteVoice,
  onUpdateSettings,
  onResetView,
  onClose,
}) => {
  const [tab, setTab] = useState<WardrobeTab>(initialTab);
  const initialSelectedForm: FormId =
    HIDDEN_FORM_IDS.includes(settings.activeFormId) && !settings.showHiddenForms
      ? CHARACTERS[getCharacterOfForm(settings.activeFormId)].defaultFormId
      : settings.activeFormId;
  const [selectedFormId, setSelectedFormId] = useState<FormId>(initialSelectedForm);
  const [selectedCharacterId, setSelectedCharacterId] = useState<CharacterId>(
    getCharacterOfForm(initialSelectedForm),
  );
  // Hidden story boss drawer (Siren / Queen Draco) stays collapsed by default unless one is currently active
  const [hiddenDrawerOpen, setHiddenDrawerOpen] = useState<boolean>(
    HIDDEN_FORM_IDS.includes(settings.activeFormId),
  );

  const [customCoatingName, setCustomCoatingName] = useState('');
  const [importBusy, setImportBusy] = useState(false);
  const [importFeedback, setImportFeedback] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);
  const [selectedLetterId, setSelectedLetterId] = useState<string>(POETIC_LETTERS[0].id);
  const [letterCharFilter, setLetterCharFilter] = useState<CharacterId | 'all'>('all');

  // Official Voice Archive state
  const initialVoiceForm: FormId = HIDDEN_FORM_IDS.includes(settings.activeFormId)
    ? CHARACTERS[getCharacterOfForm(settings.activeFormId)].defaultFormId
    : settings.activeFormId;
  const [voiceFormId, setVoiceFormId] = useState<FormId>(initialVoiceForm);
  const [voiceCharacterId, setVoiceCharacterId] = useState<CharacterId>(
    getCharacterOfForm(initialVoiceForm),
  );
  const [voiceCategory, setVoiceCategory] = useState<OfficialVoiceCategory | 'all'>('all');
  const [voiceQuery, setVoiceQuery] = useState('');
  const [voiceBatchNote, setVoiceBatchNote] = useState<string | null>(null);
  const [playingLineId, setPlayingLineId] = useState<string | null>(null);

  const modelInputRef = useRef<HTMLInputElement>(null);
  const vmdInputRef = useRef<HTMLInputElement>(null);
  const voiceSingleInputRef = useRef<HTMLInputElement>(null);
  const voiceBatchInputRef = useRef<HTMLInputElement>(null);
  const pendingVoiceLineRef = useRef<{ lineId: string; formId: FormId } | null>(null);

  const form = ALL_FORMS[selectedFormId] ?? ALL_FORMS.pianissimo;
  const selectedChar = CHARACTERS[selectedCharacterId];
  const activeTheme = (ALL_FORMS[settings.activeFormId] ?? ALL_FORMS.pianissimo).theme;

  const formCoatings = useMemo(
    () => coatings.filter((c) => c.formId === selectedFormId),
    [coatings, selectedFormId],
  );
  const selected2DVariant = resolveEffectiveSprite2DVariant(
    selectedFormId,
    settings.sprite2DVariant,
    settings.sprite2DVariantByForm,
  );
  const hasSelectedFullbody = FORMS_WITH_FULLBODY_SPRITE.has(selectedFormId);
  const hasSelectedChibi = FORMS_WITH_CHIBI_WALK.has(selectedFormId);
  const activeDesktopCoatingId = settings.activeCoatingByForm[settings.activeFormId] ?? 'builtin';
  const activeDesktopCoating = coatings.find((c) => c.id === activeDesktopCoatingId) ?? null;
  const activeDesktopCustom2D = Boolean(
    activeDesktopCoating && activeDesktopCoating.id !== 'builtin' && activeDesktopCoating.format === 'sprite2d',
  );
  const canStrollDesktop = is3DMode || (!activeDesktopCustom2D && FORMS_WITH_CHIBI_WALK.has(settings.activeFormId));

  const totalOfficialLines = useMemo(() => {
    const uniqueIds = new Set<string>();
    for (const list of Object.values(OFFICIAL_VOICE_LINES)) {
      for (const line of list) {
        uniqueIds.add(line.sourceId ?? line.id);
      }
    }
    return uniqueIds.size;
  }, []);

  const voiceCharForms = useMemo(() => {
    const cDef = CHARACTERS[voiceCharacterId];
    const base = cDef.classes.flatMap((c) => c.formIds);
    if ((settings.showHiddenForms || hiddenDrawerOpen) && cDef.hiddenFormIds.length > 0) {
      return [...base, ...cDef.hiddenFormIds];
    }
    return base;
  }, [voiceCharacterId, settings.showHiddenForms, hiddenDrawerOpen]);

  const voiceFormLines = useMemo(() => OFFICIAL_VOICE_LINES[voiceFormId] ?? [], [voiceFormId]);
  const voiceBoundMap = useMemo(() => {
    const map = new Map<string, VoiceAsset>();
    for (const v of voices) {
      if (v.lineId) map.set(v.lineId, v);
    }
    return map;
  }, [voices]);

  const filteredVoiceLines = useMemo(() => {
    const q = voiceQuery.trim().toLowerCase();
    return voiceFormLines.filter((line) => {
      if (voiceCategory !== 'all' && line.category !== voiceCategory) return false;
      if (!q) return true;
      return (
        line.title.toLowerCase().includes(q) ||
        line.zh.toLowerCase().includes(q) ||
        (line.jp && line.jp.toLowerCase().includes(q)) ||
        (line.en && line.en.toLowerCase().includes(q))
      );
    });
  }, [voiceFormLines, voiceCategory, voiceQuery]);

  const boundCountForVoiceForm = useMemo(
    () => voiceFormLines.filter((l) => voiceBoundMap.has(l.id)).length,
    [voiceFormLines, voiceBoundMap],
  );
  const bundledCountForVoiceForm = useMemo(
    () => voiceFormLines.filter((l) => hasBundledVoice(l.id, l.sourceId)).length,
    [voiceFormLines],
  );
  const readyAudioCountForVoiceForm = useMemo(
    () => voiceFormLines.filter((l) => voiceBoundMap.has(l.id) || hasBundledVoice(l.id, l.sourceId)).length,
    [voiceFormLines, voiceBoundMap],
  );

  const filteredLetters = useMemo(
    () =>
      letterCharFilter === 'all'
        ? POETIC_LETTERS
        : POETIC_LETTERS.filter((l) => l.characterId === letterCharFilter),
    [letterCharFilter],
  );

  const openExternal = (url: string) => {
    if (window.selenaAPI?.isElectron) {
      window.selenaAPI.openExternalUrl(url);
    } else {
      window.open(url, '_blank', 'noopener,noreferrer');
    }
  };

  const handleToggleHiddenForms = (show: boolean) => {
    const patch: Partial<AppSettings> = { showHiddenForms: show };
    if (!show && HIDDEN_FORM_IDS.includes(settings.activeFormId)) {
      const fallback = CHARACTERS[getCharacterOfForm(settings.activeFormId)].defaultFormId;
      patch.activeFormId = fallback;
      setSelectedFormId(fallback);
      if (HIDDEN_FORM_IDS.includes(voiceFormId)) setVoiceFormId(fallback);
    }
    onUpdateSettings(patch);
  };

  const handleImportModelClick = async () => {
    setImportFeedback(null);
    if (window.selenaAPI?.isElectron) {
      setImportBusy(true);
      try {
        const imported = await window.selenaAPI.importModelDialog(selectedFormId, customCoatingName || undefined);
        if (imported) {
          onAddCoating(imported);
          onSelectForm(selectedFormId);
          onSelectCoating(selectedFormId, imported.id);
          setCustomCoatingName('');
          setImportFeedback({ kind: 'ok', text: `已导入并应用涂装「${imported.name}」` });
        }
      } catch (err) {
        setImportFeedback({
          kind: 'err',
          text: err instanceof Error ? err.message : '导入模型失败',
        });
      } finally {
        setImportBusy(false);
      }
      return;
    }
    modelInputRef.current?.click();
  };

  const handleWebFilesImport = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setImportBusy(true);
    setImportFeedback(null);
    try {
      const files = Array.from(fileList);
      const imported = await importWebModelFiles(files, selectedFormId, customCoatingName || undefined);
      if (imported) {
        onAddCoating(imported);
        onSelectForm(selectedFormId);
        onSelectCoating(selectedFormId, imported.id);
        setCustomCoatingName('');
        setImportFeedback({ kind: 'ok', text: `已解析并应用模型/涂装「${imported.name}」` });
      }
    } catch (err) {
      setImportFeedback({
        kind: 'err',
        text: err instanceof Error ? err.message : '无法解析模型文件',
      });
    } finally {
      setImportBusy(false);
    }
  };

  const handleDropModel = async (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const files = e.dataTransfer.files;
    if (!files || files.length === 0) return;

    if (window.selenaAPI?.isElectron) {
      const firstFile = files[0] as File & { path?: string };
      if (firstFile.path) {
        setImportBusy(true);
        setImportFeedback(null);
        try {
          const imported = await window.selenaAPI.importModelFromPath(
            firstFile.path,
            selectedFormId,
            customCoatingName || undefined,
          );
          if (imported) {
            onAddCoating(imported);
            onSelectForm(selectedFormId);
            onSelectCoating(selectedFormId, imported.id);
            setCustomCoatingName('');
            setImportFeedback({ kind: 'ok', text: `已导入并应用涂装「${imported.name}」` });
          }
        } catch (err) {
          setImportFeedback({
            kind: 'err',
            text: err instanceof Error ? err.message : '拖入导入失败',
          });
        } finally {
          setImportBusy(false);
        }
        return;
      }
    }
    await handleWebFilesImport(files);
  };

  const handleImportVmdClick = async () => {
    if (window.selenaAPI?.isElectron) {
      const imported = await window.selenaAPI.importVmdDialog();
      if (imported) onAddVmd(imported);
      return;
    }
    vmdInputRef.current?.click();
  };

  const handleBindSingleVoice = async (line: OfficialVoiceLine) => {
    if (window.selenaAPI?.isElectron) {
      const imported = await window.selenaAPI.importVoiceDialog({
        lineId: line.id,
        formId: line.formId,
      });
      if (imported) {
        onAddVoice(imported);
        setVoiceBatchNote(`已为「${line.title}」绑定原声音频：${imported.name}`);
      }
      return;
    }
    pendingVoiceLineRef.current = { lineId: line.id, formId: line.formId };
    voiceSingleInputRef.current?.click();
  };

  const handleBatchImportVoices = async () => {
    setVoiceBatchNote(null);
    if (window.selenaAPI?.isElectron) {
      const res = await window.selenaAPI.importVoiceBatchDialog(voiceFormId);
      if (res.totalFiles > 0) {
        if (res.voices.length > 0) onAddVoicesBatch(res.voices);
        setVoiceBatchNote(
          `批量扫描 ${res.totalFiles} 个音频文件，成功自动匹配绑定 ${res.matchedCount} 条「${SELENA_FORMS[voiceFormId].shortName}」官方语音！`,
        );
      }
      return;
    }
    voiceBatchInputRef.current?.click();
  };

  const handlePlayLine = (line: OfficialVoiceLine) => {
    setPlayingLineId(line.id);
    if (standalone && !window.selenaAPI?.isElectron) {
      audioEngine.setConfig(settings.soundEnabled, settings.soundVolume, {
        ttsFallbackEnabled: settings.ttsFallbackEnabled,
        voiceLanguage: settings.voiceLanguage,
      });
      audioEngine.playOfficialLine({
        lineId: line.id,
        sourceId: line.sourceId,
        formId: line.formId,
        textZh: line.zh,
        textJp: line.jp,
        voices,
      });
    }
    onSpeakOfficialLine(line);
    window.setTimeout(() => {
      setPlayingLineId((cur) => (cur === line.id ? null : cur));
    }, 1800);
  };

  const bondLevel = Math.floor(bond.resonance / 40) + 1;
  const bondProgress = ((bond.resonance % 40) / 40) * 100;
  const selectedLetter = POETIC_LETTERS.find((l) => l.id === selectedLetterId) ?? POETIC_LETTERS[0];
  const isLetterUnlocked =
    bond.unlockedLetterIds.includes(selectedLetter.id) || bond.resonance >= selectedLetter.unlockBond;

  const navItems: Array<{ id: WardrobeTab; label: string; icon: React.ReactNode }> = [
    { id: 'forms', label: '角色与形态', icon: <Layers className="w-4 h-4" /> },
    { id: 'voices', label: '官方语音图鉴', icon: <Volume2 className="w-4 h-4" /> },
    { id: 'motions', label: '动作与 VMD', icon: <Film className="w-4 h-4" /> },
    { id: 'letters', label: '羁绊与典藏', icon: <BookOpen className="w-4 h-4" /> },
    { id: 'settings', label: '桌面与性能', icon: <Settings className="w-4 h-4" /> },
  ];

  const shellClass = standalone
    ? 'w-full h-full flex flex-col bg-[#090b16] text-slate-100'
    : 'opera-glass pointer-events-auto w-[min(960px,95vw)] h-[min(680px,91vh)] rounded-3xl flex flex-col overflow-hidden text-slate-100';

  const renderFormCard = (fId: FormId) => {
    const f = ALL_FORMS[fId];
    const isCurrentDesktop = settings.activeFormId === fId;
    const isSelected = selectedFormId === fId;
    const count = coatings.filter((c) => c.formId === fId).length;
    const voiceCount = OFFICIAL_VOICE_LINES[fId]?.length ?? 0;

    return (
      <button
        key={fId}
        type="button"
        onClick={() => {
          setSelectedFormId(fId);
          setSelectedCharacterId(f.characterId);
          onSelectForm(fId);
        }}
        style={{
          borderColor: isSelected ? f.theme.primary : 'rgba(255,255,255,0.08)',
          background: isSelected
            ? `linear-gradient(135deg, ${f.theme.glow}30, rgba(16,18,32,0.85))`
            : 'rgba(255,255,255,0.03)',
        }}
        className="w-full text-left p-2.5 rounded-2xl border transition hover:border-white/25 flex items-center gap-2.5"
      >
        <div
          className="w-11 h-11 rounded-xl overflow-hidden border shrink-0 bg-black/40"
          style={{ borderColor: `${f.theme.primary}88` }}
        >
          <img
            src={`./sprites/thumb_${fId}.webp`}
            alt={f.fullName}
            className="w-full h-full object-cover object-top"
            draggable={false}
          />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between gap-1">
            <span className="font-serif font-semibold text-sm text-white truncate">
              {f.shortName} · {f.ascensionLabel}
            </span>
            {isCurrentDesktop && (
              <span
                className="text-[10px] px-1.5 py-0.5 rounded-full font-medium shrink-0"
                style={{ background: `${f.theme.primary}30`, color: f.theme.accent }}
              >
                出场中
              </span>
            )}
          </div>
          <div className="mt-0.5 flex items-center justify-between text-[11px] text-white/55">
            <span className="truncate">{f.classification}</span>
            <span className="font-mono text-[10px] shrink-0 ml-1">
              {count > 0 ? `+${count}涂装` : `${voiceCount}语音`}
            </span>
          </div>
        </div>
      </button>
    );
  };

  return (
    <div className={standalone ? 'w-screen h-screen overflow-hidden' : 'fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-sm p-3'}>
      <div className={shellClass}>
        {/* Top Opera Header Bar */}
        <div
          className="px-5 py-3.5 border-b border-white/10 flex items-center justify-between shrink-0 opera-staff-bg"
          style={{
            background: `linear-gradient(90deg, ${activeTheme.glow}26 0%, rgba(12,14,26,0.92) 58%, ${activeTheme.primary}18 100%)`,
          }}
        >
          <div className="flex items-center gap-3">
            <div
              className="w-9 h-9 rounded-xl flex items-center justify-center border"
              style={{
                borderColor: activeTheme.primary,
                background: `${activeTheme.glow}33`,
                boxShadow: `0 0 18px ${activeTheme.glow}55`,
              }}
            >
              <Sparkles className="w-4.5 h-4.5" style={{ color: activeTheme.accent }} />
            </div>
            <div>
              <h1 className="font-serif text-base font-semibold tracking-wide opera-glow-text">
                星穹回响 v{__APP_VERSION__} · 形态涂装馆
              </h1>
              <p className="text-[11px] text-white/60">
                赛琳娜 · 妖精骑士兰斯洛特 · 德拉科 — 17 套立绘/3D涂装、{totalOfficialLines} 条中/日官方语音与羁绊典藏
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="hidden sm:inline-flex items-center gap-1.5 text-[11px] px-2.5 py-1 rounded-full bg-white/5 border border-white/10 text-white/80">
              <Heart className="w-3 h-3 text-rose-400" />
              共鸣 Lv.{bondLevel}（{bond.resonance}）
            </span>
            {onClose && (
              <button
                type="button"
                onClick={onClose}
                className="p-2 rounded-xl bg-white/5 hover:bg-white/15 border border-white/10 text-white/75 hover:text-white transition"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="px-5 py-2 border-b border-white/10 flex items-center gap-1.5 overflow-x-auto shrink-0 bg-black/25">
          {navItems.map((item) => {
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                style={
                  active
                    ? {
                        borderColor: activeTheme.primary,
                        background: `${activeTheme.glow}33`,
                        color: '#ffffff',
                      }
                    : undefined
                }
                className={`px-3.5 py-1.5 rounded-xl border text-xs font-medium flex items-center gap-1.5 whitespace-nowrap transition ${
                  active
                    ? 'shadow-sm'
                    : 'border-transparent text-white/65 hover:text-white hover:bg-white/5'
                }`}
              >
                {item.icon}
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5">
          {/* TAB 1: CHARACTERS, FORMS & COATINGS */}
          {tab === 'forms' && (
            <div className="space-y-4">
              {/* Character Selector Ribbon */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {CHARACTER_ORDER.map((cId) => {
                  const cDef = CHARACTERS[cId];
                  const active = selectedCharacterId === cId;
                  const primaryCount = cDef.classes.reduce((sum, c) => sum + c.formIds.length, 0);
                  return (
                    <button
                      key={cId}
                      type="button"
                      onClick={() => {
                        setSelectedCharacterId(cId);
                        if (getCharacterOfForm(selectedFormId) !== cId) {
                          setSelectedFormId(cDef.defaultFormId);
                          onSelectForm(cDef.defaultFormId);
                        }
                      }}
                      style={
                        active
                          ? {
                              borderColor: cDef.accentColor,
                              background: `linear-gradient(135deg, ${cDef.glowColor}33, rgba(16,18,32,0.88))`,
                            }
                          : undefined
                      }
                      className="p-2.5 rounded-2xl border border-white/10 bg-white/[0.03] hover:border-white/25 transition flex items-center gap-2.5 text-left"
                    >
                      <img
                        src={`./sprites/thumb_${cDef.defaultFormId}.webp`}
                        alt={cDef.name}
                        className="w-10 h-10 rounded-full object-cover object-top border shrink-0 bg-black/40"
                        style={{ borderColor: `${cDef.accentColor}99` }}
                        draggable={false}
                      />
                      <div className="min-w-0 flex-1">
                        <div className="font-serif text-xs font-semibold text-white truncate">
                          {cDef.name}
                        </div>
                        <div className="text-[10px] text-white/55 truncate mt-0.5">
                          {cDef.sourceGame} · {primaryCount} 形态
                          {cDef.hiddenFormIds.length > 0 ? ' + 隐藏' : ''}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
                {/* Left rail: Active Character's Classes + Folded Story Boss Drawer */}
                <div className="md:col-span-4 space-y-3">
                  {selectedChar.classes.map((cls) => (
                    <div key={cls.id} className="space-y-1.5">
                      <div className="flex items-center justify-between px-1">
                        <span className="text-[11px] font-semibold tracking-wider text-white/75">
                          {cls.label}
                        </span>
                        <span className="text-[10px] text-white/40 truncate ml-2">{cls.subtitle}</span>
                      </div>
                      {cls.formIds.map((fId) => renderFormCard(fId))}
                    </div>
                  ))}

                  {/* Collapsible / Hidden Story Boss Section (Selena -> Siren; Draco -> Queen Draco) */}
                  {selectedChar.hiddenFormIds.length > 0 && (
                    <div className="pt-2 mt-2 border-t border-white/10">
                      <button
                        type="button"
                        onClick={() => setHiddenDrawerOpen((o) => !o)}
                        className="w-full px-2.5 py-2 rounded-xl bg-white/[0.025] hover:bg-white/[0.06] border border-white/10 flex items-center justify-between text-xs text-white/65 hover:text-white/90 transition"
                      >
                        <span className="flex items-center gap-1.5">
                          {hiddenDrawerOpen ? (
                            <ChevronDown className="w-3.5 h-3.5" />
                          ) : (
                            <ChevronRight className="w-3.5 h-3.5" />
                          )}
                          <EyeOff className="w-3.5 h-3.5 text-rose-400/75" />
                          <span>剧情隐藏形态（已折叠）</span>
                        </span>
                        <span className="text-[10px] font-mono text-white/40">
                          {settings.showHiddenForms ? '已公开' : '仅此处可见'}
                        </span>
                      </button>

                      {hiddenDrawerOpen && (
                        <div className="mt-2 space-y-2 pl-1">
                          {selectedChar.hiddenFormIds.map((fId) => renderFormCard(fId))}
                          <label className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl bg-black/25 border border-white/10 text-[11px] text-white/70 cursor-pointer">
                            <span>在轮盘与快捷键中展示隐藏 Boss</span>
                            <input
                              type="checkbox"
                              checked={settings.showHiddenForms}
                              onChange={(e) => handleToggleHiddenForms(e.target.checked)}
                              className="accent-rose-400"
                            />
                          </label>
                        </div>
                      )}
                    </div>
                  )}
                </div>

              {/* Right detail: coating manager + official Aplaybox guide */}
              <div className="md:col-span-8 space-y-4">
                <div
                  className="p-4 rounded-2xl border flex items-center gap-4"
                  style={{
                    borderColor: `${form.theme.primary}44`,
                    background: `linear-gradient(135deg, ${form.theme.glow}1f, rgba(15,18,32,0.72))`,
                  }}
                >
                  <div
                    className="w-16 h-20 rounded-xl overflow-hidden border shrink-0 bg-black/35 hidden sm:flex items-center justify-center"
                    style={{ borderColor: `${form.theme.primary}66` }}
                  >
                    {isChibiActive(selectedFormId, selected2DVariant) ? (
                      <div
                        aria-label={`${form.fullName} Q版小人预览`}
                        className="w-16 h-16 shrink-0"
                        style={{
                          backgroundImage: `url("${resolveChibiWalkSheetUrl(selectedFormId)}")`,
                          backgroundSize: '400% 100%',
                          backgroundPosition: '0% 0%',
                          backgroundRepeat: 'no-repeat',
                        }}
                      />
                    ) : (
                      <img
                        src={resolveSpriteUrl(selectedFormId, selected2DVariant)}
                        alt={form.fullName}
                        className="w-full h-full object-contain"
                        draggable={false}
                      />
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <div className="text-[11px] uppercase tracking-widest" style={{ color: form.theme.accent }}>
                          {form.englishName} · {form.instrumentName}
                        </div>
                        <h2 className="font-serif text-lg font-semibold text-white mt-0.5">
                          {form.fullName}
                        </h2>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            setVoiceCharacterId(form.characterId);
                            setVoiceFormId(selectedFormId);
                            setTab('voices');
                          }}
                          className="px-3 py-1.5 rounded-xl border border-white/15 bg-white/5 hover:bg-white/15 text-xs text-white/85 flex items-center gap-1 transition"
                        >
                          <Volume2 className="w-3.5 h-3.5" />
                          <span>{OFFICIAL_VOICE_LINES[selectedFormId].length} 条语音</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onSelectForm(selectedFormId)}
                          className="px-3.5 py-1.5 rounded-xl text-xs font-medium text-white transition"
                          style={{
                            background: `linear-gradient(135deg, ${form.theme.glow}, ${form.theme.primary})`,
                          }}
                        >
                          展开此形态
                        </button>
                      </div>
                    </div>
                    <p className="text-xs text-white/75 mt-2 leading-relaxed">{form.description}</p>
                  </div>
                </div>

                {/* Zero-Download Assurance + Official Aplaybox Auto-Capture Guide */}
                <div className="p-4 rounded-2xl border border-white/10 bg-white/[0.03] space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="text-xs font-semibold text-white flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5" style={{ color: form.theme.primary }} />
                      <span>开箱即用动态立绘 · 可选 3D 零拖拽自动换装</span>
                    </div>
                    <span className="text-[10px] px-2 py-0.5 rounded-md bg-emerald-500/15 text-emerald-200 border border-emerald-400/25">
                      {settings.autoWatchDownloads ? '下载目录自动捕手：已开启' : '自动捕手：已暂停'}
                    </span>
                  </div>
                  <p className="text-[11px] text-white/70 leading-relaxed">
                    {form.aplayboxHint}{' '}
                    <strong className="text-white/90">无需解压、无需拖拽</strong>——桌宠会自动监听系统「下载」文件夹并识别赛琳娜 / 梅柳齐娜 / 德拉科模型包自动换上。
                  </p>
                  <div className="flex flex-wrap items-center gap-2 pt-0.5">
                    {window.selenaAPI?.isElectron && (
                      <button
                        type="button"
                        disabled={importBusy}
                        onClick={async () => {
                          setImportBusy(true);
                          setImportFeedback(null);
                          try {
                            const res = await window.selenaAPI!.scanDownloadsNow();
                            if (res.imported.length > 0) {
                              setImportFeedback({
                                kind: 'ok',
                                text: `已从下载目录自动捕获并换装 ${res.imported.length} 个模型：${res.imported
                                  .map((c) => c.name)
                                  .join('、')}`,
                              });
                            } else {
                              setImportFeedback({
                                kind: 'ok',
                                text: `已扫描下载目录（${res.scannedFiles} 个文件），暂未发现新的角色 3D 模型包`,
                              });
                            }
                          } catch (err) {
                            setImportFeedback({
                              kind: 'err',
                              text: err instanceof Error ? err.message : '扫描下载目录失败',
                            });
                          } finally {
                            setImportBusy(false);
                          }
                        }}
                        className="px-3 py-1.5 rounded-xl text-xs font-medium text-white flex items-center gap-1.5 transition disabled:opacity-50"
                        style={{
                          background: `linear-gradient(135deg, ${form.theme.glow}, ${form.theme.primary})`,
                        }}
                      >
                        <Search className="w-3.5 h-3.5" />
                        <span>立即扫描「下载」目录</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() =>
                        openExternal(
                          form.characterId === 'selena' ? APLAYBOX_OFFICIAL_PROFILE : FGO_MMD_COMMUNITY_GUIDE,
                        )
                      }
                      className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-xs text-white flex items-center gap-1.5 transition"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      <span>
                        {form.characterId === 'selena' ? '战双官方模之屋主页' : '模之屋 FGO 3D 模型检索'}
                      </span>
                    </button>
                    {form.aplayboxFeaturedUrl && (
                      <button
                        type="button"
                        onClick={() => openExternal(form.aplayboxFeaturedUrl!)}
                        className="px-3 py-1.5 rounded-xl border text-xs flex items-center gap-1.5 transition"
                        style={{
                          borderColor: `${form.theme.primary}66`,
                          color: form.theme.accent,
                          background: `${form.theme.glow}22`,
                        }}
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        <span>直达「希声｜汐光曳影」官方 PMX</span>
                      </button>
                    )}
                  </div>
                </div>

                {/* Drag & Drop 3D Model / Coating Importer */}
                <div
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={handleDropModel}
                  className="p-4 rounded-2xl border border-dashed border-white/25 hover:border-white/45 bg-black/25 transition space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <FolderUp className="w-4 h-4" style={{ color: form.theme.primary }} />
                      <span className="text-xs font-medium text-white">
                        拖入或选择 3D 模型 / 透明立绘作为「{form.shortName}」新涂装
                      </span>
                    </div>
                    <span className="text-[10px] font-mono text-white/50">
                      支持 .zip(模之屋) / .pmx / .vrm / .glb / .png / .webp
                    </span>
                  </div>

                  <div className="flex flex-col sm:flex-row gap-2">
                    <input
                      type="text"
                      value={customCoatingName}
                      onChange={(e) => setCustomCoatingName(e.target.value)}
                      placeholder="可选：涂装自定义名称（如 汐光曳影 / 赤热偏位 / 天动说）"
                      className="flex-1 px-3 py-1.5 rounded-xl bg-black/40 border border-white/15 text-xs text-white placeholder:text-white/35 focus:outline-none focus:border-white/40"
                    />
                    <button
                      type="button"
                      disabled={importBusy}
                      onClick={handleImportModelClick}
                      className="px-4 py-1.5 rounded-xl text-xs font-medium text-white flex items-center justify-center gap-1.5 transition disabled:opacity-50"
                      style={{
                        background: `linear-gradient(135deg, ${form.theme.glow}, ${form.theme.primary})`,
                      }}
                    >
                      <Upload className="w-3.5 h-3.5" />
                      <span>{importBusy ? '解析中...' : '选择模型 / ZIP 导入'}</span>
                    </button>
                    <input
                      ref={modelInputRef}
                      type="file"
                      multiple
                      accept=".zip,.pmx,.pmd,.vrm,.glb,.gltf,.png,.webp,.jpg,.jpeg,.bmp,.tga,.sph,.spa"
                      className="hidden"
                      onChange={(e) => {
                        void handleWebFilesImport(e.target.files);
                        e.target.value = '';
                      }}
                    />
                  </div>

                  {importFeedback && (
                    <div
                      className={`text-[11px] px-3 py-1.5 rounded-xl ${
                        importFeedback.kind === 'ok'
                          ? 'bg-emerald-500/15 text-emerald-200 border border-emerald-400/25'
                          : 'bg-rose-500/15 text-rose-200 border border-rose-400/25'
                      }`}
                    >
                      {importFeedback.text}
                    </div>
                  )}
                </div>

                {/* Coating Slots List */}
                <div className="space-y-2">
                  <div className="text-[11px] uppercase tracking-widest text-white/45 px-1">
                    「{form.shortName}」已挂载涂装
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {(() => {
                      const isBuiltin = (settings.activeCoatingByForm[selectedFormId] ?? 'builtin') === 'builtin';
                      const fullbodySelected = isBuiltin && hasSelectedFullbody && selected2DVariant === 'fullbody';
                      const chibiSelected = isBuiltin && hasSelectedChibi && selected2DVariant === 'chibi';
                      const portraitSelected =
                        isBuiltin &&
                        selected2DVariant !== 'chibi' &&
                        (!hasSelectedFullbody || selected2DVariant === 'portrait');
                      return (
                        <>
                          {hasSelectedFullbody && (
                            <button
                              type="button"
                              onClick={() => {
                                onSelectForm(selectedFormId);
                                onSelectCoating(selectedFormId, 'builtin');
                                onUpdateSettings({
                                  sprite2DVariantByForm: {
                                    ...settings.sprite2DVariantByForm,
                                    [selectedFormId]: 'fullbody',
                                  },
                                  ...(selectedFormId === settings.activeFormId && settings.movementMode === 'stroll'
                                    ? { movementMode: 'stationed' }
                                    : {}),
                                });
                              }}
                              style={
                                fullbodySelected
                                  ? { borderColor: form.theme.primary, background: `${form.theme.glow}26` }
                                  : undefined
                              }
                              className="p-3 rounded-xl border border-white/10 bg-white/[0.03] text-left flex items-center justify-between hover:border-white/30 transition"
                            >
                              <div>
                                <div className="text-xs font-medium text-white">内置 2D 官方全身立绘（脚底对齐 · 眨眼微笑）</div>
                                <div className="text-[10px] text-white/50 mt-0.5">
                                  精修去白边 · 脚底接地微弹与投影 · 闭眼微笑差分 · 透明穿透
                                </div>
                              </div>
                              {fullbodySelected && <Check className="w-4 h-4 shrink-0" style={{ color: form.theme.primary }} />}
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() => {
                              onSelectForm(selectedFormId);
                              onSelectCoating(selectedFormId, 'builtin');
                              onUpdateSettings({
                                ...(hasSelectedFullbody || selected2DVariant === 'chibi'
                                  ? {
                                      sprite2DVariantByForm: {
                                        ...settings.sprite2DVariantByForm,
                                        [selectedFormId]: hasSelectedFullbody ? 'portrait' : 'fullbody',
                                      },
                                    }
                                  : {}),
                                ...(selectedFormId === settings.activeFormId && settings.movementMode === 'stroll'
                                  ? { movementMode: 'stationed' }
                                  : {}),
                              });
                            }}
                            style={
                              portraitSelected
                                ? { borderColor: form.theme.primary, background: `${form.theme.glow}26` }
                                : undefined
                            }
                            className="p-3 rounded-xl border border-white/10 bg-white/[0.03] text-left flex items-center justify-between hover:border-white/30 transition"
                          >
                            <div>
                              <div className="text-xs font-medium text-white">
                                {hasSelectedFullbody
                                  ? '内置纯 2D 近景立绘（半身特写 · 呼吸眨眼）'
                                  : '内置纯 2D 精绘立绘（零透视畸变 · 呼吸眨眼）'}
                              </div>
                              <div className="text-[10px] text-white/50 mt-0.5">
                                呼吸 / 眨眼 / 摸头表情差分 · 拖入 3D 包自动切真 3D
                              </div>
                            </div>
                            {portraitSelected && <Check className="w-4 h-4 shrink-0" style={{ color: form.theme.primary }} />}
                          </button>

                          {hasSelectedChibi && (
                            <button
                              type="button"
                              onClick={() => {
                                onSelectForm(selectedFormId);
                                onSelectCoating(selectedFormId, 'builtin');
                                onUpdateSettings({
                                  sprite2DVariantByForm: {
                                    ...settings.sprite2DVariantByForm,
                                    [selectedFormId]: 'chibi',
                                  },
                                });
                              }}
                              style={
                                chibiSelected
                                  ? { borderColor: form.theme.primary, background: `${form.theme.glow}26` }
                                  : undefined
                              }
                              className="p-3 rounded-xl border border-white/10 bg-white/[0.03] text-left flex items-center justify-between hover:border-white/30 transition"
                            >
                              <div>
                                <div className="text-xs font-medium text-white">
                                  内置 2D Q 版小人（4 帧迈步 · 支持任务栏散步）
                                </div>
                                <div className="text-[10px] text-white/50 mt-0.5">
                                  开启脚印按钮或 Alt+Shift+W 即可沿任务栏散步 · 悬停点击即停下互动
                                </div>
                              </div>
                              {chibiSelected && <Check className="w-4 h-4 shrink-0" style={{ color: form.theme.primary }} />}
                            </button>
                          )}
                        </>
                      );
                    })()}

                    {formCoatings.map((c) => {
                      const active = settings.activeCoatingByForm[selectedFormId] === c.id;
                      return (
                        <div
                          key={c.id}
                          style={
                            active
                              ? { borderColor: form.theme.primary, background: `${form.theme.glow}26` }
                              : undefined
                          }
                          className="p-3 rounded-xl border border-white/10 bg-white/[0.03] flex items-center justify-between gap-2"
                        >
                          <button
                            type="button"
                            onClick={() => {
                              onSelectForm(selectedFormId);
                              onSelectCoating(selectedFormId, c.id);
                            }}
                            className="flex-1 text-left min-w-0"
                          >
                            <div className="text-xs font-medium text-white truncate">{c.name}</div>
                            <div className="text-[10px] text-white/50 mt-0.5 uppercase font-mono">
                              {c.format} · {c.sourceNote || '自定义涂装'}
                            </div>
                          </button>
                          <div className="flex items-center gap-1 shrink-0">
                            {active && <Check className="w-4 h-4" style={{ color: form.theme.primary }} />}
                            <button
                              type="button"
                              onClick={() => onDeleteCoating(c.id)}
                              title="移除此涂装"
                              className="p-1.5 rounded-lg hover:bg-rose-500/20 text-white/45 hover:text-rose-300 transition"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
              </div>
            </div>
          )}

          {/* TAB 2: OFFICIAL VOICE ARCHIVE (667+ OFFICIAL CN+JP LINES) */}
          {tab === 'voices' && (
            <div className="space-y-4">
              {/* Row 1: Character Selector + VA Credits */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  {CHARACTER_ORDER.map((cId) => {
                    const cDef = CHARACTERS[cId];
                    const active = voiceCharacterId === cId;
                    return (
                      <button
                        key={cId}
                        type="button"
                        onClick={() => {
                          setVoiceCharacterId(cId);
                          setVoiceFormId(cDef.defaultFormId);
                          setVoiceCategory('all');
                        }}
                        style={
                          active
                            ? {
                                borderColor: cDef.accentColor,
                                background: `${cDef.glowColor}38`,
                                color: '#fff',
                              }
                            : undefined
                        }
                        className={`px-3 py-1.5 rounded-xl border text-xs flex items-center gap-1.5 transition ${
                          active
                            ? 'font-semibold'
                            : 'border-white/10 bg-white/[0.03] text-white/70 hover:text-white'
                        }`}
                      >
                        <img
                          src={`./sprites/thumb_${cDef.defaultFormId}.webp`}
                          alt={cDef.shortName}
                          className="w-4 h-4 rounded-full object-cover object-top"
                          draggable={false}
                        />
                        <span>{cDef.name}</span>
                      </button>
                    );
                  })}
                </div>

                <div className="text-[11px] text-white/65">
                  CV：{OFFICIAL_VA_INFO[voiceFormId].zh}（中）/ {OFFICIAL_VA_INFO[voiceFormId].jp}（日）
                </div>
              </div>

              {/* Row 2: Active Character's Form Pills */}
              <div className="flex flex-wrap items-center gap-1.5">
                {voiceCharForms.map((fId) => {
                  const f = ALL_FORMS[fId];
                  const active = voiceFormId === fId;
                  const totalLines = OFFICIAL_VOICE_LINES[fId]?.length ?? 0;
                  return (
                    <button
                      key={fId}
                      type="button"
                      onClick={() => {
                        setVoiceFormId(fId);
                        setVoiceCategory('all');
                      }}
                      style={
                        active
                          ? { borderColor: f.theme.primary, background: `${f.theme.glow}35`, color: '#fff' }
                          : undefined
                      }
                      className={`px-2.5 py-1 rounded-xl border text-xs flex items-center gap-1.5 transition ${
                        active
                          ? 'font-semibold'
                          : 'border-white/10 bg-white/[0.03] text-white/70 hover:text-white'
                      }`}
                    >
                      <img
                        src={`./sprites/thumb_${fId}.webp`}
                        alt={f.shortName}
                        className="w-4 h-4 rounded-full object-cover object-top"
                        draggable={false}
                      />
                      <span>{f.shortName}</span>
                      <span className="text-[10px] font-mono opacity-65">({totalLines})</span>
                    </button>
                  );
                })}
              </div>

              {/* Audio & Batch Official Voice Pack Controls */}
              <div className="p-3.5 rounded-2xl border border-white/10 bg-white/[0.03] space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-3">
                    <label className="flex items-center gap-1.5 text-xs text-white cursor-pointer">
                      <input
                        type="checkbox"
                        checked={settings.soundEnabled}
                        onChange={(e) => onUpdateSettings({ soundEnabled: e.target.checked })}
                        className="accent-sky-400"
                      />
                      <span>开启音效与语音</span>
                    </label>

                    <label
                      className="flex items-center gap-1.5 text-xs text-white/85 cursor-pointer"
                      title="在尚未导入本地声优 .mp3 文件时，使用系统温柔人声（如 Windows Xiaoxiao/Nanami）朗读官方台词"
                    >
                      <input
                        type="checkbox"
                        checked={settings.ttsFallbackEnabled}
                        onChange={(e) => onUpdateSettings({ ttsFallbackEnabled: e.target.checked })}
                        className="accent-sky-400"
                      />
                      <span>无原声时启用系统柔声朗读</span>
                    </label>

                    <div
                      className="flex items-center gap-1 bg-black/30 p-0.5 rounded-lg border border-white/10 text-[11px]"
                      title="赛琳娜支持中配（柳知萧）/ 日配（佐藤聪美）双语原声切换；FGO 角色使用官方日配原声"
                    >
                      <button
                        type="button"
                        onClick={() => onUpdateSettings({ voiceLanguage: 'zh' })}
                        className={`px-2 py-0.5 rounded-md transition ${
                          settings.voiceLanguage === 'zh' ? 'bg-white/20 text-white' : 'text-white/55'
                        }`}
                      >
                        中配 / 中文
                      </button>
                      <button
                        type="button"
                        onClick={() => onUpdateSettings({ voiceLanguage: 'jp' })}
                        className={`px-2 py-0.5 rounded-md transition ${
                          settings.voiceLanguage === 'jp' ? 'bg-white/20 text-white' : 'text-white/55'
                        }`}
                      >
                        日配 / 双语
                      </button>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 min-w-[155px]">
                    <span className="text-[11px] text-white/55">音量</span>
                    <input
                      type="range"
                      min={0}
                      max={1}
                      step={0.05}
                      value={settings.soundVolume}
                      onChange={(e) => onUpdateSettings({ soundVolume: Number(e.target.value) })}
                      className="flex-1 accent-sky-400"
                    />
                    <span className="text-[11px] font-mono text-white/75 w-8 text-right">
                      {Math.round(settings.soundVolume * 100)}%
                    </span>
                  </div>
                </div>

                {/* Batch import official local MP3/WAV pack */}
                <div className="pt-2.5 border-t border-white/10 flex flex-wrap items-center justify-between gap-2">
                  <div className="text-[11px] text-white/65">
                    <span className="text-white/90 font-medium">{OFFICIAL_VA_INFO[voiceFormId].source}</span>
                    {' · '}
                    内置官方原声：
                    <span className="font-mono text-sky-300">
                      {bundledCountForVoiceForm}/{voiceFormLines.length}
                    </span>
                    {boundCountForVoiceForm > 0 && (
                      <>
                        {' · '}
                        自定义覆盖：
                        <span className="font-mono text-emerald-300">
                          {boundCountForVoiceForm}
                        </span>
                        （可播 {readyAudioCountForVoiceForm}/{voiceFormLines.length}）
                      </>
                    )}
                    {voiceCharacterId === 'selena' ? (
                      <>
                        （支持自定义音频覆盖；本机战双客户端亦可用{' '}
                        <span className="font-mono text-sky-200">tools\一键提取战双赛琳娜语音.bat</span> 提取无损音频）
                      </>
                    ) : (
                      <>（已内置官方日配原声；亦可按中文台词名或编号 SV312/SV390/SV377 批量覆盖）</>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={handleBatchImportVoices}
                    className="px-3.5 py-1.5 rounded-xl text-xs font-medium text-white flex items-center gap-1.5 transition shrink-0"
                    style={{
                      background: `linear-gradient(135deg, ${SELENA_FORMS[voiceFormId].theme.glow}, ${SELENA_FORMS[voiceFormId].theme.primary})`,
                    }}
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>一键批量导入原声音频包</span>
                  </button>
                </div>

                {voiceBatchNote && (
                  <div className="text-[11px] px-3 py-1.5 rounded-xl bg-emerald-500/15 text-emerald-200 border border-emerald-400/25">
                    {voiceBatchNote}
                  </div>
                )}
              </div>

              {/* Category Filter Chips + Search */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1">
                  {VOICE_CATEGORIES.map((cat) => {
                    const active = voiceCategory === cat;
                    return (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => setVoiceCategory(cat)}
                        className={`px-2.5 py-1 rounded-lg text-[11px] transition ${
                          active
                            ? 'bg-white/20 text-white font-medium'
                            : 'bg-white/[0.03] text-white/60 hover:text-white hover:bg-white/10'
                        }`}
                      >
                        {cat === 'all' ? `全部 (${voiceFormLines.length})` : VOICE_CATEGORY_LABELS[cat]}
                      </button>
                    );
                  })}
                </div>

                <div className="relative min-w-[180px]">
                  <Search className="w-3.5 h-3.5 text-white/40 absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={voiceQuery}
                    onChange={(e) => setVoiceQuery(e.target.value)}
                    placeholder="搜索台词关键词..."
                    className="w-full pl-8 pr-3 py-1 rounded-xl bg-black/35 border border-white/15 text-xs text-white placeholder:text-white/35 focus:outline-none focus:border-white/40"
                  />
                </div>
              </div>

              {/* Official Voice Lines List */}
              <div className="space-y-2 max-h-[300px] overflow-y-auto pr-1">
                {filteredVoiceLines.map((line) => {
                  const bound = voiceBoundMap.get(line.id);
                  const bundledMeta = getBundledVoiceMeta(line.id, line.sourceId);
                  const isBundled = bundledMeta.hasZh || bundledMeta.hasJp;
                  const isPlaying = playingLineId === line.id;
                  const fTheme = SELENA_FORMS[line.formId].theme;
                  return (
                    <div
                      key={line.id}
                      style={
                        isPlaying
                          ? { borderColor: fTheme.primary, background: `${fTheme.glow}22` }
                          : undefined
                      }
                      className="p-3 rounded-xl border border-white/10 bg-white/[0.025] hover:border-white/20 transition flex items-start justify-between gap-3"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5 mb-1">
                          <span
                            className="text-[11px] font-semibold px-2 py-0.5 rounded-md"
                            style={{ background: `${fTheme.primary}25`, color: fTheme.accent }}
                          >
                            {line.title}
                          </span>
                          <span className="text-[10px] text-white/45">
                            {VOICE_CATEGORY_LABELS[line.category]}
                          </span>
                          {bound ? (
                            <span className="text-[10px] px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-400/25">
                              自定义原声
                            </span>
                          ) : isBundled ? (
                            <span className="text-[10px] px-1.5 py-0.5 rounded bg-sky-500/15 text-sky-200 border border-sky-400/25">
                              {bundledMeta.hasZh && bundledMeta.hasJp ? '内置原声 · 中/日' : '内置原声 · 日配'}
                            </span>
                          ) : null}
                        </div>
                        <p className="text-xs text-white/90 leading-relaxed">{line.zh}</p>
                        {settings.voiceLanguage === 'jp' && line.jp && (
                          <p className="text-[11px] text-white/55 mt-1 leading-relaxed">{line.jp}</p>
                        )}
                      </div>

                      <div className="flex items-center gap-1 shrink-0 pt-0.5">
                        <button
                          type="button"
                          onClick={() => handlePlayLine(line)}
                          title="演绎此条官方语音"
                          className="px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white text-[11px] flex items-center gap-1 transition"
                        >
                          <Play className="w-3 h-3" />
                          <span>演绎</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleBindSingleVoice(line)}
                          title="为此条官方语音绑定本地原声 .mp3/.wav"
                          className="px-2 py-1.5 rounded-lg border border-white/15 bg-white/5 hover:bg-white/15 text-white/80 text-[11px] transition"
                        >
                          {bound ? '更换' : isBundled ? '覆盖音频' : '绑音频'}
                        </button>
                        {bound && (
                          <button
                            type="button"
                            onClick={() => onDeleteVoice(bound.id)}
                            title="解除原声音频绑定"
                            className="p-1.5 rounded-lg hover:bg-rose-500/20 text-white/45 hover:text-rose-300 transition"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Hidden file inputs for Web preview single / batch voice import */}
              <input
                ref={voiceSingleInputRef}
                type="file"
                accept="audio/*"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file && pendingVoiceLineRef.current) {
                    const asset = importWebVoiceFile(file, pendingVoiceLineRef.current);
                    onAddVoice(asset);
                    setVoiceBatchNote(`已绑定原声音频：${asset.name}`);
                  }
                  e.target.value = '';
                }}
              />
              <input
                ref={voiceBatchInputRef}
                type="file"
                multiple
                accept="audio/*"
                className="hidden"
                onChange={(e) => {
                  if (e.target.files && e.target.files.length > 0) {
                    const res = importWebVoiceBatch(Array.from(e.target.files), voiceFormId);
                    if (res.voices.length > 0) onAddVoicesBatch(res.voices);
                    setVoiceBatchNote(
                      `批量扫描 ${res.totalFiles} 个音频文件，成功匹配绑定 ${res.matchedCount} 条「${SELENA_FORMS[voiceFormId].shortName}」官方语音！`,
                    );
                  }
                  e.target.value = '';
                }}
              />
            </div>
          )}

          {/* TAB 3: MOTIONS & VMD */}
          {tab === 'motions' && (
            <div className="space-y-5">
              <div>
                <h3 className="text-xs font-semibold text-white/80 mb-2.5">内置形态演绎动作</h3>
                {(() => {
                  const activeDesktopIsSelena = getCharacterOfForm(settings.activeFormId) === 'selena';
                  const motionCards: Array<{ action: ActionState; title: string; desc: string }> = [
                    { action: 'idle', title: '优雅待机', desc: '原地柔和呼吸与眨眼（3D 含视线跟随）' },
                    ...(activeDesktopIsSelena
                      ? [{ action: 'perform' as ActionState, title: '专属乐器演奏', desc: '赛琳娜专属乐韵律动与流光特效' }]
                      : []),
                    { action: 'pat', title: '摸头回应', desc: '害羞微笑与官方语音' },
                    ...(is3DMode
                      ? [{ action: 'walk' as ActionState, title: '轻盈漫步 (3D)', desc: '3D 模型任务栏巡游步态展示' }]
                      : []),
                  ];
                  const gridColsClass =
                    motionCards.length >= 4
                      ? 'sm:grid-cols-4'
                      : motionCards.length === 3
                        ? 'sm:grid-cols-3'
                        : 'sm:grid-cols-2';
                  return (
                    <div className={`grid grid-cols-1 ${gridColsClass} gap-2.5`}>
                      {motionCards.map((item) => (
                        <button
                          key={item.action}
                          type="button"
                          onClick={() => onTriggerAction(item.action)}
                          className="p-3.5 rounded-2xl border border-white/10 bg-white/[0.04] hover:bg-white/[0.09] hover:border-white/30 text-left transition"
                        >
                          <div className="text-xs font-semibold text-white">{item.title}</div>
                          <div className="text-[11px] text-white/55 mt-1">{item.desc}</div>
                        </button>
                      ))}
                    </div>
                  );
                })()}
              </div>

              <div className="p-4 rounded-2xl border border-white/10 bg-white/[0.03] space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-xs font-semibold text-white">MMD 动作库（.vmd 文件）</h3>
                    <p className="text-[11px] text-white/55 mt-0.5">
                      {hasPmxLoaded
                        ? '当前已加载 .pmx 官方 3D 模型，可直接点击下方动作播放！'
                        : '提示：.vmd 3D 动作需搭配在「形态与涂装」中导入的官方 .pmx 模型播放。'}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={onStopVmd}
                      className="px-3 py-1.5 rounded-xl border border-white/15 bg-white/5 hover:bg-white/15 text-xs text-white/80 flex items-center gap-1.5 transition"
                    >
                      <Square className="w-3 h-3" />
                      <span>停止 VMD</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleImportVmdClick}
                      className="px-3.5 py-1.5 rounded-xl text-xs font-medium text-white flex items-center gap-1.5 transition"
                      style={{
                        background: `linear-gradient(135deg, ${activeTheme.glow}, ${activeTheme.primary})`,
                      }}
                    >
                      <Upload className="w-3.5 h-3.5" />
                      <span>导入 .vmd 动作</span>
                    </button>
                    <input
                      ref={vmdInputRef}
                      type="file"
                      accept=".vmd"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) onAddVmd(importWebVmdFile(file));
                        e.target.value = '';
                      }}
                    />
                  </div>
                </div>

                {vmds.length === 0 ? (
                  <div className="py-8 text-center text-xs text-white/45 border border-dashed border-white/10 rounded-xl">
                    暂未导入 .vmd 动作文件，可将社区下载的舞蹈/演奏 .vmd 导入此处
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {vmds.map((v) => (
                      <div
                        key={v.id}
                        className="p-3 rounded-xl border border-white/10 bg-black/25 flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-medium text-white truncate">{v.name}</div>
                          <div className="text-[10px] font-mono text-white/45">VMD MOTION</div>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => onPlayVmd(v)}
                            className="px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-[11px] text-white flex items-center gap-1 transition"
                          >
                            <Play className="w-3 h-3" />
                            <span>播放</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteVmd(v.id)}
                            className="p-1.5 rounded-lg hover:bg-rose-500/20 text-white/45 hover:text-rose-300 transition"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 4: POETIC LETTERS & BOND */}
          {tab === 'letters' && (
            <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
              <div className="md:col-span-5 space-y-3">
                <div className="p-4 rounded-2xl border border-white/10 bg-white/[0.04] space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="font-serif text-sm font-semibold text-white">
                      共鸣羁绊 · Lv.{bondLevel}
                    </span>
                    <span className="text-xs font-mono" style={{ color: activeTheme.accent }}>
                      {bond.resonance} PT
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-white/10 overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-500"
                      style={{
                        width: `${bondProgress}%`,
                        background: `linear-gradient(90deg, ${activeTheme.glow}, ${activeTheme.primary})`,
                      }}
                    />
                  </div>
                  <div className="grid grid-cols-3 gap-2 pt-1 text-center">
                    <div className="p-2 rounded-xl bg-black/25">
                      <div className="font-mono text-sm text-white">{bond.interactions}</div>
                      <div className="text-[10px] text-white/50">互动次数</div>
                    </div>
                    <div className="p-2 rounded-xl bg-black/25">
                      <div className="font-mono text-sm text-white">{bond.completedPomodoros}</div>
                      <div className="text-[10px] text-white/50">完成乐章</div>
                    </div>
                    <div className="p-2 rounded-xl bg-black/25">
                      <div className="font-mono text-sm text-white">{bond.companionMinutes}m</div>
                      <div className="text-[10px] text-white/50">陪伴时长</div>
                    </div>
                  </div>
                </div>

                {/* Keepsake Character Filter */}
                <div className="flex flex-wrap items-center gap-1">
                  {(
                    [
                      { id: 'all', label: `全部 (${POETIC_LETTERS.length})` },
                      { id: 'selena', label: '赛琳娜诗笺' },
                      { id: 'melusine', label: '妖精骑士誓约' },
                      { id: 'draco', label: '黄金剧场诏书' },
                    ] as Array<{ id: CharacterId | 'all'; label: string }>
                  ).map((item) => {
                    const active = letterCharFilter === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          setLetterCharFilter(item.id);
                          const firstMatch =
                            item.id === 'all'
                              ? POETIC_LETTERS[0]
                              : POETIC_LETTERS.find((l) => l.characterId === item.id);
                          if (firstMatch) setSelectedLetterId(firstMatch.id);
                        }}
                        className={`px-2.5 py-1 rounded-lg text-[11px] transition ${
                          active
                            ? 'bg-white/20 text-white font-medium'
                            : 'bg-white/[0.03] text-white/60 hover:text-white hover:bg-white/10'
                        }`}
                      >
                        {item.label}
                      </button>
                    );
                  })}
                </div>

                <div className="space-y-1.5 max-h-[260px] overflow-y-auto pr-1">
                  {filteredLetters.map((letter) => {
                    const unlocked =
                      bond.unlockedLetterIds.includes(letter.id) || bond.resonance >= letter.unlockBond;
                    const lForm = SELENA_FORMS[letter.formId];
                    const active = selectedLetterId === letter.id;
                    return (
                      <button
                        key={letter.id}
                        type="button"
                        onClick={() => setSelectedLetterId(letter.id)}
                        style={
                          active
                            ? { borderColor: lForm.theme.primary, background: `${lForm.theme.glow}24` }
                            : undefined
                        }
                        className="w-full p-3 rounded-xl border border-white/10 bg-white/[0.02] text-left flex items-center justify-between transition hover:border-white/25"
                      >
                        <div className="min-w-0">
                          <div className="font-serif text-xs font-semibold text-white truncate">
                            {letter.title}
                          </div>
                          <div className="text-[10px] text-white/50 mt-0.5">
                            {unlocked ? letter.subtitle : `需要共鸣度 ${letter.unlockBond} 解锁`}
                          </div>
                        </div>
                        {unlocked ? (
                          <span
                            className="w-2 h-2 rounded-full shrink-0"
                            style={{ backgroundColor: lForm.theme.primary }}
                          />
                        ) : (
                          <Lock className="w-3.5 h-3.5 text-white/35 shrink-0" />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="md:col-span-7">
                <div
                  className="h-full min-h-[320px] p-6 rounded-2xl border opera-staff-bg flex flex-col justify-between"
                  style={{
                    borderColor: `${SELENA_FORMS[selectedLetter.formId].theme.primary}44`,
                    background: 'linear-gradient(160deg, rgba(22,20,38,0.88), rgba(10,12,24,0.92))',
                  }}
                >
                  {isLetterUnlocked ? (
                    <>
                      <div>
                        <div
                          className="text-[11px] tracking-[0.2em] uppercase mb-1"
                          style={{ color: SELENA_FORMS[selectedLetter.formId].theme.accent }}
                        >
                          {SELENA_FORMS[selectedLetter.formId].fullName}
                        </div>
                        <h3 className="font-serif text-xl font-semibold text-white">
                          {selectedLetter.title}
                        </h3>
                        <div className="text-xs text-white/50 mt-1 pb-3 border-b border-white/10">
                          {selectedLetter.subtitle}
                        </div>
                        <div className="mt-4 space-y-3.5 font-serif text-sm leading-7 text-white/85">
                          {selectedLetter.paragraphs.map((p, i) => (
                            <p key={i}>{p}</p>
                          ))}
                        </div>
                      </div>
                      <div
                        className="mt-6 pt-3 border-t border-white/10 text-right font-serif text-xs italic"
                        style={{ color: SELENA_FORMS[selectedLetter.formId].theme.accent }}
                      >
                        —— {selectedLetter.signOff}
                      </div>
                    </>
                  ) : (
                    <div className="my-auto text-center space-y-3 py-10">
                      <Lock className="w-8 h-8 mx-auto text-white/35" />
                      <div className="font-serif text-base text-white/80">{selectedLetter.title}</div>
                      <p className="text-xs text-white/55 max-w-xs mx-auto leading-relaxed">
                        多与赛琳娜、梅柳齐娜、德拉科摸头互动、切换形态或完成乐章番茄钟，当共鸣度达到{' '}
                        <span className="font-mono text-white">{selectedLetter.unlockBond}</span>{' '}
                        时即可拆封这份珍藏书信（当前 {bond.resonance}）。
                      </p>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* TAB 5: DESKTOP & PERFORMANCE SETTINGS */}
          {tab === 'settings' && (
            <div className="space-y-4">
              <div className="p-4 rounded-2xl border border-white/10 bg-white/[0.03] space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="text-xs font-semibold text-white">2D / 3D 渲染模式</div>
                  <span className="text-[10px] font-mono text-white/50">
                    当前舞台：{is3DMode ? '3D WebGL 引擎' : '纯 2D 独立舞台'}
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  {(
                    [
                      {
                        id: 'auto',
                        title: '自动（有 3D 涂装时启用 3D）',
                        desc: '默认纯 2D 零 WebGL，切到 3D 涂装时按需加载',
                      },
                      {
                        id: '2d',
                        title: '锁定纯 2D（零 WebGL）',
                        desc: '始终使用纯 2D 精绘立绘，彻底释放 3D 显存',
                      },
                      {
                        id: '3d',
                        title: '优先 3D 引擎',
                        desc: '存在 3D 涂装时优先启用 3D 引擎（无 3D 涂装回退 2D）',
                      },
                    ] as Array<{ id: RenderModePreference; title: string; desc: string }>
                  ).map((mode) => {
                    const active = settings.renderModePreference === mode.id;
                    return (
                      <button
                        key={mode.id}
                        type="button"
                        onClick={() => onUpdateSettings({ renderModePreference: mode.id })}
                        style={
                          active
                            ? { borderColor: activeTheme.primary, background: `${activeTheme.glow}26` }
                            : undefined
                        }
                        className="p-3 rounded-xl border border-white/10 bg-black/20 text-left transition hover:border-white/25"
                      >
                        <div className="text-xs font-semibold text-white">{mode.title}</div>
                        <div className="text-[11px] text-white/55 mt-1">{mode.desc}</div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="p-4 rounded-2xl border border-white/10 bg-white/[0.03] space-y-3">
                <div className="text-xs font-semibold text-white">渲染性能档位</div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  {(
                    [
                      { id: 'high', title: '精致 60fps', desc: '全高分屏 + 物理 + 流畅粒子' },
                      { id: 'balanced', title: '均衡 30fps（推荐）', desc: '观感与日常常驻功耗平衡' },
                      { id: 'eco', title: '静音省电 15fps', desc: '暂停物理与粒子，极低 GPU 占用' },
                    ] as Array<{ id: PerformanceTier; title: string; desc: string }>
                  ).map((tier) => {
                    const active = settings.performanceTier === tier.id;
                    return (
                      <button
                        key={tier.id}
                        type="button"
                        onClick={() => onUpdateSettings({ performanceTier: tier.id })}
                        style={
                          active
                            ? { borderColor: activeTheme.primary, background: `${activeTheme.glow}26` }
                            : undefined
                        }
                        className="p-3 rounded-xl border border-white/10 bg-black/20 text-left transition"
                      >
                        <div className="text-xs font-semibold text-white">{tier.title}</div>
                        <div className="text-[11px] text-white/55 mt-1">{tier.desc}</div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="p-4 rounded-2xl border border-white/10 bg-white/[0.03] space-y-3">
                  <label className="flex items-center justify-between text-xs text-white cursor-pointer">
                    <span>在轮盘与快捷切换中显示隐藏形态（塞壬 / Queen Draco）</span>
                    <input
                      type="checkbox"
                      checked={settings.showHiddenForms}
                      onChange={(e) => handleToggleHiddenForms(e.target.checked)}
                      className="accent-rose-400"
                    />
                  </label>
                  <label className="flex items-center justify-between text-xs text-white cursor-pointer">
                    <span>定时轮值陪伴（早·赛琳娜 / 午·妖兰 / 晚·德拉科）</span>
                    <input
                      type="checkbox"
                      checked={settings.autoRotateShift}
                      onChange={(e) => onUpdateSettings({ autoRotateShift: e.target.checked })}
                      className="accent-amber-400"
                    />
                  </label>
                  <label className="flex items-center justify-between text-xs text-white cursor-pointer">
                    <span>MMD 头发/裙摆物理模拟（Ammo.js）</span>
                    <input
                      type="checkbox"
                      checked={settings.physicsEnabled}
                      onChange={(e) => onUpdateSettings({ physicsEnabled: e.target.checked })}
                      className="accent-sky-400"
                    />
                  </label>
                  <label className="flex items-center justify-between text-xs text-white cursor-pointer">
                    <span>Windows 全屏游戏时自动休眠降耗</span>
                    <input
                      type="checkbox"
                      checked={settings.autoSleepOnFullscreen}
                      onChange={(e) => onUpdateSettings({ autoSleepOnFullscreen: e.target.checked })}
                      className="accent-sky-400"
                    />
                  </label>
                  <label className="flex items-center justify-between text-xs text-white cursor-pointer">
                    <span>自动监听「下载」目录并免拖拽换装</span>
                    <input
                      type="checkbox"
                      checked={settings.autoWatchDownloads}
                      onChange={(e) => onUpdateSettings({ autoWatchDownloads: e.target.checked })}
                      className="accent-emerald-400"
                    />
                  </label>
                  <label className="flex items-center justify-between text-xs text-white cursor-pointer">
                    <span>开机自动启动桌面伴侣</span>
                    <input
                      type="checkbox"
                      checked={settings.launchOnStartup}
                      onChange={(e) => onUpdateSettings({ launchOnStartup: e.target.checked })}
                      className="accent-sky-400"
                    />
                  </label>
                </div>

                <div className="p-4 rounded-2xl border border-white/10 bg-white/[0.03] space-y-3">
                  <div>
                    <div className="flex items-center justify-between text-xs text-white mb-1.5">
                      <span>纯 2D 立绘缩放</span>
                      <span className="font-mono text-white/75">{Math.round(settings.scale2D * 100)}%</span>
                    </div>
                    <input
                      type="range"
                      min={0.55}
                      max={1.65}
                      step={0.05}
                      value={settings.scale2D}
                      onChange={(e) => {
                        const val = Number(e.target.value);
                        onUpdateSettings({
                          scale2D: val,
                          ...(!is3DMode ? { modelScale: val } : {}),
                        });
                      }}
                      className="w-full accent-sky-400"
                    />
                  </div>
                  <div>
                    <div className="flex items-center justify-between text-xs text-white mb-1.5">
                      <span>3D 模型缩放</span>
                      <span className="font-mono text-white/75">{Math.round(settings.scale3D * 100)}%</span>
                    </div>
                    <input
                      type="range"
                      min={0.55}
                      max={1.65}
                      step={0.05}
                      value={settings.scale3D}
                      onChange={(e) => {
                        const val = Number(e.target.value);
                        onUpdateSettings({
                          scale3D: val,
                          ...(is3DMode ? { modelScale: val } : {}),
                        });
                      }}
                      className="w-full accent-violet-400"
                    />
                  </div>
                  <div className="flex items-center justify-between gap-2 pt-1">
                    {canStrollDesktop ? (
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateSettings({
                            movementMode: settings.movementMode === 'stationed' ? 'stroll' : 'stationed',
                          })
                        }
                        className="flex-1 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-xs text-white transition"
                      >
                        当前：
                        {settings.movementMode === 'stationed'
                          ? '桌面优雅驻留'
                          : is3DMode
                            ? '3D 任务栏自主巡游'
                            : '2D Q 版小人任务栏散步'}
                      </button>
                    ) : (
                      <div className="flex-1 py-1.5 px-3 rounded-xl bg-black/25 border border-white/10 text-[11px] text-white/60">
                        纯 2D 静态模式：安静驻留于摆放位置（左键自由拖动）
                      </div>
                    )}
                    {onResetView && (
                      <button
                        type="button"
                        onClick={onResetView}
                        className="px-3 py-1.5 rounded-xl border border-white/15 hover:bg-white/10 text-xs text-white/80 transition"
                      >
                        {is3DMode ? '回正 3D 视角' : '重置缩放 100%'}
                      </button>
                    )}
                  </div>
                </div>
              </div>

              <div className="p-4 rounded-2xl border border-white/10 bg-white/[0.03]">
                <div className="text-xs font-semibold text-white mb-2.5">Windows 全局快捷键一览</div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                  {[
                    ['Alt + Q', '循环切换角色（赛琳娜 → 妖兰 → 德拉科）'],
                    ['Alt + Shift + C', '切换当前角色职阶（Lancer↔Ruler / Beast↔AE）'],
                    ['Alt + 1 ~ 4', '直切当前角色与职阶的各再临 / 形态'],
                    ['Alt + Shift + S', '唤出 / 关闭 三层环形切换轮盘'],
                    ...(canStrollDesktop
                      ? [
                          [
                            'Alt + Shift + W',
                            is3DMode
                              ? '切换 3D 桌面驻留 / 任务栏巡游模式'
                              : '切换高精立绘驻留 / Q 版小人任务栏散步',
                          ],
                        ]
                      : []),
                    ['Alt + Shift + H', '老板键：一键隐身 / 重新唤醒'],
                    ['左键拖拽 / 滚轮', '拖动桌宠位置 / 缩放角色体型'],
                    ['右键 / 双击', '2D 开轮盘 · 3D 拖拽旋转 / 双击开轮盘'],
                  ].map(([k, desc]) => (
                    <div key={k} className="flex items-center justify-between p-2 rounded-xl bg-black/25">
                      <span className="font-mono text-[11px]" style={{ color: activeTheme.accent }}>
                        {k}
                      </span>
                      <span className="text-white/70 text-[11px]">{desc}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
