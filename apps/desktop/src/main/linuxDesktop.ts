import { execFile } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';
import { powerMonitor } from 'electron';

const execFileAsync = promisify(execFile);

export const GNOME_EXTENSION_UUID = 'aurawall@aura-wall.com.br';

export type LinuxSessionType = 'x11' | 'wayland' | 'unknown';
export type LinuxDesktopEngineMode =
  | 'linux-gnome-extension'
  | 'linux-x11-desktop'
  | 'linux-wayland-fallback'
  | 'fallback';

export interface GnomeExtensionStatus {
  supported: boolean;
  installed: boolean;
  enabled: boolean;
  active: boolean;
  needsRelogin: boolean;
  state: string;
}

let cachedLinuxFullscreen = false;
let lastFullscreenCheckAtMs = 0;
let fullscreenCheckInFlight = false;

export function isPackagedSnap(): boolean {
  return process.platform === 'linux' && Boolean(process.env.SNAP);
}

export function getLinuxSessionType(): LinuxSessionType {
  if (process.platform !== 'linux') {
    return 'unknown';
  }
  const xdg = (process.env.XDG_SESSION_TYPE || '').trim().toLowerCase();
  if (xdg === 'x11') return 'x11';
  if (xdg === 'wayland') return 'wayland';
  if (process.env.WAYLAND_DISPLAY) return 'wayland';
  if (process.env.DISPLAY) return 'x11';
  return 'unknown';
}

export function isGnomeDesktop(): boolean {
  if (process.platform !== 'linux') {
    return false;
  }
  const desktop = (
    process.env.XDG_CURRENT_DESKTOP ||
    process.env.DESKTOP_SESSION ||
    ''
  ).toLowerCase();
  return desktop.includes('gnome');
}

export function getGnomeExtensionDir(): string {
  const dataHome =
    process.env.XDG_DATA_HOME?.trim() || path.join(os.homedir(), '.local', 'share');
  return path.join(dataHome, 'gnome-shell', 'extensions', GNOME_EXTENSION_UUID);
}

function parseGsettingsStringArray(raw: string): string[] {
  const trimmed = raw.trim();
  if (!trimmed || trimmed === '@as []') return [];
  const matches = trimmed.match(/'([^']*)'/g) || [];
  return matches.map((m) => m.slice(1, -1));
}

function formatGsettingsStringArray(items: string[]): string {
  if (items.length === 0) return '[]';
  const unique = Array.from(new Set(items));
  return `[${unique.map((v) => `'${v.replace(/'/g, '')}'`).join(', ')}]`;
}

async function isEnabledInGsettings(): Promise<boolean> {
  try {
    const { stdout } = await execFileAsync(
      'gsettings',
      ['get', 'org.gnome.shell', 'enabled-extensions'],
      { timeout: 2000 }
    );
    return parseGsettingsStringArray(stdout).includes(GNOME_EXTENSION_UUID);
  } catch {
    return false;
  }
}

export async function getGnomeExtensionStatus(): Promise<GnomeExtensionStatus> {
  if (process.platform !== 'linux' || !isGnomeDesktop()) {
    return {
      supported: false,
      installed: false,
      enabled: false,
      active: false,
      needsRelogin: false,
      state: 'unsupported',
    };
  }

  const extDir = getGnomeExtensionDir();
  const installed =
    fs.existsSync(path.join(extDir, 'extension.js')) &&
    fs.existsSync(path.join(extDir, 'metadata.json'));

  let state = installed ? 'INSTALLED' : 'MISSING';
  let active = false;
  let enabled = false;

  if (installed) {
    try {
      const { stdout } = await execFileAsync(
        'gnome-extensions',
        ['info', GNOME_EXTENSION_UUID],
        { timeout: 2000 }
      );
      const match = /^\s*State:\s*([A-Z_]+)/im.exec(stdout);
      if (match?.[1]) {
        state = match[1].toUpperCase();
        if (state === 'ACTIVE' || state === 'ENABLED') {
          active = true;
          enabled = true;
        } else if (state === 'INITIALIZED') {
          enabled = true;
          active = false;
        }
      }
    } catch {
      // GNOME Shell may not have indexed the extension yet until next login
      state = 'PENDING_RELOGIN';
    }

    if (!enabled) {
      enabled = await isEnabledInGsettings();
    }
  }

  const needsRelogin = installed && enabled && !active;

  return {
    supported: true,
    installed,
    enabled,
    active,
    needsRelogin,
    state,
  };
}

export async function installAndEnableGnomeExtension(
  sourceDir: string
): Promise<GnomeExtensionStatus> {
  if (process.platform !== 'linux' || !isGnomeDesktop()) {
    return getGnomeExtensionStatus();
  }

  const srcMeta = path.join(sourceDir, 'metadata.json');
  const srcExt = path.join(sourceDir, 'extension.js');
  if (!fs.existsSync(srcMeta) || !fs.existsSync(srcExt)) {
    return {
      supported: true,
      installed: false,
      enabled: false,
      active: false,
      needsRelogin: false,
      state: 'SOURCE_MISSING',
    };
  }

  const destDir = getGnomeExtensionDir();
  fs.mkdirSync(destDir, { recursive: true });
  fs.copyFileSync(srcMeta, path.join(destDir, 'metadata.json'));
  fs.copyFileSync(srcExt, path.join(destDir, 'extension.js'));

  try {
    await execFileAsync('gnome-extensions', ['enable', GNOME_EXTENSION_UUID], {
      timeout: 2000,
    });
  } catch {
    // Expected on Wayland before GNOME Shell re-scans extensions on next login
  }

  try {
    const { stdout } = await execFileAsync(
      'gsettings',
      ['get', 'org.gnome.shell', 'enabled-extensions'],
      { timeout: 2000 }
    );
    const current = parseGsettingsStringArray(stdout);
    if (!current.includes(GNOME_EXTENSION_UUID)) {
      current.push(GNOME_EXTENSION_UUID);
      await execFileAsync(
        'gsettings',
        ['set', 'org.gnome.shell', 'enabled-extensions', formatGsettingsStringArray(current)],
        { timeout: 2000 }
      );
    }
  } catch {
    // Best-effort; gsettings may be restricted in sandboxed environments
  }

  return getGnomeExtensionStatus();
}

export function getLinuxDesktopEngineMode(): LinuxDesktopEngineMode {
  if (process.platform !== 'linux') {
    return 'fallback';
  }
  const session = getLinuxSessionType();
  if (session === 'x11') return 'linux-x11-desktop';
  if (session === 'wayland') return 'linux-wayland-fallback';
  return 'fallback';
}

export async function detectLinuxDesktopEngineMode(): Promise<LinuxDesktopEngineMode> {
  if (process.platform !== 'linux') {
    return 'fallback';
  }
  if (isGnomeDesktop()) {
    const status = await getGnomeExtensionStatus();
    if (status.active) {
      return 'linux-gnome-extension';
    }
    const session = getLinuxSessionType();
    return session === 'x11' ? 'linux-x11-desktop' : 'linux-wayland-fallback';
  }
  return getLinuxDesktopEngineMode();
}

export function getLinuxIdleTimeMs(): number {
  if (process.platform !== 'linux') {
    return 0;
  }
  try {
    return Math.max(0, powerMonitor.getSystemIdleTime() * 1000);
  } catch {
    return 0;
  }
}

async function queryX11ActiveWindowFullscreen(): Promise<boolean> {
  try {
    const { stdout: activeOut } = await execFileAsync(
      'xprop',
      ['-root', '_NET_ACTIVE_WINDOW'],
      { timeout: 600 }
    );
    const match = /window id #\s*(0x[0-9a-fA-F]+)/.exec(activeOut);
    const windowId = match?.[1];
    if (!windowId || /^0x0+$/i.test(windowId)) {
      return false;
    }

    const { stdout: stateOut } = await execFileAsync(
      'xprop',
      ['-id', windowId, '_NET_WM_STATE'],
      { timeout: 600 }
    );
    return stateOut.includes('_NET_WM_STATE_FULLSCREEN');
  } catch {
    return false;
  }
}

/**
 * Em Linux X11, consulta `_NET_WM_STATE_FULLSCREEN` em segundo plano com cache e throttle (~900ms)
 * para nunca bloquear o loop principal do Electron nem gerar erro caso `xprop` não esteja instalado.
 */
export function isLinuxFullscreenActive(): boolean {
  if (process.platform !== 'linux' || getLinuxSessionType() !== 'x11') {
    return false;
  }

  const now = Date.now();
  if (!fullscreenCheckInFlight && now - lastFullscreenCheckAtMs >= 900) {
    fullscreenCheckInFlight = true;
    lastFullscreenCheckAtMs = now;
    void queryX11ActiveWindowFullscreen()
      .then((res) => {
        cachedLinuxFullscreen = res;
      })
      .catch(() => {
        cachedLinuxFullscreen = false;
      })
      .finally(() => {
        fullscreenCheckInFlight = false;
      });
  }

  return cachedLinuxFullscreen;
}
