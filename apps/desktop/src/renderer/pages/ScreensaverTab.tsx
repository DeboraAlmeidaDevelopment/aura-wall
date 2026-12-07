import React, { useEffect, useMemo, useState } from 'react';
import { Clock, Play, Repeat, Tv, Volume2, VolumeX } from 'lucide-react';
import type {
  AppSettings,
  LocalWallpaperItem,
  MediaPlaybackConfig,
  PlaybackMode,
  ScreenFitMode,
  ScreensaverConfig,
  ScreensaverSpanMode,
} from '@aurawall/shared';
import { MediaCanvasPlayer } from '../player/MediaCanvasPlayer.js';

interface ScreensaverTabProps {
  settings: AppSettings;
  library: LocalWallpaperItem[];
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onTriggerNow: () => void;
}

const TIMEOUT_PRESETS = [
  { label: '10 seg', value: 10 },
  { label: '1 min', value: 60 },
  { label: '3 min', value: 180 },
  { label: '5 min', value: 300 },
  { label: '10 min', value: 600 },
  { label: '15 min', value: 900 },
  { label: '30 min', value: 1800 },
];

const FIT_OPTIONS: Array<{ value: ScreenFitMode; label: string }> = [
  { value: 'fill', label: 'Preencher' },
  { value: 'fit', label: 'Ajustar' },
  { value: 'stretch', label: 'Esticar' },
  { value: 'center', label: 'Centralizar' },
];

const SPAN_OPTIONS: Array<{ value: ScreensaverSpanMode; label: string }> = [
  { value: 'duplicate', label: 'Duplicar nas telas' },
  { value: 'span', label: 'Estender entre telas' },
  { value: 'primary-only', label: 'Somente tela principal' },
];

export const ScreensaverTab: React.FC<ScreensaverTabProps> = ({
  settings,
  library,
  onUpdateSettings,
  onTriggerNow,
}) => {
  const ss = settings.screensaver;

  const updateScreensaver = (patch: Partial<ScreensaverConfig>) => {
    onUpdateSettings({
      screensaver: {
        ...ss,
        ...patch,
      },
    });
  };

  const effectiveMediaId = ss.useSameAsWallpaper
    ? settings.globalWallpaper.mediaId
    : ss.mediaId || settings.globalWallpaper.mediaId;

  const selectedMedia = library.find((i) => i.id === effectiveMediaId) || null;
  const [resolvedBoomerang, setResolvedBoomerang] = useState<{
    mediaId: string;
    mediaPath: string;
    mediaType: 'video' | 'gif';
    isBoomerangBaked: boolean;
  } | null>(null);
  const [preparingBoomerang, setPreparingBoomerang] = useState(false);

  useEffect(() => {
    let cancelled = false;
    if (!selectedMedia || ss.playbackMode !== 'boomerang') {
      setResolvedBoomerang(null);
      setPreparingBoomerang(false);
      return;
    }

    setPreparingBoomerang(true);
    void window.auraWall
      .resolvePlaybackConfig({
        mediaId: selectedMedia.id,
        playbackMode: ss.playbackMode,
        fitMode: ss.fitMode,
        muted: ss.muted,
        volume: ss.volume,
        playbackRate: ss.playbackRate,
        backgroundColor: ss.backgroundColor,
        brightness: ss.brightness,
      })
      .then((resolved) => {
        if (cancelled || !resolved) return;
        setResolvedBoomerang({
          mediaId: resolved.mediaId,
          mediaPath: resolved.mediaPath,
          mediaType: resolved.mediaType,
          isBoomerangBaked: Boolean(resolved.isBoomerangBaked),
        });
      })
      .finally(() => {
        if (!cancelled) setPreparingBoomerang(false);
      });

    return () => {
      cancelled = true;
    };
  }, [selectedMedia?.id, ss.playbackMode]);

  const previewConfig: MediaPlaybackConfig | null = useMemo(() => {
    if (!selectedMedia) return null;
    const useResolved =
      ss.playbackMode === 'boomerang' &&
      resolvedBoomerang?.mediaId === selectedMedia.id;

    return {
      mediaId: selectedMedia.id,
      mediaPath: useResolved
        ? resolvedBoomerang.mediaPath
        : window.auraWall.toMediaUrl(selectedMedia.filePath),
      mediaType: useResolved ? resolvedBoomerang.mediaType : selectedMedia.mediaType,
      isBoomerangBaked: useResolved ? resolvedBoomerang.isBoomerangBaked : false,
      playbackMode:
        ss.playbackMode === 'boomerang' && preparingBoomerang && !useResolved
          ? 'loop'
          : ss.playbackMode,
      fitMode: ss.fitMode,
      muted: ss.muted,
      volume: ss.volume,
      playbackRate: ss.playbackRate,
      backgroundColor: ss.backgroundColor,
      brightness: ss.brightness,
    };
  }, [selectedMedia, ss, resolvedBoomerang, preparingBoomerang]);

  return (
    <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-12">
      <div className="flex flex-col gap-4 lg:col-span-7">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold text-white">Proteção de Tela</h1>
            <p className="text-xs text-slate-400">
              Inicia automaticamente quando o computador fica inativo pelo tempo configurado.
            </p>
          </div>

          <div className="flex shrink-0 flex-nowrap items-center gap-2">
            <button
              type="button"
              onClick={onTriggerNow}
              disabled={!selectedMedia}
              className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl border border-slate-700 bg-surface-850 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-surface-800 disabled:opacity-45"
            >
              <Play className="h-3.5 w-3.5 shrink-0 text-accent-400" />
              Testar Agora
            </button>

            <button
              type="button"
              onClick={() => updateScreensaver({ enabled: !ss.enabled })}
              className={`shrink-0 whitespace-nowrap rounded-xl px-4 py-2 text-xs font-semibold transition ${
                ss.enabled
                  ? 'bg-emerald-600 text-white hover:bg-emerald-500'
                  : 'bg-surface-800 text-slate-300 ring-1 ring-slate-700 hover:bg-surface-700'
              }`}
            >
              {ss.enabled ? 'Ativada' : 'Desativada'}
            </button>
          </div>
        </div>

        <div className="relative aspect-video w-full overflow-hidden rounded-2xl border border-slate-800 bg-black shadow-xl">
          <MediaCanvasPlayer config={previewConfig} />
          <div className="pointer-events-none absolute bottom-3 left-3 flex items-center gap-2 rounded-lg bg-black/70 px-2.5 py-1 text-[11px] text-slate-200 backdrop-blur">
            <Tv className="h-3.5 w-3.5 text-emerald-400" />
            <span>
              Mova o mouse ou pressione qualquer tecla para sair da proteção de tela quando ativa
            </span>
          </div>
        </div>

        {/* Tempo de Inatividade */}
        <div className="rounded-2xl border border-slate-800 bg-surface-900 p-4">
          <div className="mb-3 flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-200">
              <Clock className="h-4 w-4 text-accent-400" />
              <span>Tempo parado para iniciar</span>
            </div>
            <span className="text-xs font-semibold text-accent-300">
              {ss.idleTimeoutSeconds >= 60
                ? `${Math.round((ss.idleTimeoutSeconds / 60) * 10) / 10} minuto(s)`
                : `${ss.idleTimeoutSeconds} segundos`}
            </span>
          </div>

          <div className="flex flex-wrap gap-2">
            {TIMEOUT_PRESETS.map((preset) => (
              <button
                key={preset.value}
                type="button"
                onClick={() => updateScreensaver({ idleTimeoutSeconds: preset.value })}
                className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
                  ss.idleTimeoutSeconds === preset.value
                    ? 'border-accent-500 bg-accent-500/15 text-white'
                    : 'border-slate-800 bg-surface-850 text-slate-300 hover:border-slate-700'
                }`}
              >
                {preset.label}
              </button>
            ))}
          </div>

          <div className="mt-3 flex items-center gap-3">
            <span className="text-[11px] text-slate-400">Personalizado (segundos):</span>
            <input
              type="number"
              min={5}
              max={7200}
              value={ss.idleTimeoutSeconds}
              onChange={(e) =>
                updateScreensaver({
                  idleTimeoutSeconds: Math.max(5, Math.min(7200, Number(e.target.value) || 60)),
                })
              }
              className="w-24 rounded-lg border border-slate-700 bg-surface-850 px-2.5 py-1 text-xs text-white outline-none"
            />
          </div>
        </div>
      </div>

      {/* Coluna Direita: Configurações da Proteção de Tela */}
      <div className="flex flex-col gap-4 rounded-2xl border border-slate-800 bg-surface-900 p-5 lg:col-span-5">
        <label className="flex cursor-pointer items-center justify-between rounded-xl border border-slate-800 bg-surface-850 p-3.5">
          <div>
            <div className="text-xs font-semibold text-white">Usar a mesma mídia do Plano de Fundo</div>
            <div className="text-[11px] text-slate-400">
              Sincroniza automaticamente com o wallpaper ativo
            </div>
          </div>
          <input
            type="checkbox"
            checked={ss.useSameAsWallpaper}
            onChange={(e) => updateScreensaver({ useSameAsWallpaper: e.target.checked })}
            className="h-4 w-4 rounded border-slate-600 accent-accent-500"
          />
        </label>

        {!ss.useSameAsWallpaper && (
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-300">
              Mídia exclusiva da Proteção de Tela
            </label>
            <select
              value={ss.mediaId || ''}
              onChange={(e) => updateScreensaver({ mediaId: e.target.value || null })}
              className="w-full rounded-xl border border-slate-700 bg-surface-850 px-3 py-2 text-sm text-white outline-none"
            >
              <option value="">-- Selecionar da Biblioteca --</option>
              {library.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name} ({item.mediaType.toUpperCase()})
                </option>
              ))}
            </select>
          </div>
        )}

        <div>
          <label className="mb-1.5 block text-xs font-semibold text-slate-300">
            Exibição em múltiplos monitores
          </label>
          <div className="grid grid-cols-1 gap-1.5">
            {SPAN_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => updateScreensaver({ spanMode: opt.value })}
                className={`rounded-xl border px-3 py-2 text-left text-xs font-medium transition ${
                  ss.spanMode === opt.value
                    ? 'border-accent-500 bg-accent-500/15 text-white'
                    : 'border-slate-800 bg-surface-850 text-slate-300 hover:border-slate-700'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-semibold text-slate-300">
            Ajuste na Tela
          </label>
          <div className="grid grid-cols-2 gap-1.5">
            {FIT_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => updateScreensaver({ fitMode: opt.value })}
                className={`rounded-xl border px-2.5 py-2 text-xs font-medium transition ${
                  ss.fitMode === opt.value
                    ? 'border-accent-500 bg-accent-500/15 text-white'
                    : 'border-slate-800 bg-surface-850 text-slate-300 hover:border-slate-700'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-semibold text-slate-300">
            Looping ou Boomerang
          </label>
          <div className="grid grid-cols-2 gap-2">
            {(['loop', 'boomerang'] as PlaybackMode[]).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => updateScreensaver({ playbackMode: mode })}
                className={`flex items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border px-2.5 py-2 text-xs font-semibold transition ${
                  ss.playbackMode === mode
                    ? 'border-accent-500 bg-accent-500/15 text-white'
                    : 'border-slate-800 bg-surface-850 text-slate-300'
                }`}
              >
                <Repeat className="h-3.5 w-3.5 shrink-0" />
                {mode === 'loop' ? 'Looping' : 'Boomerang'}
              </button>
            ))}
          </div>
        </div>

        <div className="rounded-xl border border-slate-800 bg-surface-850 p-3.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-200">Silenciar Proteção de Tela</span>
            <button
              type="button"
              onClick={() => updateScreensaver({ muted: !ss.muted })}
              className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold ${
                ss.muted ? 'bg-slate-800 text-slate-300' : 'bg-accent-500/20 text-accent-300'
              }`}
            >
              {ss.muted ? (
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
        </div>
      </div>
    </div>
  );
};
