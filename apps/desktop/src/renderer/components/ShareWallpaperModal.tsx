import React, { useEffect, useState } from 'react';
import { CheckCircle2, FileUp, Film, ShieldAlert, Sparkles, X } from 'lucide-react';
import {
  getCopyrightTerms,
  normalizeTags,
  type CopyrightTermsDto,
  type LocalWallpaperItem,
  type PlaybackMode,
  type ScreenFitMode,
} from '@aurawall/shared';
import { fetchCopyrightTerms, uploadCommunityWallpaper } from '../services/communityApi.js';

interface ShareWallpaperModalProps {
  open: boolean;
  mode?: 'share' | 'import';
  pendingImportPaths?: string[];
  apiBaseUrl: string;
  library: LocalWallpaperItem[];
  initialItem?: LocalWallpaperItem | null;
  defaultPlaybackMode: PlaybackMode;
  defaultFitMode: ScreenFitMode;
  onClose: () => void;
  onLibraryUpdated?: (library: LocalWallpaperItem[]) => void;
  onPublished: () => void;
}

function getFileBaseName(filePath: string): string {
  const normalized = filePath.replace(/\\/g, '/');
  const fileName = normalized.split('/').pop() || filePath;
  return fileName.replace(/\.[^.]+$/, '');
}

function getFileDisplayName(filePath: string): string {
  const normalized = filePath.replace(/\\/g, '/');
  return normalized.split('/').pop() || filePath;
}

async function generateThumbnailFromMedia(
  blob: Blob,
  mimeType: string
): Promise<{ thumbnailBlob: Blob | null; width?: number; height?: number; durationSec?: number }> {
  const objectUrl = URL.createObjectURL(blob);
  try {
    if (mimeType.startsWith('image/')) {
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = () => reject(new Error('Falha ao carregar imagem'));
        el.src = objectUrl;
      });
      const canvas = document.createElement('canvas');
      const targetW = Math.min(480, img.naturalWidth || 480);
      const targetH = Math.max(
        1,
        Math.round(targetW * ((img.naturalHeight || 270) / (img.naturalWidth || 480)))
      );
      canvas.width = targetW;
      canvas.height = targetH;
      const ctx = canvas.getContext('2d');
      ctx?.drawImage(img, 0, 0, targetW, targetH);
      const thumbnailBlob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob((b) => resolve(b), 'image/jpeg', 0.85)
      );
      return {
        thumbnailBlob,
        width: img.naturalWidth || undefined,
        height: img.naturalHeight || undefined,
      };
    }

    const video = document.createElement('video');
    video.muted = true;
    video.playsInline = true;
    video.src = objectUrl;

    await new Promise<void>((resolve, reject) => {
      video.onloadeddata = () => resolve();
      video.onerror = () => reject(new Error('Falha ao carregar vídeo'));
    });

    if (video.duration && Number.isFinite(video.duration)) {
      video.currentTime = Math.min(1, video.duration * 0.25);
      await new Promise<void>((resolve) => {
        video.onseeked = () => resolve();
        setTimeout(resolve, 400);
      });
    }

    const canvas = document.createElement('canvas');
    const vw = video.videoWidth || 480;
    const vh = video.videoHeight || 270;
    const targetW = Math.min(480, vw);
    const targetH = Math.max(1, Math.round(targetW * (vh / vw)));
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d');
    ctx?.drawImage(video, 0, 0, targetW, targetH);
    const thumbnailBlob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((b) => resolve(b), 'image/jpeg', 0.85)
    );

    return {
      thumbnailBlob,
      width: video.videoWidth || undefined,
      height: video.videoHeight || undefined,
      durationSec: Number.isFinite(video.duration) ? Number(video.duration.toFixed(2)) : undefined,
    };
  } catch {
    return { thumbnailBlob: null };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export const ShareWallpaperModal: React.FC<ShareWallpaperModalProps> = ({
  open,
  mode = 'share',
  pendingImportPaths = [],
  apiBaseUrl,
  library,
  initialItem,
  defaultPlaybackMode,
  defaultFitMode,
  onClose,
  onLibraryUpdated,
  onPublished,
}) => {
  const isImportMode = mode === 'import';

  const [shareToCommunity, setShareToCommunity] = useState(true);
  const [alreadyImported, setAlreadyImported] = useState<LocalWallpaperItem[] | null>(null);
  const [selectedLibraryId, setSelectedLibraryId] = useState<string>(initialItem?.id || '');
  const [pickedFile, setPickedFile] = useState<File | null>(null);
  const [name, setName] = useState(initialItem?.name || '');
  const [description, setDescription] = useState(initialItem?.description || '');
  const [tagsInput, setTagsInput] = useState(initialItem?.tags.join(', ') || '');
  const [authorName, setAuthorName] = useState('');
  const [playbackMode, setPlaybackMode] = useState<PlaybackMode>(defaultPlaybackMode);
  const [fitMode, setFitMode] = useState<ScreenFitMode>(
    defaultFitMode === 'tile' ? 'fill' : defaultFitMode
  );
  const [terms, setTerms] = useState<CopyrightTermsDto>(() => getCopyrightTerms());
  const [copyrightAccepted, setCopyrightAccepted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [pickedPreviewUrl, setPickedPreviewUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!pickedFile) {
      setPickedPreviewUrl(null);
      return;
    }
    const url = URL.createObjectURL(pickedFile);
    setPickedPreviewUrl(url);
    return () => {
      URL.revokeObjectURL(url);
    };
  }, [pickedFile]);

  useEffect(() => {
    if (!open) return;
    setError(null);
    setSuccessMsg(null);
    setCopyrightAccepted(false);
    setAlreadyImported(null);
    setShareToCommunity(true);
    setPlaybackMode(defaultPlaybackMode);
    setFitMode(defaultFitMode === 'tile' ? 'fill' : defaultFitMode);

    if (isImportMode) {
      setPickedFile(null);
      setSelectedLibraryId('');
      const firstPath = pendingImportPaths[0] || '';
      setName(firstPath ? getFileBaseName(firstPath).slice(0, 80) : '');
      setDescription('');
      setTagsInput('');
    } else if (initialItem) {
      setSelectedLibraryId(initialItem.id);
      setPickedFile(null);
      setName(initialItem.name);
      setDescription(initialItem.description || '');
      setTagsInput(initialItem.tags.join(', '));
    } else if (library.length > 0 && !selectedLibraryId) {
      setSelectedLibraryId(library[0].id);
      setName(library[0].name);
    }
    void fetchCopyrightTerms(apiBaseUrl).then(setTerms);
  }, [open, isImportMode, pendingImportPaths, initialItem, apiBaseUrl]);

  if (!open) return null;

  const selectedLibraryItem = library.find((item) => item.id === selectedLibraryId) || null;
  const hasMediaSource = isImportMode
    ? pendingImportPaths.length > 0
    : Boolean(pickedFile || selectedLibraryItem);
  const shouldShare = isImportMode ? shareToCommunity : true;
  const nameValid = name.trim().length >= 2;
  const canSubmit = shouldShare
    ? hasMediaSource && nameValid && copyrightAccepted && !submitting
    : hasMediaSource && !submitting;

  const parsedTags = normalizeTags(tagsInput);

  const previewMedia: { url: string; isGif: boolean } | null = (() => {
    if (isImportMode) {
      const firstPath = pendingImportPaths[0];
      if (!firstPath) return null;
      return {
        url: window.auraWall.toMediaUrl(firstPath),
        isGif: /\.(gif|webp)$/i.test(firstPath),
      };
    }
    if (pickedFile && pickedPreviewUrl) {
      return {
        url: pickedPreviewUrl,
        isGif: pickedFile.type.startsWith('image/') || /\.(gif|webp)$/i.test(pickedFile.name),
      };
    }
    if (selectedLibraryItem) {
      return {
        url: window.auraWall.toMediaUrl(selectedLibraryItem.filePath),
        isGif: selectedLibraryItem.mediaType === 'gif',
      };
    }
    return null;
  })();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSubmit) return;

    setSubmitting(true);
    setError(null);

    try {
      if (isImportMode) {
        let importedItems = alreadyImported;
        if (!importedItems) {
          const importResult = await window.auraWall.importMediaWithMetadata(pendingImportPaths, {
            name: name.trim() || undefined,
            description: shouldShare ? description.trim() || undefined : undefined,
            tags: shouldShare ? parsedTags : undefined,
            authorName: shouldShare ? authorName.trim() || undefined : undefined,
          });
          onLibraryUpdated?.(importResult.library);
          importedItems = importResult.imported;
          setAlreadyImported(importedItems);
        }

        if (importedItems.length === 0) {
          throw new Error('Nenhum arquivo de vídeo ou GIF válido foi encontrado para importar.');
        }

        if (!shouldShare) {
          setSuccessMsg(
            importedItems.length > 1
              ? `${importedItems.length} mídias adicionadas à sua biblioteca!`
              : 'Mídia adicionada à sua biblioteca!'
          );
          setTimeout(() => {
            onClose();
          }, 500);
          return;
        }

        const primaryImported = importedItems[0];
        const loaded = await window.auraWall.readLocalMediaAsBlob(primaryImported.filePath);
        const fileBlob = new Blob([loaded.bytes.buffer as ArrayBuffer], { type: loaded.mimeType });
        const meta = await generateThumbnailFromMedia(fileBlob, loaded.mimeType);

        await uploadCommunityWallpaper(apiBaseUrl, {
          fileBlob,
          fileName: loaded.fileName,
          thumbnailBlob: meta.thumbnailBlob,
          name: name.trim(),
          description: description.trim() || undefined,
          tags: parsedTags,
          authorName: authorName.trim() || undefined,
          recommendedPlaybackMode: playbackMode,
          recommendedFitMode: fitMode,
          width: meta.width,
          height: meta.height,
          durationSec: meta.durationSec,
          copyrightAccepted: true,
          copyrightTermsVersion: terms.version,
        });

        setSuccessMsg('Mídia adicionada e publicada na comunidade com sucesso!');
        setTimeout(() => {
          onPublished();
          onClose();
        }, 850);
        return;
      }

      let fileBlob: Blob;
      let fileName: string;
      let mimeType: string;

      if (pickedFile) {
        fileBlob = pickedFile;
        fileName = pickedFile.name;
        mimeType = pickedFile.type || 'video/mp4';
      } else if (selectedLibraryItem) {
        const loaded = await window.auraWall.readLocalMediaAsBlob(selectedLibraryItem.filePath);
        fileBlob = new Blob([loaded.bytes.buffer as ArrayBuffer], { type: loaded.mimeType });
        fileName = loaded.fileName;
        mimeType = loaded.mimeType;
      } else {
        throw new Error('Selecione um vídeo ou GIF para publicar.');
      }

      const meta = await generateThumbnailFromMedia(fileBlob, mimeType);

      await uploadCommunityWallpaper(apiBaseUrl, {
        fileBlob,
        fileName,
        thumbnailBlob: meta.thumbnailBlob,
        name: name.trim(),
        description: description.trim() || undefined,
        tags: parsedTags,
        authorName: authorName.trim() || undefined,
        recommendedPlaybackMode: playbackMode,
        recommendedFitMode: fitMode,
        width: meta.width,
        height: meta.height,
        durationSec: meta.durationSec,
        copyrightAccepted: true,
        copyrightTermsVersion: terms.version,
      });

      setSuccessMsg('Plano de fundo publicado na comunidade com sucesso!');
      setTimeout(() => {
        onPublished();
        onClose();
      }, 900);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao processar solicitação.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <div className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-slate-800 bg-surface-900 shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-800 px-6 py-4">
          <div className="flex items-center gap-2.5">
            <Sparkles className="h-5 w-5 text-accent-400" />
            <h2 className="text-base font-semibold text-white">
              {isImportMode
                ? shareToCommunity
                  ? 'Importar e Compartilhar na Comunidade'
                  : 'Adicionar à Biblioteca'
                : 'Compartilhar Plano de Fundo na Comunidade'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-surface-800 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 space-y-4 overflow-y-auto px-6 py-5">
          {isImportMode ? (
            <>
              {/* Arquivo(s) selecionado(s) */}
              <div className="flex items-center gap-3 rounded-xl border border-slate-800 bg-surface-850 px-3.5 py-2.5 text-xs text-slate-200">
                <Film className="h-4 w-4 shrink-0 text-accent-400" />
                <div className="min-w-0 flex-1">
                  <div className="text-[11px] text-slate-400">
                    {pendingImportPaths.length > 1
                      ? `${pendingImportPaths.length} arquivos selecionados (o primeiro será compartilhado):`
                      : 'Arquivo selecionado:'}
                  </div>
                  <div className="truncate font-semibold text-white">
                    {pendingImportPaths.map(getFileDisplayName).join(', ')}
                  </div>
                </div>
              </div>

              {/* Prévia da mídia selecionada logo abaixo de Arquivo selecionado */}
              {previewMedia && (
                <div className="relative aspect-video max-h-52 w-full overflow-hidden rounded-xl border border-slate-800 bg-black">
                  {previewMedia.isGif ? (
                    <img
                      src={previewMedia.url}
                      alt="Prévia da mídia selecionada"
                      className="h-full w-full object-contain"
                    />
                  ) : (
                    <video
                      key={previewMedia.url}
                      src={previewMedia.url}
                      autoPlay
                      loop
                      muted
                      playsInline
                      className="h-full w-full object-contain"
                    />
                  )}
                </div>
              )}

              {/* Opção marcada por padrão para incentivar a comunidade */}
              <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-accent-500/40 bg-accent-500/10 p-3.5">
                <input
                  type="checkbox"
                  checked={shareToCommunity}
                  onChange={(e) => setShareToCommunity(e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded border-slate-600 accent-accent-500"
                />
                <div>
                  <div className="text-xs font-semibold text-white">
                    Compartilhar na comunidade AuraWall
                  </div>
                  <div className="text-[11px] text-slate-300">
                    Ajude outros usuários descobrindo novas criações! Desmarque se quiser apenas
                    adicionar na sua biblioteca privada.
                  </div>
                </div>
              </label>
            </>
          ) : (
            /* Origem da Mídia no modo Compartilhar existente */
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-300">
                  Escolher da sua Biblioteca
                </label>
                <select
                  value={pickedFile ? '' : selectedLibraryId}
                  onChange={(e) => {
                    setPickedFile(null);
                    setSelectedLibraryId(e.target.value);
                    const found = library.find((i) => i.id === e.target.value);
                    if (found && !name.trim()) {
                      setName(found.name);
                    }
                  }}
                  className="w-full rounded-xl border border-slate-700 bg-surface-850 px-3 py-2 text-sm text-slate-100 outline-none focus:border-accent-500"
                >
                  <option value="">-- Selecionar da biblioteca --</option>
                  {library.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.name} ({item.mediaType.toUpperCase()})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-300">
                  Ou selecionar outro arquivo (MP4/WebM/GIF)
                </label>
                <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-slate-700 bg-surface-850 px-3 py-2 text-xs font-medium text-slate-300 transition hover:border-accent-500 hover:text-white">
                  <FileUp className="h-4 w-4 text-accent-400" />
                  <span className="truncate">
                    {pickedFile ? pickedFile.name : 'Escolher arquivo do computador'}
                  </span>
                  <input
                    type="file"
                    accept=".mp4,.webm,.mov,.mkv,.gif,.webp"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0] || null;
                      setPickedFile(file);
                      if (file && !name.trim()) {
                        setName(file.name.replace(/\.[^.]+$/, ''));
                      }
                    }}
                  />
                </label>
              </div>
            </div>
          )}

          {!isImportMode && previewMedia && (
            <div className="relative aspect-video max-h-52 w-full overflow-hidden rounded-xl border border-slate-800 bg-black">
              {previewMedia.isGif ? (
                <img
                  src={previewMedia.url}
                  alt="Prévia da mídia selecionada"
                  className="h-full w-full object-contain"
                />
              ) : (
                <video
                  key={previewMedia.url}
                  src={previewMedia.url}
                  autoPlay
                  loop
                  muted
                  playsInline
                  className="h-full w-full object-contain"
                />
              )}
            </div>
          )}

          {/* Nome */}
          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-300">
              Nome do Plano de Fundo{' '}
              {shouldShare ? (
                <span className="text-rose-400">* (obrigatório)</span>
              ) : (
                <span className="text-slate-500">(opcional)</span>
              )}
            </label>
            <input
              type="text"
              required={shouldShare}
              maxLength={80}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ex: Horizonte Cyberpunk em Loop"
              className="w-full rounded-xl border border-slate-700 bg-surface-850 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 outline-none focus:border-accent-500"
            />
          </div>

          {shouldShare && (
            <>
              {/* Descrição opcional */}
              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-300">
                  Descrição <span className="text-slate-500">(opcional)</span>
                </label>
                <textarea
                  rows={2}
                  maxLength={500}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Conte um pouco sobre o estilo, resolução ou inspiração..."
                  className="w-full resize-none rounded-xl border border-slate-700 bg-surface-850 px-3.5 py-2 text-sm text-white placeholder-slate-500 outline-none focus:border-accent-500"
                />
              </div>

              {/* Tags & Autor opcionais */}
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-slate-300">
                    Tags separadas por vírgula <span className="text-slate-500">(opcional)</span>
                  </label>
                  <input
                    type="text"
                    value={tagsInput}
                    onChange={(e) => setTagsInput(e.target.value)}
                    placeholder="ex: neon, natureza, minimalista"
                    className="w-full rounded-xl border border-slate-700 bg-surface-850 px-3.5 py-2 text-sm text-white placeholder-slate-500 outline-none focus:border-accent-500"
                  />
                  {parsedTags.length > 0 && (
                    <div className="mt-1.5 flex flex-wrap gap-1">
                      {parsedTags.map((tag) => (
                        <span
                          key={tag}
                          className="rounded-md bg-accent-500/15 px-2 py-0.5 text-[11px] font-medium text-accent-300"
                        >
                          #{tag}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-medium text-slate-300">
                    Seu nome / Apelido <span className="text-slate-500">(opcional)</span>
                  </label>
                  <input
                    type="text"
                    maxLength={50}
                    value={authorName}
                    onChange={(e) => setAuthorName(e.target.value)}
                    placeholder="Ex: StudioLumen"
                    className="w-full rounded-xl border border-slate-700 bg-surface-850 px-3.5 py-2 text-sm text-white placeholder-slate-500 outline-none focus:border-accent-500"
                  />
                </div>
              </div>

              {/* Predefinição sugerida */}
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-slate-300">
                    Modo recomendado
                  </label>
                  <select
                    value={playbackMode}
                    onChange={(e) => setPlaybackMode(e.target.value as PlaybackMode)}
                    className="w-full rounded-xl border border-slate-700 bg-surface-850 px-3 py-2 text-sm text-slate-100 outline-none"
                  >
                    <option value="loop">Looping contínuo</option>
                    <option value="boomerang">Boomerang</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-slate-300">
                    Ajuste recomendado na tela
                  </label>
                  <select
                    value={fitMode}
                    onChange={(e) => setFitMode(e.target.value as ScreenFitMode)}
                    className="w-full rounded-xl border border-slate-700 bg-surface-850 px-3 py-2 text-sm text-slate-100 outline-none"
                  >
                    <option value="fill">Preencher (Fill)</option>
                    <option value="fit">Ajustar (Fit)</option>
                    <option value="stretch">Esticar (Stretch)</option>
                    <option value="center">Centralizar (Center)</option>
                  </select>
                </div>
              </div>

              {/* Termos de Direitos Autorais */}
              <div className="rounded-xl border border-amber-500/30 bg-amber-950/15 p-4">
                <div className="mb-2 flex items-center gap-2 text-xs font-semibold text-amber-300">
                  <ShieldAlert className="h-4 w-4 shrink-0" />
                  <span>
                    {terms.title} (v{terms.version})
                  </span>
                </div>
                <div className="max-h-32 overflow-y-auto rounded-lg border border-slate-800 bg-surface-950/80 p-3 text-xs leading-relaxed text-slate-300 whitespace-pre-line">
                  {terms.text}
                </div>
                <label className="mt-3 flex cursor-pointer items-start gap-2.5 text-xs text-slate-200">
                  <input
                    type="checkbox"
                    checked={copyrightAccepted}
                    onChange={(e) => setCopyrightAccepted(e.target.checked)}
                    className="mt-0.5 h-4 w-4 rounded border-slate-600 bg-surface-800 text-accent-500 focus:ring-accent-500"
                  />
                  <span>
                    Li e aceito os <strong>Termos de Direitos Autorais</strong>. Declaro que sou o
                    autor deste conteúdo ou possuo autorização/licença válida para disponibilizá-lo
                    publicamente na comunidade AuraWall.
                  </span>
                </label>
              </div>
            </>
          )}

          {error && (
            <div className="rounded-xl border border-rose-500/40 bg-rose-950/40 px-4 py-2.5 text-xs text-rose-200">
              {error}
            </div>
          )}

          {successMsg && (
            <div className="flex items-center gap-2 rounded-xl border border-emerald-500/40 bg-emerald-950/40 px-4 py-2.5 text-xs text-emerald-200">
              <CheckCircle2 className="h-4 w-4" />
              <span>{successMsg}</span>
            </div>
          )}

          <div className="flex items-center justify-end gap-3 border-t border-slate-800 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-700 px-4 py-2 text-xs font-medium text-slate-300 transition hover:bg-surface-800"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={!canSubmit}
              className="rounded-xl bg-accent-600 px-5 py-2 text-xs font-semibold text-white transition hover:bg-accent-500 disabled:cursor-not-allowed disabled:opacity-45"
            >
              {submitting
                ? shouldShare
                  ? 'Compartilhando...'
                  : 'Adicionando...'
                : shouldShare
                  ? 'Compartilhar'
                  : 'Adicionar'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
