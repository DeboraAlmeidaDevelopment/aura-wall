import React, { useEffect, useMemo, useState } from 'react';
import {
  Monitor,
  Pause,
  Play,
  Repeat,
  Sliders,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  computeVirtualDesktopBounds,
  getDisplayPhysicalSize,
  type AppSettings,
  type DisplayInfo,
  type LocalWallpaperItem,
  type MediaPlaybackConfig,
  type MediaPlaybackPreset,
  type MonitorSpanMode,
  type PlaybackMode,
  type ScreenFitMode,
} from '@aurawall/shared';
import type { WallpaperStateSnapshot } from '../../shared/ipc.js';
import { MediaCanvasPlayer } from '../player/MediaCanvasPlayer.js';

interface WallpaperTabProps {
  settings: AppSettings;
  library: LocalWallpaperItem[];
  displays: DisplayInfo[];
  state: WallpaperStateSnapshot;
  ffmpegAvailable: boolean;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onTogglePause: () => void;
}

const FIT_OPTIONS: Array<{ value: ScreenFitMode; label: string; desc: string }> = [
  { value: 'fill', label: 'Preencher', desc: 'Cobre toda a tela mantendo proporção' },
  { value: 'fit', label: 'Ajustar', desc: 'Exibe mídia inteira sem cortes' },
  { value: 'stretch', label: 'Esticar', desc: 'Preenche exatamente largura e altura' },
  { value: 'center', label: 'Centralizar', desc: 'Tamanho original centralizado' },
];

const SPAN_OPTIONS: Array<{ value: MonitorSpanMode; label: string; desc: string }> = [
  { value: 'duplicate', label: 'Duplicar', desc: 'Mesmo plano de fundo em cada monitor' },
  { value: 'span', label: 'Estender', desc: 'Estende uma única cena entre todas as telas' },
  { value: 'per-monitor', label: 'Por Monitor', desc: 'Mídia e ajustes independentes por tela' },
  { value: 'primary-only', label: 'Somente Principal', desc: 'Aplica apenas no monitor principal' },
];

export const WallpaperTab: React.FC<WallpaperTabProps> = ({
  settings,
  library,
  displays,
  state,
  ffmpegAvailable,
  onUpdateSettings,
  onTogglePause,
}) => {
  const [selectedDisplayId, setSelectedDisplayId] = useState<string>(
    displays.find((d) => d.primary)?.id || displays[0]?.id || ''
  );

  const activePreset: MediaPlaybackPreset =
    settings.spanMode === 'per-monitor' && selectedDisplayId
      ? settings.perMonitorWallpapers[selectedDisplayId] || settings.globalWallpaper
      : settings.globalWallpaper;

  const updateActivePreset = (patch: Partial<MediaPlaybackPreset>) => {
    if (settings.spanMode === 'per-monitor' && selectedDisplayId) {
      onUpdateSettings({
        perMonitorWallpapers: {
          ...settings.perMonitorWallpapers,
          [selectedDisplayId]: {
            ...activePreset,
            ...patch,
          },
        },
      });
      return;
    }

    onUpdateSettings({
      globalWallpaper: {
        ...settings.globalWallpaper,
        ...patch,
      },
    });
  };

  const selectedMedia = library.find((i) => i.id === activePreset.mediaId) || null;
  const [resolvedBoomerang, setResolvedBoomerang] = useState<{
    mediaId: string;
    mediaPath: string;
    mediaType: 'video' | 'gif';
    isBoomerangBaked: boolean;
    boomerangError?: string;
  } | null>(null);
  const [preparingBoomerang, setPreparingBoomerang] = useState(false);
  const [gnomeSetupBusy, setGnomeSetupBusy] = useState(false);
  const [gnomeSetupMessage, setGnomeSetupMessage] = useState<string | null>(null);

  const handleSetupGnomeExtension = async () => {
    setGnomeSetupBusy(true);
    setGnomeSetupMessage(null);
    try {
      const status = await window.auraWall.setupGnomeExtension();
      if (status.active) {
        setGnomeSetupMessage('Extensão GNOME ativa! Você já pode ativar o Live Wallpaper no desktop.');
      } else if (status.needsRelogin) {
        setGnomeSetupMessage(
          'Extensão instalada e habilitada. Encerre a sessão (Logout) e entre novamente 1 vez para ativá-la no GNOME.'
        );
      } else if (!status.supported) {
        setGnomeSetupMessage('Este ambiente não foi detectado como GNOME.');
      } else {
        setGnomeSetupMessage(`Status da extensão GNOME: ${status.state}.`);
      }
    } catch (err) {
      setGnomeSetupMessage(
        err instanceof Error ? `Falha ao configurar extensão: ${err.message}` : 'Falha ao configurar extensão GNOME.'
      );
    } finally {
      setGnomeSetupBusy(false);
    }
  };

  useEffect(() => {
    let cancelled = false;
    if (!selectedMedia || activePreset.playbackMode !== 'boomerang') {
      setResolvedBoomerang(null);
      setPreparingBoomerang(false);
      return;
    }

    setPreparingBoomerang(true);
    void window.auraWall
      .resolvePlaybackConfig(activePreset)
      .then((resolved) => {
        if (cancelled || !resolved) return;
        setResolvedBoomerang({
          mediaId: resolved.mediaId,
          mediaPath: resolved.mediaPath,
          mediaType: resolved.mediaType,
          isBoomerangBaked: Boolean(resolved.isBoomerangBaked),
          boomerangError: resolved.boomerangError,
        });
      })
      .finally(() => {
        if (!cancelled) setPreparingBoomerang(false);
      });

    return () => {
      cancelled = true;
    };
  }, [selectedMedia?.id, activePreset.playbackMode]);

  const previewConfig: MediaPlaybackConfig | null = useMemo(() => {
    if (!selectedMedia) return null;
    const useResolved =
      activePreset.playbackMode === 'boomerang' &&
      resolvedBoomerang?.mediaId === selectedMedia.id;

    return {
      ...activePreset,
      // Enquanto FFmpeg gera o arquivo na 1a vez, reproduz em loop para não disparar o fallback travado
      playbackMode:
        activePreset.playbackMode === 'boomerang' && preparingBoomerang && !useResolved
          ? 'loop'
          : activePreset.playbackMode,
      mediaId: selectedMedia.id,
      mediaPath: useResolved
        ? resolvedBoomerang.mediaPath
        : window.auraWall.toMediaUrl(selectedMedia.filePath),
      mediaType: useResolved ? resolvedBoomerang.mediaType : selectedMedia.mediaType,
      isBoomerangBaked: useResolved ? resolvedBoomerang.isBoomerangBaked : false,
      boomerangError: useResolved ? resolvedBoomerang.boomerangError : undefined,
    };
  }, [selectedMedia, activePreset, resolvedBoomerang, preparingBoomerang]);

  const virtualBounds = useMemo(() => computeVirtualDesktopBounds(displays), [displays]);

  return (
    <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-12">
      {/* Coluna Esquerda: Preview + Mapa de Monitores */}
      <div className="flex flex-col gap-4 lg:col-span-7">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <h1 className="text-xl font-bold text-white">Plano de Fundo Animado</h1>
            <p className="text-xs text-slate-400">
              Controle reprodução, áudio, ajuste na tela e comportamento multi-monitor.
            </p>
          </div>

          <div className="flex shrink-0 flex-nowrap items-center gap-2">
            {settings.wallpaperEnabled && (
              <button
                type="button"
                onClick={onTogglePause}
                className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl border border-slate-700 bg-surface-850 px-3 py-2 text-xs font-medium text-slate-200 hover:bg-surface-800"
              >
                {state.paused ? <Play className="h-3.5 w-3.5 shrink-0" /> : <Pause className="h-3.5 w-3.5 shrink-0" />}
                {state.paused ? 'Retomar' : 'Pausar'}
              </button>
            )}

            <button
              type="button"
              onClick={() =>
                onUpdateSettings({ wallpaperEnabled: !settings.wallpaperEnabled })
              }
              className={`shrink-0 whitespace-nowrap rounded-xl px-4 py-2 text-xs font-semibold transition ${
                settings.wallpaperEnabled
                  ? 'bg-emerald-600 text-white hover:bg-emerald-500'
                  : 'bg-accent-600 text-white hover:bg-accent-500'
              }`}
            >
              {settings.wallpaperEnabled ? 'Ativo no Desktop' : 'Ativar no Desktop'}
            </button>
          </div>
        </div>

        {/* Live Preview */}
        {state.desktopWarning && (
          <div className="space-y-2 rounded-xl border border-amber-500/40 bg-amber-950/40 px-3.5 py-2.5 text-xs leading-relaxed text-amber-200">
            <p>{state.desktopWarning}</p>
            {/gnome|wayland/i.test(state.desktopWarning) && (
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={gnomeSetupBusy}
                  onClick={() => void handleSetupGnomeExtension()}
                  className="rounded-lg border border-amber-400/50 bg-amber-500/20 px-3 py-1.5 text-[11px] font-semibold text-amber-100 hover:bg-amber-500/30 disabled:opacity-50"
                >
                  {gnomeSetupBusy ? 'Verificando...' : 'Verificar / Instalar Extensão GNOME'}
                </button>
                {gnomeSetupMessage && (
                  <span className="text-[11px] text-amber-100/90">{gnomeSetupMessage}</span>
                )}
              </div>
            )}
          </div>
        )}
        <div className="relative aspect-video w-full overflow-hidden rounded-2xl border border-slate-800 bg-black shadow-xl">
          <MediaCanvasPlayer config={previewConfig} paused={state.paused} />
          <div className="pointer-events-none absolute bottom-3 left-3 flex items-center gap-2 rounded-lg bg-black/70 px-2.5 py-1 text-[11px] text-slate-200 backdrop-blur">
            <Sliders className="h-3.5 w-3.5 text-accent-400" />
            <span>
              Preview ao vivo • {activePreset.playbackMode === 'boomerang' ? 'Boomerang' : 'Looping'} •{' '}
              {FIT_OPTIONS.find((f) => f.value === activePreset.fitMode)?.label}
              {preparingBoomerang
                ? ' • Gerando boomerang fluido...'
                : previewConfig?.isBoomerangBaked
                  ? ' • Boomerang fluido (FFmpeg)'
                  : previewConfig?.boomerangError
                    ? ' • Aviso: usando modo fallback'
                    : ''}
            </span>
          </div>
        </div>

        {/* Mapa de Monitores */}
        <div className="rounded-2xl border border-slate-800 bg-surface-900 p-4">
          <div className="mb-3 flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-200">
              <Monitor className="h-4 w-4 text-accent-400" />
              <span>Monitores Detectados ({displays.length})</span>
            </div>
            <span className="text-[11px] text-slate-400">
              Modo: {SPAN_OPTIONS.find((s) => s.value === settings.spanMode)?.label}
            </span>
          </div>

          <div className="relative h-36 w-full overflow-hidden rounded-xl border border-slate-800 bg-surface-950 p-3">
            {displays.map((display, idx) => {
              const leftPct =
                ((display.bounds.x - virtualBounds.x) / virtualBounds.width) * 100;
              const topPct =
                ((display.bounds.y - virtualBounds.y) / virtualBounds.height) * 100;
              const widthPct = (display.bounds.width / virtualBounds.width) * 100;
              const heightPct = (display.bounds.height / virtualBounds.height) * 100;
              const phys = getDisplayPhysicalSize(display);
              const scalePct = Math.round((display.scaleFactor || 1) * 100);
              const isSelected =
                settings.spanMode === 'per-monitor' && selectedDisplayId === display.id;

              return (
                <button
                  key={display.id}
                  type="button"
                  title={`${display.label} • ${phys.width}×${phys.height} (${scalePct}%)`}
                  onClick={() => setSelectedDisplayId(display.id)}
                  style={{
                    left: `${leftPct}%`,
                    top: `${topPct}%`,
                    width: `${widthPct}%`,
                    height: `${heightPct}%`,
                  }}
                  className={`absolute flex flex-col items-center justify-center rounded-lg border-2 p-1 text-center transition ${
                    isSelected
                      ? 'border-accent-400 bg-accent-500/20 text-white'
                      : 'border-slate-700 bg-surface-800/80 text-slate-300 hover:border-slate-500'
                  }`}
                >
                  <span className="text-xs font-bold">{idx + 1}</span>
                  <span className="max-w-full truncate text-[10px] text-slate-300">
                    {phys.width}×{phys.height}
                  </span>
                  {scalePct !== 100 && (
                    <span className="max-w-full truncate text-[9px] text-slate-500">
                      Escala {scalePct}%
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Coluna Direita: Controles */}
      <div className="flex flex-col gap-4 rounded-2xl border border-slate-800 bg-surface-900 p-5 lg:col-span-5">
        {/* Mídia selecionada */}
        <div>
          <label className="mb-1.5 block text-xs font-semibold text-slate-300">
            Mídia {settings.spanMode === 'per-monitor' ? '(Monitor Selecionado)' : '(Global)'}
          </label>
          <select
            value={activePreset.mediaId || ''}
            onChange={(e) => {
              updateActivePreset({ mediaId: e.target.value || null });
              if (e.target.value && !settings.wallpaperEnabled) {
                onUpdateSettings({ wallpaperEnabled: true });
              }
            }}
            className="w-full rounded-xl border border-slate-700 bg-surface-850 px-3 py-2 text-sm text-white outline-none focus:border-accent-500"
          >
            <option value="">-- Selecionar da Biblioteca --</option>
            {library.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name} ({item.mediaType.toUpperCase()})
              </option>
            ))}
          </select>
        </div>

        {/* Multi-Monitor */}
        <div>
          <label className="mb-1.5 block text-xs font-semibold text-slate-300">
            Comportamento entre Telas
          </label>
          <div className="grid grid-cols-2 gap-2">
            {SPAN_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => onUpdateSettings({ spanMode: opt.value })}
                className={`rounded-xl border p-2.5 text-left transition ${
                  settings.spanMode === opt.value
                    ? 'border-accent-500 bg-accent-500/15 text-white'
                    : 'border-slate-800 bg-surface-850 text-slate-300 hover:border-slate-700'
                }`}
              >
                <div className="text-xs font-semibold">{opt.label}</div>
                <div className="mt-0.5 text-[10px] text-slate-400">{opt.desc}</div>
              </button>
            ))}
          </div>
        </div>

        {/* Ajuste na Tela */}
        <div>
          <label className="mb-1.5 block text-xs font-semibold text-slate-300">
            Ajuste da Imagem / Vídeo na Tela
          </label>
          <div className="grid grid-cols-2 gap-1.5">
            {FIT_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                title={opt.desc}
                onClick={() => updateActivePreset({ fitMode: opt.value })}
                className={`rounded-xl border px-2.5 py-2 text-xs font-medium transition ${
                  activePreset.fitMode === opt.value
                    ? 'border-accent-500 bg-accent-500/15 text-white'
                    : 'border-slate-800 bg-surface-850 text-slate-300 hover:border-slate-700'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* Modo de Reprodução: Looping vs Boomerang */}
        <div>
          <label className="mb-1.5 block text-xs font-semibold text-slate-300">
            Modo de Reprodução
          </label>
          <div className="grid grid-cols-2 gap-2">
            {(['loop', 'boomerang'] as PlaybackMode[]).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => updateActivePreset({ playbackMode: mode })}
                className={`flex items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border px-2.5 py-2.5 text-xs font-semibold transition ${
                  activePreset.playbackMode === mode
                    ? 'border-accent-500 bg-accent-500/15 text-white'
                    : 'border-slate-800 bg-surface-850 text-slate-300 hover:border-slate-700'
                }`}
              >
                <Repeat className="h-3.5 w-3.5 shrink-0" />
                {mode === 'loop' ? 'Looping Normal' : 'Boomerang'}
              </button>
            ))}
          </div>
          {activePreset.playbackMode === 'boomerang' && selectedMedia && (
            <div className="mt-1.5 space-y-1 text-[11px] text-slate-400">
              <p>
                {ffmpegAvailable
                  ? 'FFmpeg detectado: vídeo convertido por segmentos e salvo em cache para boomerang ultra-suave.'
                  : 'FFmpeg não encontrado: usando reprodução boomerang em tempo real.'}
              </p>
              {resolvedBoomerang?.boomerangError && (
                <p className="rounded-lg border border-amber-500/40 bg-amber-950/30 px-2.5 py-1.5 text-amber-300">
                  Não foi possível gerar o cache FFmpeg: {resolvedBoomerang.boomerangError}
                </p>
              )}
            </div>
          )}
        </div>

        {/* Áudio & Silenciar */}
        <div className="rounded-xl border border-slate-800 bg-surface-850 p-3.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-200">Áudio do Vídeo</span>
            <button
              type="button"
              onClick={() => updateActivePreset({ muted: !activePreset.muted })}
              className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                activePreset.muted
                  ? 'bg-slate-800 text-slate-300'
                  : 'bg-accent-500/20 text-accent-300'
              }`}
            >
              {activePreset.muted ? (
                <>
                  <VolumeX className="h-3.5 w-3.5" /> Silenciado
                </>
              ) : (
                <>
                  <Volume2 className="h-3.5 w-3.5" /> Com Som
                </>
              )}
            </button>
          </div>

          {!activePreset.muted && (
            <div className="mt-3 flex items-center gap-3">
              <span className="text-[11px] text-slate-400">Volume</span>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={activePreset.volume}
                onChange={(e) => updateActivePreset({ volume: Number(e.target.value) })}
                className="flex-1 accent-accent-500"
              />
              <span className="w-9 text-right text-[11px] text-slate-300">
                {Math.round(activePreset.volume * 100)}%
              </span>
            </div>
          )}
        </div>

        {/* Velocidade, Brilho e Cor de Fundo */}
        <div className="space-y-3 rounded-xl border border-slate-800 bg-surface-850 p-3.5">
          <div className="flex items-center gap-3">
            <span className="w-20 text-[11px] text-slate-300">Velocidade</span>
            <input
              type="range"
              min={0.25}
              max={2}
              step={0.25}
              value={activePreset.playbackRate}
              onChange={(e) => updateActivePreset({ playbackRate: Number(e.target.value) })}
              className="flex-1 accent-accent-500"
            />
            <span className="w-10 text-right text-[11px] text-slate-300">
              {activePreset.playbackRate}x
            </span>
          </div>

          <div className="flex items-center gap-3">
            <span className="w-20 text-[11px] text-slate-300">Brilho</span>
            <input
              type="range"
              min={0.3}
              max={1.3}
              step={0.05}
              value={activePreset.brightness}
              onChange={(e) => updateActivePreset({ brightness: Number(e.target.value) })}
              className="flex-1 accent-accent-500"
            />
            <span className="w-10 text-right text-[11px] text-slate-300">
              {Math.round(activePreset.brightness * 100)}%
            </span>
          </div>

          <div className="flex items-center justify-between">
            <span className="text-[11px] text-slate-300">Cor de preenchimento (Ajustar/Centro)</span>
            <input
              type="color"
              value={activePreset.backgroundColor}
              onChange={(e) => updateActivePreset({ backgroundColor: e.target.value })}
              className="h-7 w-10 cursor-pointer rounded border border-slate-700 bg-transparent"
            />
          </div>
        </div>
      </div>
    </div>
  );
};
