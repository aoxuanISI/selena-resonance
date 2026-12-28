import { contextBridge, ipcRenderer } from 'electron';
import type {
  AppSettings,
  BondState,
  FormId,
  MovementMode,
  SelenaElectronAPI,
  VoiceEventType,
} from '../src/core/types';

const api: SelenaElectronAPI = {
  isElectron: true,
  platform: process.platform,
  setIgnoreMouseEvents: (ignore, options) => {
    ipcRenderer.send('pet:set-ignore-mouse', ignore, options);
  },
  movePetWindowBy: (dx, dy) => {
    ipcRenderer.send('pet:move-by', dx, dy);
  },
  setPetWindowSize: (width, height) => {
    ipcRenderer.send('pet:resize', width, height);
  },
  openWardrobeWindow: (tab) => {
    ipcRenderer.send('wardrobe:open', tab);
  },
  closeWardrobeWindow: () => {
    ipcRenderer.send('wardrobe:close');
  },
  hidePetWindow: () => {
    ipcRenderer.send('pet:hide');
  },
  openExternalUrl: (url) => {
    ipcRenderer.send('shell:open-external', url);
  },
  setMovementMode: (mode: MovementMode) => {
    ipcRenderer.send('pet:set-movement-mode', mode);
  },
  setStrollAllowed: (allowed: boolean) => {
    ipcRenderer.send('pet:set-stroll-allowed', allowed);
  },
  setStrollPaused: (paused: boolean) => {
    ipcRenderer.send('pet:set-stroll-paused', paused);
  },
  setLaunchOnStartup: (enabled: boolean) => {
    ipcRenderer.send('app:set-launch-on-startup', enabled);
  },
  setAutoSleepOnFullscreen: (enabled: boolean) => {
    ipcRenderer.send('app:set-auto-sleep', enabled);
  },
  setShowHiddenForms: (show: boolean) => {
    ipcRenderer.send('app:set-show-hidden-forms', show);
  },
  setAutoWatchDownloads: (enabled: boolean) => {
    ipcRenderer.send('app:set-auto-watch-downloads', enabled);
  },
  scanDownloadsNow: () => ipcRenderer.invoke('store:scan-downloads-now'),
  loadPersistedState: () => ipcRenderer.invoke('store:load-all'),
  saveSettings: (settings: AppSettings) => ipcRenderer.invoke('store:save-settings', settings),
  saveBond: (bond: BondState) => ipcRenderer.invoke('store:save-bond', bond),
  importModelDialog: (formId: FormId, customName?: string) =>
    ipcRenderer.invoke('store:import-model-dialog', formId, customName),
  importModelFromPath: (filePath: string, formId: FormId, customName?: string) =>
    ipcRenderer.invoke('store:import-model-path', filePath, formId, customName),
  deleteCoating: (coatingId: string) => ipcRenderer.invoke('store:delete-coating', coatingId),
  importVmdDialog: () => ipcRenderer.invoke('store:import-vmd-dialog'),
  deleteVmd: (vmdId: string) => ipcRenderer.invoke('store:delete-vmd', vmdId),
  importVoiceDialog: (target: { event?: VoiceEventType; lineId?: string; formId?: FormId }) =>
    ipcRenderer.invoke('store:import-voice-dialog', target),
  importVoiceBatchDialog: (formId: FormId) =>
    ipcRenderer.invoke('store:import-voice-batch-dialog', formId),
  deleteVoice: (voiceId: string) => ipcRenderer.invoke('store:delete-voice', voiceId),
  broadcastStateSync: (payload) => {
    ipcRenderer.send('app:broadcast', payload);
  },
  onMainEvent: (callback) => {
    const handler = (_event: Electron.IpcRendererEvent, msg: { type: string; payload?: unknown }) => {
      callback(msg);
    };
    ipcRenderer.on('selena:main-event', handler);
    return () => {
      ipcRenderer.removeListener('selena:main-event', handler);
    };
  },
};

contextBridge.exposeInMainWorld('selenaAPI', api);
