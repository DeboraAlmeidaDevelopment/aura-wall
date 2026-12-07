import path from 'node:path';
import { app, shell } from 'electron';
import type { StartupStatusDto } from '@aurawall/shared';

function getLoginItemArgs(): string[] {
  if (app.isPackaged) {
    return ['--minimized'];
  }
  return [path.resolve(app.getAppPath()), '--minimized'];
}

export function isPackagedMicrosoftStore(): boolean {
  const proc = process as NodeJS.Process & { windowsStore?: boolean };
  if (proc.windowsStore) {
    return true;
  }
  const exePath = app.getPath('exe').toLowerCase();
  return exePath.includes('\\windowsapps\\');
}

export function getStartupStatus(configuredPreference: boolean): StartupStatusDto {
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
