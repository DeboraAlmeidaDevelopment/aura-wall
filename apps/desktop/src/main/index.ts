import fs from 'node:fs';
import path from 'node:path';
import { app, BrowserWindow, dialog, ipcMain, Menu, nativeImage, screen, shell, Tray } from 'electron';
import {
  isSupportedExtension,
  type AppSettings,
  type CommunityWallpaperDto,
  type MediaPlaybackPreset,
} from '@aurawall/shared';
import type { ImportMediaMetadata } from '../shared/ipc.js';
import { BoomerangService } from './boomerangService.js';
import {
  buildLocalMediaUrl,
  registerMediaProtocolHandler,
  registerMediaSchemePrivileges,
} from './mediaProtocol.js';
import {
  getLinuxDesktopEngineMode,
  getLinuxSessionType,
  isPackagedSnap,
} from './linuxDesktop.js';
import { ScreensaverManager } from './screensaverManager.js';
import {
  getStartupStatus,
  isPackagedMicrosoftStore,
  openWindowsStartupSettings,
  setStartWithWindows,
  syncStartupRegistration,
} from './startupService.js';
import { AppStore } from './store.js';
import { mapElectronDisplays, WallpaperManager } from './wallpaperManager.js';
import { getDetectedDesktopEngineMode } from './win32Desktop.js';

registerMediaSchemePrivileges();

const gotSingleInstanceLock = app.requestSingleInstanceLock();
if (!gotSingleInstanceLock) {
  app.quit();
}

let mainWindow: BrowserWindow | null = null;
let tray: Tray | null = null;
let isQuitting = false;

let store: AppStore;
let boomerang: BoomerangService;
let wallpaperManager: WallpaperManager;
let screensaverManager: ScreensaverManager;
const pendingPreviewPaths = new Set<string>();

function allowPreviewPaths(paths: string[]): void {
  for (const p of paths) {
    try {
      const resolved = path.resolve(p);
      if (isSupportedExtension(resolved) && fs.existsSync(resolved)) {
        pendingPreviewPaths.add(resolved.toLowerCase());
      }
    } catch {
      // Ignora caminho inválido
    }
  }
}

function isDevMode(): boolean {
  return !app.isPackaged && Boolean(process.env.VITE_DEV_SERVER_URL || process.argv.includes('--dev'));
}

function getAppUrl(hashRoute = ''): string {
  const devUrl = process.env.VITE_DEV_SERVER_URL || 'http://localhost:5173';
  if (!app.isPackaged && isDevMode()) {
    return `${devUrl}${hashRoute}`;
  }
  if (!app.isPackaged && fs.existsSync(path.resolve(__dirname, '../dist/index.html'))) {
    const fileUrl = new URL(`file://${path.resolve(__dirname, '../dist/index.html').replace(/\\/g, '/')}`);
    fileUrl.hash = hashRoute.replace(/^#/, '');
    return fileUrl.toString();
  }
  const indexHtml = path.resolve(__dirname, '../dist/index.html');
  const fileUrl = new URL(`file://${indexHtml.replace(/\\/g, '/')}`);
  fileUrl.hash = hashRoute.replace(/^#/, '');
  return fileUrl.toString();
}

function resolveSurfaceUrl(surfaceId: string, role: 'wallpaper' | 'screensaver'): string {
  return getAppUrl(`#/surface?role=${role}&surfaceId=${encodeURIComponent(surfaceId)}`);
}

function resolveAssetPath(fileName: string): string {
  const devPath = path.resolve(__dirname, '../build', fileName);
  if (fs.existsSync(devPath)) return devPath;
  return path.join(process.resourcesPath, fileName);
}

function createOrShowMainWindow(): void {
  if (mainWindow && !mainWindow.isDestroyed()) {
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.show();
    mainWindow.focus();
    return;
  }

  mainWindow = new BrowserWindow({
    width: 1260,
    height: 840,
    minWidth: 980,
    minHeight: 660,
    title: 'AuraWall — Plano de Fundo Animado & Proteção de Tela',
    icon: resolveAssetPath(process.platform === 'win32' ? 'icon.ico' : 'icon.png'),
    backgroundColor: '#090b10',
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  mainWindow.on('close', (event) => {
    if (!isQuitting && store.getSettings().minimizeToTray) {
      event.preventDefault();
      mainWindow?.hide();
    }
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });

  void mainWindow.loadURL(getAppUrl('#/'));
}

function rebuildTrayMenu(): void {
  if (!tray) return;
  const settings = store.getSettings();
  const snap = wallpaperManager.getStateSnapshot(screensaverManager.isActive());

  const contextMenu = Menu.buildFromTemplate([
    {
      label: 'Abrir AuraWall Studio',
      click: () => createOrShowMainWindow(),
    },
    { type: 'separator' },
    {
      label: snap.paused ? 'Retomar Plano de Fundo' : 'Pausar Plano de Fundo',
      enabled: settings.wallpaperEnabled,
      click: () => {
        wallpaperManager.toggleUserPause();
        rebuildTrayMenu();
      },
    },
    {
      label: settings.globalWallpaper.muted ? 'Ativar Som do Fundo' : 'Silenciar Fundo',
      click: () => {
        store.updateSettings({
          globalWallpaper: {
            ...settings.globalWallpaper,
            muted: !settings.globalWallpaper.muted,
          },
        });
        void wallpaperManager.apply();
        rebuildTrayMenu();
      },
    },
    {
      label: 'Ativar Proteção de Tela Agora',
      click: () => {
        void screensaverManager.activate();
      },
    },
    { type: 'separator' },
    {
      label: 'Sair do AuraWall',
      click: () => {
        isQuitting = true;
        app.quit();
      },
    },
  ]);

  tray.setContextMenu(contextMenu);
}

function setupTray(): void {
  const iconPath = resolveAssetPath('tray.png');
  const icon = fs.existsSync(iconPath)
    ? nativeImage.createFromPath(iconPath)
    : nativeImage.createEmpty();

  tray = new Tray(icon);
  tray.setToolTip('AuraWall — Plano de Fundo Animado & Proteção de Tela');
  tray.on('double-click', () => createOrShowMainWindow());
  rebuildTrayMenu();
}

function registerIpcHandlers(): void {
  ipcMain.handle('settings:get', () => store.getSettings());

  ipcMain.handle('settings:update', async (_event, patch: Partial<AppSettings>) => {
    const updated = store.updateSettings(patch);
    const shouldReapplyWallpaper =
      'wallpaperEnabled' in patch ||
      'spanMode' in patch ||
      'globalWallpaper' in patch ||
      'perMonitorWallpapers' in patch ||
      'pauseOnBattery' in patch;

    if (shouldReapplyWallpaper) {
      await wallpaperManager.apply();
      rebuildTrayMenu();
    }
    return updated;
  });

  ipcMain.handle('displays:get', () => mapElectronDisplays());

  ipcMain.handle('library:get', () => store.getLibrary());

  ipcMain.handle('library:pickFiles', async () => {
    const win = mainWindow ?? undefined;
    const result = await dialog.showOpenDialog(win as BrowserWindow, {
      title: 'Selecionar Vídeo ou GIF para o AuraWall',
      properties: ['openFile', 'multiSelections'],
      filters: [
        {
          name: 'Vídeos e GIFs Animados',
          extensions: ['mp4', 'webm', 'mov', 'mkv', 'm4v', 'gif', 'webp'],
        },
      ],
    });
    if (result.canceled || result.filePaths.length === 0) {
      return [];
    }
    allowPreviewPaths(result.filePaths);
    return result.filePaths;
  });

  ipcMain.handle('library:registerPreviewPaths', (_event, paths: string[]) => {
    allowPreviewPaths(paths);
  });

  ipcMain.handle('library:pickAndImport', async () => {
    const win = mainWindow ?? undefined;
    const result = await dialog.showOpenDialog(win as BrowserWindow, {
      title: 'Selecionar Vídeo ou GIF para o AuraWall',
      properties: ['openFile', 'multiSelections'],
      filters: [
        {
          name: 'Vídeos e GIFs Animados',
          extensions: ['mp4', 'webm', 'mov', 'mkv', 'm4v', 'gif', 'webp'],
        },
      ],
    });
    if (result.canceled || result.filePaths.length === 0) {
      return store.getLibrary();
    }
    return store.importLocalFiles(result.filePaths);
  });

  ipcMain.handle('library:importPaths', async (_event, paths: string[]) => {
    return store.importLocalFiles(paths);
  });

  ipcMain.handle(
    'library:importWithMetadata',
    async (_event, paths: string[], metadata?: ImportMediaMetadata) => {
      return store.importLocalFilesDetailed(paths, metadata);
    }
  );

  ipcMain.handle('library:delete', async (_event, id: string) => {
    const settings = store.getSettings();
    if (settings.globalWallpaper.mediaId === id) {
      store.updateSettings({
        wallpaperEnabled: false,
        globalWallpaper: { ...settings.globalWallpaper, mediaId: null },
      });
      await wallpaperManager.apply();
    }
    return store.deleteLibraryItem(id);
  });

  ipcMain.handle('library:downloadCommunity', async (_event, item: CommunityWallpaperDto) => {
    return store.downloadFromCommunity(item);
  });

  ipcMain.handle('library:readMediaBytes', async (_event, filePath: string) => {
    const resolved = path.resolve(filePath);
    const allowedBase = path.resolve(store.libraryDir);
    if (!resolved.toLowerCase().startsWith(allowedBase.toLowerCase() + path.sep)) {
      throw new Error('Acesso permitido apenas a arquivos importados na biblioteca.');
    }
    const buf = await fs.promises.readFile(resolved);
    const ext = path.extname(resolved).toLowerCase();
    const mimeType =
      ext === '.gif'
        ? 'image/gif'
        : ext === '.webp'
          ? 'image/webp'
          : ext === '.webm'
            ? 'video/webm'
            : ext === '.mov'
              ? 'video/quicktime'
              : 'video/mp4';

    return {
      bytes: new Uint8Array(buf),
      mimeType,
      fileName: path.basename(resolved),
    };
  });

  ipcMain.handle('wallpaper:apply', async () => {
    const snap = await wallpaperManager.apply();
    rebuildTrayMenu();
    return snap;
  });

  ipcMain.handle('wallpaper:togglePause', () => {
    const snap = wallpaperManager.toggleUserPause();
    rebuildTrayMenu();
    return snap;
  });

  ipcMain.handle('wallpaper:state', () => {
    return wallpaperManager.getStateSnapshot(screensaverManager.isActive());
  });

  ipcMain.handle('screensaver:triggerNow', async () => {
    await screensaverManager.activate();
  });

  ipcMain.handle('screensaver:dismiss', () => {
    screensaverManager.dismiss();
  });

  ipcMain.handle('surface:getPayload', (_event, surfaceId: string) => {
    return (
      wallpaperManager.getSurfacePayload(surfaceId) ??
      screensaverManager.getSurfacePayload(surfaceId)
    );
  });

  ipcMain.handle('media:resolvePlayback', (_event, preset: MediaPlaybackPreset) => {
    return wallpaperManager.resolvePlaybackConfig(preset, false);
  });

  ipcMain.handle('startup:getStatus', () => {
    return getStartupStatus(store.getSettings().startWithWindows);
  });

  ipcMain.handle('startup:set', (_event, enabled: boolean) => {
    store.updateSettings({ startWithWindows: enabled });
    return setStartWithWindows(enabled);
  });

  ipcMain.handle('startup:openWindowsSettings', async () => {
    await openWindowsStartupSettings();
  });

  ipcMain.handle('system:capabilities', async () => {
    const ff = await boomerang.checkFfmpeg();
    const linuxSessionType = process.platform === 'linux' ? getLinuxSessionType() : undefined;
    const desktopEngineMode =
      process.platform === 'win32'
        ? getDetectedDesktopEngineMode()
        : process.platform === 'linux'
          ? getLinuxDesktopEngineMode()
          : 'fallback';
    return {
      platform: process.platform,
      ffmpegAvailable: ff.available,
      ffmpegVersion: ff.version,
      isPackagedStore: isPackagedMicrosoftStore(),
      isPackagedSnap: isPackagedSnap(),
      linuxSessionType,
      desktopEngineMode,
    };
  });

  ipcMain.handle('system:openExternal', async (_event, url: string) => {
    if (/^https?:\/\//i.test(url)) {
      await shell.openExternal(url);
    }
  });

  ipcMain.on('media:resolveUrlSync', (event, filePath: string) => {
    event.returnValue = filePath ? buildLocalMediaUrl(filePath) : '';
  });
}

app.on('second-instance', () => {
  createOrShowMainWindow();
});

app.on('before-quit', () => {
  isQuitting = true;
  screensaverManager?.dispose();
  wallpaperManager?.dispose();
});

app.on('window-all-closed', () => {
  // Mantém o app ativo na bandeja do sistema enquanto wallpapers/screensaver estiverem rodando
  if (isQuitting) {
    app.quit();
  }
});

app.whenReady().then(async () => {
  store = new AppStore(app.getPath('userData'));
  syncStartupRegistration(store.getSettings().startWithWindows);
  boomerang = new BoomerangService(store.cacheDir);

  registerMediaProtocolHandler(
    () => [store.libraryDir, store.cacheDir],
    (filePath) => pendingPreviewPaths.has(path.resolve(filePath).toLowerCase())
  );

  const preloadPath = path.join(__dirname, 'preload.cjs');
  wallpaperManager = new WallpaperManager(store, boomerang, preloadPath, resolveSurfaceUrl);
  screensaverManager = new ScreensaverManager(
    store,
    wallpaperManager,
    preloadPath,
    resolveSurfaceUrl
  );

  const emitSnapshot = () => {
    const snap = wallpaperManager.getStateSnapshot(screensaverManager.isActive());
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('wallpaper:stateChanged', snap);
    }
    rebuildTrayMenu();
  };

  wallpaperManager.setStateListener(emitSnapshot);
  screensaverManager.setStateListener(emitSnapshot);

  screen.on('display-added', () => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('displays:changed', mapElectronDisplays());
    }
  });
  screen.on('display-removed', () => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('displays:changed', mapElectronDisplays());
    }
  });

  registerIpcHandlers();
  await wallpaperManager.init();
  screensaverManager.startMonitoring();
  setupTray();

  if (store.getSettings().wallpaperEnabled) {
    await wallpaperManager.apply();
  }

  const startedMinimized = process.argv.includes('--minimized');
  const startScreensaverOnly =
    process.argv.includes('--screensaver') || process.argv.includes('/s');

  if (startScreensaverOnly) {
    await screensaverManager.activate();
  } else if (!startedMinimized) {
    createOrShowMainWindow();
  }
});
