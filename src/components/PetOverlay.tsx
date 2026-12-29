import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Compass,
  Eye,
  Footprints,
  Layers,
  Music,
  Orbit,
  Sparkles,
  Timer,
  Volume2,
} from 'lucide-react';
import { audioEngine } from '../core/audioEngine';
import {
  ALL_FORMS,
  CHARACTERS,
  CHARACTER_ORDER,
  getCharacterOfForm,
  getNextCharacterForm,
  getNextClassForm,
  getShiftScheduledForm,
  getVisibleFormsForContext,
  SELENA_FORMS,
} from '../core/forms';
import {
  OfficialVoiceLine,
  pickOfficialVoiceLine,
} from '../core/officialVoices';
import {
  FORMS_WITH_CHIBI_WALK,
  getAvailable2DVariants,
  HALF_BODY_FORMS,
  isChibiActive,
  isFullbodyActive,
  resolveEffectiveSprite2DVariant,
} from '../core/spriteMeta';
import { importWebModelFiles } from '../core/storage';
import {
  ActionState,
  AppSettings,
  BondState,
  CoatingAsset,
  FormId,
  HitZone,
  MovementMode,
  Sprite2DVariant,
  VmdMotionAsset,
  VoiceAsset,
  VoiceEventType,
} from '../core/types';
import { MusicBar } from './MusicBar';
import { PetStage, PetStageHandle } from './PetStage';
import { PomodoroPanel } from './PomodoroPanel';
import { RadialWheel } from './RadialWheel';
import { WardrobeTab, WardrobeWindow } from './WardrobeWindow';

interface SpeechBubbleData {
  title: string;
  zh: string;
  jp?: string;
}

interface PetOverlayProps {
  settings: AppSettings;
  bond: BondState;
  coatings: CoatingAsset[];
  vmds: VmdMotionAsset[];
  voices: VoiceAsset[];
  onSelectForm: (formId: FormId) => void;
  onSelectCoating: (formId: FormId, coatingId: string) => void;
  onAddCoating: (coating: CoatingAsset) => void;
  onDeleteCoating: (coatingId: string) => void;
  onAddVmd: (vmd: VmdMotionAsset) => void;
  onDeleteVmd: (vmdId: string) => void;
  onAddVoice: (voice: VoiceAsset) => void;
  onAddVoicesBatch: (voices: VoiceAsset[]) => void;
  onDeleteVoice: (voiceId: string) => void;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onGainBond: (points: number, meta?: { interaction?: boolean; pomodoro?: boolean }) => void;
}

export const PetOverlay: React.FC<PetOverlayProps> = ({
  settings,
  bond,
  coatings,
  vmds,
  voices,
  onSelectForm,
  onSelectCoating,
  onAddCoating,
  onDeleteCoating,
  onAddVmd,
  onDeleteVmd,
  onAddVoice,
  onAddVoicesBatch,
  onDeleteVoice,
  onUpdateSettings,
  onGainBond,
}) => {
  const isElectron = Boolean(window.selenaAPI?.isElectron);
  const stageRef = useRef<PetStageHandle | null>(null);
  const actionTimerRef = useRef<number | null>(null);

  const [wheelOpen, setWheelOpen] = useState(false);
  const [musicOpen, setMusicOpen] = useState(false);
  const [pomodoroOpen, setPomodoroOpen] = useState(false);
  const [wardrobeOpen, setWardrobeOpen] = useState(false);
  const [wardrobeTab, setWardrobeTab] = useState<WardrobeTab>('forms');

  const [isPerforming, setIsPerforming] = useState(false);
  const [isMusicRhythm, setIsMusicRhythm] = useState(false);
  const [dockVisible, setDockVisible] = useState(!isElectron);
  const [checkerBackdrop, setCheckerBackdrop] = useState(false);
  const [asleepBanner, setAsleepBanner] = useState(false);
  const [failed3DCoatingId, setFailed3DCoatingId] = useState<string | null>(null);
  const [stickyError, setStickyError] = useState<string | null>(null);
  const [hasPmxLoaded, setHasPmxLoaded] = useState(false);
  const [stageAction, setStageActionState] = useState<ActionState>('idle');
  const [walkFacing, setWalkFacing] = useState<-1 | 0 | 1>(0);
  const [modelStatus, setModelStatus] = useState<{ loading: boolean; error: string | null; label: string }>({
    loading: false,
    error: null,
    label: '',
  });

  // Web-mode Taskbar Stroll preview offset (-30% to +30%) & interaction pause state
  const [webStrollX, setWebStrollX] = useState(0);
  const [webStrollPaused, setWebStrollPaused] = useState(false);
  const webStrollDirRef = useRef<1 | -1>(1);
  const webStrollResumeTimerRef = useRef<number | null>(null);

  // Speech bubble state with official line title + CN/JP text
  const [bubble, setBubble] = useState<SpeechBubbleData | null>(null);
  const bubbleTimerRef = useRef<number | null>(null);

  // Electron click-through & stroll-pause tracking
  const overModelRef = useRef(false);
  const overUiRef = useRef(false);
  const [isOverModelUi, setIsOverModelUi] = useState(false);
  const [isOverDockUi, setIsOverDockUi] = useState(false);

  const activeForm = ALL_FORMS[settings.activeFormId] ?? ALL_FORMS.pianissimo;
  const activeChar = CHARACTERS[activeForm.characterId];
  const isSelena = activeForm.characterId === 'selena';
  const contextForms = getVisibleFormsForContext(activeForm.id, settings.showHiddenForms);

  useEffect(() => {
    if (!isSelena) {
      setIsPerforming(false);
    }
  }, [isSelena]);

  const activeCoatingId = settings.activeCoatingByForm[settings.activeFormId] ?? 'builtin';
  const activeCoating = coatings.find((c) => c.id === activeCoatingId) ?? null;
  const is3DCoating = Boolean(
    activeCoating &&
      activeCoating.id !== 'builtin' &&
      (activeCoating.format === 'pmx' || activeCoating.format === 'vrm' || activeCoating.format === 'glb'),
  );
  const use3DEngine =
    settings.renderModePreference !== '2d' &&
    is3DCoating &&
    failed3DCoatingId !== activeCoating?.id;
  const custom2DImageUrl =
    !is3DCoating && activeCoating && activeCoating.id !== 'builtin' && activeCoating.format === 'sprite2d'
      ? activeCoating.modelUrl
      : undefined;
  const effective2DVariant = resolveEffectiveSprite2DVariant(
    settings.activeFormId,
    settings.sprite2DVariant,
    settings.sprite2DVariantByForm,
  );
  const available2DVariants = getAvailable2DVariants(settings.activeFormId);
  const canStrollIn2D =
    !use3DEngine && !custom2DImageUrl && FORMS_WITH_CHIBI_WALK.has(settings.activeFormId);
  const canStroll = use3DEngine || canStrollIn2D;
  const effectiveRendered2DVariant: Sprite2DVariant =
    canStrollIn2D && settings.movementMode === 'stroll' ? 'chibi' : effective2DVariant;
  const chibiActive =
    !use3DEngine && !custom2DImageUrl && isChibiActive(settings.activeFormId, effectiveRendered2DVariant);
  const fullbodyActive =
    !use3DEngine && !custom2DImageUrl && isFullbodyActive(settings.activeFormId, effectiveRendered2DVariant);

  const syncElectronHitTest = useCallback(() => {
    if (!window.selenaAPI?.isElectron) return;
    const interactive =
      overModelRef.current ||
      overUiRef.current ||
      wheelOpen ||
      musicOpen ||
      pomodoroOpen ||
      wardrobeOpen;
    window.selenaAPI.setIgnoreMouseEvents(!interactive, { forward: true });
  }, [wheelOpen, musicOpen, pomodoroOpen, wardrobeOpen]);

  useEffect(() => {
    syncElectronHitTest();
  }, [syncElectronHitTest]);

  const showBubble = useCallback(
    (data: SpeechBubbleData | string, durationMs = 6200) => {
      const next: SpeechBubbleData =
        typeof data === 'string' ? { title: activeForm.vfxLabel, zh: data } : data;
      setBubble(next);
      if (bubbleTimerRef.current !== null) {
        window.clearTimeout(bubbleTimerRef.current);
      }
      bubbleTimerRef.current = window.setTimeout(() => {
        setBubble(null);
        bubbleTimerRef.current = null;
      }, durationMs);
    },
    [activeForm.vfxLabel],
  );

  const voicesRef = useRef(voices);
  voicesRef.current = voices;
  const activeFormIdRef = useRef(settings.activeFormId);
  activeFormIdRef.current = settings.activeFormId;
  const showHiddenRef = useRef(settings.showHiddenForms);
  showHiddenRef.current = settings.showHiddenForms;

  const activeCoatingIdRef = useRef(activeCoatingId);
  activeCoatingIdRef.current = activeCoatingId;
  const use3DEngineRef = useRef(use3DEngine);
  use3DEngineRef.current = use3DEngine;
  const canStrollRef = useRef(canStroll);
  canStrollRef.current = canStroll;
  const stageActionRef = useRef(stageAction);
  stageActionRef.current = stageAction;

  const setStageAction = useCallback((action: ActionState, durationMs?: number) => {
    if (actionTimerRef.current !== null) {
      window.clearTimeout(actionTimerRef.current);
      actionTimerRef.current = null;
    }
    if (stageActionRef.current === action) {
      stageRef.current?.setAction(action, durationMs);
    } else {
      setStageActionState(action);
    }
    if (durationMs && durationMs > 0) {
      actionTimerRef.current = window.setTimeout(() => {
        setStageActionState((prev) => (prev === action ? 'idle' : prev));
        actionTimerRef.current = null;
      }, durationMs);
    }
  }, []);

  useEffect(() => {
    return () => {
      if (actionTimerRef.current !== null) {
        window.clearTimeout(actionTimerRef.current);
      }
      if (webStrollResumeTimerRef.current !== null) {
        window.clearTimeout(webStrollResumeTimerRef.current);
      }
    };
  }, []);

  const handleScaleChange = useCallback(
    (newScale: number) => {
      if (use3DEngineRef.current) {
        onUpdateSettings({ scale3D: newScale, modelScale: newScale });
      } else {
        onUpdateSettings({ scale2D: newScale, modelScale: newScale });
      }
    },
    [onUpdateSettings],
  );

  const handleResetView = useCallback(() => {
    if (use3DEngineRef.current) {
      stageRef.current?.resetView();
    } else {
      onUpdateSettings({ scale2D: 1.0, modelScale: 1.0 });
    }
  }, [onUpdateSettings]);

  const handlePointerOverModelChange = useCallback(
    (isOver: boolean) => {
      overModelRef.current = isOver;
      setIsOverModelUi(isOver);
      if (isOver) setDockVisible(true);
      syncElectronHitTest();
    },
    [syncElectronHitTest],
  );

  const handleFallbackTo2D = useCallback((errMsg: string) => {
    setFailed3DCoatingId(activeCoatingIdRef.current);
    setStickyError(errMsg);
    setHasPmxLoaded(false);
    setModelStatus({
      loading: false,
      error: errMsg,
      label: `${ALL_FORMS[activeFormIdRef.current].shortName} · 纯 2D 精绘立绘`,
    });
  }, []);

  const handleToggleWheel = useCallback(() => setWheelOpen((o) => !o), []);
  const handleOpenWheel = useCallback(() => setWheelOpen(true), []);

  const speakOfficialLine = useCallback(
    (line: OfficialVoiceLine, event?: VoiceEventType, actionOverride?: ActionState) => {
      audioEngine.playOfficialLine({
        lineId: line.id,
        sourceId: line.sourceId,
        formId: line.formId,
        textZh: line.zh,
        textJp: line.jp,
        event,
        voices: voicesRef.current,
      });

      const lineIsSelena = getCharacterOfForm(line.formId) === 'selena';
      const rawAction: ActionState =
        actionOverride ??
        (line.trigger === 'patHead' || line.trigger === 'affection'
          ? 'pat'
          : line.trigger === 'instrument'
            ? lineIsSelena
              ? 'perform'
              : 'greet'
            : line.trigger === 'dragLift'
              ? 'drag'
              : 'greet');
      const derivedAction: ActionState =
        rawAction === 'perform' && !lineIsSelena ? 'greet' : rawAction;
      setStageAction(derivedAction, derivedAction === 'perform' ? 4400 : 2800);

      showBubble({ title: line.title, zh: line.zh, jp: line.jp }, 6800);
    },
    [setStageAction, showBubble],
  );

  const handleHitZoneClick = useCallback(
    (zone: HitZone) => {
      const fId = activeFormIdRef.current;
      if (zone === 'head') {
        const line = pickOfficialVoiceLine(fId, ['patHead', 'affection']);
        speakOfficialLine(line, 'pat_head', 'pat');
        onGainBond(4, { interaction: true });
      } else if (zone === 'instrument') {
        const isSel = getCharacterOfForm(fId) === 'selena';
        const line = pickOfficialVoiceLine(fId, ['instrument']);
        speakOfficialLine(line, 'touch_instrument', isSel ? 'perform' : 'greet');
        onGainBond(5, { interaction: true });
      } else {
        const line = pickOfficialVoiceLine(fId, ['touchBody', 'idle', 'affection']);
        speakOfficialLine(line, 'touch_body', 'greet');
        onGainBond(3, { interaction: true });
      }
    },
    [onGainBond, speakOfficialLine],
  );

  // Initial official greeting line on startup
  useEffect(() => {
    const greetingTimer = window.setTimeout(() => {
      const line = pickOfficialVoiceLine(activeFormIdRef.current, ['switchIn', 'touchBody']);
      showBubble({ title: line.title, zh: line.zh, jp: line.jp }, 6400);
    }, 550);
    return () => window.clearTimeout(greetingTimer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Reset hover click-through flag and reactive PMX state whenever switching between 2D and 3D engines
  useEffect(() => {
    overModelRef.current = false;
    setIsOverModelUi(false);
    if (!use3DEngine) {
      setHasPmxLoaded(false);
    }
    syncElectronHitTest();
  }, [use3DEngine, syncElectronHitTest]);

  // Clear stale 3D fallback flag & sticky error when user selects a different form or coating
  useEffect(() => {
    setFailed3DCoatingId((prev) => (prev && prev !== activeCoatingId ? null : prev));
    setStickyError(null);
  }, [settings.activeFormId, activeCoatingId]);

  // Clear sticky 3D fallback error & retry guard when renderModePreference changes
  useEffect(() => {
    if (settings.renderModePreference === '2d') {
      setStickyError(null);
    } else {
      setFailed3DCoatingId(null);
      setStickyError(null);
    }
  }, [settings.renderModePreference]);

  // Trigger form-switch voice/greeting cleanly
  const prevFormRef = useRef<FormId | null>(null);

  useEffect(() => {
    const isFormSwitch = prevFormRef.current !== null && prevFormRef.current !== settings.activeFormId;
    prevFormRef.current = settings.activeFormId;

    if (isFormSwitch) {
      const f = ALL_FORMS[settings.activeFormId] ?? ALL_FORMS.pianissimo;
      const eventKey: VoiceEventType =
        f.characterId === 'selena' ? (`switch_${f.id}` as VoiceEventType) : 'switch_form';
      const line = pickOfficialVoiceLine(settings.activeFormId, ['switchIn']);
      audioEngine.playOfficialLine({
        lineId: line.id,
        sourceId: line.sourceId,
        formId: settings.activeFormId,
        textZh: line.zh,
        textJp: line.jp,
        event: eventKey,
        voices: voicesRef.current,
      });
      showBubble({ title: line.title, zh: line.zh, jp: line.jp }, 6400);
      onGainBond(3);
    }
  }, [settings.activeFormId, onGainBond, showBubble]);

  // Optional scheduled companion shift (Morning Selena -> Afternoon Mélusine -> Evening/Night Draco)
  useEffect(() => {
    if (!settings.autoRotateShift) return;
    const applyShift = () => {
      const targetForm = getShiftScheduledForm(new Date().getHours());
      if (getCharacterOfForm(targetForm) !== getCharacterOfForm(activeFormIdRef.current)) {
        onSelectForm(targetForm);
      }
    };
    applyShift();
    const id = window.setInterval(applyShift, 5 * 60 * 1000);
    return () => window.clearInterval(id);
  }, [settings.autoRotateShift, onSelectForm]);

  // Sync audio & TTS config
  useEffect(() => {
    audioEngine.setConfig(settings.soundEnabled, settings.soundVolume, {
      ttsFallbackEnabled: settings.ttsFallbackEnabled,
      voiceLanguage: settings.voiceLanguage,
    });
  }, [
    settings.soundEnabled,
    settings.soundVolume,
    settings.ttsFallbackEnabled,
    settings.voiceLanguage,
  ]);

  // Pause stroll cleanly on hover, dock/modal interaction, or pat/greet (resumes 1.5s after leaving while staying in chibi)
  const shouldPauseStroll =
    isOverModelUi ||
    isOverDockUi ||
    wheelOpen ||
    musicOpen ||
    pomodoroOpen ||
    wardrobeOpen ||
    stageAction === 'pat' ||
    stageAction === 'greet';

  useEffect(() => {
    const isStrolling = canStroll && settings.movementMode === 'stroll';
    if (isElectron) {
      window.selenaAPI?.setStrollPaused?.(isStrolling ? shouldPauseStroll : false);
      return;
    }

    if (!isStrolling) {
      if (webStrollResumeTimerRef.current !== null) {
        window.clearTimeout(webStrollResumeTimerRef.current);
        webStrollResumeTimerRef.current = null;
      }
      setWebStrollPaused(false);
      return;
    }

    if (shouldPauseStroll) {
      if (webStrollResumeTimerRef.current !== null) {
        window.clearTimeout(webStrollResumeTimerRef.current);
        webStrollResumeTimerRef.current = null;
      }
      setWebStrollPaused(true);
    } else if (webStrollResumeTimerRef.current === null) {
      webStrollResumeTimerRef.current = window.setTimeout(() => {
        webStrollResumeTimerRef.current = null;
        setWebStrollPaused(false);
      }, 1500);
    }
  }, [isElectron, canStroll, settings.movementMode, shouldPauseStroll]);

  // Inform Electron main whether current form can stroll (3D model OR built-in Q-version chibi walk sheet)
  useEffect(() => {
    window.selenaAPI?.setStrollAllowed?.(canStroll);
    if (!canStroll && settings.movementMode === 'stroll') {
      onUpdateSettings({ movementMode: 'stationed' });
    }
  }, [canStroll, settings.movementMode, onUpdateSettings]);

  // Sync perform & dual-mode stroll actions to unified PetStage
  useEffect(() => {
    if (canStroll && settings.movementMode === 'stroll') {
      if (isElectron) {
        // In Electron, main process stroll-direction IPC is the single source of truth for walkFacing
        return;
      }
      if (webStrollPaused) {
        setWalkFacing(0);
        if (stageActionRef.current === 'walk') {
          setStageAction('idle');
        }
      } else {
        setStageAction('walk');
        setWalkFacing(webStrollDirRef.current);
      }
    } else if (isSelena && (isPerforming || isMusicRhythm)) {
      setStageAction('perform');
      setWalkFacing(0);
    } else {
      setStageAction('idle');
      setWalkFacing(0);
    }
  }, [canStroll, isElectron, isSelena, settings.movementMode, webStrollPaused, isPerforming, isMusicRhythm, setStageAction]);

  // Web-preview simulated taskbar stroll motion (3D models & Q-version chibi sheets)
  useEffect(() => {
    if (isElectron || !canStroll || settings.movementMode !== 'stroll') {
      setWebStrollX(0);
      return;
    }
    if (webStrollPaused) return;
    const id = window.setInterval(() => {
      setWebStrollX((prev) => {
        let next = prev + webStrollDirRef.current * 0.48;
        if (next > 30) {
          next = 30;
          webStrollDirRef.current = -1;
          setWalkFacing(-1);
        } else if (next < -30) {
          next = -30;
          webStrollDirRef.current = 1;
          setWalkFacing(1);
        }
        return next;
      });
    }, 32);
    return () => window.clearInterval(id);
  }, [isElectron, canStroll, settings.movementMode, webStrollPaused]);

  // Electron IPC events from Main Process (global shortcuts, tray menu, stroll turn, fullscreen auto-sleep, speak-official-line)
  useEffect(() => {
    if (!window.selenaAPI?.isElectron) return;
    return window.selenaAPI.onMainEvent((ev) => {
      if (ev.type === 'toggle-wheel') {
        setWheelOpen((o) => !o);
      } else if (ev.type === 'switch-form' && typeof ev.payload === 'string') {
        onSelectForm(ev.payload as FormId);
      } else if (ev.type === 'next-character') {
        onSelectForm(getNextCharacterForm(activeFormIdRef.current));
      } else if (ev.type === 'next-class') {
        const nextClassForm = getNextClassForm(activeFormIdRef.current);
        if (nextClassForm) onSelectForm(nextClassForm);
      } else if (ev.type === 'switch-context-slot' && typeof ev.payload === 'number') {
        const slots = getVisibleFormsForContext(activeFormIdRef.current, showHiddenRef.current);
        const target = slots[ev.payload];
        if (target) onSelectForm(target);
      } else if (ev.type === 'movement-mode-changed' && (ev.payload === 'stationed' || ev.payload === 'stroll')) {
        onUpdateSettings({ movementMode: ev.payload as MovementMode });
      } else if (ev.type === 'stroll-direction') {
        if (!canStrollRef.current) {
          setWalkFacing(0);
          return;
        }
        const dir = (ev.payload as -1 | 0 | 1) ?? 0;
        setWalkFacing(dir);
        if (dir === 0) {
          if (stageActionRef.current !== 'pat' && stageActionRef.current !== 'greet') {
            setStageAction('idle');
          }
        } else {
          setStageAction('walk');
        }
      } else if (ev.type === 'fullscreen-sleep') {
        const sleep = Boolean(ev.payload);
        setAsleepBanner(sleep);
      } else if (ev.type === 'play-vmd' && typeof ev.payload === 'string') {
        void stageRef.current?.playVmd(ev.payload);
      } else if (ev.type === 'stop-vmd') {
        stageRef.current?.stopVmd();
      } else if (ev.type === 'trigger-action' && typeof ev.payload === 'string') {
        const act = ev.payload as ActionState;
        if (!canStrollRef.current && act === 'walk') return;
        if (act === 'perform' && getCharacterOfForm(activeFormIdRef.current) !== 'selena') return;
        setStageAction(act, 3600);
      } else if (ev.type === 'speak-official-line' && ev.payload && typeof ev.payload === 'object') {
        const line = ev.payload as OfficialVoiceLine;
        if (line.formId !== activeFormIdRef.current) {
          onSelectForm(line.formId);
        }
        speakOfficialLine(line);
      } else if (ev.type === 'auto-imported-coating' && ev.payload && typeof ev.payload === 'object') {
        const coating = ev.payload as CoatingAsset;
        const f = SELENA_FORMS[coating.formId];
        const fName = f?.shortName ?? coating.formId;
        const titleWord = f ? CHARACTERS[f.characterId].masterTitle : '御主';
        setStageAction('greet', 3600);
        showBubble(
          {
            title: `自动换装 · ${fName}`,
            zh: `已自动捕获并换上新 3D 礼装「${coating.name}」——不需要手动解压或拖拽哦，${titleWord}。`,
          },
          7200,
        );
      } else if (ev.type === 'reset-view') {
        handleResetView();
      }
    });
  }, [handleResetView, onSelectForm, onUpdateSettings, setStageAction, showBubble, speakOfficialLine]);

  // Local keyboard shortcuts: Alt+Q (cycle character), Alt+Shift+C (switch class), Alt+1..4 (switch form/ascension)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setWheelOpen(false);
        setMusicOpen(false);
        setPomodoroOpen(false);
        setWardrobeOpen(false);
        return;
      }
      if (e.altKey && e.shiftKey && e.key.toLowerCase() === 's') {
        e.preventDefault();
        setWheelOpen((o) => !o);
      } else if (e.altKey && !e.shiftKey && e.key.toLowerCase() === 'q') {
        e.preventDefault();
        onSelectForm(getNextCharacterForm(activeFormIdRef.current));
      } else if (e.altKey && e.shiftKey && e.key.toLowerCase() === 'c') {
        e.preventDefault();
        const nextClassForm = getNextClassForm(activeFormIdRef.current);
        if (nextClassForm) onSelectForm(nextClassForm);
      } else if (e.altKey && e.shiftKey && e.key.toLowerCase() === 'w') {
        if (!canStroll) return;
        e.preventDefault();
        onUpdateSettings({
          movementMode: settings.movementMode === 'stationed' ? 'stroll' : 'stationed',
        });
      } else if (e.altKey && !e.shiftKey && ['1', '2', '3', '4', '5'].includes(e.key)) {
        e.preventDefault();
        const idx = Number(e.key) - 1;
        const target = contextForms[idx];
        if (target) onSelectForm(target);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [canStroll, onSelectForm, onUpdateSettings, settings.movementMode, contextForms]);

  const openWardrobe = (initialTab: WardrobeTab = 'forms') => {
    if (window.selenaAPI?.isElectron) {
      window.selenaAPI.openWardrobeWindow(initialTab);
    } else {
      setWardrobeTab(initialTab);
      setWardrobeOpen(true);
    }
  };

  // Drag & Drop 3D model directly onto the pet stage!
  const handleStageDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    const files = e.dataTransfer.files;
    if (!files || files.length === 0) return;

    try {
      if (window.selenaAPI?.isElectron) {
        const first = files[0] as File & { path?: string };
        if (first.path) {
          const imported = await window.selenaAPI.importModelFromPath(first.path, settings.activeFormId);
          if (imported) {
            onAddCoating(imported);
            onSelectCoating(settings.activeFormId, imported.id);
            showBubble({ title: '涂装更换', zh: `已换上新涂装「${imported.name}」，${activeChar.masterTitle}觉得如何？` });
          }
          return;
        }
      }
      const imported = await importWebModelFiles(Array.from(files), settings.activeFormId);
      if (imported) {
        onAddCoating(imported);
        onSelectCoating(settings.activeFormId, imported.id);
        showBubble({ title: '涂装更换', zh: `已换上新涂装「${imported.name}」，${activeChar.masterTitle}觉得如何？` });
      }
    } catch (err) {
      showBubble(err instanceof Error ? err.message : '拖入的模型格式不受支持哦');
    }
  };

  const handlePlayVmd = async (vmd: VmdMotionAsset) => {
    if (use3DEngine && hasPmxLoaded && stageRef.current) {
      try {
        const played = await stageRef.current.playVmd(vmd.url);
        if (played) {
          showBubble({ title: 'VMD 演绎', zh: `开始演绎动作「${vmd.name}」～` });
          return;
        }
      } catch (err) {
        showBubble(err instanceof Error ? err.message : 'VMD 动作加载失败');
        return;
      }
    }
    setStageAction(isSelena ? 'perform' : 'greet', 4500);
    showBubble({ title: '即兴演绎', zh: '当前为纯 2D 精绘立绘模式；导入 .pmx 模型后即可完整演绎 .vmd 3D 动作哦。' });
  };

  const enterUi = () => {
    overUiRef.current = true;
    setIsOverDockUi(true);
    syncElectronHitTest();
  };
  const leaveUi = () => {
    overUiRef.current = false;
    setIsOverDockUi(false);
    syncElectronHitTest();
  };

  const rootBgClass = isElectron
    ? 'bg-transparent'
    : checkerBackdrop
      ? 'alpha-checkerboard'
      : 'web-stage-backdrop';

  return (
    <div
      className={`relative w-screen h-screen overflow-hidden ${rootBgClass}`}
      onDragOver={(e) => e.preventDefault()}
      onDrop={handleStageDrop}
      onMouseLeave={() => {
        if (isElectron && !wheelOpen && !musicOpen && !pomodoroOpen) {
          setDockVisible(false);
        }
      }}
    >
      {/* Web Preview Header Bar (hidden in transparent Electron pet window) */}
      {!isElectron && (
        <header className="fixed top-3 left-3 right-3 z-30 flex flex-wrap items-center justify-between gap-2 pointer-events-none">
          <div className="opera-glass pointer-events-auto rounded-2xl px-3 py-2 flex flex-wrap items-center gap-2.5 max-w-full">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 shrink-0" style={{ color: activeForm.theme.primary }} />
              <div>
                <div className="font-serif text-xs font-semibold opera-glow-text leading-none">
                  星穹回响 v{__APP_VERSION__} · 三角色全形态舞台
                </div>
                <div className="text-[10px] text-white/55 mt-0.5 truncate max-w-[220px]">
                  {modelStatus.label || `${activeForm.fullName} · ${activeForm.instrumentName}`}
                </div>
              </div>
            </div>

            <span className="h-4 w-px bg-white/15 hidden sm:block" />

            {/* Tier 1: Character Switcher Pills */}
            <div className="flex items-center gap-1">
              {CHARACTER_ORDER.map((cId) => {
                const cDef = CHARACTERS[cId];
                const active = cId === activeForm.characterId;
                return (
                  <button
                    key={cId}
                    type="button"
                    onClick={() => onSelectForm(cDef.defaultFormId)}
                    style={
                      active
                        ? {
                            background: `${cDef.glowColor}44`,
                            borderColor: cDef.accentColor,
                            color: '#fff',
                          }
                        : undefined
                    }
                    className={`px-2 py-1 rounded-xl border text-[11px] flex items-center gap-1 transition ${
                      active
                        ? 'font-semibold shadow-sm'
                        : 'border-white/10 text-white/65 hover:text-white hover:bg-white/5'
                    }`}
                  >
                    <img
                      src={`./sprites/thumb_${cDef.defaultFormId}.webp`}
                      alt={cDef.shortName}
                      className="w-4 h-4 rounded-full object-cover object-top"
                      draggable={false}
                    />
                    <span>{cId === 'melusine' ? '妖兰' : cDef.shortName}</span>
                  </button>
                );
              })}
            </div>

            {/* Tier 2: Class Switcher Pills when character has multiple classes */}
            {activeChar.classes.length > 1 && (
              <>
                <span className="h-4 w-px bg-white/15 hidden lg:block" />
                <div className="hidden md:flex items-center gap-1">
                  {activeChar.classes.map((cls) => {
                    const active = cls.id === activeForm.classId;
                    return (
                      <button
                        key={cls.id}
                        type="button"
                        onClick={() => {
                          if (cls.formIds[0]) onSelectForm(cls.formIds[0]);
                        }}
                        style={
                          active
                            ? {
                                background: `${activeChar.glowColor}33`,
                                borderColor: activeChar.accentColor,
                                color: '#fff',
                              }
                            : undefined
                        }
                        className={`px-2 py-1 rounded-lg border text-[10px] font-medium transition ${
                          active
                            ? ''
                            : 'border-white/10 text-white/60 hover:text-white hover:bg-white/5'
                        }`}
                      >
                        {cls.label}
                      </button>
                    );
                  })}
                </div>
              </>
            )}

            <span className="h-4 w-px bg-white/15 hidden xl:block" />

            {/* Tier 3: Ascension / Form Pills for current Character + Class */}
            <div className="hidden lg:flex items-center gap-1">
              {contextForms.map((fId) => {
                const f = ALL_FORMS[fId];
                const active = fId === settings.activeFormId;
                return (
                  <button
                    key={fId}
                    type="button"
                    onClick={() => onSelectForm(fId)}
                    style={
                      active
                        ? {
                            background: `${f.theme.glow}44`,
                            borderColor: f.theme.primary,
                            color: '#fff',
                          }
                        : undefined
                    }
                    className={`px-2.5 py-1 rounded-xl border text-[11px] font-medium transition ${
                      active
                        ? 'shadow-sm'
                        : 'border-white/10 text-white/65 hover:text-white hover:bg-white/5'
                    }`}
                  >
                    {f.shortName}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="opera-glass pointer-events-auto rounded-2xl px-2.5 py-1.5 flex items-center gap-1.5 text-[11px]">
            <button
              type="button"
              onClick={() => openWardrobe('voices')}
              title="打开官方全语音图鉴（内置 652 句中/日原声）"
              className="px-2.5 py-1 rounded-xl bg-white/5 hover:bg-white/15 text-white/85 flex items-center gap-1 transition"
            >
              <Volume2 className="w-3.5 h-3.5" />
              <span>官方语音库</span>
            </button>
            <button
              type="button"
              onClick={() => setCheckerBackdrop((b) => !b)}
              title="切换透明通道预览网格，模拟 Windows 无边框桌面效果"
              className="px-2.5 py-1 rounded-xl bg-white/5 hover:bg-white/15 text-white/80 flex items-center gap-1 transition"
            >
              <Eye className="w-3.5 h-3.5" />
              <span>{checkerBackdrop ? '星穹舞台' : '透明网格'}</span>
            </button>
            <button
              type="button"
              onClick={() => openWardrobe('forms')}
              className="px-2.5 py-1 rounded-xl text-white font-medium flex items-center gap-1 transition"
              style={{
                background: `linear-gradient(135deg, ${activeForm.theme.glow}, ${activeForm.theme.primary})`,
              }}
            >
              <Layers className="w-3.5 h-3.5" />
              <span>形态涂装馆</span>
            </button>
          </div>
        </header>
      )}

      {/* Subtle Web Preview Taskbar Strip when Stroll Mode is enabled */}
      {!isElectron && canStroll && settings.movementMode === 'stroll' && (
        <div className="fixed bottom-0 left-0 right-0 h-10 bg-black/50 border-t border-white/10 backdrop-blur-md z-10 flex items-center justify-center text-[11px] text-white/55 pointer-events-none">
          {use3DEngine
            ? `Windows 3D 任务栏巡游模拟区 · ${activeChar.shortName} 正在沿桌面底部漫步`
            : `Windows Q版小人任务栏散步模拟区 · ${activeChar.shortName}${webStrollPaused ? '（已停下互动）' : ' 正在沿桌面底部轻快散步'}`}
        </div>
      )}

      {/* Unified Stage Viewport: Pure 2D SpriteStage2D vs. Lazy-Loaded 3D Stage3D */}
      <div
        className="absolute inset-0 transition-transform duration-75"
        style={{
          transform:
            !isElectron && canStroll && settings.movementMode === 'stroll'
              ? `translateX(${webStrollX}vw)`
              : undefined,
        }}
      >
        <PetStage
          ref={stageRef}
          formId={settings.activeFormId}
          coating={activeCoating}
          use3DEngine={use3DEngine}
          sprite2DVariant={effectiveRendered2DVariant}
          custom2DImageUrl={custom2DImageUrl}
          action={stageAction}
          walkFacing={walkFacing}
          scale2D={settings.scale2D}
          scale3D={settings.scale3D}
          performanceTier={settings.performanceTier}
          physicsEnabled={settings.physicsEnabled}
          asleep={asleepBanner}
          isElectron={isElectron}
          checkerBackdrop={checkerBackdrop}
          stickyError={stickyError}
          onHitZoneClick={handleHitZoneClick}
          onDoubleClickModel={handleToggleWheel}
          onOpenWheel={handleOpenWheel}
          onPointerOverModelChange={handlePointerOverModelChange}
          onScaleChange={handleScaleChange}
          onModelStatusChange={setModelStatus}
          onPmxLoadedChange={setHasPmxLoaded}
          onFallbackTo2D={handleFallbackTo2D}
          onCustomImageFailed={(errMsg) => {
            setModelStatus({
              loading: false,
              error: `${errMsg}，已切回内置纯 2D 精绘立绘`,
              label: `${activeForm.shortName} · 纯 2D 精绘立绘`,
            });
            onSelectCoating(settings.activeFormId, 'builtin');
          }}
        />
      </div>

      {/* Official Voice Speech Bubble (kept clear of character face & expressions) */}
      {bubble && !asleepBanner && (
        <div
          onMouseEnter={enterUi}
          onMouseLeave={leaveUi}
          onClick={() => setBubble(null)}
          className={
            isElectron
              ? !use3DEngine && (chibiActive || (!fullbodyActive && HALF_BODY_FORMS.has(settings.activeFormId)))
                ? 'animate-bubble-in opera-glass pointer-events-auto cursor-pointer fixed top-3 left-1/2 z-30 w-[min(368px,94vw)] px-3 py-2 rounded-2xl flex items-start gap-2'
                : 'animate-bubble-in opera-glass pointer-events-auto cursor-pointer fixed bottom-[62px] left-1/2 z-30 w-[min(368px,94vw)] px-3 py-2 rounded-2xl flex items-start gap-2'
              : 'animate-bubble-side opera-glass pointer-events-auto cursor-pointer fixed bottom-20 inset-x-0 mx-auto md:inset-x-auto md:mx-0 md:bottom-auto md:top-24 md:right-5 z-30 w-[min(320px,90vw)] px-3.5 py-2.5 rounded-2xl flex items-start gap-2.5'
          }
        >
          <div
            className="w-9 h-9 rounded-full overflow-hidden border shrink-0 mt-0.5 bg-black/40"
            style={{ borderColor: `${activeForm.theme.primary}aa` }}
          >
            <img
              src={`./sprites/thumb_${settings.activeFormId}.webp`}
              alt={activeForm.shortName}
              className="w-full h-full object-cover object-top"
              draggable={false}
            />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-2 mb-0.5">
              <span
                className="font-serif text-[11px] font-semibold tracking-wide truncate"
                style={{ color: activeForm.theme.accent }}
              >
                {activeChar.shortName} · {activeForm.shortName}
              </span>
              <span className="text-[9px] font-mono px-1.5 py-0.5 rounded bg-white/10 text-white/70 shrink-0">
                {bubble.title}
              </span>
            </div>
            <p className="text-xs leading-relaxed text-white/95 line-clamp-4">{bubble.zh}</p>
            {settings.voiceLanguage === 'jp' && bubble.jp && (
              <p className="text-[10px] leading-relaxed text-white/60 mt-1 pt-1 border-t border-white/10 line-clamp-2">
                {bubble.jp}
              </p>
            )}
          </div>
        </div>
      )}

      {/* Model Loading / Error Toast */}
      {(modelStatus.loading || modelStatus.error) && (
        <div
          onClick={() => {
            if (modelStatus.error) {
              setStickyError(null);
              setModelStatus((prev) => ({ ...prev, error: null }));
            }
          }}
          className={`fixed top-16 right-4 z-40 opera-glass rounded-xl px-3 py-1.5 text-xs max-w-[260px] truncate whitespace-nowrap ${
            modelStatus.error ? 'cursor-pointer pointer-events-auto' : 'pointer-events-none'
          }`}
          title={modelStatus.error ?? modelStatus.label}
        >
          {modelStatus.loading ? (
            <span className="text-white/85">{modelStatus.label}</span>
          ) : (
            <span className="text-rose-200">{modelStatus.error}</span>
          )}
        </div>
      )}

      {/* Popover Panels: Music Rhythm & Pomodoro */}
      <div className="fixed bottom-16 left-1/2 -translate-x-1/2 z-35 flex flex-wrap items-end justify-center gap-3 pointer-events-none px-2">
        <MusicBar
          open={musicOpen}
          formId={settings.activeFormId}
          onClose={() => setMusicOpen(false)}
          onRhythmStateChange={setIsMusicRhythm}
          onMouseEnterInteractive={enterUi}
          onMouseLeaveInteractive={leaveUi}
        />
        <PomodoroPanel
          open={pomodoroOpen}
          formId={settings.activeFormId}
          focusMinutes={settings.pomodoroFocusMin}
          breakMinutes={settings.pomodoroBreakMin}
          waterReminderMin={settings.waterReminderMin}
          onUpdateConfig={(patch) => onUpdateSettings(patch)}
          onPomodoroComplete={(phase) => {
            const line = pickOfficialVoiceLine(
              settings.activeFormId,
              phase === 'focus' ? ['rest', 'system'] : ['switchIn', 'touchBody'],
            );
            speakOfficialLine(line, 'pomodoro_done', isSelena ? 'perform' : 'greet');
            if (phase === 'focus') {
              onGainBond(18, { pomodoro: true });
            }
          }}
          onWaterReminder={() => {
            const line = pickOfficialVoiceLine(settings.activeFormId, ['rest', 'idle']);
            speakOfficialLine(line, 'reminder', 'greet');
          }}
          onClose={() => setPomodoroOpen(false)}
          onMouseEnterInteractive={enterUi}
          onMouseLeaveInteractive={leaveUi}
        />
      </div>

      {/* Compact Hover Opera Dock (w-max whitespace-nowrap prevents vertical text wrapping in 420px Electron window) */}
      <div
        onMouseEnter={enterUi}
        onMouseLeave={leaveUi}
        className={`fixed bottom-3 left-1/2 -translate-x-1/2 z-30 w-max max-w-[calc(100vw-12px)] transition-all duration-300 ${
          (dockVisible || musicOpen || pomodoroOpen) && !wheelOpen
            ? 'opacity-100 translate-y-0 pointer-events-auto'
            : 'opacity-0 translate-y-2 pointer-events-none'
        }`}
      >
        <div className="opera-glass rounded-full px-2.5 py-1.5 flex items-center gap-1 whitespace-nowrap">
          <button
            type="button"
            onClick={() => setWheelOpen((o) => !o)}
            title="形态切换轮盘 (Alt+Shift+S / 右键或双击角色)"
            className="shrink-0 whitespace-nowrap px-2.5 py-1.5 rounded-full text-xs font-medium text-white flex items-center gap-1.5 transition hover:brightness-110"
            style={{
              background: `linear-gradient(135deg, ${activeForm.theme.glow}, ${activeForm.theme.primary})`,
            }}
          >
            <Orbit className="w-3.5 h-3.5 shrink-0" />
            <span className="whitespace-nowrap">{activeForm.shortName}</span>
          </button>

          {!use3DEngine && !custom2DImageUrl && available2DVariants.length > 1 && (
            <button
              type="button"
              onClick={() => {
                const curIdx = available2DVariants.indexOf(effectiveRendered2DVariant);
                const nextVariant = available2DVariants[(curIdx + 1) % available2DVariants.length];
                onUpdateSettings({
                  sprite2DVariantByForm: {
                    ...settings.sprite2DVariantByForm,
                    [settings.activeFormId]: nextVariant,
                  },
                  ...(settings.movementMode === 'stroll' && nextVariant !== 'chibi'
                    ? { movementMode: 'stationed' as MovementMode }
                    : {}),
                });
              }}
              title="切换 2D 显示版本（全身 / 立绘 / Q版 · 按形态独立记忆）"
              className={`shrink-0 whitespace-nowrap px-2 py-1 rounded-full text-[11px] font-medium border transition ${
                chibiActive || fullbodyActive
                  ? 'bg-white/20 border-white/30 text-white'
                  : 'bg-white/5 border-white/15 text-white/75 hover:bg-white/15 hover:text-white'
              }`}
            >
              {effectiveRendered2DVariant === 'chibi'
                ? 'Q版'
                : effectiveRendered2DVariant === 'portrait'
                  ? '立绘'
                  : '全身'}
            </button>
          )}

          {is3DCoating && (
            <button
              type="button"
              onClick={() => {
                if (use3DEngine) {
                  onUpdateSettings({ renderModePreference: '2d' });
                } else {
                  setFailed3DCoatingId(null);
                  setStickyError(null);
                  if (settings.renderModePreference === '2d') {
                    onUpdateSettings({ renderModePreference: 'auto' });
                  }
                }
              }}
              title={
                use3DEngine
                  ? '当前 3D 引擎 · 点击切回纯 2D 立绘（保留当前 3D 涂装）'
                  : '当前纯 2D 立绘 · 点击启用当前 3D 涂装'
              }
              className={`shrink-0 whitespace-nowrap px-2 py-1 rounded-full text-[11px] font-mono font-semibold tracking-tight border transition ${
                use3DEngine
                  ? 'bg-white/20 border-white/30 text-white'
                  : 'bg-white/5 border-white/15 text-white/75 hover:bg-white/15 hover:text-white'
              }`}
            >
              {use3DEngine ? '3D' : '2D'}
            </button>
          )}

          {isSelena && (
            <button
              type="button"
              onClick={() => {
                const next = !isPerforming;
                setIsPerforming(next);
                if (next) {
                  const line = pickOfficialVoiceLine(settings.activeFormId, ['instrument']);
                  speakOfficialLine(line, 'touch_instrument', 'perform');
                  onGainBond(3);
                }
              }}
              title="专属乐器演奏姿态（赛琳娜独占）"
              className={`shrink-0 p-2 rounded-full transition ${
                isPerforming || isMusicRhythm
                  ? 'bg-white/20 text-white'
                  : 'text-white/75 hover:bg-white/10 hover:text-white'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
            </button>
          )}

          {canStroll && (
            <button
              type="button"
              onClick={() =>
                onUpdateSettings({
                  movementMode: settings.movementMode === 'stationed' ? 'stroll' : 'stationed',
                })
              }
              title={
                settings.movementMode === 'stroll'
                  ? '切回桌面驻留（恢复高精立绘）'
                  : use3DEngine
                    ? '开启 3D 任务栏漫步巡游 (Alt+Shift+W)'
                    : '开启 Q 版小人任务栏散步 (Alt+Shift+W)'
              }
              className={`shrink-0 p-2 rounded-full transition ${
                settings.movementMode === 'stroll'
                  ? 'bg-white/20 text-white'
                  : 'text-white/75 hover:bg-white/10 hover:text-white'
              }`}
            >
              <Footprints className="w-3.5 h-3.5" />
            </button>
          )}

          <button
            type="button"
            onClick={() => setMusicOpen((o) => !o)}
            title="音乐律动模式"
            className={`shrink-0 p-2 rounded-full transition ${
              musicOpen || isMusicRhythm
                ? 'bg-white/20 text-white'
                : 'text-white/75 hover:bg-white/10 hover:text-white'
            }`}
          >
            <Music className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={() => setPomodoroOpen((o) => !o)}
            title="乐章番茄钟与喝水提醒"
            className={`shrink-0 p-2 rounded-full transition ${
              pomodoroOpen
                ? 'bg-white/20 text-white'
                : 'text-white/75 hover:bg-white/10 hover:text-white'
            }`}
          >
            <Timer className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={() => openWardrobe('voices')}
            title="打开官方全语音图鉴"
            className="shrink-0 p-2 rounded-full text-white/75 hover:bg-white/10 hover:text-white transition"
          >
            <Volume2 className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={() => openWardrobe('forms')}
            title="打开独立形态涂装馆（导入 PMX / VRM / 诗笺 / 隐藏形态）"
            className="shrink-0 p-2 rounded-full text-white/75 hover:bg-white/10 hover:text-white transition"
          >
            <Layers className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={handleResetView}
            title={use3DEngine ? '回正 3D 视角' : '重置缩放 100%'}
            className="shrink-0 p-2 rounded-full text-white/60 hover:bg-white/10 hover:text-white transition"
          >
            <Compass className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Web preview interaction hint (shown cleanly on wide viewports clear of dock) */}
      {!isElectron && (
        <div className="fixed bottom-4 right-4 z-20 hidden 2xl:block text-[11px] text-white/45 pointer-events-none">
          摸头/武器触发语音 · 右键/双击三层轮盘 · Alt+Q 切角色 · 拖入模型换装
        </div>
      )}

      {/* 3-Tier Radial Character / Class / Form Switcher Wheel */}
      <RadialWheel
        open={wheelOpen}
        activeFormId={settings.activeFormId}
        showHiddenForms={settings.showHiddenForms}
        onSelectForm={onSelectForm}
        onClose={() => setWheelOpen(false)}
        onOpenWardrobe={() => openWardrobe('forms')}
        onMouseEnterInteractive={enterUi}
        onMouseLeaveInteractive={leaveUi}
      />

      {/* Web-mode Wardrobe Modal */}
      {!isElectron && wardrobeOpen && (
        <WardrobeWindow
          initialTab={wardrobeTab}
          settings={settings}
          bond={bond}
          coatings={coatings}
          vmds={vmds}
          voices={voices}
          is3DMode={use3DEngine}
          hasPmxLoaded={use3DEngine && hasPmxLoaded}
          onSelectForm={onSelectForm}
          onSelectCoating={onSelectCoating}
          onAddCoating={onAddCoating}
          onDeleteCoating={onDeleteCoating}
          onAddVmd={onAddVmd}
          onDeleteVmd={onDeleteVmd}
          onPlayVmd={handlePlayVmd}
          onStopVmd={() => stageRef.current?.stopVmd()}
          onTriggerAction={(action) => {
            setWardrobeOpen(false);
            setStageAction(action, action === 'idle' ? undefined : 4200);
          }}
          onSpeakOfficialLine={(line) => {
            if (line.formId !== settings.activeFormId) {
              onSelectForm(line.formId);
            }
            speakOfficialLine(line);
          }}
          onAddVoice={onAddVoice}
          onAddVoicesBatch={onAddVoicesBatch}
          onDeleteVoice={onDeleteVoice}
          onUpdateSettings={onUpdateSettings}
          onResetView={handleResetView}
          onClose={() => setWardrobeOpen(false)}
        />
      )}
    </div>
  );
};
