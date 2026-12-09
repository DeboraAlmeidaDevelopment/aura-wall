import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { powerMonitor } from 'electron';

const execFileAsync = promisify(execFile);

export type LinuxSessionType = 'x11' | 'wayland' | 'unknown';
export type LinuxDesktopEngineMode = 'linux-x11-desktop' | 'linux-wayland-fallback' | 'fallback';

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

export function getLinuxDesktopEngineMode(): LinuxDesktopEngineMode {
  if (process.platform !== 'linux') {
    return 'fallback';
  }
  const session = getLinuxSessionType();
  if (session === 'x11') return 'linux-x11-desktop';
  if (session === 'wayland') return 'linux-wayland-fallback';
  return 'fallback';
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
