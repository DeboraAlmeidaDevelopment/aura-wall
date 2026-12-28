import { contextBridge, ipcRenderer } from 'electron';
import type { DesktopBridge, SurfaceInitPayload, WallpaperStateSnapshot } from '../shared/ipc.js';
import type { DisplayInfo } from '@aurawall/shared';

const bridge: DesktopBridge = {
  getSettings: () => ipcRenderer.invoke('settings:get'),
  updateSettings: (patch) => ipcRenderer.invoke('settings:update', patch),
  getDisplays: () => ipcRenderer.invoke('displays:get'),
  getLibrary: () => ipcRenderer.invoke('library:get'),
  pickMediaFiles: () => ipcRenderer.invoke('library:pickFiles'),
  registerPreviewPaths: (paths) => ipcRenderer.invoke('library:registerPreviewPaths', paths),
  pickAndImportMedia: () => ipcRenderer.invoke('library:pickAndImport'),
  importMediaPaths: (paths) => ipcRenderer.invoke('library:importPaths', paths),
  importMediaWithMetadata: (paths, metadata) =>
    ipcRenderer.invoke('library:importWithMetadata', paths, metadata),
  deleteLibraryItem: (id) => ipcRenderer.invoke('library:delete', id),
  downloadCommunityWallpaper: (item) => ipcRenderer.invoke('library:downloadCommunity', item),
  readLocalMediaAsBlob: (filePath) => ipcRenderer.invoke('library:readMediaBytes', filePath),
  applyWallpaper: () => ipcRenderer.invoke('wallpaper:apply'),
  toggleWallpaperPause: () => ipcRenderer.invoke('wallpaper:togglePause'),
  getWallpaperState: () => ipcRenderer.invoke('wallpaper:state'),
  triggerScreensaverNow: () => ipcRenderer.invoke('screensaver:triggerNow'),
  dismissScreensaver: () => ipcRenderer.invoke('screensaver:dismiss'),
  getSurfacePayload: (surfaceId) => ipcRenderer.invoke('surface:getPayload', surfaceId),
  resolvePlaybackConfig: (preset) => ipcRenderer.invoke('media:resolvePlayback', preset),
  getStartupStatus: () => ipcRenderer.invoke('startup:getStatus'),
  setStartWithWindows: (enabled) => ipcRenderer.invoke('startup:set', enabled),
  openWindowsStartupSettings: () => ipcRenderer.invoke('startup:openWindowsSettings'),
  getSystemCapabilities: () => ipcRenderer.invoke('system:capabilities'),
  setupGnomeExtension: () => ipcRenderer.invoke('linux:setupGnomeExtension'),
  openExternalUrl: (url) => ipcRenderer.invoke('system:openExternal', url),
  toMediaUrl: (filePath) => ipcRenderer.sendSync('media:resolveUrlSync', filePath) as string,
  onSurfaceConfigUpdated: (cb) => {
    const listener = (_event: Electron.IpcRendererEvent, payload: SurfaceInitPayload) => cb(payload);
    ipcRenderer.on('surface:update', listener);
    return () => ipcRenderer.removeListener('surface:update', listener);
  },
  onStateChanged: (cb) => {
    const listener = (_event: Electron.IpcRendererEvent, snap: WallpaperStateSnapshot) => cb(snap);
    ipcRenderer.on('wallpaper:stateChanged', listener);
    return () => ipcRenderer.removeListener('wallpaper:stateChanged', listener);
  },
  onDisplaysChanged: (cb) => {
    const listener = (_event: Electron.IpcRendererEvent, displays: DisplayInfo[]) => cb(displays);
    ipcRenderer.on('displays:changed', listener);
    return () => ipcRenderer.removeListener('displays:changed', listener);
  },
};

contextBridge.exposeInMainWorld('auraWall', bridge);
