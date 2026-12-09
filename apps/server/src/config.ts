import path from 'node:path';

export const DEFAULT_DOWNLOAD_URLS = {
  windows:
    'https://github.com/DeboraAlmeidaDevelopment/aura-wall/releases/latest/download/AuraWall-Setup-1.0.0-x64.exe',
  linuxDeb:
    'https://github.com/DeboraAlmeidaDevelopment/aura-wall/releases/latest/download/aurawall_1.0.0_amd64.deb',
  linuxAppImage:
    'https://github.com/DeboraAlmeidaDevelopment/aura-wall/releases/latest/download/AuraWall-1.0.0-x86_64.AppImage',
  linuxSnap:
    'https://github.com/DeboraAlmeidaDevelopment/aura-wall/releases/latest/download/aurawall_1.0.0_amd64.snap',
  releasesPage: 'https://github.com/DeboraAlmeidaDevelopment/aura-wall/releases/latest',
} as const;

export interface ServerConfig {
  port: number;
  dataDir: string;
  maxUploadBytes: number;
  corsOrigin: string;
  publicBaseUrl: string | null;
  adminApiKey: string | null;
  trustProxy: boolean;
  adsenseClientId: string | null;
  adsenseSlotHeader: string | null;
  adsenseSlotCatalog: string | null;
  adsenseSlotDetail: string | null;
  contactEmail: string;
  proCheckoutUrl: string | null;
  windowsDownloadUrl: string;
  linuxDownloadUrl: string;
  linuxDebDownloadUrl: string;
  linuxAppImageDownloadUrl: string;
  linuxSnapDownloadUrl: string;
  releasesPageUrl: string;
}

export function loadConfig(): ServerConfig {
  const port = Number(process.env.PORT || 4000);
  const maxUploadMb = Number(process.env.MAX_UPLOAD_MB || 50);
  const dataDir = path.resolve(process.env.DATA_DIR || path.join(process.cwd(), 'data'));
  const linuxFallback = process.env.LINUX_DOWNLOAD_URL?.trim() || DEFAULT_DOWNLOAD_URLS.linuxDeb;

  return {
    port: Number.isFinite(port) && port > 0 ? port : 4000,
    dataDir,
    maxUploadBytes: Math.max(1, maxUploadMb) * 1024 * 1024,
    corsOrigin: process.env.CORS_ORIGIN || '*',
    publicBaseUrl: process.env.PUBLIC_BASE_URL?.trim() || null,
    adminApiKey: process.env.ADMIN_API_KEY?.trim() || null,
    trustProxy: process.env.TRUST_PROXY !== 'false',
    adsenseClientId: process.env.ADSENSE_CLIENT_ID?.trim() || null,
    adsenseSlotHeader: process.env.ADSENSE_SLOT_HEADER?.trim() || null,
    adsenseSlotCatalog: process.env.ADSENSE_SLOT_CATALOG?.trim() || null,
    adsenseSlotDetail: process.env.ADSENSE_SLOT_DETAIL?.trim() || null,
    contactEmail: process.env.CONTACT_EMAIL?.trim() || 'contato@aurawall.app',
    proCheckoutUrl: process.env.PRO_CHECKOUT_URL?.trim() || null,
    windowsDownloadUrl: process.env.WINDOWS_DOWNLOAD_URL?.trim() || DEFAULT_DOWNLOAD_URLS.windows,
    linuxDownloadUrl: linuxFallback,
    linuxDebDownloadUrl: process.env.LINUX_DEB_DOWNLOAD_URL?.trim() || linuxFallback,
    linuxAppImageDownloadUrl:
      process.env.LINUX_APPIMAGE_DOWNLOAD_URL?.trim() || DEFAULT_DOWNLOAD_URLS.linuxAppImage,
    linuxSnapDownloadUrl:
      process.env.LINUX_SNAP_DOWNLOAD_URL?.trim() || DEFAULT_DOWNLOAD_URLS.linuxSnap,
    releasesPageUrl: process.env.RELEASES_PAGE_URL?.trim() || DEFAULT_DOWNLOAD_URLS.releasesPage,
  };
}
