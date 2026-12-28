import { BrowserWindow, screen } from 'electron';
import { computeVirtualDesktopBounds, type DisplayBounds } from '@aurawall/shared';
import type { SurfaceInitPayload } from '../shared/ipc.js';
import { getLinuxIdleTimeMs, isLinuxFullscreenActive } from './linuxDesktop.js';
import type { AppStore } from './store.js';
import { dipRectToPhysical, mapElectronDisplays, type WallpaperManager } from './wallpaperManager.js';
import {
  getSystemIdleTimeMs,
  isForegroundWindowFullscreen,
  removeTopLevelWindowBorder,
} from './win32Desktop.js';

export class ScreensaverManager {
  private readonly windows = new Map<string, BrowserWindow>();
  private readonly payloads = new Map<string, SurfaceInitPayload>();
  private idleTimer: NodeJS.Timeout | null = null;
  private active = false;
  private dismissedAtMs = 0;
  private onStateChanged: ((active: boolean) => void) | null = null;

  constructor(
    private readonly store: AppStore,
    private readonly wallpaperManager: WallpaperManager,
    private readonly preloadPath: string,
    private readonly resolveSurfaceUrl: (surfaceId: string, role: 'wallpaper' | 'screensaver') => string
  ) {}

  setStateListener(cb: (active: boolean) => void): void {
    this.onStateChanged = cb;
  }

  isActive(): boolean {
    return this.active;
  }

  getSurfacePayload(surfaceId: string): SurfaceInitPayload | null {
    return this.payloads.get(surfaceId) ?? null;
  }

  startMonitoring(): void {
    if (this.idleTimer) return;
    this.idleTimer = setInterval(() => {
      if (this.active) return;

      const settings = this.store.getSettings();
      if (!settings.screensaver.enabled) return;

      // Cooldown de 5s após dispensar para evitar reabertura imediata
      if (Date.now() - this.dismissedAtMs < 5000) return;

      const isFullscreenRunning =
        process.platform === 'win32'
          ? isForegroundWindowFullscreen()
          : process.platform === 'linux'
            ? isLinuxFullscreenActive()
            : false;

      // Não ativa a proteção de tela automaticamente quando houver execução em tela cheia
      if (settings.suppressScreensaverOnFullscreen && isFullscreenRunning) return;

      const thresholdMs = Math.max(5, settings.screensaver.idleTimeoutSeconds) * 1000;
      const idleMs =
        process.platform === 'win32'
          ? getSystemIdleTimeMs()
          : process.platform === 'linux'
            ? getLinuxIdleTimeMs()
            : 0;
      if (idleMs >= thresholdMs) {
        void this.activate();
      }
    }, 1000);
  }

  async activate(): Promise<void> {
    if (this.active) return;
    const settings = this.store.getSettings();
    const ss = settings.screensaver;

    const targetPreset = ss.useSameAsWallpaper
      ? {
          ...settings.globalWallpaper,
          playbackMode: ss.playbackMode,
          fitMode: ss.fitMode,
          muted: ss.muted,
          volume: ss.volume,
          playbackRate: ss.playbackRate,
          backgroundColor: ss.backgroundColor,
          brightness: ss.brightness,
        }
      : {
          mediaId: ss.mediaId ?? settings.globalWallpaper.mediaId,
          playbackMode: ss.playbackMode,
          fitMode: ss.fitMode,
          muted: ss.muted,
          volume: ss.volume,
          playbackRate: ss.playbackRate,
          backgroundColor: ss.backgroundColor,
          brightness: ss.brightness,
        };

    const displays = mapElectronDisplays();
    const virtualBounds = computeVirtualDesktopBounds(displays);
    const physicalDisplayMap = new Map<string, DisplayBounds>();
    const physicalDisplays = displays.map((d) => {
      const phys = d.physicalBounds ?? dipRectToPhysical(d.bounds, d.scaleFactor);
      physicalDisplayMap.set(d.id, phys);
      return { ...d, bounds: phys };
    });
    const virtualPhysicalBounds = computeVirtualDesktopBounds(physicalDisplays);
    const primary = displays.find((d) => d.primary) || displays[0];

    interface TargetSpec {
      surfaceId: string;
      bounds: DisplayBounds;
      physicalBounds: DisplayBounds;
      forceMuted: boolean;
    }

    const specs: TargetSpec[] = [];
    if (ss.spanMode === 'span') {
      specs.push({
        surfaceId: 'ss-span',
        bounds: virtualBounds,
        physicalBounds: virtualPhysicalBounds,
        forceMuted: false,
      });
    } else if (ss.spanMode === 'primary-only') {
      specs.push({
        surfaceId: `ss-${primary.id}`,
        bounds: primary.bounds,
        physicalBounds: physicalDisplayMap.get(primary.id) || primary.bounds,
        forceMuted: false,
      });
    } else {
      for (const d of displays) {
        specs.push({
          surfaceId: `ss-${d.id}`,
          bounds: d.bounds,
          physicalBounds: physicalDisplayMap.get(d.id) || d.bounds,
          forceMuted: !d.primary,
        });
      }
    }

    const firstConfig = await this.wallpaperManager.resolvePlaybackConfig(targetPreset, false);
    if (!firstConfig) {
      return;
    }

    this.active = true;
    this.wallpaperManager.setScreensaverPaused(true);
    this.onStateChanged?.(true);

    for (const spec of specs) {
      const config = spec.forceMuted ? { ...firstConfig, muted: true } : firstConfig;
      const payload: SurfaceInitPayload = {
        role: 'screensaver',
        surfaceId: spec.surfaceId,
        config,
        paused: false,
      };
      this.payloads.set(spec.surfaceId, payload);

      const isLinux = process.platform === 'linux';
      const win = new BrowserWindow({
        x: spec.bounds.x,
        y: spec.bounds.y,
        width: spec.bounds.width,
        height: spec.bounds.height,
        frame: false,
        fullscreen: false,
        thickFrame: false,
        roundedCorners: false,
        hasShadow: false,
        alwaysOnTop: true,
        skipTaskbar: true,
        resizable: isLinux,
        movable: isLinux,
        minimizable: false,
        maximizable: false,
        closable: isLinux,
        enableLargerThanScreen: true,
        show: false,
        backgroundColor: config.backgroundColor || '#000000',
        webPreferences: {
          preload: this.preloadPath,
          contextIsolation: true,
          nodeIntegration: false,
          backgroundThrottling: false,
        },
      });

      if (process.platform === 'win32') {
        removeTopLevelWindowBorder(win.getNativeWindowHandle(), spec.physicalBounds);
        win.setAlwaysOnTop(true, 'screen-saver');
        win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
      } else {
        win.setMenuBarVisibility(false);
        win.setAlwaysOnTop(true);
        win.setVisibleOnAllWorkspaces(true);
      }

      this.windows.set(spec.surfaceId, win);

      const openedAtMs = Date.now();
      win.webContents.on('before-input-event', (_event, input) => {
        if (input.key === 'Escape') {
          this.dismiss();
          return;
        }
        if (input.type === 'keyDown' && Date.now() - openedAtMs > 500) {
          this.dismiss();
        }
      });

      let revealed = false;
      const revealScreensaver = () => {
        if (revealed || win.isDestroyed()) return;
        revealed = true;
        if (!isLinux) {
          win.setBounds(spec.bounds);
        }
        if (process.platform === 'win32') {
          removeTopLevelWindowBorder(win.getNativeWindowHandle(), spec.physicalBounds);
        }
        win.show();
        if (isLinux) {
          win.setFullScreen(true);
        }
        win.focus();
        if (process.platform === 'win32') {
          removeTopLevelWindowBorder(win.getNativeWindowHandle(), spec.physicalBounds);
        }
        win.webContents.send('surface:update', payload);
      };

      win.once('ready-to-show', revealScreensaver);
      win.webContents.once('did-finish-load', revealScreensaver);

      win.on('closed', () => {
        this.windows.delete(spec.surfaceId);
        this.payloads.delete(spec.surfaceId);
      });

      await win.loadURL(this.resolveSurfaceUrl(spec.surfaceId, 'screensaver'));
    }
  }

  dismiss(): void {
    if (!this.active && this.windows.size === 0) {
      return;
    }
    this.active = false;
    this.dismissedAtMs = Date.now();

    for (const win of this.windows.values()) {
      if (!win.isDestroyed()) {
        win.destroy();
      }
    }
    this.windows.clear();
    this.payloads.clear();

    this.wallpaperManager.setScreensaverPaused(false);
    this.onStateChanged?.(false);
  }

  dispose(): void {
    if (this.idleTimer) {
      clearInterval(this.idleTimer);
      this.idleTimer = null;
    }
    this.dismiss();
  }
}
