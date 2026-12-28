import { BrowserWindow, powerMonitor, screen } from 'electron';
import {
  computeVirtualDesktopBounds,
  toRelativeBounds,
  type DisplayBounds,
  type DisplayInfo,
  type MediaPlaybackConfig,
  type MediaPlaybackPreset,
} from '@aurawall/shared';
import type { SurfaceInitPayload, WallpaperStateSnapshot } from '../shared/ipc.js';
import type { BoomerangService } from './boomerangService.js';
import { buildLocalMediaUrl } from './mediaProtocol.js';
import {
  detectLinuxDesktopEngineMode,
  getGnomeExtensionStatus,
  isLinuxFullscreenActive,
} from './linuxDesktop.js';
import type { AppStore } from './store.js';
import {
  attachWindowToDesktop,
  detachWindowFromDesktop,
  getDetectedDesktopEngineMode,
  isForegroundWindowFullscreen,
  refreshDesktopZOrder,
  showAttachedDesktopWindow,
  updateAttachedWindowBounds,
} from './win32Desktop.js';

export interface SurfaceWindowEntry {
  surfaceId: string;
  window: BrowserWindow;
  payload: SurfaceInitPayload;
  relativePhysicalBounds: DisplayBounds;
  attached: boolean;
}

export function dipRectToPhysical(bounds: DisplayBounds, fallbackScale = 1): DisplayBounds {
  if (process.platform === 'win32') {
    try {
      const converted = screen.dipToScreenRect(
        null as unknown as BrowserWindow,
        {
          x: Math.round(bounds.x),
          y: Math.round(bounds.y),
          width: Math.round(bounds.width),
          height: Math.round(bounds.height),
        }
      );
      if (converted && converted.width > 0 && converted.height > 0) {
        return converted;
      }
    } catch {
      // Fallback para escala simples abaixo
    }
  }
  return {
    x: Math.round(bounds.x * fallbackScale),
    y: Math.round(bounds.y * fallbackScale),
    width: Math.round(bounds.width * fallbackScale),
    height: Math.round(bounds.height * fallbackScale),
  };
}

function applyNonWinBounds(win: BrowserWindow, bounds: DisplayBounds): void {
  win.setResizable(true);
  win.setBounds(bounds);
  win.setResizable(false);
}

export function mapElectronDisplays(): DisplayInfo[] {
  const primary = screen.getPrimaryDisplay();
  return screen.getAllDisplays().map((d, index) => ({
    id: String(d.id),
    label: d.label || `Monitor ${index + 1}${d.id === primary.id ? ' (Principal)' : ''}`,
    primary: d.id === primary.id,
    bounds: { ...d.bounds },
    workArea: { ...d.workArea },
    scaleFactor: d.scaleFactor,
    physicalBounds: dipRectToPhysical(d.bounds, d.scaleFactor),
  }));
}

export class WallpaperManager {
  private readonly surfaces = new Map<string, SurfaceWindowEntry>();
  private currentLayoutKey = '';
  private userPaused = false;
  private fullscreenPaused = false;
  private batteryPaused = false;
  private screensaverPaused = false;
  private ffmpegAvailable = false;
  private desktopWarning: string | null = null;
  private monitorTimer: NodeJS.Timeout | null = null;
  private onStateChangedCallback: ((snapshot: WallpaperStateSnapshot) => void) | null = null;

  constructor(
    private readonly store: AppStore,
    private readonly boomerang: BoomerangService,
    private readonly preloadPath: string,
    private readonly resolveSurfaceUrl: (surfaceId: string, role: 'wallpaper' | 'screensaver') => string
  ) {}

  setStateListener(cb: (snapshot: WallpaperStateSnapshot) => void): void {
    this.onStateChangedCallback = cb;
  }

  async init(): Promise<void> {
    const ff = await this.boomerang.checkFfmpeg();
    this.ffmpegAvailable = ff.available;

    this.batteryPaused = powerMonitor.isOnBatteryPower() && this.store.getSettings().pauseOnBattery;

    powerMonitor.on('on-battery', () => {
      if (this.store.getSettings().pauseOnBattery) {
        this.batteryPaused = true;
        this.pushPauseStateToSurfaces();
      }
    });

    powerMonitor.on('on-ac', () => {
      this.batteryPaused = false;
      this.pushPauseStateToSurfaces();
    });

    const handleDisplayChange = () => {
      if (this.store.getSettings().wallpaperEnabled) {
        void this.apply();
      }
    };

    screen.on('display-added', handleDisplayChange);
    screen.on('display-removed', handleDisplayChange);
    screen.on('display-metrics-changed', handleDisplayChange);

    this.monitorTimer = setInterval(() => {
      const settings = this.store.getSettings();
      if (!settings.wallpaperEnabled || !settings.pauseOnFullscreen) {
        if (this.fullscreenPaused) {
          this.fullscreenPaused = false;
          this.pushPauseStateToSurfaces();
        }
        return;
      }

      const fsActive =
        process.platform === 'win32'
          ? isForegroundWindowFullscreen()
          : process.platform === 'linux'
            ? isLinuxFullscreenActive()
            : false;
      if (fsActive !== this.fullscreenPaused) {
        this.fullscreenPaused = fsActive;
        this.pushPauseStateToSurfaces();
      }
    }, 1500);
  }

  isPaused(): boolean {
    return (
      this.userPaused ||
      this.fullscreenPaused ||
      this.batteryPaused ||
      this.screensaverPaused
    );
  }

  getStateSnapshot(screensaverActive = false): WallpaperStateSnapshot {
    let pauseReason: WallpaperStateSnapshot['pauseReason'] = null;
    if (this.screensaverPaused) pauseReason = 'screensaver';
    else if (this.userPaused) pauseReason = 'user';
    else if (this.fullscreenPaused) pauseReason = 'fullscreen';
    else if (this.batteryPaused) pauseReason = 'battery';

    return {
      active: this.surfaces.size > 0 && this.store.getSettings().wallpaperEnabled,
      paused: this.isPaused(),
      pauseReason,
      screensaverActive,
      ffmpegAvailable: this.ffmpegAvailable,
      desktopWarning: this.desktopWarning,
    };
  }

  getSurfacePayload(surfaceId: string): SurfaceInitPayload | null {
    return this.surfaces.get(surfaceId)?.payload ?? null;
  }

  setScreensaverPaused(paused: boolean): void {
    this.screensaverPaused = paused;
    this.pushPauseStateToSurfaces();
  }

  toggleUserPause(): WallpaperStateSnapshot {
    this.userPaused = !this.userPaused;
    this.pushPauseStateToSurfaces();
    return this.getStateSnapshot();
  }

  async resolvePlaybackConfig(
    preset: MediaPlaybackPreset,
    forceMuted = false
  ): Promise<MediaPlaybackConfig | null> {
    const item = this.store.findLibraryItem(preset.mediaId);
    if (!item) {
      return null;
    }

    let finalPath = item.filePath;
    let finalMediaType = item.mediaType;
    let isBoomerangBaked = false;
    let boomerangError: string | undefined;
    if (preset.playbackMode === 'boomerang') {
      const baked = await this.boomerang.prepareBoomerang(item.filePath);
      finalPath = baked.filePath;
      isBoomerangBaked = baked.mode === 'baked-video';
      boomerangError = baked.bakeError;
      if (isBoomerangBaked) {
        finalMediaType = 'video';
      }
    }

    return {
      ...preset,
      mediaId: item.id,
      mediaPath: buildLocalMediaUrl(finalPath),
      mediaType: finalMediaType,
      isBoomerangBaked,
      boomerangError,
      muted: forceMuted ? true : preset.muted,
    };
  }

  async apply(): Promise<WallpaperStateSnapshot> {
    const settings = this.store.getSettings();
    this.batteryPaused = settings.pauseOnBattery && powerMonitor.isOnBatteryPower();

    if (!settings.wallpaperEnabled) {
      this.desktopWarning = null;
      this.destroyAllSurfaces();
      const snap = this.getStateSnapshot();
      this.onStateChangedCallback?.(snap);
      return snap;
    }

    const linuxMode = process.platform === 'linux' ? await detectLinuxDesktopEngineMode() : 'fallback';
    if (
      process.platform === 'linux' &&
      linuxMode !== 'linux-x11-desktop' &&
      linuxMode !== 'linux-gnome-extension'
    ) {
      const gnomeStatus = await getGnomeExtensionStatus();
      this.destroyAllSurfaces();
      if (gnomeStatus.supported && gnomeStatus.needsRelogin) {
        this.desktopWarning =
          'Extensão GNOME do AuraWall instalada e habilitada! No Ubuntu Wayland (GNOME), encerre a sessão (Logout) e entre novamente 1 vez para ativar o Live Wallpaper atrás dos ícones. A Proteção de Tela e o Estúdio já funcionam agora.';
      } else if (gnomeStatus.supported) {
        this.desktopWarning =
          'Clique em "Instalar / Verificar Extensão GNOME" abaixo para habilitar o Live Wallpaper no Ubuntu GNOME Wayland (requer 1 logout/login após instalar).';
      } else {
        this.desktopWarning =
          'Sessão Wayland detectada no Linux: o compositor atual bloqueia janelas de papel de parede atrás dos ícones. Estúdio, Comunidade, Boomerang e Proteção de Tela continuam funcionando normalmente.';
      }
      this.store.updateSettings({ wallpaperEnabled: false });
      const snap = this.getStateSnapshot();
      this.onStateChangedCallback?.(snap);
      return snap;
    }

    this.desktopWarning = null;

    const displays = mapElectronDisplays();
    const virtualDipBounds = computeVirtualDesktopBounds(displays);
    const physicalDisplayMap = new Map<string, DisplayBounds>();
    const physicalDisplays: DisplayInfo[] = displays.map((d) => {
      const phys = d.physicalBounds ?? dipRectToPhysical(d.bounds, d.scaleFactor);
      physicalDisplayMap.set(d.id, phys);
      return { ...d, bounds: phys };
    });
    const virtualPhysicalBounds = computeVirtualDesktopBounds(physicalDisplays);
    const primaryDisplay = displays.find((d) => d.primary) || displays[0];

    interface TargetSpec {
      surfaceId: string;
      dipBounds: DisplayBounds;
      physicalBounds: DisplayBounds;
      preset: MediaPlaybackPreset;
      forceMuted: boolean;
    }

    const specs: TargetSpec[] = [];

    if (settings.spanMode === 'span') {
      specs.push({
        surfaceId: 'wp-span',
        dipBounds: virtualDipBounds,
        physicalBounds: virtualPhysicalBounds,
        preset: settings.globalWallpaper,
        forceMuted: false,
      });
    } else if (settings.spanMode === 'primary-only') {
      specs.push({
        surfaceId: `wp-${primaryDisplay.id}`,
        dipBounds: primaryDisplay.bounds,
        physicalBounds: physicalDisplayMap.get(primaryDisplay.id) || primaryDisplay.bounds,
        preset: settings.globalWallpaper,
        forceMuted: false,
      });
    } else if (settings.spanMode === 'per-monitor') {
      for (const display of displays) {
        const preset = settings.perMonitorWallpapers[display.id] ?? settings.globalWallpaper;
        specs.push({
          surfaceId: `wp-${display.id}`,
          dipBounds: display.bounds,
          physicalBounds: physicalDisplayMap.get(display.id) || display.bounds,
          preset,
          forceMuted: false,
        });
      }
    } else {
      for (const display of displays) {
        specs.push({
          surfaceId: `wp-${display.id}`,
          dipBounds: display.bounds,
          physicalBounds: physicalDisplayMap.get(display.id) || display.bounds,
          preset: settings.globalWallpaper,
          forceMuted: !display.primary,
        });
      }
    }

    const resolvedSpecs: Array<TargetSpec & { playbackConfig: MediaPlaybackConfig }> = [];
    for (const spec of specs) {
      const playbackConfig = await this.resolvePlaybackConfig(spec.preset, spec.forceMuted);
      if (playbackConfig) {
        resolvedSpecs.push({ ...spec, playbackConfig });
      }
    }

    if (resolvedSpecs.length === 0) {
      this.destroyAllSurfaces();
      const snap = this.getStateSnapshot();
      this.onStateChangedCallback?.(snap);
      return snap;
    }

    const nextLayoutKey = [
      settings.spanMode,
      ...resolvedSpecs.map(
        (s) =>
          `${s.surfaceId}:${s.physicalBounds.x},${s.physicalBounds.y},${s.physicalBounds.width}x${s.physicalBounds.height}`
      ),
    ].join('|');

    const canUpdateInPlace =
      nextLayoutKey === this.currentLayoutKey &&
      resolvedSpecs.every((s) => {
        const existing = this.surfaces.get(s.surfaceId);
        return existing && !existing.window.isDestroyed() && existing.attached;
      });

    if (canUpdateInPlace) {
      for (const spec of resolvedSpecs) {
        const entry = this.surfaces.get(spec.surfaceId)!;
        const relativePhysical = toRelativeBounds(spec.physicalBounds, virtualPhysicalBounds);
        entry.relativePhysicalBounds = relativePhysical;
        entry.payload = {
          role: 'wallpaper',
          surfaceId: spec.surfaceId,
          config: spec.playbackConfig,
          paused: this.isPaused(),
        };
        if (!entry.window.isDestroyed()) {
          entry.window.setBackgroundColor(spec.playbackConfig.backgroundColor || '#090b10');
          if (process.platform === 'win32') {
            updateAttachedWindowBounds(entry.window.getNativeWindowHandle(), relativePhysical);
            refreshDesktopZOrder(entry.window.getNativeWindowHandle());
          } else {
            applyNonWinBounds(entry.window, spec.dipBounds);
          }
          entry.window.webContents.send('surface:update', entry.payload);
        }
      }
      const snap = this.getStateSnapshot();
      this.onStateChangedCallback?.(snap);
      return snap;
    }

    this.destroyAllSurfaces();
    this.currentLayoutKey = nextLayoutKey;

    for (const spec of resolvedSpecs) {
      const isGnomeBridge =
        process.platform === 'linux' && linuxMode === 'linux-gnome-extension';
      const surfaceTitle = isGnomeBridge
        ? `__AURAWALL_WP__:${spec.surfaceId}:${Math.round(spec.dipBounds.x)},${Math.round(spec.dipBounds.y)},${Math.round(spec.dipBounds.width)},${Math.round(spec.dipBounds.height)}`
        : 'AuraWall Surface';

      const win = new BrowserWindow({
        title: surfaceTitle,
        x: spec.dipBounds.x,
        y: spec.dipBounds.y,
        width: spec.dipBounds.width,
        height: spec.dipBounds.height,
        type:
          process.platform === 'linux' && linuxMode === 'linux-x11-desktop'
            ? 'desktop'
            : undefined,
        frame: false,
        thickFrame: false,
        roundedCorners: false,
        hasShadow: false,
        transparent: false,
        skipTaskbar: true,
        focusable: false,
        resizable: isGnomeBridge,
        movable: false,
        minimizable: false,
        maximizable: false,
        closable: process.platform === 'linux',
        enableLargerThanScreen: true,
        show: false,
        backgroundColor: spec.playbackConfig.backgroundColor || '#090b10',
        webPreferences: {
          preload: this.preloadPath,
          contextIsolation: true,
          nodeIntegration: false,
          backgroundThrottling: false,
        },
      });

      win.on('page-title-updated', (e) => {
        e.preventDefault();
      });

      win.setIgnoreMouseEvents(true);
      if (process.platform === 'linux') {
        win.setVisibleOnAllWorkspaces(true);
      }

      const payload: SurfaceInitPayload = {
        role: 'wallpaper',
        surfaceId: spec.surfaceId,
        config: spec.playbackConfig,
        paused: this.isPaused(),
      };

      const relativePhysical = toRelativeBounds(spec.physicalBounds, virtualPhysicalBounds);

      const entry: SurfaceWindowEntry = {
        surfaceId: spec.surfaceId,
        window: win,
        payload,
        relativePhysicalBounds: relativePhysical,
        attached: false,
      };
      this.surfaces.set(spec.surfaceId, entry);

      if (process.platform === 'win32') {
        // Anexa ao Progman/WorkerW ANTES de carregar a URL para que o DirectComposition do Chromium já nasça na hierarquia correta
        const attached = attachWindowToDesktop(
          win.getNativeWindowHandle(),
          entry.relativePhysicalBounds
        );
        entry.attached = attached;

        if (!attached) {
          console.error(
            '[WallpaperManager] Falha ao anexar janela atrás do Desktop do Windows. Abortando exibição flutuante.'
          );
          this.surfaces.delete(spec.surfaceId);
          win.destroy();
          continue;
        }
      } else {
        entry.attached = true;
      }

      let revealed = false;
      const revealSurface = () => {
        if (revealed || win.isDestroyed()) return;
        revealed = true;

        if (isGnomeBridge) {
          win.setTitle(surfaceTitle);
        }

        // Desperta o compositor GPU/Chromium sem focar nem trazer para frente
        win.showInactive();

        if (process.platform === 'win32' && entry.attached) {
          showAttachedDesktopWindow(win.getNativeWindowHandle(), entry.relativePhysicalBounds);
          setTimeout(() => {
            if (!win.isDestroyed()) {
              refreshDesktopZOrder(win.getNativeWindowHandle());
            }
          }, 120);
        }

        const engineMode =
          process.platform === 'win32' ? getDetectedDesktopEngineMode() : linuxMode;
        win.webContents.send('surface:update', entry.payload);
        console.log(
          `[WallpaperManager] Surface ${spec.surfaceId} ativa (mode=${engineMode}, baked=${Boolean(spec.playbackConfig.isBoomerangBaked)}, bounds=${JSON.stringify(entry.relativePhysicalBounds)})`
        );
      };

      win.once('ready-to-show', revealSurface);
      win.webContents.once('did-finish-load', revealSurface);

      await win.loadURL(this.resolveSurfaceUrl(spec.surfaceId, 'wallpaper'));
    }

    const snap = this.getStateSnapshot();
    this.onStateChangedCallback?.(snap);
    return snap;
  }

  private pushPauseStateToSurfaces(): void {
    const paused = this.isPaused();
    for (const entry of this.surfaces.values()) {
      entry.payload = {
        ...entry.payload,
        paused,
      };
      if (!entry.window.isDestroyed()) {
        entry.window.webContents.send('surface:update', entry.payload);
      }
    }
    this.onStateChangedCallback?.(this.getStateSnapshot());
  }

  destroyAllSurfaces(): void {
    this.currentLayoutKey = '';
    for (const entry of this.surfaces.values()) {
      if (!entry.window.isDestroyed()) {
        if (process.platform === 'win32') {
          try {
            detachWindowFromDesktop(entry.window.getNativeWindowHandle());
          } catch {
            // Ignora
          }
        }
        entry.window.destroy();
      }
    }
    this.surfaces.clear();
  }

  dispose(): void {
    if (this.monitorTimer) {
      clearInterval(this.monitorTimer);
      this.monitorTimer = null;
    }
    this.destroyAllSurfaces();
  }
}
