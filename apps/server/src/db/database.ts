import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import type {
  AdPlacementDto,
  CommunityListResponse,
  CommunityWallpaperDto,
  MediaType,
  PlaybackMode,
  PopularTagDto,
  ScreenFitMode,
} from '@aurawall/shared';

export interface CreateWallpaperRecordInput {
  id: string;
  name: string;
  description: string | null;
  tags: string[];
  mediaType: MediaType;
  mimeType: string;
  fileName: string;
  fileSize: number;
  thumbnailName: string | null;
  width: number | null;
  height: number | null;
  durationSec: number | null;
  recommendedPlaybackMode: PlaybackMode;
  recommendedFitMode: ScreenFitMode;
  authorName: string | null;
  copyrightTermsVersion: string;
  copyrightAcceptedAt: string;
  uploaderIpHash: string | null;
  createdAt: string;
}

export interface WallpaperRow {
  id: string;
  name: string;
  description: string | null;
  tags_json: string;
  media_type: MediaType;
  mime_type: string;
  file_name: string;
  file_size: number;
  thumbnail_name: string | null;
  width: number | null;
  height: number | null;
  duration_sec: number | null;
  recommended_playback_mode: PlaybackMode;
  recommended_fit_mode: ScreenFitMode;
  author_name: string | null;
  downloads_count: number;
  likes_count: number;
  copyright_accepted: number;
  copyright_terms_version: string;
  copyright_accepted_at: string;
  uploader_ip_hash: string | null;
  status: string;
  created_at: string;
}

export interface CopyrightReportRow {
  id: string;
  wallpaper_id: string;
  wallpaper_name: string | null;
  wallpaper_status: string | null;
  reason: string;
  details: string | null;
  reporter_contact: string | null;
  created_at: string;
}

export interface ProLicenseRow {
  license_key: string;
  buyer_email: string | null;
  plan: string;
  status: string;
  activated_client_id: string | null;
  created_at: string;
  activated_at: string | null;
}

export interface ListWallpapersQuery {
  q?: string;
  tag?: string;
  mediaType?: MediaType;
  sort?: 'recent' | 'popular' | 'likes';
  page?: number;
  limit?: number;
}

export class WallpaperRepository {
  private readonly db: DatabaseSync;

  constructor(dbPath: string) {
    fs.mkdirSync(path.dirname(dbPath), { recursive: true });
    this.db = new DatabaseSync(dbPath);
    this.initSchema();
  }

  private initSchema(): void {
    this.db.exec(`
      PRAGMA journal_mode = WAL;
      PRAGMA foreign_keys = ON;

      CREATE TABLE IF NOT EXISTS wallpapers (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        description TEXT,
        tags_json TEXT NOT NULL DEFAULT '[]',
        media_type TEXT NOT NULL CHECK(media_type IN ('video', 'gif')),
        mime_type TEXT NOT NULL,
        file_name TEXT NOT NULL,
        file_size INTEGER NOT NULL,
        thumbnail_name TEXT,
        width INTEGER,
        height INTEGER,
        duration_sec REAL,
        recommended_playback_mode TEXT NOT NULL DEFAULT 'loop',
        recommended_fit_mode TEXT NOT NULL DEFAULT 'fill',
        author_name TEXT,
        downloads_count INTEGER NOT NULL DEFAULT 0,
        likes_count INTEGER NOT NULL DEFAULT 0,
        copyright_accepted INTEGER NOT NULL CHECK(copyright_accepted = 1),
        copyright_terms_version TEXT NOT NULL,
        copyright_accepted_at TEXT NOT NULL,
        uploader_ip_hash TEXT,
        status TEXT NOT NULL DEFAULT 'published',
        created_at TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_wallpapers_status_created
        ON wallpapers (status, created_at DESC);

      CREATE INDEX IF NOT EXISTS idx_wallpapers_media_type
        ON wallpapers (media_type);

      CREATE TABLE IF NOT EXISTS wallpaper_tags (
        wallpaper_id TEXT NOT NULL,
        tag TEXT NOT NULL,
        PRIMARY KEY (wallpaper_id, tag),
        FOREIGN KEY (wallpaper_id) REFERENCES wallpapers(id) ON DELETE CASCADE
      );

      CREATE INDEX IF NOT EXISTS idx_wallpaper_tags_tag
        ON wallpaper_tags (tag);

      CREATE TABLE IF NOT EXISTS copyright_reports (
        id TEXT PRIMARY KEY,
        wallpaper_id TEXT NOT NULL,
        reason TEXT NOT NULL,
        details TEXT,
        reporter_contact TEXT,
        created_at TEXT NOT NULL,
        FOREIGN KEY (wallpaper_id) REFERENCES wallpapers(id) ON DELETE CASCADE
      );

      CREATE TABLE IF NOT EXISTS wallpaper_likes (
        wallpaper_id TEXT NOT NULL,
        client_id TEXT NOT NULL,
        created_at TEXT NOT NULL,
        PRIMARY KEY (wallpaper_id, client_id),
        FOREIGN KEY (wallpaper_id) REFERENCES wallpapers(id) ON DELETE CASCADE
      );

      CREATE INDEX IF NOT EXISTS idx_wallpaper_likes_client
        ON wallpaper_likes (client_id);

      CREATE TABLE IF NOT EXISTS ad_placements (
        id TEXT PRIMARY KEY,
        slot TEXT NOT NULL,
        title TEXT NOT NULL,
        description TEXT NOT NULL,
        cta_label TEXT NOT NULL,
        target_url TEXT NOT NULL,
        badge TEXT NOT NULL DEFAULT 'Anúncio',
        active INTEGER NOT NULL DEFAULT 1
      );

      CREATE TABLE IF NOT EXISTS pro_licenses (
        license_key TEXT PRIMARY KEY,
        buyer_email TEXT,
        plan TEXT NOT NULL DEFAULT 'pro-lifetime',
        status TEXT NOT NULL DEFAULT 'active',
        activated_client_id TEXT,
        created_at TEXT NOT NULL,
        activated_at TEXT
      );
    `);

    const countRow = this.db
      .prepare('SELECT COUNT(*) AS count FROM ad_placements')
      .get() as { count: number };

    if (countRow.count === 0) {
      const insertAd = this.db.prepare(`
        INSERT INTO ad_placements (id, slot, title, description, cta_label, target_url, badge, active)
        VALUES (?, ?, ?, ?, ?, ?, ?, 1)
      `);
      insertAd.run(
        'ad-studio-footer-1',
        'studio-footer',
        'Explore o Catálogo Web do AuraWall',
        'Pesquise papéis de parede animados no navegador ou ative o AuraWall Pro sem anúncios.',
        'Abrir Catálogo',
        '/galeria',
        'Patrocinado'
      );
      insertAd.run(
        'ad-community-inline-1',
        'community-inline',
        'AuraWall Pro — Experiência sem anúncios',
        'Remova os banners do Estúdio em todos os seus recursos com uma chave vitalícia.',
        'Conhecer Pro',
        '/pro',
        'AuraWall Pro'
      );
    }
  }

  insertWallpaper(input: CreateWallpaperRecordInput): WallpaperRow {
    this.db.exec('BEGIN');
    try {
      const stmt = this.db.prepare(`
        INSERT INTO wallpapers (
          id, name, description, tags_json, media_type, mime_type,
          file_name, file_size, thumbnail_name, width, height, duration_sec,
          recommended_playback_mode, recommended_fit_mode, author_name,
          downloads_count, likes_count, copyright_accepted,
          copyright_terms_version, copyright_accepted_at, uploader_ip_hash,
          status, created_at
        ) VALUES (
          ?, ?, ?, ?, ?, ?,
          ?, ?, ?, ?, ?, ?,
          ?, ?, ?,
          0, 0, 1,
          ?, ?, ?,
          'published', ?
        )
      `);

      stmt.run(
        input.id,
        input.name,
        input.description,
        JSON.stringify(input.tags),
        input.mediaType,
        input.mimeType,
        input.fileName,
        input.fileSize,
        input.thumbnailName,
        input.width,
        input.height,
        input.durationSec,
        input.recommendedPlaybackMode,
        input.recommendedFitMode,
        input.authorName,
        input.copyrightTermsVersion,
        input.copyrightAcceptedAt,
        input.uploaderIpHash,
        input.createdAt
      );

      if (input.tags.length > 0) {
        const tagStmt = this.db.prepare(
          'INSERT OR IGNORE INTO wallpaper_tags (wallpaper_id, tag) VALUES (?, ?)'
        );
        for (const tag of input.tags) {
          tagStmt.run(input.id, tag);
        }
      }

      this.db.exec('COMMIT');
    } catch (err) {
      this.db.exec('ROLLBACK');
      throw err;
    }

    const created = this.findById(input.id);
    if (!created) {
      throw new Error('Falha ao recuperar wallpaper recém-criado.');
    }
    return created;
  }

  findById(id: string): WallpaperRow | null {
    const row = this.db
      .prepare(`SELECT * FROM wallpapers WHERE id = ? AND status = 'published'`)
      .get(id) as WallpaperRow | undefined;
    return row ?? null;
  }

  listWallpapers(
    query: ListWallpapersQuery,
    baseUrl: string,
    clientId?: string | null
  ): CommunityListResponse {
    const page = Math.max(1, Math.floor(query.page || 1));
    const limit = Math.min(48, Math.max(1, Math.floor(query.limit || 20)));
    const offset = (page - 1) * limit;

    const conditions: string[] = [`w.status = 'published'`];
    const params: (string | number)[] = [];

    if (query.mediaType === 'video' || query.mediaType === 'gif') {
      conditions.push(`w.media_type = ?`);
      params.push(query.mediaType);
    }

    if (query.tag && query.tag.trim()) {
      conditions.push(
        `EXISTS (SELECT 1 FROM wallpaper_tags wt WHERE wt.wallpaper_id = w.id AND wt.tag = ?)`
      );
      params.push(query.tag.trim().toLowerCase());
    }

    if (query.q && query.q.trim()) {
      const like = `%${query.q.trim().toLowerCase()}%`;
      conditions.push(
        `(LOWER(w.name) LIKE ? OR LOWER(COALESCE(w.description, '')) LIKE ? OR LOWER(w.tags_json) LIKE ? OR LOWER(COALESCE(w.author_name, '')) LIKE ?)`
      );
      params.push(like, like, like, like);
    }

    const whereClause = `WHERE ${conditions.join(' AND ')}`;

    let orderClause = 'ORDER BY w.created_at DESC';
    if (query.sort === 'popular') {
      orderClause = 'ORDER BY w.downloads_count DESC, w.created_at DESC';
    } else if (query.sort === 'likes') {
      orderClause = 'ORDER BY w.likes_count DESC, w.created_at DESC';
    }

    const totalRow = this.db
      .prepare(`SELECT COUNT(*) AS count FROM wallpapers w ${whereClause}`)
      .get(...params) as { count: number };

    const rows = this.db
      .prepare(
        `SELECT w.* FROM wallpapers w ${whereClause} ${orderClause} LIMIT ? OFFSET ?`
      )
      .all(...params, limit, offset) as unknown as WallpaperRow[];

    const total = Number(totalRow.count || 0);
    const likedIds =
      clientId && rows.length > 0
        ? this.getLikedWallpaperIds(
            clientId,
            rows.map((r) => r.id)
          )
        : new Set<string>();

    return {
      items: rows.map((row) => mapWallpaperRowToDto(row, baseUrl, likedIds.has(row.id))),
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    };
  }

  getPopularTags(limit = 16): PopularTagDto[] {
    const safeLimit = Math.min(30, Math.max(1, limit));
    const rows = this.db
      .prepare(
        `
        SELECT wt.tag, COUNT(*) AS count
        FROM wallpaper_tags wt
        INNER JOIN wallpapers w ON w.id = wt.wallpaper_id
        WHERE w.status = 'published'
        GROUP BY wt.tag
        ORDER BY count DESC, wt.tag ASC
        LIMIT ?
      `
      )
      .all(safeLimit) as unknown as Array<{ tag: string; count: number }>;

    return rows.map((r) => ({ tag: r.tag, count: Number(r.count) }));
  }

  incrementDownloads(id: string): WallpaperRow | null {
    const info = this.db
      .prepare(
        `UPDATE wallpapers SET downloads_count = downloads_count + 1 WHERE id = ? AND status = 'published'`
      )
      .run(id);
    if (info.changes === 0) {
      return null;
    }
    return this.findById(id);
  }

  hasClientLiked(wallpaperId: string, clientId: string): boolean {
    const row = this.db
      .prepare(`SELECT 1 AS found FROM wallpaper_likes WHERE wallpaper_id = ? AND client_id = ?`)
      .get(wallpaperId, clientId) as { found: number } | undefined;
    return Boolean(row);
  }

  getLikedWallpaperIds(clientId: string, wallpaperIds: string[]): Set<string> {
    if (!clientId || wallpaperIds.length === 0) {
      return new Set<string>();
    }
    const placeholders = wallpaperIds.map(() => '?').join(', ');
    const rows = this.db
      .prepare(
        `SELECT wallpaper_id FROM wallpaper_likes WHERE client_id = ? AND wallpaper_id IN (${placeholders})`
      )
      .all(clientId, ...wallpaperIds) as unknown as Array<{ wallpaper_id: string }>;
    return new Set(rows.map((r) => r.wallpaper_id));
  }

  toggleLike(
    id: string,
    clientId: string
  ): { row: WallpaperRow; likedByMe: boolean } | null {
    const existing = this.findById(id);
    if (!existing) {
      return null;
    }

    let likedByMe = false;
    this.db.exec('BEGIN');
    try {
      const alreadyLiked = this.hasClientLiked(id, clientId);
      if (alreadyLiked) {
        this.db
          .prepare(`DELETE FROM wallpaper_likes WHERE wallpaper_id = ? AND client_id = ?`)
          .run(id, clientId);
        this.db
          .prepare(`UPDATE wallpapers SET likes_count = MAX(0, likes_count - 1) WHERE id = ?`)
          .run(id);
        likedByMe = false;
      } else {
        this.db
          .prepare(
            `INSERT INTO wallpaper_likes (wallpaper_id, client_id, created_at) VALUES (?, ?, ?)`
          )
          .run(id, clientId, new Date().toISOString());
        this.db
          .prepare(`UPDATE wallpapers SET likes_count = likes_count + 1 WHERE id = ?`)
          .run(id);
        likedByMe = true;
      }
      this.db.exec('COMMIT');
    } catch (err) {
      this.db.exec('ROLLBACK');
      throw err;
    }

    const updated = this.findById(id);
    if (!updated) {
      return null;
    }
    return { row: updated, likedByMe };
  }

  addCopyrightReport(input: {
    id: string;
    wallpaperId: string;
    reason: string;
    details: string | null;
    reporterContact: string | null;
    createdAt: string;
  }): { reportCount: number; flagged: boolean } | null {
    const exists = this.findById(input.wallpaperId);
    if (!exists) {
      return null;
    }

    this.db
      .prepare(
        `INSERT INTO copyright_reports (id, wallpaper_id, reason, details, reporter_contact, created_at)
         VALUES (?, ?, ?, ?, ?, ?)`
      )
      .run(
        input.id,
        input.wallpaperId,
        input.reason,
        input.details,
        input.reporterContact,
        input.createdAt
      );

    const countRow = this.db
      .prepare(`SELECT COUNT(*) AS count FROM copyright_reports WHERE wallpaper_id = ?`)
      .get(input.wallpaperId) as { count: number };

    const reportCount = Number(countRow.count || 0);
    let flagged = false;
    if (reportCount >= 5) {
      this.db
        .prepare(`UPDATE wallpapers SET status = 'flagged' WHERE id = ?`)
        .run(input.wallpaperId);
      flagged = true;
    }

    return { reportCount, flagged };
  }

  listCopyrightReports(limit = 100): CopyrightReportRow[] {
    const safeLimit = Math.min(500, Math.max(1, Math.floor(limit || 100)));
    return this.db
      .prepare(
        `SELECT
           cr.id,
           cr.wallpaper_id,
           w.name AS wallpaper_name,
           w.status AS wallpaper_status,
           cr.reason,
           cr.details,
           cr.reporter_contact,
           cr.created_at
         FROM copyright_reports cr
         LEFT JOIN wallpapers w ON w.id = cr.wallpaper_id
         ORDER BY cr.created_at DESC
         LIMIT ?`
      )
      .all(safeLimit) as unknown as CopyrightReportRow[];
  }

  deleteWallpaper(id: string): { fileName: string; thumbnailName: string | null } | null {
    const row = this.db
      .prepare(`SELECT file_name, thumbnail_name FROM wallpapers WHERE id = ?`)
      .get(id) as { file_name: string; thumbnail_name: string | null } | undefined;

    if (!row) {
      return null;
    }

    this.db.prepare(`DELETE FROM wallpapers WHERE id = ?`).run(id);
    return {
      fileName: row.file_name,
      thumbnailName: row.thumbnail_name,
    };
  }

  getActiveAds(slot?: string): AdPlacementDto[] {
    const rows = slot
      ? (this.db
          .prepare(`SELECT * FROM ad_placements WHERE active = 1 AND slot = ?`)
          .all(slot) as unknown as Array<{
          id: string;
          slot: 'studio-footer' | 'community-inline';
          title: string;
          description: string;
          cta_label: string;
          target_url: string;
          badge: string;
        }>)
      : (this.db
          .prepare(`SELECT * FROM ad_placements WHERE active = 1`)
          .all() as unknown as Array<{
          id: string;
          slot: 'studio-footer' | 'community-inline';
          title: string;
          description: string;
          cta_label: string;
          target_url: string;
          badge: string;
        }>);

    return rows.map((row) => ({
      id: row.id,
      slot: row.slot,
      title: row.title,
      description: row.description,
      ctaLabel: row.cta_label,
      targetUrl: row.target_url,
      badge: row.badge,
    }));
  }

  createProLicense(input: {
    licenseKey: string;
    buyerEmail?: string | null;
    plan?: string;
    createdAt?: string;
  }): ProLicenseRow {
    const normalizedKey = input.licenseKey.trim().toUpperCase();
    const plan = input.plan?.trim() || 'pro-lifetime';
    const createdAt = input.createdAt || new Date().toISOString();
    const buyerEmail = input.buyerEmail?.trim() || null;

    this.db
      .prepare(
        `INSERT INTO pro_licenses (license_key, buyer_email, plan, status, activated_client_id, created_at, activated_at)
         VALUES (?, ?, ?, 'active', NULL, ?, NULL)`
      )
      .run(normalizedKey, buyerEmail, plan, createdAt);

    return this.db
      .prepare(`SELECT * FROM pro_licenses WHERE license_key = ?`)
      .get(normalizedKey) as unknown as ProLicenseRow;
  }

  listProLicenses(limit = 100): ProLicenseRow[] {
    const safeLimit = Math.min(500, Math.max(1, Math.floor(limit || 100)));
    return this.db
      .prepare(`SELECT * FROM pro_licenses ORDER BY created_at DESC LIMIT ?`)
      .all(safeLimit) as unknown as ProLicenseRow[];
  }

  revokeProLicense(licenseKey: string): boolean {
    const normalizedKey = licenseKey.trim().toUpperCase();
    const res = this.db
      .prepare(`UPDATE pro_licenses SET status = 'revoked' WHERE license_key = ?`)
      .run(normalizedKey);
    return Number(res.changes || 0) > 0;
  }

  activateProLicense(
    licenseKey: string,
    clientId: string | null
  ):
    | { ok: true; plan: string; activatedAt: string }
    | { ok: false; code: 403 | 404 | 409; error: string } {
    const normalizedKey = licenseKey.trim().toUpperCase();
    const row = this.db
      .prepare(`SELECT * FROM pro_licenses WHERE license_key = ?`)
      .get(normalizedKey) as ProLicenseRow | undefined;

    if (!row) {
      return { ok: false, code: 404, error: 'Chave de licença não encontrada.' };
    }
    if (row.status !== 'active') {
      return { ok: false, code: 403, error: 'Esta chave de licença foi revogada.' };
    }
    if (
      row.activated_client_id &&
      clientId &&
      row.activated_client_id !== clientId
    ) {
      return {
        ok: false,
        code: 409,
        error: 'Esta licença já está ativada em outro dispositivo.',
      };
    }

    const activatedAt = row.activated_at || new Date().toISOString();
    if (!row.activated_client_id || !row.activated_at) {
      this.db
        .prepare(
          `UPDATE pro_licenses SET activated_client_id = ?, activated_at = ? WHERE license_key = ?`
        )
        .run(row.activated_client_id || clientId, activatedAt, normalizedKey);
    }

    return {
      ok: true,
      plan: row.plan,
      activatedAt,
    };
  }

  close(): void {
    this.db.close();
  }
}

export function mapWallpaperRowToDto(
  row: WallpaperRow,
  baseUrl: string,
  likedByMe = false
): CommunityWallpaperDto {
  let tags: string[] = [];
  try {
    const parsed = JSON.parse(row.tags_json);
    if (Array.isArray(parsed)) {
      tags = parsed.filter((t): t is string => typeof t === 'string');
    }
  } catch {
    tags = [];
  }

  const normalizedBase = baseUrl.replace(/\/+$/, '');
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    tags,
    mediaType: row.media_type,
    mimeType: row.mime_type,
    fileSize: row.file_size,
    width: row.width,
    height: row.height,
    durationSec: row.duration_sec,
    recommendedPlaybackMode: row.recommended_playback_mode,
    recommendedFitMode: row.recommended_fit_mode,
    authorName: row.author_name,
    downloadsCount: row.downloads_count,
    likesCount: row.likes_count,
    likedByMe,
    copyrightTermsVersion: row.copyright_terms_version,
    createdAt: row.created_at,
    mediaUrl: `${normalizedBase}/api/wallpapers/${row.id}/media`,
    thumbnailUrl: row.thumbnail_name
      ? `${normalizedBase}/api/wallpapers/${row.id}/thumbnail`
      : null,
  };
}
