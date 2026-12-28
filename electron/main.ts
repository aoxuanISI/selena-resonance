import {
  app,
  BrowserWindow,
  dialog,
  globalShortcut,
  ipcMain,
  Menu,
  nativeImage,
  net,
  protocol,
  screen,
  session,
  shell,
  Tray,
} from 'electron';
import { execFile } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { ALL_FORMS, CHARACTERS, CHARACTER_ORDER, DEFAULT_SETTINGS, HIDDEN_FORM_IDS } from '../src/core/forms';
import { FORMS_WITH_CHIBI_WALK } from '../src/core/spriteMeta';
import type { AppSettings, BondState, CoatingAsset, FormId, MovementMode, VoiceEventType } from '../src/core/types';
import { detectSelenaFormFromFilename, SelenaAssetStore } from './assetStore';

// Register custom local-asset protocol before app ready so Three.js MMDLoader / GLTFLoader can fetch textures cleanly
protocol.registerSchemesAsPrivileged([
  {
    scheme: 'selena-asset',
    privileges: {
      standard: true,
      secure: true,
      supportFetchAPI: true,
      corsEnabled: true,
      stream: true,
    },
  },
]);

const PET_WIDTH = 420;
const PET_HEIGHT = 540;
const PET_MIN_WIDTH = 340;
const PET_MAX_WIDTH = 780;
const PET_MIN_HEIGHT = 440;
const PET_MAX_HEIGHT = 920;

let petWindow: BrowserWindow | null = null;
let wardrobeWindow: BrowserWindow | null = null;
let tray: Tray | null = null;
let store: SelenaAssetStore;

let movementMode: MovementMode = 'stationed';
let strollAllowed = false;
let strollTimer: NodeJS.Timeout | null = null;
let strollDir: 1 | -1 = 1;
let strollPauseTicks = 0;
let strollFloatX = 0;
let strollLockedY = 0;
let lastAppliedStrollX = Number.NaN;
let lastStrollTickMs = 0;
let lastManualDragMs = 0;
let strollPausedByInteraction = false;
let strollResumeTimer: NodeJS.Timeout | null = null;

let autoSleepEnabled = true;
let showHiddenForms = false;
let autoWatchDownloads = true;
let fullscreenTimer: NodeJS.Timeout | null = null;
let isSleepingForFullscreen = false;
let downloadsWatcher: fs.FSWatcher | null = null;
const pendingDownloadTimers = new Map<string, NodeJS.Timeout>();
const inFlightImports = new Set<string>();

function getRendererUrl(query = ''): string {
  const devUrl = process.env.VITE_DEV_SERVER_URL;
  if (devUrl) {
    return `${devUrl}${query ? `?${query}` : ''}`;
  }
  const indexFile = path.join(__dirname, '../dist/index.html');
  const fileUrl = pathToFileURL(indexFile).toString();
  return `${fileUrl}${query ? `?${query}` : ''}`;
}

function sendToWindow(win: BrowserWindow | null, type: string, payload?: unknown) {
  if (win && !win.isDestroyed()) {
    win.webContents.send('selena:main-event', { type, payload });
  }
}

/** Lock down BrowserWindow against unexpected popups or navigation to external origins */
function hardenWindow(win: BrowserWindow) {
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('will-navigate', (event, targetUrl) => {
    const devUrl = process.env.VITE_DEV_SERVER_URL;
    const isAllowedDev = Boolean(devUrl && targetUrl.startsWith(devUrl));
    const isAllowedFile = targetUrl.startsWith('file://');
    if (!isAllowedDev && !isAllowedFile) {
      event.preventDefault();
    }
  });
}

function positionPetDefault(win: BrowserWindow) {
  const { workArea } = screen.getPrimaryDisplay();
  const [curW, curH] = win.getSize();
  const x = Math.round(workArea.x + workArea.width - curW - 24);
  const y = Math.round(workArea.y + workArea.height - curH + 18);
  win.setPosition(x, y, false);
}

function resizePetWindowAnchored(win: BrowserWindow, width: number, height: number) {
  const cur = win.getBounds();
  const { workArea } = screen.getDisplayMatching(cur);
  const maxW = Math.max(PET_MIN_WIDTH, Math.min(PET_MAX_WIDTH, workArea.width - 24));
  const maxH = Math.max(PET_MIN_HEIGHT, Math.min(PET_MAX_HEIGHT, workArea.height - 24));

  const rawW = Number.isFinite(width) ? width : cur.width;
  const rawH = Number.isFinite(height) ? height : cur.height;
  const targetW = Math.round(Math.min(maxW, Math.max(PET_MIN_WIDTH, rawW)));
  const targetH = Math.round(Math.min(maxH, Math.max(PET_MIN_HEIGHT, rawH)));

  if (targetW === cur.width && targetH === cur.height) {
    return;
  }

  // Preserve bottom-center anchor relative to current window bounds, clamped inside workArea
  const anchorCenterX = cur.x + cur.width / 2;
  const anchorBottomY = cur.y + cur.height;
  const desiredX = Math.round(anchorCenterX - targetW / 2);
  const desiredY = Math.round(anchorBottomY - targetH);

  const minX = workArea.x;
  const maxX = Math.max(minX, workArea.x + workArea.width - targetW);
  const minY = workArea.y;
  const maxY = Math.max(minY, workArea.y + workArea.height - targetH);

  const nextX = Math.min(maxX, Math.max(minX, desiredX));
  const nextY = Math.min(maxY, Math.max(minY, desiredY));

  const wasResizable = win.isResizable();
  if (!wasResizable) win.setResizable(true);
  try {
    win.setBounds({ x: nextX, y: nextY, width: targetW, height: targetH }, false);
    if (strollTimer) {
      strollFloatX = nextX;
      lastAppliedStrollX = nextX;
      strollLockedY = Math.round(workArea.y + workArea.height - targetH + 24);
    }
  } finally {
    if (!wasResizable) win.setResizable(false);
  }
}

function createTrayIcon(): Electron.NativeImage {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 64 64">
    <defs>
      <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#7dd3fc"/>
        <stop offset="50%" stop-color="#c084fc"/>
        <stop offset="100%" stop-color="#f43f5e"/>
      </linearGradient>
    </defs>
    <circle cx="32" cy="32" r="28" fill="#0d1020" stroke="url(#g)" stroke-width="4"/>
    <path d="M36 16v21.5a6.5 6.5 0 1 1-4-6V20l14-4v15.5a5.5 5.5 0 1 1-4-5.2V19.6z" fill="url(#g)"/>
  </svg>`;
  return nativeImage.createFromDataURL(`data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`);
}

function createPetWindow() {
  petWindow = new BrowserWindow({
    width: PET_WIDTH,
    height: PET_HEIGHT,
    transparent: true,
    frame: false,
    alwaysOnTop: true,
    skipTaskbar: true,
    resizable: false,
    hasShadow: false,
    focusable: true,
    backgroundColor: '#00000000',
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  hardenWindow(petWindow);

  if (process.platform === 'win32') {
    petWindow.setAlwaysOnTop(true, 'screen-saver');
  } else {
    petWindow.setAlwaysOnTop(true, 'floating');
  }

  positionPetDefault(petWindow);
  void petWindow.loadURL(getRendererUrl());

  petWindow.on('closed', () => {
    petWindow = null;
  });
}

function openWardrobeWindow(tab = 'forms') {
  if (wardrobeWindow && !wardrobeWindow.isDestroyed()) {
    wardrobeWindow.show();
    wardrobeWindow.focus();
    return;
  }

  wardrobeWindow = new BrowserWindow({
    width: 980,
    height: 680,
    minWidth: 760,
    minHeight: 540,
    title: '星穹回响 · 赛琳娜 / 妖兰 / 德拉科 — 形态涂装馆',
    backgroundColor: '#090b16',
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  hardenWindow(wardrobeWindow);
  void wardrobeWindow.loadURL(getRendererUrl(`window=wardrobe&tab=${encodeURIComponent(tab)}`));

  wardrobeWindow.on('closed', () => {
    wardrobeWindow = null;
  });
}

function computeStrollAllowedFromStore(data: ReturnType<SelenaAssetStore['loadAll']>): boolean {
  const s = data.settings;
  if (!s) return true;
  const fId = s.activeFormId ?? DEFAULT_SETTINGS.activeFormId;
  const cId = s.activeCoatingByForm?.[fId] ?? 'builtin';
  if (!cId || cId === 'builtin') {
    return FORMS_WITH_CHIBI_WALK.has(fId);
  }
  const coating = data.coatings.find((c) => c.id === cId);
  if (!coating) return FORMS_WITH_CHIBI_WALK.has(fId);
  const is3D = coating.format === 'pmx' || coating.format === 'vrm' || coating.format === 'glb';
  if (is3D) return s.renderModePreference !== '2d' || FORMS_WITH_CHIBI_WALK.has(fId);
  // Custom static 2D image coatings never walk/slide
  return false;
}

function stopStrollLoop(preservePause = false) {
  if (strollTimer) {
    clearInterval(strollTimer);
    strollTimer = null;
  }
  if (!preservePause) {
    if (strollResumeTimer) {
      clearTimeout(strollResumeTimer);
      strollResumeTimer = null;
    }
    strollPausedByInteraction = false;
  }
  lastAppliedStrollX = Number.NaN;
  sendToWindow(petWindow, 'stroll-direction', 0);
}

function startStrollLoop() {
  stopStrollLoop(true);
  if (!strollAllowed || !petWindow || petWindow.isDestroyed()) return;

  const initialBounds = petWindow.getBounds();
  const { workArea } = screen.getDisplayMatching(initialBounds);
  strollFloatX = initialBounds.x;
  strollLockedY = Math.round(workArea.y + workArea.height - initialBounds.height + 24);
  lastAppliedStrollX = Math.round(strollFloatX);
  lastStrollTickMs = Date.now();
  petWindow.setPosition(lastAppliedStrollX, strollLockedY, false);
  sendToWindow(petWindow, 'stroll-direction', strollPausedByInteraction ? 0 : strollDir);

  // Authoritative float X accumulator eliminates getPosition()/setPosition() round-trip quantization jitter on 125%/150%/175% Windows DPI
  strollTimer = setInterval(() => {
    if (!strollAllowed || !petWindow || petWindow.isDestroyed() || !petWindow.isVisible() || isSleepingForFullscreen) {
      return;
    }

    const now = Date.now();
    const dt = Math.min(0.08, Math.max(0.005, (now - lastStrollTickMs) / 1000));
    lastStrollTickMs = now;

    // Yield smoothly while user is manually dragging or hovering/interacting with the pet
    if (strollPausedByInteraction || now - lastManualDragMs < 850) {
      return;
    }

    if (strollPauseTicks > 0) {
      strollPauseTicks -= 1;
      if (strollPauseTicks === 0) {
        sendToWindow(petWindow, 'stroll-direction', strollDir);
      }
      return;
    }

    const curBounds = petWindow.getBounds();
    const { workArea: wa } = screen.getDisplayMatching(curBounds);
    const minX = wa.x - 40;
    const maxX = wa.x + wa.width - curBounds.width + 40;
    const speedDipPerSec = 58;
    let nextX = strollFloatX + strollDir * speedDipPerSec * dt;

    if (nextX >= maxX) {
      nextX = maxX;
      strollDir = -1;
      strollPauseTicks = 60;
      sendToWindow(petWindow, 'stroll-direction', 0);
    } else if (nextX <= minX) {
      nextX = minX;
      strollDir = 1;
      strollPauseTicks = 60;
      sendToWindow(petWindow, 'stroll-direction', 0);
    } else if (Math.random() < 0.003) {
      strollPauseTicks = 75;
      sendToWindow(petWindow, 'stroll-direction', 0);
    }

    strollFloatX = nextX;
    const nextIntX = Math.round(strollFloatX);
    if (nextIntX !== lastAppliedStrollX) {
      lastAppliedStrollX = nextIntX;
      petWindow.setPosition(nextIntX, strollLockedY, false);
    }
  }, 24);
}

function setStrollPausedState(paused: boolean) {
  if (paused) {
    if (strollResumeTimer) {
      clearTimeout(strollResumeTimer);
      strollResumeTimer = null;
    }
    if (!strollPausedByInteraction) {
      strollPausedByInteraction = true;
      if (strollTimer) {
        sendToWindow(petWindow, 'stroll-direction', 0);
      }
    }
    return;
  }

  if (!strollPausedByInteraction || strollResumeTimer) return;
  strollResumeTimer = setTimeout(() => {
    strollResumeTimer = null;
    strollPausedByInteraction = false;
    lastStrollTickMs = Date.now();
    if (strollTimer && strollPauseTicks === 0 && movementMode === 'stroll') {
      sendToWindow(petWindow, 'stroll-direction', strollDir);
    }
  }, 1500);
}

function setMovementMode(mode: MovementMode, notifyRenderer = false) {
  const effectiveMode: MovementMode = mode === 'stroll' && strollAllowed ? 'stroll' : 'stationed';
  movementMode = effectiveMode;
  if (effectiveMode === 'stroll') {
    startStrollLoop();
  } else {
    stopStrollLoop();
  }
  if (notifyRenderer) {
    sendToWindow(petWindow, 'movement-mode-changed', effectiveMode);
    sendToWindow(wardrobeWindow, 'movement-mode-changed', effectiveMode);
  }
  rebuildTrayMenu();
}

function setStrollAllowedState(allowed: boolean) {
  const next = Boolean(allowed);
  if (strollAllowed === next) return;
  strollAllowed = next;
  if (!strollAllowed && movementMode === 'stroll') {
    setMovementMode('stationed', true);
    return;
  }
  rebuildTrayMenu();
}

/** Lightweight Windows foreground fullscreen game detector (zero native C++ addon needed) */
function startFullscreenWatcher() {
  if (process.platform !== 'win32') return;
  if (fullscreenTimer) clearInterval(fullscreenTimer);

  const psScript = `
Add-Type @"
using System;
using System.Runtime.InteropServices;
public struct RECT { public int Left; public int Top; public int Right; public int Bottom; }
public class WinCheck {
  [DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();
  [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr hWnd, out RECT rect);
}
"@
$h = [WinCheck]::GetForegroundWindow()
$r = New-Object RECT
if ($h -ne [IntPtr]::Zero -and [WinCheck]::GetWindowRect($h, [ref]$r)) {
  Write-Output "$($r.Right - $r.Left),$($r.Bottom - $r.Top)"
}
`;

  fullscreenTimer = setInterval(() => {
    if (!autoSleepEnabled || !petWindow || petWindow.isDestroyed()) {
      if (isSleepingForFullscreen) {
        isSleepingForFullscreen = false;
        sendToWindow(petWindow, 'fullscreen-sleep', false);
      }
      return;
    }

    execFile(
      'powershell.exe',
      ['-NoProfile', '-NonInteractive', '-WindowStyle', 'Hidden', '-Command', psScript],
      { timeout: 2200 },
      (err, stdout) => {
        if (err || !stdout) return;
        const [wStr, hStr] = stdout.trim().split(',');
        const w = Number(wStr);
        const h = Number(hStr);
        const primary = screen.getPrimaryDisplay();
        const screenW = primary.bounds.width * primary.scaleFactor;
        const screenH = primary.bounds.height * primary.scaleFactor;
        const isFullscreen =
          (w >= primary.bounds.width && h >= primary.bounds.height) ||
          (w >= screenW - 2 && h >= screenH - 2);

        if (isFullscreen !== isSleepingForFullscreen) {
          isSleepingForFullscreen = isFullscreen;
          sendToWindow(petWindow, 'fullscreen-sleep', isFullscreen);
        }
      },
    );
  }, 4500);
}

function rebuildTrayMenu() {
  if (!tray) return;

  const characterMenus: Electron.MenuItemConstructorOptions[] = CHARACTER_ORDER.map((charId) => {
    const charDef = CHARACTERS[charId];
    const items: Electron.MenuItemConstructorOptions[] = [];

    charDef.classes.forEach((cls, clsIdx) => {
      if (clsIdx > 0) {
        items.push({ type: 'separator' });
      }
      if (charDef.classes.length > 1) {
        items.push({ label: `— ${cls.label} —`, enabled: false });
      }
      cls.formIds.forEach((formId) => {
        const f = ALL_FORMS[formId];
        items.push({
          label: `${f.shortName} · ${f.ascensionLabel}`,
          click: () => {
            petWindow?.show();
            sendToWindow(petWindow, 'switch-form', formId);
          },
        });
      });
    });

    if (showHiddenForms && charDef.hiddenFormIds.length > 0) {
      items.push({ type: 'separator' });
      charDef.hiddenFormIds.forEach((hid) => {
        const f = ALL_FORMS[hid];
        items.push({
          label: `${f.shortName}（剧情隐藏）`,
          click: () => {
            petWindow?.show();
            sendToWindow(petWindow, 'switch-form', hid);
          },
        });
      });
    }

    return {
      label: `${charDef.name} (${charDef.sourceGame})`,
      submenu: items,
    };
  });

  if (!showHiddenForms) {
    characterMenus.push(
      { type: 'separator' },
      {
        label: '剧情隐藏形态（已折叠）',
        submenu: HIDDEN_FORM_IDS.map((hid) => {
          const f = ALL_FORMS[hid];
          return {
            label: `展开 · ${f.fullName}`,
            click: () => {
              petWindow?.show();
              sendToWindow(petWindow, 'switch-form', hid);
            },
          };
        }),
      },
    );
  }

  const trayItems: Electron.MenuItemConstructorOptions[] = [
    { label: `星穹回响 v${app.getVersion()} · 赛琳娜 / 妖兰 / 德拉科`, enabled: false },
    { type: 'separator' },
    {
      label: '切换角色与形态',
      submenu: characterMenus,
    },
    {
      label: '切换下一位角色 (Alt+Q)',
      click: () => {
        petWindow?.show();
        sendToWindow(petWindow, 'next-character');
      },
    },
    {
      label: '切换当前角色职阶 (Alt+Shift+C)',
      click: () => {
        petWindow?.show();
        sendToWindow(petWindow, 'next-class');
      },
    },
    {
      label: '唤出三层环形切换轮盘 (Alt+Shift+S)',
      click: () => {
        petWindow?.show();
        sendToWindow(petWindow, 'toggle-wheel');
      },
    },
  ];

  // Offer Taskbar Stroll when a true 3D model OR a built-in Q-version chibi walk sprite is available
  if (strollAllowed) {
    trayItems.push({
      label: movementMode === 'stroll' ? '切回桌面优雅驻留' : '开启任务栏漫步巡游 (Alt+Shift+W)',
      click: () => setMovementMode(movementMode === 'stroll' ? 'stationed' : 'stroll', true),
    });
  }

  trayItems.push(
    { type: 'separator' },
    {
      label: '打开「官方全语音图鉴」（667 句中/日台词）',
      click: () => openWardrobeWindow('voices'),
    },
    {
      label: '打开「形态涂装馆」（模型 / VMD / 羁绊）',
      click: () => openWardrobeWindow('forms'),
    },
    {
      label: '重置位置到桌面右下角',
      click: () => {
        if (petWindow) {
          positionPetDefault(petWindow);
          const [rx, ry] = petWindow.getPosition();
          strollFloatX = rx;
          strollLockedY = ry;
          lastAppliedStrollX = rx;
          petWindow.show();
        }
      },
    },
    {
      label: '隐藏 / 显示桌宠 (Alt+Shift+H)',
      click: () => {
        if (!petWindow) return;
        if (petWindow.isVisible()) petWindow.hide();
        else petWindow.show();
      },
    },
    { type: 'separator' },
    { label: '退出星穹回响桌宠', click: () => app.quit() },
  );

  const menu = Menu.buildFromTemplate(trayItems);
  tray.setContextMenu(menu);
}

function registerShortcuts() {
  const safeRegister = (accel: string, fn: () => void) => {
    try {
      globalShortcut.register(accel, fn);
    } catch {
      // Ignore shortcut conflicts on host OS
    }
  };

  safeRegister('Alt+Shift+S', () => {
    petWindow?.show();
    sendToWindow(petWindow, 'toggle-wheel');
  });

  safeRegister('Alt+Q', () => {
    petWindow?.show();
    sendToWindow(petWindow, 'next-character');
  });

  safeRegister('Alt+Shift+C', () => {
    petWindow?.show();
    sendToWindow(petWindow, 'next-class');
  });

  // Alt+1..4 switches forms within the currently active character + class
  [0, 1, 2, 3].forEach((slotIdx) => {
    safeRegister(`Alt+${slotIdx + 1}`, () => {
      petWindow?.show();
      sendToWindow(petWindow, 'switch-context-slot', slotIdx);
    });
  });

  safeRegister('Alt+5', () => {
    if (!showHiddenForms) return;
    petWindow?.show();
    sendToWindow(petWindow, 'switch-context-slot', 4);
  });

  safeRegister('Alt+Shift+W', () => {
    if (!strollAllowed) return;
    setMovementMode(movementMode === 'stroll' ? 'stationed' : 'stroll', true);
  });

  safeRegister('Alt+Shift+H', () => {
    if (!petWindow) return;
    if (petWindow.isVisible()) petWindow.hide();
    else petWindow.show();
  });
}

function registerIpcHandlers() {
  ipcMain.on('pet:set-ignore-mouse', (_e, ignore: boolean, options?: { forward?: boolean }) => {
    if (petWindow && !petWindow.isDestroyed()) {
      petWindow.setIgnoreMouseEvents(ignore, { forward: options?.forward ?? true });
    }
  });

  ipcMain.on('pet:move-by', (_e, dx: number, dy: number) => {
    if (petWindow && !petWindow.isDestroyed()) {
      const [x, y] = petWindow.getPosition();
      const nextX = Math.round(x + dx);
      const nextY = Math.round(y + dy);
      lastManualDragMs = Date.now();
      strollFloatX = nextX;
      strollLockedY = nextY;
      lastAppliedStrollX = nextX;
      petWindow.setPosition(nextX, nextY, false);
    }
  });

  ipcMain.on('pet:resize', (_e, width: number, height: number) => {
    if (petWindow && !petWindow.isDestroyed()) {
      resizePetWindowAnchored(petWindow, width, height);
    }
  });

  ipcMain.on('pet:hide', () => petWindow?.hide());
  ipcMain.on('wardrobe:open', (_e, tab?: string) => openWardrobeWindow(tab));
  ipcMain.on('wardrobe:close', () => wardrobeWindow?.close());

  ipcMain.on('shell:open-external', (_e, url: string) => {
    try {
      const parsed = new URL(url);
      if (parsed.protocol === 'https:') {
        void shell.openExternal(parsed.toString());
      }
    } catch {
      // Ignore invalid URLs
    }
  });

  ipcMain.on('pet:set-movement-mode', (_e, mode: MovementMode) => setMovementMode(mode));
  ipcMain.on('pet:set-stroll-allowed', (_e, allowed: boolean) => setStrollAllowedState(allowed));
  ipcMain.on('pet:set-stroll-paused', (_e, paused: boolean) => setStrollPausedState(Boolean(paused)));

  ipcMain.on('app:set-launch-on-startup', (_e, enabled: boolean) => {
    app.setLoginItemSettings({ openAtLogin: enabled });
  });

  ipcMain.on('app:set-auto-sleep', (_e, enabled: boolean) => {
    autoSleepEnabled = enabled;
  });

  ipcMain.on('app:set-show-hidden-forms', (_e, show: boolean) => {
    showHiddenForms = show;
    rebuildTrayMenu();
  });

  ipcMain.on('app:set-auto-watch-downloads', (_e, enabled: boolean) => {
    autoWatchDownloads = enabled;
    if (enabled) {
      startDownloadsWatcher();
    } else {
      stopDownloadsWatcher();
    }
  });

  ipcMain.on('app:broadcast', (_e, payload: { type: string; data?: unknown }) => {
    sendToWindow(petWindow, payload.type, payload.data);
    sendToWindow(wardrobeWindow, payload.type, payload.data);
  });

  ipcMain.handle('store:load-all', () => store.loadAll());
  ipcMain.handle('store:save-settings', (_e, settings: AppSettings) => {
    store.saveSettings(settings);
    setStrollAllowedState(computeStrollAllowedFromStore(store.loadAll()));
  });
  ipcMain.handle('store:save-bond', (_e, bond: BondState) => {
    store.saveBond(bond);
  });

  ipcMain.handle('store:scan-downloads-now', async () => {
    return scanDownloadsFolder(true);
  });

  ipcMain.handle('store:import-model-dialog', async (_e, formId: FormId, customName?: string) => {
    const parentWin = wardrobeWindow ?? petWindow ?? undefined;
    const res = await dialog.showOpenDialog(parentWin!, {
      title: '选择官方模之屋 .zip 模型包、3D 模型或透明 .png 立绘',
      properties: ['openFile'],
      filters: [
        { name: '3D 模型 / 压缩包 / 透明立绘', extensions: ['zip', 'pmx', 'pmd', 'vrm', 'glb', 'gltf', 'png', 'webp'] },
        { name: '所有文件', extensions: ['*'] },
      ],
    });
    if (res.canceled || res.filePaths.length === 0) return null;
    return store.importModelFromPath(res.filePaths[0], formId, customName);
  });

  ipcMain.handle('store:import-model-path', async (_e, filePath: string, formId: FormId, customName?: string) => {
    return store.importModelFromPath(filePath, formId, customName);
  });

  ipcMain.handle('store:delete-coating', (_e, coatingId: string) => {
    store.deleteCoating(coatingId);
  });

  ipcMain.handle('store:import-vmd-dialog', async () => {
    const parentWin = wardrobeWindow ?? petWindow ?? undefined;
    const res = await dialog.showOpenDialog(parentWin!, {
      title: '选择 MMD 动作文件 (.vmd)',
      properties: ['openFile'],
      filters: [{ name: 'MMD VMD Motion', extensions: ['vmd'] }],
    });
    if (res.canceled || res.filePaths.length === 0) return null;
    return store.importVmdFromPath(res.filePaths[0]);
  });

  ipcMain.handle('store:delete-vmd', (_e, vmdId: string) => {
    store.deleteVmd(vmdId);
  });

  ipcMain.handle(
    'store:import-voice-dialog',
    async (_e, target: { event?: VoiceEventType; lineId?: string; formId?: FormId }) => {
      const parentWin = wardrobeWindow ?? petWindow ?? undefined;
      const res = await dialog.showOpenDialog(parentWin!, {
        title: '选择本地角色官方语音文件 (.mp3 / .wav / .ogg)',
        properties: ['openFile'],
        filters: [{ name: 'Audio', extensions: ['mp3', 'wav', 'ogg', 'flac', 'm4a'] }],
      });
      if (res.canceled || res.filePaths.length === 0) return null;
      return store.importVoiceFromPath(res.filePaths[0], target);
    },
  );

  ipcMain.handle('store:import-voice-batch-dialog', async (_e, formId: FormId) => {
    const parentWin = wardrobeWindow ?? petWindow ?? undefined;
    const res = await dialog.showOpenDialog(parentWin!, {
      title: '多选本地官方语音文件（自动按台词名称批量匹配绑定）',
      properties: ['openFile', 'multiSelections'],
      filters: [{ name: 'Audio', extensions: ['mp3', 'wav', 'ogg', 'flac', 'm4a'] }],
    });
    if (res.canceled || res.filePaths.length === 0) {
      return { voices: [], matchedCount: 0, totalFiles: 0 };
    }
    return store.importVoiceBatchFromPaths(res.filePaths, formId);
  });

  ipcMain.handle('store:delete-voice', (_e, voiceId: string) => {
    store.deleteVoice(voiceId);
  });
}

async function tryAutoImportDownloadFile(filePath: string, activateForm = true): Promise<CoatingAsset | null> {
  if (!fs.existsSync(filePath)) return null;
  const fileName = path.basename(filePath);
  const currentState = store.loadAll();
  const fallbackForm: FormId = currentState.settings?.activeFormId ?? 'pianissimo';
  const targetForm = detectSelenaFormFromFilename(fileName, fallbackForm);
  if (!targetForm) return null;

  let stat: fs.Stats;
  try {
    stat = fs.statSync(filePath);
  } catch {
    return null;
  }
  if (!stat.isFile() || stat.size < 1024) return null;

  const sourceFileKey = `${fileName}:${stat.size}:${Math.round(stat.mtimeMs)}`;
  if (store.hasImportedSourceFileKey(sourceFileKey) || inFlightImports.has(sourceFileKey)) {
    return null;
  }

  inFlightImports.add(sourceFileKey);
  try {
    const coating = await store.importModelFromPath(filePath, targetForm, undefined, {
      sourceFileKey,
      sourceNote: '下载目录自动捕获 (3D)',
    });

    const latest = store.loadAll();
    const legacyScale =
      typeof latest.settings?.modelScale === 'number' && Number.isFinite(latest.settings.modelScale)
        ? latest.settings.modelScale
        : undefined;
    const mergedSettings: AppSettings = {
      ...DEFAULT_SETTINGS,
      ...(latest.settings ?? {}),
      scale2D: latest.settings?.scale2D ?? legacyScale ?? DEFAULT_SETTINGS.scale2D,
      scale3D: latest.settings?.scale3D ?? legacyScale ?? DEFAULT_SETTINGS.scale3D,
      activeCoatingByForm: {
        ...DEFAULT_SETTINGS.activeCoatingByForm,
        ...(latest.settings?.activeCoatingByForm ?? {}),
        [coating.formId]: coating.id,
      },
    };
    if (activateForm && (!HIDDEN_FORM_IDS.includes(coating.formId) || mergedSettings.showHiddenForms)) {
      mergedSettings.activeFormId = coating.formId;
    }
    store.saveSettings(mergedSettings);

    sendToWindow(petWindow, 'state-sync');
    sendToWindow(wardrobeWindow, 'state-sync');
    sendToWindow(petWindow, 'auto-imported-coating', coating);
    sendToWindow(wardrobeWindow, 'auto-imported-coating', coating);
    return coating;
  } catch {
    // Ignore non-model zips that happen to mention Selena in their filename
    return null;
  } finally {
    inFlightImports.delete(sourceFileKey);
  }
}

async function scanDownloadsFolder(activateLatest: boolean): Promise<{ imported: CoatingAsset[]; scannedFiles: number }> {
  const downloadsDir = app.getPath('downloads');
  if (!fs.existsSync(downloadsDir)) {
    return { imported: [], scannedFiles: 0 };
  }

  let entries: fs.Dirent[] = [];
  try {
    entries = fs.readdirSync(downloadsDir, { withFileTypes: true });
  } catch {
    return { imported: [], scannedFiles: 0 };
  }

  const imported: CoatingAsset[] = [];
  let scannedFiles = 0;
  for (const entry of entries) {
    if (!entry.isFile()) continue;
    scannedFiles += 1;
    const fullPath = path.join(downloadsDir, entry.name);
    const coating = await tryAutoImportDownloadFile(fullPath, activateLatest);
    if (coating) imported.push(coating);
  }
  return { imported, scannedFiles };
}

function stopDownloadsWatcher() {
  if (downloadsWatcher) {
    downloadsWatcher.close();
    downloadsWatcher = null;
  }
  for (const timer of pendingDownloadTimers.values()) {
    clearTimeout(timer);
  }
  pendingDownloadTimers.clear();
}

function startDownloadsWatcher() {
  stopDownloadsWatcher();
  if (!autoWatchDownloads) return;

  const downloadsDir = app.getPath('downloads');
  if (!fs.existsSync(downloadsDir)) return;

  try {
    downloadsWatcher = fs.watch(downloadsDir, (_eventType, rawName) => {
      if (!autoWatchDownloads || !rawName) return;
      const fileName = rawName.toString();
      if (!detectSelenaFormFromFilename(fileName)) return;

      const fullPath = path.join(downloadsDir, fileName);
      const prevTimer = pendingDownloadTimers.get(fullPath);
      if (prevTimer) clearTimeout(prevTimer);

      // Debounce until browser finishes writing and renaming the downloaded archive
      const checkStable = (lastSize: number, retriesLeft: number) => {
        const timer = setTimeout(() => {
          pendingDownloadTimers.delete(fullPath);
          if (!fs.existsSync(fullPath)) return;
          try {
            const st = fs.statSync(fullPath);
            if (!st.isFile() || st.size < 1024) return;
            if (st.size !== lastSize && retriesLeft > 0) {
              checkStable(st.size, retriesLeft - 1);
              return;
            }
            void tryAutoImportDownloadFile(fullPath, true);
          } catch {
            if (retriesLeft > 0) checkStable(lastSize, retriesLeft - 1);
          }
        }, 1200);
        pendingDownloadTimers.set(fullPath, timer);
      };

      checkStable(-1, 8);
    });
  } catch {
    // Ignore OS permission errors watching Downloads
  }
}

app.whenReady().then(() => {
  store = new SelenaAssetStore(app.getPath('userData'));

  // Production zero-telemetry privacy firewall: block all outbound network requests from renderer
  if (!process.env.VITE_DEV_SERVER_URL) {
    session.defaultSession.webRequest.onBeforeRequest((details, callback) => {
      const allowed =
        details.url.startsWith('file://') ||
        details.url.startsWith('selena-asset://') ||
        details.url.startsWith('blob:') ||
        details.url.startsWith('data:') ||
        details.url.startsWith('devtools://');
      callback({ cancel: !allowed });
    });
  }

  protocol.handle('selena-asset', (request) => {
    const filePath = store.resolveAssetUrlToFile(request.url);
    if (!filePath) {
      return new Response('Not Found', { status: 404 });
    }
    return net.fetch(pathToFileURL(filePath).toString());
  });

  const initial = store.loadAll();
  autoSleepEnabled = initial.settings?.autoSleepOnFullscreen ?? true;
  showHiddenForms = initial.settings?.showHiddenForms ?? false;
  autoWatchDownloads = initial.settings?.autoWatchDownloads ?? true;
  strollAllowed = computeStrollAllowedFromStore(initial);

  // If user upgraded from an older build with stroll persisted while on a static custom 2D image, clear it to stationed
  if (!strollAllowed && initial.settings?.movementMode === 'stroll') {
    store.saveSettings({
      ...DEFAULT_SETTINGS,
      ...initial.settings,
      movementMode: 'stationed',
    } as AppSettings);
  }

  registerIpcHandlers();
  createPetWindow();

  tray = new Tray(createTrayIcon());
  tray.setToolTip(`星穹回响 v${app.getVersion()} · 赛琳娜 / 妖兰 / 德拉科 (2D/3D 桌宠)`);
  tray.on('double-click', () => {
    petWindow?.show();
    sendToWindow(petWindow, 'toggle-wheel');
  });
  rebuildTrayMenu();

  if (strollAllowed && initial.settings?.movementMode === 'stroll') {
    setMovementMode('stroll');
  }

  registerShortcuts();
  startFullscreenWatcher();
  if (autoWatchDownloads) {
    startDownloadsWatcher();
    // Softly scan existing Downloads folder shortly after startup for any previously downloaded Selena packs
    setTimeout(() => {
      if (autoWatchDownloads) {
        void scanDownloadsFolder(false);
      }
    }, 3000);
  }
});

app.on('will-quit', () => {
  globalShortcut.unregisterAll();
  stopStrollLoop();
  if (strollResumeTimer) {
    clearTimeout(strollResumeTimer);
    strollResumeTimer = null;
  }
  stopDownloadsWatcher();
  if (fullscreenTimer) clearInterval(fullscreenTimer);
});

app.on('window-all-closed', () => {
  // Keep running in tray if pet was hidden, quit if pet window explicitly closed
  if (!petWindow) app.quit();
});
