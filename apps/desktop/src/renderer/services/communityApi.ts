import type {
  AdPlacementDto,
  CommunityListResponse,
  CommunityWallpaperDto,
  CopyrightTermsDto,
  MediaType,
  PlaybackMode,
  PopularTagDto,
  ProLicenseActivationResponse,
  ScreenFitMode,
} from '@aurawall/shared';
import { getCopyrightTerms } from '@aurawall/shared';

function normalizeBaseUrl(baseUrl: string): string {
  return baseUrl.replace(/\/+$/, '');
}

export async function fetchCopyrightTerms(apiBaseUrl: string): Promise<CopyrightTermsDto> {
  try {
    const res = await fetch(`${normalizeBaseUrl(apiBaseUrl)}/api/terms/copyright`);
    if (res.ok) {
      return (await res.json()) as CopyrightTermsDto;
    }
  } catch {
    // Fallback local idêntico caso servidor esteja offline durante leitura prévia
  }
  return getCopyrightTerms();
}

export async function listCommunityWallpapers(
  apiBaseUrl: string,
  params: {
    q?: string;
    tag?: string;
    mediaType?: MediaType | 'all';
    sort?: 'recent' | 'popular' | 'likes';
    page?: number;
    limit?: number;
  },
  clientId?: string
): Promise<CommunityListResponse> {
  const url = new URL(`${normalizeBaseUrl(apiBaseUrl)}/api/wallpapers`);
  if (params.q?.trim()) url.searchParams.set('q', params.q.trim());
  if (params.tag?.trim()) url.searchParams.set('tag', params.tag.trim());
  if (params.mediaType && params.mediaType !== 'all') {
    url.searchParams.set('mediaType', params.mediaType);
  }
  if (params.sort) url.searchParams.set('sort', params.sort);
  if (params.page) url.searchParams.set('page', String(params.page));
  if (params.limit) url.searchParams.set('limit', String(params.limit));

  const res = await fetch(url.toString(), {
    headers: clientId ? { 'x-client-id': clientId } : undefined,
  });
  if (!res.ok) {
    throw new Error(`Erro ao carregar comunidade (HTTP ${res.status}).`);
  }
  return (await res.json()) as CommunityListResponse;
}

export async function fetchPopularTags(apiBaseUrl: string): Promise<PopularTagDto[]> {
  try {
    const res = await fetch(`${normalizeBaseUrl(apiBaseUrl)}/api/wallpapers/tags/popular`);
    if (!res.ok) return [];
    const data = (await res.json()) as { tags: PopularTagDto[] };
    return data.tags;
  } catch {
    return [];
  }
}

export async function uploadCommunityWallpaper(
  apiBaseUrl: string,
  payload: {
    fileBlob: Blob;
    fileName: string;
    thumbnailBlob?: Blob | null;
    name: string;
    description?: string;
    tags?: string[];
    authorName?: string;
    recommendedPlaybackMode: PlaybackMode;
    recommendedFitMode: ScreenFitMode;
    width?: number;
    height?: number;
    durationSec?: number;
    copyrightAccepted: boolean;
    copyrightTermsVersion: string;
  }
): Promise<CommunityWallpaperDto> {
  const form = new FormData();
  form.append('file', payload.fileBlob, payload.fileName);
  if (payload.thumbnailBlob) {
    form.append('thumbnail', payload.thumbnailBlob, 'thumb.jpg');
  }
  form.append('name', payload.name);
  if (payload.description?.trim()) {
    form.append('description', payload.description.trim());
  }
  if (payload.tags && payload.tags.length > 0) {
    form.append('tags', JSON.stringify(payload.tags));
  }
  if (payload.authorName?.trim()) {
    form.append('authorName', payload.authorName.trim());
  }
  form.append('recommendedPlaybackMode', payload.recommendedPlaybackMode);
  form.append('recommendedFitMode', payload.recommendedFitMode);
  if (payload.width) form.append('width', String(payload.width));
  if (payload.height) form.append('height', String(payload.height));
  if (payload.durationSec) form.append('durationSec', String(payload.durationSec));
  form.append('copyrightAccepted', String(payload.copyrightAccepted));
  form.append('copyrightTermsVersion', payload.copyrightTermsVersion);

  const res = await fetch(`${normalizeBaseUrl(apiBaseUrl)}/api/wallpapers`, {
    method: 'POST',
    body: form,
  });

  const data = (await res.json()) as CommunityWallpaperDto & { error?: string };
  if (!res.ok) {
    throw new Error(data.error || `Falha no envio (HTTP ${res.status}).`);
  }
  return data;
}

export async function likeCommunityWallpaper(
  apiBaseUrl: string,
  id: string,
  clientId?: string
): Promise<CommunityWallpaperDto> {
  const res = await fetch(`${normalizeBaseUrl(apiBaseUrl)}/api/wallpapers/${id}/like`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(clientId ? { 'x-client-id': clientId } : {}),
    },
    body: JSON.stringify(clientId ? { clientId } : {}),
  });
  if (!res.ok) {
    throw new Error('Não foi possível atualizar a curtida deste plano de fundo.');
  }
  return (await res.json()) as CommunityWallpaperDto;
}

export async function reportCommunityWallpaper(
  apiBaseUrl: string,
  id: string,
  reason: string,
  details?: string,
  reporterContact?: string
): Promise<void> {
  const res = await fetch(`${normalizeBaseUrl(apiBaseUrl)}/api/wallpapers/${id}/report`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ reason, details, reporterContact }),
  });
  if (!res.ok) {
    const data = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(data.error || 'Falha ao enviar denúncia.');
  }
}

export async function fetchAdPlacements(
  apiBaseUrl: string,
  slot: AdPlacementDto['slot']
): Promise<AdPlacementDto[]> {
  try {
    const res = await fetch(
      `${normalizeBaseUrl(apiBaseUrl)}/api/ads/placements?slot=${encodeURIComponent(slot)}`
    );
    if (!res.ok) return [];
    const data = (await res.json()) as { items: AdPlacementDto[] };
    return data.items;
  } catch {
    return [];
  }
}

export async function activateProLicense(
  apiBaseUrl: string,
  licenseKey: string,
  clientId?: string
): Promise<ProLicenseActivationResponse> {
  const res = await fetch(`${normalizeBaseUrl(apiBaseUrl)}/api/pro/activate`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(clientId ? { 'x-client-id': clientId } : {}),
    },
    body: JSON.stringify({ licenseKey, clientId }),
  });
  const data = (await res.json().catch(() => ({}))) as ProLicenseActivationResponse;
  if (!res.ok || !data.valid) {
    throw new Error(data.error || `Não foi possível ativar a licença (HTTP ${res.status}).`);
  }
  return data;
}
