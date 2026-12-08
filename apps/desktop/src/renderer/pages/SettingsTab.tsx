import React from 'react';
import {
  BatteryCharging,
  ExternalLink,
  Gamepad2,
  Globe,
  Power,
  ShieldCheck,
  Terminal,
} from 'lucide-react';
import type {
  AppSettings,
  StartupStatusDto,
  SystemCapabilitiesDto,
} from '@aurawall/shared';

interface SettingsTabProps {
  settings: AppSettings;
  startupStatus: StartupStatusDto | null;
  capabilities: SystemCapabilitiesDto | null;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onToggleStartWithWindows: (enabled: boolean) => void;
}

export const SettingsTab: React.FC<SettingsTabProps> = ({
  settings,
  startupStatus,
  capabilities,
  onUpdateSettings,
  onToggleStartWithWindows,
}) => {
  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-5">
      <div>
        <h1 className="text-xl font-bold text-white">Configurações Gerais</h1>
        <p className="text-xs text-slate-400">
          Inicialização com o Windows, desempenho, servidor da comunidade e conformidade Microsoft Store.
        </p>
      </div>

      {/* Inicialização & Bandeja */}
      <section className="space-y-3 rounded-2xl border border-slate-800 bg-surface-900 p-5">
        <div className="flex items-center gap-2 text-sm font-semibold text-white">
          <Power className="h-4 w-4 text-accent-400" />
          <span>Inicialização e Sistema</span>
        </div>

        {startupStatus?.mode === 'managed-by-windows-store' ? (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800 bg-surface-850 p-3.5">
            <div>
              <div className="text-xs font-semibold text-white">
                Iniciar junto com o Windows (Microsoft Store MSIX)
              </div>
              <div className="text-[11px] text-slate-400">
                Em aplicativos da Microsoft Store, o Windows gerencia o StartupTask nas configurações do sistema.
              </div>
            </div>
            <button
              type="button"
              onClick={() => void window.auraWall.openWindowsStartupSettings()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-accent-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-accent-500"
            >
              Abrir Configurações do Windows
              <ExternalLink className="h-3.5 w-3.5" />
            </button>
          </div>
        ) : (
          <label className="flex cursor-pointer items-center justify-between rounded-xl border border-slate-800 bg-surface-850 p-3.5">
            <div>
              <div className="text-xs font-semibold text-white">Iniciar junto com o Windows</div>
              <div className="text-[11px] text-slate-400">
                Inicia minimizado na bandeja e restaura seu plano de fundo automaticamente.
              </div>
            </div>
            <input
              type="checkbox"
              checked={startupStatus?.enabled ?? settings.startWithWindows}
              onChange={(e) => onToggleStartWithWindows(e.target.checked)}
              className="h-4 w-4 rounded border-slate-600 accent-accent-500"
            />
          </label>
        )}

        <label className="flex cursor-pointer items-center justify-between rounded-xl border border-slate-800 bg-surface-850 p-3.5">
          <div>
            <div className="text-xs font-semibold text-white">Minimizar para a bandeja do sistema</div>
            <div className="text-[11px] text-slate-400">
              Ao fechar a janela do estúdio, o wallpaper e a proteção de tela continuam rodando.
            </div>
          </div>
          <input
            type="checkbox"
            checked={settings.minimizeToTray}
            onChange={(e) => onUpdateSettings({ minimizeToTray: e.target.checked })}
            className="h-4 w-4 rounded border-slate-600 accent-accent-500"
          />
        </label>
      </section>

      {/* Desempenho e Economia */}
      <section className="space-y-3 rounded-2xl border border-slate-800 bg-surface-900 p-5">
        <div className="flex items-center gap-2 text-sm font-semibold text-white">
          <Gamepad2 className="h-4 w-4 text-emerald-400" />
          <span>Desempenho e Bateria</span>
        </div>

        <label className="flex cursor-pointer items-center justify-between rounded-xl border border-slate-800 bg-surface-850 p-3.5">
          <div>
            <div className="text-xs font-semibold text-white">
              Pausar automaticamente quando houver jogos ou apps em tela cheia
            </div>
            <div className="text-[11px] text-slate-400">
              Libera 100% da GPU e CPU quando outro aplicativo está em tela cheia.
            </div>
          </div>
          <input
            type="checkbox"
            checked={settings.pauseOnFullscreen}
            onChange={(e) => onUpdateSettings({ pauseOnFullscreen: e.target.checked })}
            className="h-4 w-4 rounded border-slate-600 accent-accent-500"
          />
        </label>

        <label className="flex cursor-pointer items-center justify-between rounded-xl border border-slate-800 bg-surface-850 p-3.5">
          <div>
            <div className="text-xs font-semibold text-white">
              Não exibir proteção de tela durante execuções em tela cheia
            </div>
            <div className="text-[11px] text-slate-400">
              Evita que a proteção de tela seja ativada enquanto você assiste vídeos, apresentações ou joga em tela cheia.
            </div>
          </div>
          <input
            type="checkbox"
            checked={settings.suppressScreensaverOnFullscreen}
            onChange={(e) =>
              onUpdateSettings({ suppressScreensaverOnFullscreen: e.target.checked })
            }
            className="h-4 w-4 rounded border-slate-600 accent-accent-500"
          />
        </label>

        <label className="flex cursor-pointer items-center justify-between rounded-xl border border-slate-800 bg-surface-850 p-3.5">
          <div className="flex items-center gap-2.5">
            <BatteryCharging className="h-4 w-4 text-amber-400" />
            <div>
              <div className="text-xs font-semibold text-white">Pausar quando o notebook estiver na bateria</div>
              <div className="text-[11px] text-slate-400">
                Economiza energia quando desconectado da tomada.
              </div>
            </div>
          </div>
          <input
            type="checkbox"
            checked={settings.pauseOnBattery}
            onChange={(e) => onUpdateSettings({ pauseOnBattery: e.target.checked })}
            className="h-4 w-4 rounded border-slate-600 accent-accent-500"
          />
        </label>
      </section>

      {/* Servidor da Comunidade & Anúncios */}
      <section className="space-y-3 rounded-2xl border border-slate-800 bg-surface-900 p-5">
        <div className="flex items-center gap-2 text-sm font-semibold text-white">
          <Globe className="h-4 w-4 text-indigo-400" />
          <span>Comunidade Online & Privacidade de Anúncios</span>
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-medium text-slate-300">
            URL da API da Comunidade
          </label>
          <input
            type="url"
            value={settings.communityApiUrl}
            onChange={(e) => onUpdateSettings({ communityApiUrl: e.target.value })}
            placeholder="https://peaceful-forestgreen-mink-60.hostingersite.com"
            className="w-full rounded-xl border border-slate-700 bg-surface-850 px-3.5 py-2 text-xs text-white outline-none focus:border-accent-500"
          />
          <p className="mt-1 text-[11px] text-slate-400">
            Em produção, aponte para o domínio HTTPS onde o servidor `@aurawall/server` estiver hospedado.
          </p>
        </div>

        <label className="flex cursor-pointer items-center justify-between rounded-xl border border-slate-800 bg-surface-850 p-3.5">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="h-4 w-4 text-accent-400" />
            <div>
              <div className="text-xs font-semibold text-white">Anúncios personalizados</div>
              <div className="text-[11px] text-slate-400">
                Quando desativado, exibe apenas anúncios contextuais sem rastreamento (padrão Store/LGPD).
              </div>
            </div>
          </div>
          <input
            type="checkbox"
            checked={settings.adsConsentPersonalized}
            onChange={(e) => onUpdateSettings({ adsConsentPersonalized: e.target.checked })}
            className="h-4 w-4 rounded border-slate-600 accent-accent-500"
          />
        </label>
      </section>

      {/* Diagnóstico Técnico */}
      <section className="rounded-2xl border border-slate-800 bg-surface-900 p-5">
        <div className="mb-3 flex items-center gap-2 text-sm font-semibold text-white">
          <Terminal className="h-4 w-4 text-slate-400" />
          <span>Diagnóstico do Motor Windows</span>
        </div>
        <div className="grid grid-cols-1 gap-2 text-xs text-slate-300 sm:grid-cols-2">
          <div className="rounded-xl bg-surface-850 p-3">
            <span className="text-slate-400">Motor de Desktop:</span>{' '}
            <strong className="text-white">{capabilities?.desktopEngineMode ?? 'carregando...'}</strong>
          </div>
          <div className="rounded-xl bg-surface-850 p-3">
            <span className="text-slate-400">FFmpeg (Boomerang HD):</span>{' '}
            <strong className={capabilities?.ffmpegAvailable ? 'text-emerald-400' : 'text-amber-300'}>
              {capabilities?.ffmpegAvailable ? 'Disponível' : 'Fallback em tempo real'}
            </strong>
          </div>
          <div className="rounded-xl bg-surface-850 p-3">
            <span className="text-slate-400">Empacotamento Store:</span>{' '}
            <strong className="text-white">
              {capabilities?.isPackagedStore ? 'MSIX / Microsoft Store' : 'Desenvolvimento / Win32'}
            </strong>
          </div>
          <div className="rounded-xl bg-surface-850 p-3">
            <span className="text-slate-400">Plataforma:</span>{' '}
            <strong className="text-white">{capabilities?.platform ?? 'win32'}</strong>
          </div>
        </div>
      </section>
    </div>
  );
};
