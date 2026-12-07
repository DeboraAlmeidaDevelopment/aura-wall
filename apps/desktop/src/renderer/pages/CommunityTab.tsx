import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Check,
  Download,
  Flag,
  Heart,
  Loader2,
  RefreshCw,
  Search,
  Share2,
  Tag,
} from 'lucide-react';
import type {
  CommunityWallpaperDto,
  LocalWallpaperItem,
  MediaType,
  PopularTagDto,
} from '@aurawall/shared';
import { ReportModal } from '../components/ReportModal.js';
import {
  fetchPopularTags,
  likeCommunityWallpaper,
  listCommunityWallpapers,
} from '../services/communityApi.js';

interface CommunityTabProps {
  apiBaseUrl: string;
  clientId: string;
  downloadedCommunityIds: string[];
  onOpenShareModal: () => void;
  onDownloadedItem: (item: LocalWallpaperItem) => Promise<void> | void;
  onUseDownloadedItem: (item: LocalWallpaperItem) => Promise<void> | void;
}

export const CommunityTab: React.FC<CommunityTabProps> = ({
  apiBaseUrl,
  clientId,
  downloadedCommunityIds,
  onOpenShareModal,
  onDownloadedItem,
  onUseDownloadedItem,
}) => {
  const [items, setItems] = useState<CommunityWallpaperDto[]>([]);
  const [popularTags, setPopularTags] = useState<PopularTagDto[]>([]);
  const [query, setQuery] = useState('');
  const [selectedTag, setSelectedTag] = useState('');
  const [mediaType, setMediaType] = useState<MediaType | 'all'>('all');
  const [sort, setSort] = useState<'recent' | 'popular' | 'likes'>('recent');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busyAction, setBusyAction] = useState<{ id: string; mode: 'download' | 'use' } | null>(
    null
  );
  const [likingIds, setLikingIds] = useState<Record<string, boolean>>({});
  const [reportTarget, setReportTarget] = useState<CommunityWallpaperDto | null>(null);

  const downloadedSet = useMemo(() => new Set(downloadedCommunityIds), [downloadedCommunityIds]);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [listRes, tags] = await Promise.all([
        listCommunityWallpapers(
          apiBaseUrl,
          {
            q: query,
            tag: selectedTag,
            mediaType,
            sort,
            limit: 24,
          },
          clientId
        ),
        fetchPopularTags(apiBaseUrl),
      ]);
      setItems(listRes.items);
      setPopularTags(tags);
    } catch (err) {
      setError(
        err instanceof Error
          ? `${err.message} Verifique se o servidor da comunidade (${apiBaseUrl}) está online.`
          : 'Não foi possível conectar ao servidor da comunidade.'
      );
    } finally {
      setLoading(false);
    }
  }, [apiBaseUrl, clientId, query, selectedTag, mediaType, sort]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const runDownloadAction = async (
    item: CommunityWallpaperDto,
    mode: 'download' | 'use',
    onComplete: (localItem: LocalWallpaperItem) => Promise<void> | void
  ) => {
    setBusyAction({ id: item.id, mode });
    try {
      const alreadyDownloaded = downloadedSet.has(item.id);
      const localItem = await window.auraWall.downloadCommunityWallpaper(item);
      if (!alreadyDownloaded) {
        setItems((prev) =>
          prev.map((x) => (x.id === item.id ? { ...x, downloadsCount: x.downloadsCount + 1 } : x))
        );
      }
      await onComplete(localItem);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Falha ao baixar wallpaper.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleDownloadOnly = (item: CommunityWallpaperDto) => {
    return runDownloadAction(item, 'download', onDownloadedItem);
  };

  const handleDownloadAndUse = (item: CommunityWallpaperDto) => {
    return runDownloadAction(item, 'use', onUseDownloadedItem);
  };

  const handleLike = async (item: CommunityWallpaperDto) => {
    if (likingIds[item.id]) return;
    setLikingIds((prev) => ({ ...prev, [item.id]: true }));
    try {
      const updated = await likeCommunityWallpaper(apiBaseUrl, item.id, clientId);
      setItems((prev) => prev.map((x) => (x.id === item.id ? updated : x)));
    } catch {
      // Ignora erro silenciosamente
    } finally {
      setLikingIds((prev) => ({ ...prev, [item.id]: false }));
    }
  };

  return (
    <div className="flex h-full flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-white">Galeria da Comunidade</h1>
          <p className="text-xs text-slate-400">
            Baixe planos de fundo enviados por outros usuários ou publique sua própria criação.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void loadData()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-surface-850 px-3 py-2 text-xs font-medium text-slate-200 hover:bg-surface-800"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            Atualizar
          </button>

          <button
            type="button"
            onClick={onOpenShareModal}
            className="inline-flex items-center gap-2 rounded-xl bg-accent-600 px-4 py-2 text-xs font-semibold text-white shadow-lg shadow-accent-600/20 hover:bg-accent-500"
          >
            <Share2 className="h-3.5 w-3.5" />
            Compartilhar meu Wallpaper
          </button>
        </div>
      </div>

      {/* Filtros e Busca */}
      <div className="flex flex-wrap items-center gap-2.5 rounded-2xl border border-slate-800 bg-surface-900 p-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-500" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar por nome, descrição, tag ou autor..."
            className="w-full rounded-xl border border-slate-700 bg-surface-850 py-2 pl-9 pr-3 text-xs text-white placeholder-slate-500 outline-none focus:border-accent-500"
          />
        </div>

        <select
          value={mediaType}
          onChange={(e) => setMediaType(e.target.value as MediaType | 'all')}
          className="rounded-xl border border-slate-700 bg-surface-850 px-3 py-2 text-xs text-slate-200 outline-none"
        >
          <option value="all">Todos os formatos</option>
          <option value="video">Somente Vídeos</option>
          <option value="gif">Somente GIFs</option>
        </select>

        <select
          value={sort}
          onChange={(e) => setSort(e.target.value as 'recent' | 'popular' | 'likes')}
          className="rounded-xl border border-slate-700 bg-surface-850 px-3 py-2 text-xs text-slate-200 outline-none"
        >
          <option value="recent">Mais recentes</option>
          <option value="popular">Mais baixados</option>
          <option value="likes">Mais curtidos</option>
        </select>
      </div>

      {/* Tags Populares */}
      {popularTags.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="inline-flex items-center gap-1 text-[11px] text-slate-400">
            <Tag className="h-3 w-3" /> Tags:
          </span>
          <button
            type="button"
            onClick={() => setSelectedTag('')}
            className={`rounded-lg px-2.5 py-1 text-[11px] font-medium transition ${
              selectedTag === ''
                ? 'bg-accent-600 text-white'
                : 'bg-surface-900 text-slate-400 hover:text-white'
            }`}
          >
            Todas
          </button>
          {popularTags.map((t) => (
            <button
              key={t.tag}
              type="button"
              onClick={() => setSelectedTag(selectedTag === t.tag ? '' : t.tag)}
              className={`rounded-lg px-2.5 py-1 text-[11px] font-medium transition ${
                selectedTag === t.tag
                  ? 'bg-accent-600 text-white'
                  : 'bg-surface-900 text-slate-300 hover:bg-surface-800'
              }`}
            >
              #{t.tag} ({t.count})
            </button>
          ))}
        </div>
      )}

      {error && (
        <div className="rounded-2xl border border-amber-500/40 bg-amber-950/25 p-4 text-xs text-amber-200">
          {error}
        </div>
      )}

      {items.length === 0 && !loading && !error ? (
        <div className="flex flex-1 flex-col items-center justify-center rounded-2xl border border-dashed border-slate-800 bg-surface-900/50 p-10 text-center">
          <p className="text-sm font-semibold text-white">Nenhum wallpaper encontrado na comunidade</p>
          <p className="mt-1 text-xs text-slate-400">
            Seja o primeiro a publicar clicando em “Compartilhar meu Wallpaper”.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-[repeat(auto-fill,minmax(340px,1fr))] gap-4">
          {items.map((item) => {
            const isDownloaded = downloadedSet.has(item.id);
            const isDownloadingOnly =
              busyAction?.id === item.id && busyAction.mode === 'download';

            return (
              <div
                key={item.id}
                className="flex flex-col overflow-hidden rounded-2xl border border-slate-800 bg-surface-900 transition hover:border-slate-700"
              >
                <div className="relative aspect-video w-full overflow-hidden bg-black">
                  {item.thumbnailUrl ? (
                    <img
                      src={item.thumbnailUrl}
                      alt={item.name}
                      className="h-full w-full object-cover"
                      loading="lazy"
                    />
                  ) : item.mediaType === 'gif' ? (
                    <img
                      src={item.mediaUrl}
                      alt={item.name}
                      className="h-full w-full object-cover"
                      loading="lazy"
                    />
                  ) : (
                    <video
                      src={item.mediaUrl}
                      muted
                      loop
                      playsInline
                      preload="metadata"
                      onMouseEnter={(e) => void e.currentTarget.play().catch(() => {})}
                      onMouseLeave={(e) => e.currentTarget.pause()}
                      className="h-full w-full object-cover"
                    />
                  )}

                  <span className="absolute left-2.5 top-2.5 rounded-md bg-black/75 px-2 py-0.5 text-[10px] font-semibold uppercase text-slate-200">
                    {item.mediaType} • {item.recommendedPlaybackMode}
                  </span>
                </div>

                <div className="flex flex-1 flex-col justify-between p-3.5">
                  <div>
                    <h3 className="truncate text-sm font-semibold text-white" title={item.name}>
                      {item.name}
                    </h3>
                    {item.description && (
                      <p className="mt-1 line-clamp-2 text-[11px] text-slate-400">
                        {item.description}
                      </p>
                    )}
                    {item.tags.length > 0 && (
                      <div className="mt-2 flex flex-wrap gap-1">
                        {item.tags.slice(0, 4).map((tag) => (
                          <span
                            key={tag}
                            className="rounded bg-surface-800 px-1.5 py-0.5 text-[10px] text-slate-300"
                          >
                            #{tag}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="mt-3 flex flex-nowrap items-center justify-between gap-2 border-t border-slate-800/80 pt-3">
                    <div className="flex min-w-0 items-center gap-2 text-[11px] text-slate-400">
                      <button
                        type="button"
                        disabled={Boolean(likingIds[item.id])}
                        onClick={() => void handleLike(item)}
                        title={item.likedByMe ? 'Descurtir' : 'Curtir'}
                        className={`inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-lg px-2 py-1 transition ${
                          item.likedByMe
                            ? 'bg-rose-500/15 text-rose-400 hover:bg-rose-500/25'
                            : 'text-slate-400 hover:bg-surface-800 hover:text-rose-400'
                        }`}
                      >
                        <Heart className={`h-3.5 w-3.5 shrink-0 ${item.likedByMe ? 'fill-current' : ''}`} />
                        {item.likesCount}
                      </button>
                      <span className="truncate whitespace-nowrap">• {item.downloadsCount} downloads</span>
                    </div>

                    <div className="flex shrink-0 flex-nowrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setReportTarget(item)}
                        title="Denunciar direitos autorais ou abuso"
                        className="shrink-0 rounded-lg border border-slate-700 p-1.5 text-slate-400 hover:border-rose-500/60 hover:text-rose-400"
                      >
                        <Flag className="h-3.5 w-3.5" />
                      </button>

                      <button
                        type="button"
                        disabled={busyAction !== null}
                        onClick={() => void handleDownloadOnly(item)}
                        title={
                          isDownloaded
                            ? 'Já baixado na biblioteca'
                            : 'Apenas baixar para a biblioteca'
                        }
                        aria-label={
                          isDownloaded
                            ? 'Já baixado na biblioteca'
                            : 'Apenas baixar para a biblioteca'
                        }
                        className={`shrink-0 rounded-lg border p-1.5 transition disabled:opacity-50 ${
                          isDownloaded
                            ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/25'
                            : 'border-slate-700 text-slate-300 hover:border-accent-500/60 hover:text-white'
                        }`}
                      >
                        {isDownloadingOnly ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : isDownloaded ? (
                          <Check className="h-3.5 w-3.5" />
                        ) : (
                          <Download className="h-3.5 w-3.5" />
                        )}
                      </button>

                      <button
                        type="button"
                        disabled={busyAction !== null}
                        onClick={() => void handleDownloadAndUse(item)}
                        className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg bg-accent-600 px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-accent-500 disabled:opacity-50"
                      >
                        <Download className="h-3.5 w-3.5 shrink-0" />
                        Baixar e Usar
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {busyAction?.mode === 'use' && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-sm"
          role="status"
          aria-live="polite"
        >
          <div className="flex flex-col items-center gap-3 rounded-2xl border border-slate-700/80 bg-surface-900 px-8 py-6 shadow-2xl">
            <Loader2 className="h-9 w-9 animate-spin text-accent-400" />
            <span className="text-sm font-semibold text-white">Aguarde</span>
          </div>
        </div>
      )}

      <ReportModal
        item={reportTarget}
        apiBaseUrl={apiBaseUrl}
        onClose={() => setReportTarget(null)}
      />
    </div>
  );
};
