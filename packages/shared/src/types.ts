export type MediaType = 'video' | 'gif';

export type PlaybackMode = 'loop' | 'boomerang';

export type ScreenFitMode = 'fill' | 'fit' | 'stretch' | 'center' | 'tile';

export type MonitorSpanMode = 'span' | 'duplicate' | 'per-monitor' | 'primary-only';

export type ScreensaverSpanMode = 'span' | 'duplicate' | 'primary-only';

export interface DisplayBounds {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface DisplayInfo {
  id: string;
  label: string;
  primary: boolean;
  bounds: DisplayBounds;
  workArea: DisplayBounds;
  scaleFactor: number;
  physicalBounds?: DisplayBounds;
}

export interface MediaPlaybackPreset {
  mediaId: string | null;
  playbackMode: PlaybackMode;
  fitMode: ScreenFitMode;
  muted: boolean;
  volume: number;
  playbackRate: number;
  backgroundColor: string;
  brightness: number;
}

export interface MediaPlaybackConfig extends MediaPlaybackPreset {
  mediaId: string;
  mediaPath: string;
  mediaType: MediaType;
  isBoomerangBaked?: boolean;
  boomerangError?: string;
}

export interface LocalWallpaperItem {
  id: string;
  name: string;
  description?: string;
  tags: string[];
  filePath: string;
  thumbnailPath?: string;
  mediaType: MediaType;
  mimeType: string;
  width?: number;
  height?: number;
  durationSec?: number;
  fileSize: number;
  createdAt: string;
  source: 'local' | 'community';
  communityId?: string;
  authorName?: string;
}

export interface ScreensaverConfig {
  enabled: boolean;
  idleTimeoutSeconds: number;
  useSameAsWallpaper: boolean;
  mediaId: string | null;
  playbackMode: PlaybackMode;
  fitMode: ScreenFitMode;
  spanMode: ScreensaverSpanMode;
  muted: boolean;
  volume: number;
  playbackRate: number;
  backgroundColor: string;
  brightness: number;
}

export interface AppSettings {
  clientId: string;
  startWithWindows: boolean;
  minimizeToTray: boolean;
  pauseOnFullscreen: boolean;
  suppressScreensaverOnFullscreen: boolean;
  pauseOnBattery: boolean;
  wallpaperEnabled: boolean;
  spanMode: MonitorSpanMode;
  globalWallpaper: MediaPlaybackPreset;
  perMonitorWallpapers: Record<string, MediaPlaybackPreset>;
  screensaver: ScreensaverConfig;
  communityApiUrl: string;
  adsConsentPersonalized: boolean;
  proAdFreeUnlocked: boolean;
  proLicenseKey?: string | null;
}

export interface ProLicenseActivationResponse {
  valid: boolean;
  plan?: string;
  activatedAt?: string;
  error?: string;
}

export interface CopyrightTermsDto {
  version: string;
  title: string;
  text: string;
  updatedAt: string;
}

export interface UploadWallpaperMetadata {
  name: string;
  description?: string;
  tags?: string[] | string;
  authorName?: string;
  recommendedPlaybackMode?: PlaybackMode;
  recommendedFitMode?: ScreenFitMode;
  width?: number;
  height?: number;
  durationSec?: number;
  copyrightAccepted: boolean;
  copyrightTermsVersion: string;
}

export interface CommunityWallpaperDto {
  id: string;
  name: string;
  description: string | null;
  tags: string[];
  mediaType: MediaType;
  mimeType: string;
  fileSize: number;
  width: number | null;
  height: number | null;
  durationSec: number | null;
  recommendedPlaybackMode: PlaybackMode;
  recommendedFitMode: ScreenFitMode;
  authorName: string | null;
  downloadsCount: number;
  likesCount: number;
  likedByMe?: boolean;
  copyrightTermsVersion: string;
  createdAt: string;
  mediaUrl: string;
  thumbnailUrl: string | null;
}

export interface CommunityListResponse {
  items: CommunityWallpaperDto[];
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface PopularTagDto {
  tag: string;
  count: number;
}

export interface AdPlacementDto {
  id: string;
  slot: 'studio-footer' | 'community-inline';
  title: string;
  description: string;
  ctaLabel: string;
  targetUrl: string;
  badge: string;
}

export type StartupSupportMode =
  | 'windows-login-item'
  | 'managed-by-windows-store'
  | 'linux-xdg-autostart'
  | 'unsupported';

export interface StartupStatusDto {
  supported: boolean;
  mode: StartupSupportMode;
  enabled: boolean;
  isPackagedStore: boolean;
}

export interface SystemCapabilitiesDto {
  platform: string;
  ffmpegAvailable: boolean;
  ffmpegVersion: string | null;
  isPackagedStore: boolean;
  isPackagedSnap?: boolean;
  linuxSessionType?: 'x11' | 'wayland' | 'unknown';
  desktopEngineMode:
    | 'win32-progman-24h2'
    | 'win32-workerw'
    | 'linux-gnome-extension'
    | 'linux-x11-desktop'
    | 'linux-wayland-fallback'
    | 'fallback';
  gnomeExtensionStatus?: {
    supported: boolean;
    installed: boolean;
    enabled: boolean;
    active: boolean;
    needsRelogin: boolean;
    state: string;
  };
}
