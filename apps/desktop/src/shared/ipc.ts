import type {
  AppSettings,
  CommunityWallpaperDto,
  DisplayInfo,
  LocalWallpaperItem,
  MediaPlaybackConfig,
  MediaPlaybackPreset,
  StartupStatusDto,
  SystemCapabilitiesDto,
} from '@aurawall/shared';

export interface SurfaceInitPayload {
  role: 'wallpaper' | 'screensaver';
  surfaceId: string;
  config: MediaPlaybackConfig | null;
  paused: boolean;
}

export interface WallpaperStateSnapshot {
  active: boolean;
  paused: boolean;
  pauseReason: 'user' | 'fullscreen' | 'battery' | 'screensaver' | null;
  screensaverActive: boolean;
  ffmpegAvailable: boolean;
  desktopWarning?: string | null;
}

export interface ImportMediaMetadata {
  name?: string;
  description?: string;
  tags?: string[];
  authorName?: string;
}

export interface DesktopBridge {
  getSettings(): Promise<AppSettings>;
  updateSettings(patch: Partial<AppSettings>): Promise<AppSettings>;
  getDisplays(): Promise<DisplayInfo[]>;
  getLibrary(): Promise<LocalWallpaperItem[]>;
  pickMediaFiles(): Promise<string[]>;
  registerPreviewPaths(paths: string[]): Promise<void>;
  pickAndImportMedia(): Promise<LocalWallpaperItem[]>;
  importMediaPaths(paths: string[]): Promise<LocalWallpaperItem[]>;
  importMediaWithMetadata(
    paths: string[],
    metadata?: ImportMediaMetadata
  ): Promise<{ library: LocalWallpaperItem[]; imported: LocalWallpaperItem[] }>;
  deleteLibraryItem(id: string): Promise<LocalWallpaperItem[]>;
  downloadCommunityWallpaper(item: CommunityWallpaperDto): Promise<LocalWallpaperItem>;
  readLocalMediaAsBlob(filePath: string): Promise<{ bytes: Uint8Array; mimeType: string; fileName: string }>;
  applyWallpaper(): Promise<WallpaperStateSnapshot>;
  toggleWallpaperPause(): Promise<WallpaperStateSnapshot>;
  getWallpaperState(): Promise<WallpaperStateSnapshot>;
  triggerScreensaverNow(): Promise<void>;
  dismissScreensaver(): Promise<void>;
  getSurfacePayload(surfaceId: string): Promise<SurfaceInitPayload | null>;
  resolvePlaybackConfig(preset: MediaPlaybackPreset): Promise<MediaPlaybackConfig | null>;
  getStartupStatus(): Promise<StartupStatusDto>;
  setStartWithWindows(enabled: boolean): Promise<StartupStatusDto>;
  openWindowsStartupSettings(): Promise<void>;
  getSystemCapabilities(): Promise<SystemCapabilitiesDto>;
  setupGnomeExtension(): Promise<{
    supported: boolean;
    installed: boolean;
    enabled: boolean;
    active: boolean;
    needsRelogin: boolean;
    state: string;
  }>;
  openExternalUrl(url: string): Promise<void>;
  toMediaUrl(filePath: string): string;
  onSurfaceConfigUpdated(cb: (payload: SurfaceInitPayload) => void): () => void;
  onStateChanged(cb: (snapshot: WallpaperStateSnapshot) => void): () => void;
  onDisplaysChanged(cb: (displays: DisplayInfo[]) => void): () => void;
}
