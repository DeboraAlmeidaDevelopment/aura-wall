import type { AdPlacementDto } from '@aurawall/shared';
import { fetchAdPlacements } from './communityApi.js';

const HOUSE_FALLBACK_ADS: Record<AdPlacementDto['slot'], AdPlacementDto> = {
  'studio-footer': {
    id: 'house-footer-1',
    slot: 'studio-footer',
    title: 'Compartilhe suas criações com a Comunidade AuraWall',
    description:
      'Publique vídeos e GIFs originais para milhares de desktops Windows com proteção de direitos autorais.',
    ctaLabel: 'Explorar Galeria',
    targetUrl: 'aurawall://community',
    badge: 'Patrocinado',
  },
  'community-inline': {
    id: 'house-inline-1',
    slot: 'community-inline',
    title: 'Anuncie ou remova propagandas com AuraWall Pro',
    description:
      'Espaço compatível com provedores de anúncios da Microsoft Store e campanhas patrocinadas.',
    ctaLabel: 'Configurar',
    targetUrl: 'aurawall://settings',
    badge: 'Anúncio',
  },
};

export async function getActiveAdForSlot(
  apiBaseUrl: string,
  slot: AdPlacementDto['slot']
): Promise<AdPlacementDto> {
  const remote = await fetchAdPlacements(apiBaseUrl, slot);
  if (remote.length > 0) {
    return remote[0];
  }
  const normalizedBase = apiBaseUrl.trim().replace(/\/+$/, '');
  if (normalizedBase && /^https?:\/\//i.test(normalizedBase)) {
    if (slot === 'studio-footer') {
      return {
        ...HOUSE_FALLBACK_ADS[slot],
        targetUrl: `${normalizedBase}/galeria`,
      };
    }
    return {
      ...HOUSE_FALLBACK_ADS[slot],
      targetUrl: `${normalizedBase}/pro`,
    };
  }
  return HOUSE_FALLBACK_ADS[slot];
}
