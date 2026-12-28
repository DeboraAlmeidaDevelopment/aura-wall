import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { app, shell } from 'electron';
import type { StartupStatusDto } from '@aurawall/shared';
import { isPackagedSnap } from './linuxDesktop.js';

function getLoginItemArgs(): string[] {
  if (app.isPackaged) {
    return ['--minimized'];
  }
  return [path.resolve(app.getAppPath()), '--minimized'];
}

function getLinuxAutostartFilePath(): string {
  const configHome = process.env.XDG_CONFIG_HOME?.trim() || path.join(os.homedir(), '.config');
  return path.join(configHome, 'autostart', 'aurawall.desktop');
}

function formatDesktopExecArg(value: string): string {
  return `"${value.replace(/(["\\$`])/g, '\\$1')}"`;
}

function buildLinuxAutostartExecLine(): string {
  const safeFlags =
    '--disable-gpu --disable-gpu-compositing --disable-gpu-sandbox --disable-features=Vulkan --ozone-platform-hint=auto';
  if (isPackagedSnap()) {
    const snapCommand = process.env.SNAP_INSTANCE_NAME || process.env.SNAP_NAME || 'aurawall';
    return `${snapCommand} ${safeFlags} --minimized`;
  }
  if (process.env.APPIMAGE) {
    return `${formatDesktopExecArg(process.env.APPIMAGE)} ${safeFlags} --minimized`;
  }
  if (app.isPackaged) {
    return `${formatDesktopExecArg(process.execPath)} ${safeFlags} --minimized`;
  }
  return `${formatDesktopExecArg(process.execPath)} ${formatDesktopExecArg(path.resolve(app.getAppPath()))} ${safeFlags} --minimized`;
}

function buildLinuxDesktopEntryContent(): string {
  return [
    '[Desktop Entry]',
    'Type=Application',
    'Version=1.0',
    'Name=AuraWall',
    'Comment=Papel de parede animado e proteção de tela AuraWall',
    `Exec=${buildLinuxAutostartExecLine()}`,
    'Icon=aurawall',
    'Terminal=false',
    'Categories=Utility;',
    'X-GNOME-Autostart-enabled=true',
    '',
  ].join('\n');
}

export function isPackagedMicrosoftStore(): boolean {
  if (process.platform !== 'win32') {
    return false;
  }
  const proc = process as NodeJS.Process & { windowsStore?: boolean };
  if (proc.windowsStore) {
    return true;
  }
  const exePath = app.getPath('exe').toLowerCase();
  return exePath.includes('\\windowsapps\\');
}

export function getStartupStatus(configuredPreference: boolean): StartupStatusDto {
  if (process.platform === 'linux') {
    const desktopFile = getLinuxAutostartFilePath();
    return {
      supported: true,
      mode: 'linux-xdg-autostart',
      enabled: fs.existsSync(desktopFile),
      isPackagedStore: isPackagedSnap(),
    };
  }

  if (process.platform !== 'win32') {
    return {
      supported: false,
      mode: 'unsupported',
      enabled: false,
      isPackagedStore: false,
    };
  }

  const isStore = isPackagedMicrosoftStore();
  if (isStore) {
    // Em pacotes MSIX da Microsoft Store, o usuário controla o Startup Task nas Configurações do Windows.
    return {
      supported: true,
      mode: 'managed-by-windows-store',
      enabled: configuredPreference,
      isPackagedStore: true,
    };
  }

  const loginSettings = app.getLoginItemSettings({
    path: process.execPath,
    args: getLoginItemArgs(),
  });
  return {
    supported: true,
    mode: 'windows-login-item',
    enabled: loginSettings.openAtLogin,
    isPackagedStore: false,
  };
}

export function setStartWithWindows(enabled: boolean): StartupStatusDto {
  if (process.platform === 'linux') {
    const desktopFile = getLinuxAutostartFilePath();
    try {
      if (enabled) {
        fs.mkdirSync(path.dirname(desktopFile), { recursive: true });
        fs.writeFileSync(desktopFile, buildLinuxDesktopEntryContent(), 'utf8');
      } else if (fs.existsSync(desktopFile)) {
        fs.unlinkSync(desktopFile);
      }
    } catch (err) {
      console.error('[StartupService] Falha ao atualizar autostart no Linux:', err);
    }
    return getStartupStatus(enabled);
  }

  if (process.platform !== 'win32') {
    return getStartupStatus(false);
  }

  if (!isPackagedMicrosoftStore()) {
    const args = getLoginItemArgs();
    app.setLoginItemSettings({
      openAtLogin: enabled,
      path: process.execPath,
      args,
    });

    if (!enabled && !app.isPackaged) {
      const legacy = app.getLoginItemSettings({
        path: process.execPath,
        args: ['--minimized'],
      });
      if (legacy.openAtLogin) {
        app.setLoginItemSettings({
          openAtLogin: false,
          path: process.execPath,
          args: ['--minimized'],
        });
      }
    }
  }

  return getStartupStatus(enabled);
}

export function syncStartupRegistration(enabled: boolean): void {
  if (process.platform === 'linux') {
    if (enabled) {
      setStartWithWindows(true);
    }
    return;
  }

  if (process.platform !== 'win32' || isPackagedMicrosoftStore()) {
    return;
  }
  if (enabled) {
    setStartWithWindows(true);
  }
}

export async function openWindowsStartupSettings(): Promise<void> {
  if (process.platform === 'win32') {
    await shell.openExternal('ms-settings:startupapps');
  }
}
