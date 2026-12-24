import React, { useCallback, useEffect, useState } from 'react';
import { DEFAULT_BOND, DEFAULT_SETTINGS, SELENA_FORMS } from './core/forms';
import { OfficialVoiceLine } from './core/officialVoices';
import {
  computeUnlockedLetters,
  loadAppState,
  persistBond,
  persistSettings,
} from './core/storage';
import {
  ActionState,
  AppSettings,
  BondState,
  CoatingAsset,
  FormId,
  VmdMotionAsset,
  VoiceAsset,
} from './core/types';
import { PetOverlay } from './components/PetOverlay';
import { WardrobeTab, WardrobeWindow } from './components/WardrobeWindow';

export const App: React.FC = () => {
  const params = new URLSearchParams(window.location.search);
  const isWardrobeWindow = params.get('window') === 'wardrobe';
  const initialTab = (params.get('tab') as WardrobeTab) || 'forms';

  const [ready, setReady] = useState(false);
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [bond, setBond] = useState<BondState>(DEFAULT_BOND);
  const [coatings, setCoatings] = useState<CoatingAsset[]>([]);
  const [vmds, setVmds] = useState<VmdMotionAsset[]>([]);
  const [voices, setVoices] = useState<VoiceAsset[]>([]);

  // Apply dynamic form CSS variables globally
  useEffect(() => {
    const theme = SELENA_FORMS[settings.activeFormId].theme;
    const root = document.documentElement;
    root.style.setProperty('--selena-primary', theme.primary);
    root.style.setProperty('--selena-accent', theme.accent);
    root.style.setProperty('--selena-glow', theme.glow);
    root.style.setProperty('--selena-secondary', theme.secondary);
    root.style.setProperty('--selena-surface', theme.surface);
    root.style.setProperty('--selena-border', theme.border);
  }, [settings.activeFormId]);

  const reloadState = useCallback(async () => {
    const loaded = await loadAppState();
    setSettings(loaded.settings);
    setBond(loaded.bond);
    setCoatings(loaded.coatings);
    setVmds(loaded.vmds);
    setVoices(loaded.voices);
    setReady(true);
  }, []);

  useEffect(() => {
    void reloadState();
  }, [reloadState]);

  // Companion time tracker (every 60s adds +1 minute & +1 resonance)
  useEffect(() => {
    if (isWardrobeWindow) return;
    const id = window.setInterval(() => {
      setBond((prev) => {
        const next: BondState = {
          ...prev,
          companionMinutes: prev.companionMinutes + 1,
          resonance: prev.resonance + 1,
        };
        next.unlockedLetterIds = computeUnlockedLetters(next);
        void persistBond(next);
        return next;
      });
    }, 60_000);
    return () => window.clearInterval(id);
  }, [isWardrobeWindow]);

  // Listen to cross-window sync broadcasts in Electron
  useEffect(() => {
    if (!window.selenaAPI?.isElectron) return;
    return window.selenaAPI.onMainEvent((ev) => {
      if (ev.type === 'state-sync') {
        void reloadState();
      }
    });
  }, [reloadState]);

  const updateSettings = useCallback((patch: Partial<AppSettings>) => {
    setSettings((prev) => {
      const next: AppSettings = {
        ...prev,
        ...patch,
        activeCoatingByForm: {
          ...prev.activeCoatingByForm,
          ...(patch.activeCoatingByForm ?? {}),
        },
      };
      void persistSettings(next);
      if (window.selenaAPI?.isElectron) {
        if (patch.movementMode !== undefined) {
          window.selenaAPI.setMovementMode(patch.movementMode);
        }
        if (patch.launchOnStartup !== undefined) {
          window.selenaAPI.setLaunchOnStartup(patch.launchOnStartup);
        }
        if (patch.autoSleepOnFullscreen !== undefined) {
          window.selenaAPI.setAutoSleepOnFullscreen(patch.autoSleepOnFullscreen);
        }
        if (patch.showHiddenForms !== undefined) {
          window.selenaAPI.setShowHiddenForms(patch.showHiddenForms);
        }
        if (patch.autoWatchDownloads !== undefined) {
          window.selenaAPI.setAutoWatchDownloads(patch.autoWatchDownloads);
        }
        window.selenaAPI.broadcastStateSync({ type: 'state-sync' });
      }
      return next;
    });
  }, []);

  const handleSelectForm = useCallback(
    (formId: FormId) => {
      updateSettings({ activeFormId: formId });
    },
    [updateSettings],
  );

  const handleSelectCoating = useCallback(
    (formId: FormId, coatingId: string) => {
      updateSettings({
        activeCoatingByForm: {
          ...settings.activeCoatingByForm,
          [formId]: coatingId,
        },
      });
    },
    [settings.activeCoatingByForm, updateSettings],
  );

  const handleAddCoating = useCallback((coating: CoatingAsset) => {
    setCoatings((prev) => [coating, ...prev]);
    window.selenaAPI?.broadcastStateSync({ type: 'state-sync' });
  }, []);

  const handleDeleteCoating = useCallback(
    (coatingId: string) => {
      setCoatings((prev) => {
        const target = prev.find((c) => c.id === coatingId);
        if (target && settings.activeCoatingByForm[target.formId] === coatingId) {
          updateSettings({
            activeCoatingByForm: {
              ...settings.activeCoatingByForm,
              [target.formId]: 'builtin',
            },
          });
        }
        return prev.filter((c) => c.id !== coatingId);
      });
      if (window.selenaAPI?.isElectron) {
        void window.selenaAPI.deleteCoating(coatingId).then(() => {
          window.selenaAPI?.broadcastStateSync({ type: 'state-sync' });
        });
      }
    },
    [settings.activeCoatingByForm, updateSettings],
  );

  const handleAddVmd = useCallback((vmd: VmdMotionAsset) => {
    setVmds((prev) => [vmd, ...prev]);
    window.selenaAPI?.broadcastStateSync({ type: 'state-sync' });
  }, []);

  const handleDeleteVmd = useCallback((vmdId: string) => {
    setVmds((prev) => prev.filter((v) => v.id !== vmdId));
    if (window.selenaAPI?.isElectron) {
      void window.selenaAPI.deleteVmd(vmdId).then(() => {
        window.selenaAPI?.broadcastStateSync({ type: 'state-sync' });
      });
    }
  }, []);

  const handleAddVoice = useCallback((voice: VoiceAsset) => {
    setVoices((prev) => [
      voice,
      ...prev.filter((v) => {
        if (voice.lineId && v.lineId === voice.lineId) return false;
        if (!voice.lineId && voice.event && v.event === voice.event) return false;
        return true;
      }),
    ]);
    window.selenaAPI?.broadcastStateSync({ type: 'state-sync' });
  }, []);

  const handleAddVoicesBatch = useCallback((incoming: VoiceAsset[]) => {
    setVoices((prev) => {
      const incomingLineIds = new Set(incoming.map((v) => v.lineId).filter(Boolean));
      const kept = prev.filter((v) => !v.lineId || !incomingLineIds.has(v.lineId));
      return [...incoming, ...kept];
    });
    window.selenaAPI?.broadcastStateSync({ type: 'state-sync' });
  }, []);

  const handleDeleteVoice = useCallback((voiceId: string) => {
    setVoices((prev) => prev.filter((v) => v.id !== voiceId));
    if (window.selenaAPI?.isElectron) {
      void window.selenaAPI.deleteVoice(voiceId).then(() => {
        window.selenaAPI?.broadcastStateSync({ type: 'state-sync' });
      });
    }
  }, []);

  const handleGainBond = useCallback(
    (points: number, meta?: { interaction?: boolean; pomodoro?: boolean }) => {
      setBond((prev) => {
        const next: BondState = {
          ...prev,
          resonance: prev.resonance + points,
          interactions: prev.interactions + (meta?.interaction ? 1 : 0),
          completedPomodoros: prev.completedPomodoros + (meta?.pomodoro ? 1 : 0),
        };
        next.unlockedLetterIds = computeUnlockedLetters(next);
        void persistBond(next);
        return next;
      });
    },
    [],
  );

  if (!ready) return null;

  if (isWardrobeWindow) {
    const activeCoatingId = settings.activeCoatingByForm[settings.activeFormId];
    const activeCoating = coatings.find((c) => c.id === activeCoatingId);
    const is3DCoating = Boolean(
      activeCoating &&
        (activeCoating.format === 'pmx' || activeCoating.format === 'vrm' || activeCoating.format === 'glb'),
    );
    const is3DMode = settings.renderModePreference !== '2d' && is3DCoating;
    return (
      <WardrobeWindow
        standalone
        initialTab={initialTab}
        settings={settings}
        bond={bond}
        coatings={coatings}
        vmds={vmds}
        voices={voices}
        is3DMode={is3DMode}
        hasPmxLoaded={is3DMode && activeCoating?.format === 'pmx'}
        onSelectForm={handleSelectForm}
        onSelectCoating={handleSelectCoating}
        onAddCoating={handleAddCoating}
        onDeleteCoating={handleDeleteCoating}
        onAddVmd={handleAddVmd}
        onDeleteVmd={handleDeleteVmd}
        onPlayVmd={(vmd) => window.selenaAPI?.broadcastStateSync({ type: 'play-vmd', data: vmd.url })}
        onStopVmd={() => window.selenaAPI?.broadcastStateSync({ type: 'stop-vmd' })}
        onTriggerAction={(action: ActionState) =>
          window.selenaAPI?.broadcastStateSync({ type: 'trigger-action', data: action })
        }
        onSpeakOfficialLine={(line: OfficialVoiceLine) =>
          window.selenaAPI?.broadcastStateSync({ type: 'speak-official-line', data: line })
        }
        onAddVoice={handleAddVoice}
        onAddVoicesBatch={handleAddVoicesBatch}
        onDeleteVoice={handleDeleteVoice}
        onUpdateSettings={updateSettings}
        onResetView={() => window.selenaAPI?.broadcastStateSync({ type: 'reset-view' })}
        onClose={() => window.selenaAPI?.closeWardrobeWindow()}
      />
    );
  }

  return (
    <PetOverlay
      settings={settings}
      bond={bond}
      coatings={coatings}
      vmds={vmds}
      voices={voices}
      onSelectForm={handleSelectForm}
      onSelectCoating={handleSelectCoating}
      onAddCoating={handleAddCoating}
      onDeleteCoating={handleDeleteCoating}
      onAddVmd={handleAddVmd}
      onDeleteVmd={handleDeleteVmd}
      onAddVoice={handleAddVoice}
      onAddVoicesBatch={handleAddVoicesBatch}
      onDeleteVoice={handleDeleteVoice}
      onUpdateSettings={updateSettings}
      onGainBond={handleGainBond}
    />
  );
};
