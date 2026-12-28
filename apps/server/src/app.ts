import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import cors from 'cors';
import express, { type NextFunction, type Request, type Response } from 'express';
import helmet from 'helmet';
import multer from 'multer';
import { v4 as uuidv4 } from 'uuid';
import {
  detectMediaMagicBytes,
  getCopyrightTerms,
  validateUploadMetadata,
  type MediaType,
} from '@aurawall/shared';
import { DEFAULT_DOWNLOAD_URLS } from './config.js';
import { mapWallpaperRowToDto, WallpaperRepository } from './db/database.js';
import { StorageService } from './services/storageService.js';
import {
  renderAboutPage,
  renderCatalogPage,
  renderContactPage,
  renderLandingPage,
  renderPrivacyPage,
  renderProPage,
  renderTermsPage,
  renderWallpaperDetailPage,
  type WebRenderConfig,
} from './web/pages.js';

export interface CreateAppOptions {
  dataDir: string;
  maxUploadBytes?: number;
  corsOrigin?: string;
  publicBaseUrl?: string | null;
  adminApiKey?: string | null;
  trustProxy?: boolean;
  adsenseClientId?: string | null;
  adsenseSlotHeader?: string | null;
  adsenseSlotCatalog?: string | null;
  adsenseSlotDetail?: string | null;
  contactEmail?: string;
  proCheckoutUrl?: string | null;
  windowsDownloadUrl?: string;
  linuxDownloadUrl?: string;
  linuxDebDownloadUrl?: string;
  linuxAppImageDownloadUrl?: string;
  linuxSnapDownloadUrl?: string;
  releasesPageUrl?: string;
}

interface RateBucket {
  count: number;
  resetAt: number;
}

function createMemoryRateLimiter(maxRequests: number, windowMs: number) {
  const buckets = new Map<string, RateBucket>();
  return (req: Request, res: Response, next: NextFunction) => {
    const key = req.ip || 'local';
    const now = Date.now();
    const existing = buckets.get(key);
    if (!existing || existing.resetAt <= now) {
      buckets.set(key, { count: 1, resetAt: now + windowMs });
      next();
      return;
    }
    if (existing.count >= maxRequests) {
      res.status(429).json({
        error: 'Muitas requisições em sequência. Tente novamente em alguns instantes.',
      });
      return;
    }
    existing.count += 1;
    next();
  };
}

function resolveRequestBaseUrl(req: Request, configuredBaseUrl?: string | null): string {
  if (configuredBaseUrl) {
    return configuredBaseUrl;
  }
  const protocol = req.protocol || 'http';
  const host = req.get('host') || 'localhost:4000';
  return `${protocol}://${host}`;
}

function hashIp(ip?: string): string | null {
  if (!ip) return null;
  return crypto.createHash('sha256').update(ip).digest('hex').slice(0, 24);
}

function extractClientId(req: Request): string | null {
  const raw =
    req.header('x-client-id') ??
    (typeof req.body?.clientId === 'string' ? req.body.clientId : undefined) ??
    (typeof req.query.clientId === 'string' ? req.query.clientId : undefined);
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (trimmed.length < 4 || trimmed.length > 128) return null;
  return trimmed;
}

function streamFileWithRange(
  req: Request,
  res: Response,
  filePath: string,
  mimeType: string
): void {
  if (!fs.existsSync(filePath)) {
    res.status(404).json({ error: 'Arquivo não encontrado no armazenamento.' });
    return;
  }

  const stat = fs.statSync(filePath);
  const totalSize = stat.size;
  const rangeHeader = req.headers.range;

  res.setHeader('Accept-Ranges', 'bytes');
  res.setHeader('Content-Type', mimeType);
  res.setHeader('Cache-Control', 'public, max-age=86400');
  res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');

  if (!rangeHeader) {
    res.setHeader('Content-Length', totalSize);
    fs.createReadStream(filePath).pipe(res);
    return;
  }

  const match = /^bytes=(\d*)-(\d*)$/.exec(rangeHeader.trim());
  if (!match) {
    res.status(416).setHeader('Content-Range', `bytes */${totalSize}`).end();
    return;
  }

  const start = match[1] ? Number(match[1]) : 0;
  const end = match[2] ? Math.min(Number(match[2]), totalSize - 1) : totalSize - 1;

  if (!Number.isFinite(start) || !Number.isFinite(end) || start > end || start >= totalSize) {
    res.status(416).setHeader('Content-Range', `bytes */${totalSize}`).end();
    return;
  }

  const chunkSize = end - start + 1;
  res.status(206);
  res.setHeader('Content-Range', `bytes ${start}-${end}/${totalSize}`);
  res.setHeader('Content-Length', chunkSize);
  fs.createReadStream(filePath, { start, end }).pipe(res);
}

function extractAdminToken(req: Request): string | null {
  const headerKey = req.header('x-admin-key');
  if (typeof headerKey === 'string' && headerKey.trim()) {
    return headerKey.trim();
  }
  const auth = req.header('authorization');
  if (typeof auth === 'string') {
    const match = /^Bearer\s+(.+)$/i.exec(auth.trim());
    if (match?.[1]?.trim()) {
      return match[1].trim();
    }
  }
  return null;
}

function timingSafeSecretEquals(provided: string, expected: string): boolean {
  const providedBuf = Buffer.from(provided, 'utf8');
  const expectedBuf = Buffer.from(expected, 'utf8');
  if (providedBuf.length !== expectedBuf.length) {
    return false;
  }
  return crypto.timingSafeEqual(providedBuf, expectedBuf);
}

export function createApp(options: CreateAppOptions) {
  const maxUploadBytes = options.maxUploadBytes ?? 50 * 1024 * 1024;
  const storage = new StorageService(options.dataDir);
  const repo = new WallpaperRepository(path.join(options.dataDir, 'aurawall.db'));

  const app = express();
  if (options.trustProxy !== false) {
    app.set('trust proxy', 1);
  }
  app.use(
    helmet({
      contentSecurityPolicy: false,
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    })
  );
  app.use(cors({ origin: options.corsOrigin || '*' }));
  app.use(express.json({ limit: '1mb' }));

  const currentDir = path.dirname(fileURLToPath(import.meta.url));
  const publicDirCandidates = [
    path.resolve(currentDir, '../public'),
    path.resolve(currentDir, './public'),
    path.resolve(process.cwd(), 'public'),
    path.resolve(process.cwd(), 'apps/server/public'),
  ];
  const publicDir = publicDirCandidates.find((dir) => fs.existsSync(dir));
  if (publicDir) {
    app.use(
      express.static(publicDir, {
        maxAge: '30d',
        setHeaders: (res, filePath) => {
          res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
          const normalized = filePath.replace(/\\/g, '/');
          if (normalized.includes('/brand/')) {
            res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
          } else {
            res.setHeader('Cache-Control', 'public, max-age=2592000');
          }
        },
      })
    );
  }

  const uploadMiddleware = multer({
    dest: storage.tempDir,
    limits: {
      fileSize: maxUploadBytes,
      files: 2,
    },
  });

  const uploadRateLimit = createMemoryRateLimiter(20, 15 * 60 * 1000);
  const reportRateLimit = createMemoryRateLimiter(30, 15 * 60 * 1000);
  const proActivateRateLimit = createMemoryRateLimiter(20, 15 * 60 * 1000);

  const buildWebConfig = (req: Request): WebRenderConfig => {
    const linuxFallback = options.linuxDownloadUrl?.trim() || DEFAULT_DOWNLOAD_URLS.linuxDeb;
    return {
      baseUrl: resolveRequestBaseUrl(req, options.publicBaseUrl),
      adsenseClientId: options.adsenseClientId?.trim() || null,
      adsenseSlotHeader: options.adsenseSlotHeader?.trim() || null,
      adsenseSlotCatalog: options.adsenseSlotCatalog?.trim() || null,
      adsenseSlotDetail: options.adsenseSlotDetail?.trim() || null,
      contactEmail: options.contactEmail?.trim() || 'contato@aurawall.app',
      proCheckoutUrl: options.proCheckoutUrl?.trim() || null,
      windowsDownloadUrl: options.windowsDownloadUrl?.trim() || DEFAULT_DOWNLOAD_URLS.windows,
      linuxDownloadUrl: linuxFallback,
      linuxDebDownloadUrl: options.linuxDebDownloadUrl?.trim() || linuxFallback,
      linuxAppImageDownloadUrl:
        options.linuxAppImageDownloadUrl?.trim() || DEFAULT_DOWNLOAD_URLS.linuxAppImage,
      linuxSnapDownloadUrl:
        options.linuxSnapDownloadUrl?.trim() || DEFAULT_DOWNLOAD_URLS.linuxSnap,
      releasesPageUrl: options.releasesPageUrl?.trim() || DEFAULT_DOWNLOAD_URLS.releasesPage,
    };
  };

  const parseCatalogParams = (req: Request) => {
    const q = typeof req.query.q === 'string' ? req.query.q : undefined;
    const tag = typeof req.query.tag === 'string' ? req.query.tag : undefined;
    const rawType = typeof req.query.mediaType === 'string' ? req.query.mediaType : undefined;
    const mediaType: MediaType | undefined =
      rawType === 'video' || rawType === 'gif' ? rawType : undefined;
    const rawSort = typeof req.query.sort === 'string' ? req.query.sort : 'recent';
    const sort: 'recent' | 'popular' | 'likes' =
      rawSort === 'popular' || rawSort === 'likes' || rawSort === 'recent' ? rawSort : 'recent';
    const page = Number(req.query.page || 1);
    return { q, tag, mediaType, sort, page };
  };

  const requireAdmin = (req: Request, res: Response, next: NextFunction) => {
    const configuredKey = options.adminApiKey?.trim();
    if (!configuredKey) {
      res.status(503).json({
        error: 'ADMIN_API_KEY não configurada no servidor.',
      });
      return;
    }
    const provided = extractAdminToken(req);
    if (!provided || !timingSafeSecretEquals(provided, configuredKey)) {
      res.status(401).json({ error: 'Chave administrativa ausente ou inválida.' });
      return;
    }
    next();
  };

  app.get('/', (req, res) => {
    const accept = (req.header('accept') || '').toLowerCase();
    if (accept.includes('application/json') && !accept.includes('text/html')) {
      res.json({
        ok: true,
        service: 'aurawall-community-api',
        health: '/api/health',
      });
      return;
    }

    const webConfig = buildWebConfig(req);
    const filters = parseCatalogParams(req);
    const catalog = repo.listWallpapers(
      { ...filters, page: 1, limit: 12 },
      webConfig.baseUrl
    );
    const popularTags = repo.getPopularTags(12);
    res
      .type('html')
      .send(
        renderLandingPage({
          config: webConfig,
          catalog,
          popularTags,
          filters: {
            q: filters.q,
            tag: filters.tag,
            mediaType: filters.mediaType ?? 'all',
            sort: filters.sort,
          },
        })
      );
  });

  app.get('/galeria', (req, res) => {
    const webConfig = buildWebConfig(req);
    const filters = parseCatalogParams(req);
    const catalog = repo.listWallpapers(
      { ...filters, limit: 24 },
      webConfig.baseUrl
    );
    const popularTags = repo.getPopularTags(16);
    res
      .type('html')
      .send(
        renderCatalogPage({
          config: webConfig,
          catalog,
          popularTags,
          filters: {
            q: filters.q,
            tag: filters.tag,
            mediaType: filters.mediaType ?? 'all',
            sort: filters.sort,
          },
        })
      );
  });

  app.get('/wallpaper/:id', (req, res) => {
    const webConfig = buildWebConfig(req);
    const row = repo.findById(String(req.params.id));
    if (!row) {
      res
        .status(404)
        .type('html')
        .send(renderWallpaperDetailPage({ config: webConfig, item: null }));
      return;
    }
    res
      .type('html')
      .send(
        renderWallpaperDetailPage({
          config: webConfig,
          item: mapWallpaperRowToDto(row, webConfig.baseUrl),
        })
      );
  });

  app.get('/pro', (req, res) => {
    res.type('html').send(renderProPage(buildWebConfig(req)));
  });

  app.get('/privacidade', (req, res) => {
    res.type('html').send(renderPrivacyPage(buildWebConfig(req)));
  });

  app.get('/termos', (req, res) => {
    res.type('html').send(renderTermsPage(buildWebConfig(req), getCopyrightTerms()));
  });

  app.get('/sobre', (req, res) => {
    res.type('html').send(renderAboutPage(buildWebConfig(req)));
  });

  app.get('/contato', (req, res) => {
    res.type('html').send(renderContactPage(buildWebConfig(req)));
  });

  app.get('/robots.txt', (req, res) => {
    const baseUrl = resolveRequestBaseUrl(req, options.publicBaseUrl).replace(/\/+$/, '');
    res
      .type('text/plain')
      .send(`User-agent: *\nAllow: /\nSitemap: ${baseUrl}/sitemap.xml\n`);
  });

  app.get('/sitemap.xml', (req, res) => {
    const baseUrl = resolveRequestBaseUrl(req, options.publicBaseUrl).replace(/\/+$/, '');
    const escapeXml = (val: string) =>
      val
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&apos;');

    const staticPaths = ['/', '/galeria', '/pro', '/sobre', '/contato', '/privacidade', '/termos'];
    const urls: Array<{ loc: string; lastmod?: string }> = staticPaths.map((p) => ({
      loc: `${baseUrl}${p}`,
    }));

    const maxDynamic = 500;
    let collected = 0;
    for (let page = 1; collected < maxDynamic && page <= 12; page += 1) {
      const batch = repo.listWallpapers({ sort: 'recent', page, limit: 48 }, baseUrl);
      if (batch.items.length === 0) break;
      for (const item of batch.items) {
        if (collected >= maxDynamic) break;
        urls.push({
          loc: `${baseUrl}/wallpaper/${encodeURIComponent(item.id)}`,
          lastmod: item.createdAt ? item.createdAt.slice(0, 10) : undefined,
        });
        collected += 1;
      }
      if (page >= batch.totalPages) break;
    }

    const xml = [
      '<?xml version="1.0" encoding="UTF-8"?>',
      '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
      ...urls.map((entry) =>
        entry.lastmod
          ? `  <url><loc>${escapeXml(entry.loc)}</loc><lastmod>${escapeXml(entry.lastmod)}</lastmod></url>`
          : `  <url><loc>${escapeXml(entry.loc)}</loc></url>`
      ),
      '</urlset>',
    ].join('\n');

    res.type('application/xml').send(`${xml}\n`);
  });

  app.get('/ads.txt', (_req, res) => {
    const rawId = options.adsenseClientId?.trim() || '';
    const match = /(pub-\d+)/i.exec(rawId);
    if (match?.[1]) {
      res.type('text/plain').send(`google.com, ${match[1].toLowerCase()}, DIRECT, f08c47fec0942fa0\n`);
      return;
    }
    res
      .type('text/plain')
      .send('# Defina ADSENSE_CLIENT_ID=ca-pub-XXXXXXXXXXXXXXXX nas variáveis de ambiente.\n');
  });

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      service: 'aurawall-community-api',
      timestamp: new Date().toISOString(),
    });
  });

  app.get('/api/terms/copyright', (_req, res) => {
    res.json(getCopyrightTerms());
  });

  app.get('/api/ads/placements', (req, res) => {
    const slot = typeof req.query.slot === 'string' ? req.query.slot : undefined;
    const baseUrl = resolveRequestBaseUrl(req, options.publicBaseUrl).replace(/\/+$/, '');
    const items = repo.getActiveAds(slot).map((item) => {
      if (item.targetUrl.startsWith('/')) {
        return { ...item, targetUrl: `${baseUrl}${item.targetUrl}` };
      }
      if (item.id === 'ad-studio-footer-1' && item.targetUrl === 'https://apps.microsoft.com/') {
        return { ...item, targetUrl: `${baseUrl}/galeria` };
      }
      if (
        item.id === 'ad-community-inline-1' &&
        item.targetUrl === 'https://learn.microsoft.com/windows/apps/'
      ) {
        return { ...item, targetUrl: `${baseUrl}/pro` };
      }
      return item;
    });
    res.json({ items });
  });

  app.get('/api/wallpapers/tags/popular', (req, res) => {
    const limit = Number(req.query.limit || 16);
    res.json({ tags: repo.getPopularTags(Number.isFinite(limit) ? limit : 16) });
  });

  app.get('/api/wallpapers', (req, res) => {
    const q = typeof req.query.q === 'string' ? req.query.q : undefined;
    const tag = typeof req.query.tag === 'string' ? req.query.tag : undefined;
    const rawType = typeof req.query.mediaType === 'string' ? req.query.mediaType : undefined;
    const mediaType: MediaType | undefined =
      rawType === 'video' || rawType === 'gif' ? rawType : undefined;
    const rawSort = typeof req.query.sort === 'string' ? req.query.sort : 'recent';
    const sort =
      rawSort === 'popular' || rawSort === 'likes' || rawSort === 'recent' ? rawSort : 'recent';
    const page = Number(req.query.page || 1);
    const limit = Number(req.query.limit || 20);

    const baseUrl = resolveRequestBaseUrl(req, options.publicBaseUrl);
    const clientId = extractClientId(req);
    res.json(repo.listWallpapers({ q, tag, mediaType, sort, page, limit }, baseUrl, clientId));
  });

  app.get('/api/wallpapers/:id', (req, res) => {
    const row = repo.findById(req.params.id);
    if (!row) {
      res.status(404).json({ error: 'Plano de fundo não encontrado.' });
      return;
    }
    const baseUrl = resolveRequestBaseUrl(req, options.publicBaseUrl);
    const clientId = extractClientId(req);
    const likedByMe = clientId ? repo.hasClientLiked(row.id, clientId) : false;
    res.json(mapWallpaperRowToDto(row, baseUrl, likedByMe));
  });

  app.post(
    '/api/wallpapers',
    uploadRateLimit,
    uploadMiddleware.fields([
      { name: 'file', maxCount: 1 },
      { name: 'thumbnail', maxCount: 1 },
    ]),
    async (req: Request, res: Response) => {
      const files = req.files as Record<string, Express.Multer.File[]> | undefined;
      const mediaFile = files?.file?.[0];
      const thumbFile = files?.thumbnail?.[0];

      const cleanupTemp = async () => {
        await storage.safeUnlink(mediaFile?.path);
        await storage.safeUnlink(thumbFile?.path);
      };

      try {
        if (!mediaFile) {
          await cleanupTemp();
          res.status(400).json({ error: 'Selecione um arquivo de vídeo ou GIF para enviar.' });
          return;
        }

        const validation = validateUploadMetadata((req.body ?? {}) as Record<string, unknown>);
        if (!validation.ok) {
          await cleanupTemp();
          res.status(400).json({ error: validation.error, field: validation.field });
          return;
        }

        const header = await storage.readFileHeader(mediaFile.path, 64);
        const detected = detectMediaMagicBytes(header);
        if (!detected) {
          await cleanupTemp();
          res.status(400).json({
            error:
              'Formato de arquivo não suportado ou corrompido. Envie apenas MP4, WebM, MOV, MKV, GIF ou WebP válido.',
          });
          return;
        }

        const id = uuidv4();
        const mediaFileName = `${id}${detected.extension}`;
        await storage.promoteTempFile(mediaFile.path, storage.mediaDir, mediaFileName);

        let thumbnailName: string | null = null;
        if (thumbFile) {
          const thumbExt = thumbFile.mimetype === 'image/png' ? '.png' : '.jpg';
          thumbnailName = `${id}${thumbExt}`;
          await storage.promoteTempFile(thumbFile.path, storage.thumbsDir, thumbnailName);
        }

        const created = repo.insertWallpaper({
          id,
          name: validation.value.name,
          description: validation.value.description,
          tags: validation.value.tags,
          mediaType: detected.mediaType,
          mimeType: detected.mimeType,
          fileName: mediaFileName,
          fileSize: mediaFile.size,
          thumbnailName,
          width: validation.value.width,
          height: validation.value.height,
          durationSec: validation.value.durationSec,
          recommendedPlaybackMode: validation.value.recommendedPlaybackMode,
          recommendedFitMode: validation.value.recommendedFitMode,
          authorName: validation.value.authorName,
          copyrightTermsVersion: validation.value.copyrightTermsVersion,
          copyrightAcceptedAt: new Date().toISOString(),
          uploaderIpHash: hashIp(req.ip),
          createdAt: new Date().toISOString(),
        });

        const baseUrl = resolveRequestBaseUrl(req, options.publicBaseUrl);
        res.status(201).json(mapWallpaperRowToDto(created, baseUrl));
      } catch (err) {
        await cleanupTemp();
        console.error('[AuraWall Server] Erro no upload:', err);
        res.status(500).json({ error: 'Erro interno ao processar publicação do plano de fundo.' });
      }
    }
  );

  app.get('/api/wallpapers/:id/media', (req, res) => {
    const row = repo.findById(req.params.id);
    if (!row) {
      res.status(404).json({ error: 'Plano de fundo não encontrado.' });
      return;
    }
    const filePath = storage.getMediaPath(row.file_name);
    streamFileWithRange(req, res, filePath, row.mime_type);
  });

  app.get('/api/wallpapers/:id/thumbnail', (req, res) => {
    const row = repo.findById(req.params.id);
    if (!row || !row.thumbnail_name) {
      res.status(404).json({ error: 'Miniatura não disponível.' });
      return;
    }
    const filePath = storage.getThumbnailPath(row.thumbnail_name);
    const mimeType = row.thumbnail_name.endsWith('.png') ? 'image/png' : 'image/jpeg';
    streamFileWithRange(req, res, filePath, mimeType);
  });

  app.post('/api/wallpapers/:id/download', (req, res) => {
    const updated = repo.incrementDownloads(req.params.id);
    if (!updated) {
      res.status(404).json({ error: 'Plano de fundo não encontrado.' });
      return;
    }
    const baseUrl = resolveRequestBaseUrl(req, options.publicBaseUrl);
    res.json(mapWallpaperRowToDto(updated, baseUrl));
  });

  app.post('/api/wallpapers/:id/like', (req, res) => {
    const clientId =
      extractClientId(req) ?? (hashIp(req.ip) ? `ip:${hashIp(req.ip)}` : 'anonymous');
    const result = repo.toggleLike(String(req.params.id), clientId);
    if (!result) {
      res.status(404).json({ error: 'Plano de fundo não encontrado.' });
      return;
    }
    const baseUrl = resolveRequestBaseUrl(req, options.publicBaseUrl);
    res.json(mapWallpaperRowToDto(result.row, baseUrl, result.likedByMe));
  });

  app.post('/api/wallpapers/:id/report', reportRateLimit, (req, res) => {
    const reason = typeof req.body?.reason === 'string' ? req.body.reason.trim() : '';
    const details =
      typeof req.body?.details === 'string' && req.body.details.trim()
        ? req.body.details.trim().slice(0, 1000)
        : null;
    const reporterContact =
      typeof req.body?.reporterContact === 'string' && req.body.reporterContact.trim()
        ? req.body.reporterContact.trim().slice(0, 120)
        : null;

    if (reason.length < 3) {
      res.status(400).json({ error: 'Informe o motivo da denúncia.' });
      return;
    }

    const result = repo.addCopyrightReport({
      id: uuidv4(),
      wallpaperId: String(req.params.id),
      reason: reason.slice(0, 120),
      details,
      reporterContact,
      createdAt: new Date().toISOString(),
    });

    if (!result) {
      res.status(404).json({ error: 'Plano de fundo não encontrado.' });
      return;
    }

    res.status(201).json({
      ok: true,
      message: 'Denúncia registrada. Nossa equipe analisará a conformidade com direitos autorais.',
      ...result,
    });
  });

  app.post('/api/pro/activate', proActivateRateLimit, (req, res) => {
    const rawKey = typeof req.body?.licenseKey === 'string' ? req.body.licenseKey.trim() : '';
    if (rawKey.length < 6 || rawKey.length > 64) {
      res.status(400).json({
        valid: false,
        error: 'Informe uma chave de licença válida.',
      });
      return;
    }

    const clientId = extractClientId(req);
    const result = repo.activateProLicense(rawKey, clientId);
    if (!result.ok) {
      res.status(result.code).json({
        valid: false,
        error: result.error,
      });
      return;
    }

    res.json({
      valid: true,
      plan: result.plan,
      activatedAt: result.activatedAt,
    });
  });

  app.get('/api/admin/reports', requireAdmin, (req, res) => {
    const limit = Number(req.query.limit || 100);
    res.json({
      items: repo.listCopyrightReports(Number.isFinite(limit) ? limit : 100),
    });
  });

  app.delete('/api/admin/wallpapers/:id', requireAdmin, async (req, res) => {
    const id = String(req.params.id);
    const removed = repo.deleteWallpaper(id);
    if (!removed) {
      res.status(404).json({ error: 'Plano de fundo não encontrado.' });
      return;
    }

    await storage.safeUnlink(storage.getMediaPath(removed.fileName));
    if (removed.thumbnailName) {
      await storage.safeUnlink(storage.getThumbnailPath(removed.thumbnailName));
    }

    res.json({ ok: true, id });
  });

  app.get('/api/admin/pro/licenses', requireAdmin, (req, res) => {
    const limit = Number(req.query.limit || 100);
    res.json({
      items: repo.listProLicenses(Number.isFinite(limit) ? limit : 100),
    });
  });

  app.post('/api/admin/pro/licenses', requireAdmin, (req, res) => {
    const requestedKey =
      typeof req.body?.licenseKey === 'string' && req.body.licenseKey.trim()
        ? req.body.licenseKey.trim().toUpperCase()
        : `AURA-${crypto.randomBytes(2).toString('hex').toUpperCase()}-${crypto
            .randomBytes(2)
            .toString('hex')
            .toUpperCase()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;

    const buyerEmail = typeof req.body?.buyerEmail === 'string' ? req.body.buyerEmail : null;
    const plan = typeof req.body?.plan === 'string' ? req.body.plan : 'pro-lifetime';

    try {
      const created = repo.createProLicense({
        licenseKey: requestedKey,
        buyerEmail,
        plan,
      });
      res.status(201).json(created);
    } catch {
      res.status(409).json({ error: 'Já existe uma licença cadastrada com essa chave.' });
    }
  });

  app.delete('/api/admin/pro/licenses/:key', requireAdmin, (req, res) => {
    const key = String(req.params.key);
    const revoked = repo.revokeProLicense(key);
    if (!revoked) {
      res.status(404).json({ error: 'Licença não encontrada.' });
      return;
    }
    res.json({ ok: true, licenseKey: key.trim().toUpperCase(), status: 'revoked' });
  });

  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (err instanceof multer.MulterError) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        res.status(413).json({
          error: `Arquivo excede o limite máximo permitido (${Math.round(maxUploadBytes / (1024 * 1024))} MB).`,
        });
        return;
      }
      res.status(400).json({ error: `Erro no envio do arquivo: ${err.message}` });
      return;
    }
    console.error('[AuraWall Server] Erro não tratado:', err);
    res.status(500).json({ error: 'Erro interno do servidor.' });
  });

  return { app, repo, storage };
}
