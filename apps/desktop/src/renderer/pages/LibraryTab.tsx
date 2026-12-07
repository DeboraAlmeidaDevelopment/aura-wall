import React, { useState } from 'react';
import {
  Film,
  Image as ImageIcon,
  Monitor,
  Plus,
  Share2,
  Sparkles,
  Trash2,
  Tv,
} from 'lucide-react';
import type { AppSettings, LocalWallpaperItem } from '@aurawall/shared';

interface LibraryTabProps {
  library: LocalWallpaperItem[];
  settings: AppSettings;
  onImportPick: () => void;
  onImportPaths: (paths: string[]) => void;
  onApplyAsWallpaper: (item: LocalWallpaperItem) => void;
  onApplyAsScreensaver: (item: LocalWallpaperItem) => void;
  onShareItem: (item: LocalWallpaperItem) => void;
  onDeleteItem: (id: string) => void;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export const LibraryTab: React.FC<LibraryTabProps> = ({
  library,
  settings,
  onImportPick,
  onImportPaths,
  onApplyAsWallpaper,
  onApplyAsScreensaver,
  onShareItem,
  onDeleteItem,
}) => {
  const [dragging, setDragging] = useState(false);

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragging(false);
    const files = Array.from(e.dataTransfer.files) as Array<File & { path?: string }>;
    const paths = files.map((f) => f.path).filter((p): p is string => Boolean(p));
    if (paths.length > 0) {
      onImportPaths(paths);
    }
  };

  return (
    <div
      className="flex h-full flex-col gap-5"
      onDragOver={(e) => {
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={handleDrop}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-white">Sua Biblioteca</h1>
          <p className="text-xs text-slate-400">
            Importe GIFs animados ou vídeos (MP4, WebM, MOV, MKV) ou arraste arquivos para cá.
          </p>
        </div>

        <button
          type="button"
          onClick={onImportPick}
          className="inline-flex items-center gap-2 rounded-xl bg-accent-600 px-4 py-2.5 text-xs font-semibold text-white shadow-lg shadow-accent-600/20 transition hover:bg-accent-500"
        >
          <Plus className="h-4 w-4" />
          Importar Vídeo / GIF
        </button>
      </div>

      {dragging && (
        <div className="flex items-center justify-center rounded-2xl border-2 border-dashed border-accent-400 bg-accent-500/10 py-10 text-sm font-medium text-accent-200">
          Solte os arquivos de vídeo ou GIF aqui para importar
        </div>
      )}

      {library.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center rounded-2xl border border-dashed border-slate-800 bg-surface-900/50 p-10 text-center">
          <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-accent-500/15 text-accent-400">
            <Sparkles className="h-7 w-7" />
          </div>
          <h2 className="text-base font-semibold text-white">Nenhum plano de fundo na biblioteca</h2>
          <p className="mt-1.5 max-w-md text-xs text-slate-400">
            Adicione um GIF ou vídeo do seu computador ou explore a aba Comunidade para baixar
            criações compartilhadas por outros usuários.
          </p>
          <button
            type="button"
            onClick={onImportPick}
            className="mt-5 inline-flex items-center gap-2 rounded-xl bg-surface-800 px-4 py-2 text-xs font-semibold text-white ring-1 ring-slate-700 transition hover:bg-surface-700"
          >
            <Plus className="h-4 w-4" />
            Selecionar Arquivo
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-[repeat(auto-fill,minmax(320px,1fr))] gap-4">
          {library.map((item) => {
            const mediaUrl = window.auraWall.toMediaUrl(item.filePath);
            const isActiveWp =
              settings.wallpaperEnabled &&
              (settings.spanMode === 'per-monitor'
                ? Object.values(settings.perMonitorWallpapers).some((p) => p.mediaId === item.id) ||
                  settings.globalWallpaper.mediaId === item.id
                : settings.globalWallpaper.mediaId === item.id);
            const effectiveScreensaverMediaId = settings.screensaver.useSameAsWallpaper
              ? settings.globalWallpaper.mediaId
              : settings.screensaver.mediaId || settings.globalWallpaper.mediaId;
            const isActiveSs =
              settings.screensaver.enabled && effectiveScreensaverMediaId === item.id;

            return (
              <div
                key={item.id}
                className={`group flex flex-col overflow-hidden rounded-2xl border bg-surface-900 transition ${
                  isActiveWp
                    ? 'border-accent-500/80 ring-1 ring-accent-500/40'
                    : 'border-slate-800 hover:border-slate-700'
                }`}
              >
                <div className="relative aspect-video w-full overflow-hidden bg-black">
                  {item.mediaType === 'gif' ? (
                    <img
                      src={mediaUrl}
                      alt={item.name}
                      className="h-full w-full object-cover"
                      loading="lazy"
                    />
                  ) : (
                    <video
                      src={mediaUrl}
                      muted
                      loop
                      playsInline
                      onMouseEnter={(e) => void e.currentTarget.play().catch(() => {})}
                      onMouseLeave={(e) => e.currentTarget.pause()}
                      className="h-full w-full object-cover"
                    />
                  )}

                  <div className="absolute left-2.5 top-2.5 flex items-center gap-1.5">
                    <span className="inline-flex items-center gap-1 rounded-md bg-black/75 px-2 py-0.5 text-[10px] font-semibold uppercase text-slate-200 backdrop-blur">
                      {item.mediaType === 'gif' ? (
                        <ImageIcon className="h-3 w-3 text-emerald-400" />
                      ) : (
                        <Film className="h-3 w-3 text-accent-400" />
                      )}
                      {item.mediaType}
                    </span>
                    {item.source === 'community' && (
                      <span className="rounded-md bg-indigo-500/80 px-2 py-0.5 text-[10px] font-semibold text-white">
                        Comunidade
                      </span>
                    )}
                  </div>

                  {(isActiveWp || isActiveSs) && (
                    <div className="absolute right-2.5 top-2.5 flex items-center gap-1.5">
                      {isActiveWp && (
                        <span className="rounded-md bg-accent-600 px-2 py-0.5 text-[10px] font-semibold text-white">
                          Em uso no Fundo
                        </span>
                      )}
                      {isActiveSs && (
                        <span className="rounded-md bg-emerald-600 px-2 py-0.5 text-[10px] font-semibold text-white">
                          Proteção
                        </span>
                      )}
                    </div>
                  )}
                </div>

                <div className="flex flex-1 flex-col justify-between p-3.5">
                  <div>
                    <h3 className="truncate text-sm font-semibold text-white" title={item.name}>
                      {item.name}
                    </h3>
                    <p className="mt-0.5 text-[11px] text-slate-400">
                      {formatBytes(item.fileSize)}
                      {item.authorName ? ` • por ${item.authorName}` : ''}
                    </p>
                  </div>

                  <div className="mt-3 flex flex-nowrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => onApplyAsWallpaper(item)}
                      title="Usar como Plano de Fundo"
                      className={`inline-flex flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border px-2 py-1.5 text-[11px] font-medium transition ${
                        isActiveWp
                          ? 'border-accent-500/60 bg-accent-500/15 font-semibold text-accent-300'
                          : 'border-slate-700 bg-surface-850 text-slate-200 hover:bg-surface-800'
                      }`}
                    >
                      <Monitor className="h-3.5 w-3.5 shrink-0" />
                      Plano de Fundo
                    </button>

                    <button
                      type="button"
                      onClick={() => onApplyAsScreensaver(item)}
                      title="Usar como Proteção de Tela"
                      className={`inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-lg border px-2 py-1.5 text-[11px] font-medium transition ${
                        isActiveSs
                          ? 'border-emerald-500/60 bg-emerald-500/15 text-emerald-300'
                          : 'border-slate-700 bg-surface-850 text-slate-200 hover:bg-surface-800'
                      }`}
                    >
                      <Tv className="h-3.5 w-3.5 shrink-0" />
                      Proteção
                    </button>

                    <button
                      type="button"
                      onClick={() => onShareItem(item)}
                      title="Compartilhar na Comunidade"
                      className="shrink-0 rounded-lg border border-slate-700 bg-surface-850 p-1.5 text-slate-300 transition hover:border-accent-500/60 hover:text-accent-300"
                    >
                      <Share2 className="h-3.5 w-3.5" />
                    </button>

                    <button
                      type="button"
                      onClick={() => onDeleteItem(item.id)}
                      title="Remover da biblioteca"
                      className="shrink-0 rounded-lg border border-slate-700 bg-surface-850 p-1.5 text-slate-400 transition hover:border-rose-500/60 hover:text-rose-400"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
