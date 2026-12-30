// src/app.ts
import crypto from "node:crypto";
import fs3 from "node:fs";
import path4 from "node:path";
import { fileURLToPath } from "node:url";
import cors from "cors";
import express from "express";
import helmet from "helmet";
import multer from "multer";
import { v4 as uuidv4 } from "uuid";

// ../../packages/shared/dist/copyright.js
var COPYRIGHT_TERMS_VERSION = "1.0.0";
var COPYRIGHT_TERMS_TITLE = "Termos de Direitos Autorais e Publica\xE7\xE3o na Comunidade AuraWall";
var COPYRIGHT_TERMS_TEXT = `TERMOS DE DIREITOS AUTORAIS E LICEN\xC7A DE COMPARTILHAMENTO (Vers\xE3o ${COPYRIGHT_TERMS_VERSION})

Ao enviar qualquer arquivo de m\xEDdia (v\xEDdeo ou imagem animada/GIF), t\xEDtulo, descri\xE7\xE3o ou tags para a galeria p\xFAblica do AuraWall, voc\xEA declara e concorda integralmente com as cl\xE1usulas abaixo:

1. TITULARIDADE E AUTORIZA\xC7\xC3O DE DIREITOS AUTORAIS
Voc\xEA declara ser o criador original do conte\xFAdo enviado OU possuir autoriza\xE7\xE3o expressa, v\xE1lida e comprov\xE1vel dos respectivos titulares de direitos autorais (como licen\xE7as Creative Commons compat\xEDveis, dom\xEDnio p\xFAblico ou cess\xE3o comercial) para reproduzir, exibir e distribuir publicamente este plano de fundo para outros usu\xE1rios do aplicativo AuraWall.

2. CONTE\xDADOS PROIBIDOS
\xC9 estritamente proibido enviar:
- Materiais protegidos por direitos autorais de terceiros sem autoriza\xE7\xE3o (filmes, s\xE9ries, jogos, animes, clipes musicais, artes de outros criadores ou marcas registradas);
- Conte\xFAdo sexualmente expl\xEDcito (NSFW), viol\xEAncia extrema, discurso de \xF3dio, ass\xE9dio, ilegalidade ou malware;
- Conte\xFAdo que viole privacidade ou direito de imagem de terceiros.

3. LICEN\xC7A CONCEDIDA AO AURAWALL E AOS USU\xC1RIOS
Ao publicar na comunidade, voc\xEA mant\xE9m seus direitos autorais originais e concede ao AuraWall uma licen\xE7a mundial, gratuita, n\xE3o exclusiva e revog\xE1vel (mediante solicita\xE7\xE3o de remo\xE7\xE3o) para armazenar, gerar miniaturas, exibir e distribuir o arquivo aos demais usu\xE1rios do aplicativo exclusivamente para uso pessoal como plano de fundo ou prote\xE7\xE3o de tela.

4. MODERA\xC7\xC3O, DEN\xDANCIAS E REMO\xC7\xC3O (DMCA / MARCO CIVIL)
O AuraWall disponibiliza um canal de den\xFAncias diretamente no aplicativo. Conte\xFAdos denunciados por viola\xE7\xE3o de direitos autorais ou viola\xE7\xE3o destes termos poder\xE3o ser ocultados preventivamente e removidos permanentemente sem aviso pr\xE9vio.

5. RESPONSABILIDADE DO USU\xC1RIO
Voc\xEA assume total responsabilidade civil e criminal pela veracidade desta declara\xE7\xE3o e por eventuais reclama\xE7\xF5es de terceiros decorrentes do conte\xFAdo que publicou.`;
function getCopyrightTerms() {
  return {
    version: COPYRIGHT_TERMS_VERSION,
    title: COPYRIGHT_TERMS_TITLE,
    text: COPYRIGHT_TERMS_TEXT,
    updatedAt: "2026-11-25T00:00:00.000Z"
  };
}

// ../../packages/shared/dist/validation.js
var MAX_NAME_LENGTH = 80;
var MIN_NAME_LENGTH = 2;
var MAX_DESCRIPTION_LENGTH = 500;
var MAX_TAGS_COUNT = 10;
var MAX_TAG_LENGTH = 24;
var MAX_AUTHOR_LENGTH = 50;
var VALID_PLAYBACK_MODES = ["loop", "boomerang"];
var VALID_FIT_MODES = ["fill", "fit", "stretch", "center", "tile"];
function normalizeTags(input) {
  if (!input) {
    return [];
  }
  const rawItems = Array.isArray(input) ? input : input.split(",");
  const seen = /* @__PURE__ */ new Set();
  const result = [];
  for (const item of rawItems) {
    const cleaned = item.trim().toLowerCase().replace(/^#+/, "").replace(/\s+/g, "-").replace(/[^\p{L}\p{N}_-]/gu, "").slice(0, MAX_TAG_LENGTH);
    if (cleaned.length >= 2 && !seen.has(cleaned)) {
      seen.add(cleaned);
      result.push(cleaned);
      if (result.length >= MAX_TAGS_COUNT) {
        break;
      }
    }
  }
  return result;
}
function toOptionalPositiveNumber(value) {
  if (value === void 0 || value === null || value === "") {
    return null;
  }
  const num = Number(value);
  if (!Number.isFinite(num) || num <= 0) {
    return null;
  }
  return num;
}
function parseBooleanFlag(value) {
  if (typeof value === "boolean") {
    return value;
  }
  if (typeof value === "string") {
    const normalized = value.trim().toLowerCase();
    return normalized === "true" || normalized === "1" || normalized === "yes";
  }
  return false;
}
function validateUploadMetadata(input) {
  const rawName = typeof input.name === "string" ? input.name.trim() : "";
  if (rawName.length < MIN_NAME_LENGTH) {
    return {
      ok: false,
      field: "name",
      error: `O nome do plano de fundo \xE9 obrigat\xF3rio e deve ter pelo menos ${MIN_NAME_LENGTH} caracteres.`
    };
  }
  if (rawName.length > MAX_NAME_LENGTH) {
    return {
      ok: false,
      field: "name",
      error: `O nome do plano de fundo deve ter no m\xE1ximo ${MAX_NAME_LENGTH} caracteres.`
    };
  }
  let description = null;
  if (typeof input.description === "string") {
    const trimmedDesc = input.description.trim();
    if (trimmedDesc.length > MAX_DESCRIPTION_LENGTH) {
      return {
        ok: false,
        field: "description",
        error: `A descri\xE7\xE3o deve ter no m\xE1ximo ${MAX_DESCRIPTION_LENGTH} caracteres.`
      };
    }
    description = trimmedDesc.length > 0 ? trimmedDesc : null;
  }
  let authorName = null;
  if (typeof input.authorName === "string") {
    const trimmedAuthor = input.authorName.trim();
    if (trimmedAuthor.length > MAX_AUTHOR_LENGTH) {
      return {
        ok: false,
        field: "authorName",
        error: `O nome do autor deve ter no m\xE1ximo ${MAX_AUTHOR_LENGTH} caracteres.`
      };
    }
    authorName = trimmedAuthor.length > 0 ? trimmedAuthor : null;
  }
  const copyrightAccepted = parseBooleanFlag(input.copyrightAccepted);
  if (!copyrightAccepted) {
    return {
      ok: false,
      field: "copyrightAccepted",
      error: "Voc\xEA precisa aceitar os Termos de Direitos Autorais antes de compartilhar."
    };
  }
  const termsVersion = typeof input.copyrightTermsVersion === "string" ? input.copyrightTermsVersion.trim() : "";
  if (!termsVersion) {
    return {
      ok: false,
      field: "copyrightTermsVersion",
      error: "A vers\xE3o dos Termos de Direitos Autorais \xE9 obrigat\xF3ria."
    };
  }
  let parsedTags = [];
  if (Array.isArray(input.tags)) {
    parsedTags = normalizeTags(input.tags.filter((t) => typeof t === "string"));
  } else if (typeof input.tags === "string") {
    const trimmed = input.tags.trim();
    if (trimmed.startsWith("[")) {
      try {
        const arr = JSON.parse(trimmed);
        if (Array.isArray(arr)) {
          parsedTags = normalizeTags(arr.filter((t) => typeof t === "string"));
        }
      } catch {
        parsedTags = normalizeTags(trimmed);
      }
    } else {
      parsedTags = normalizeTags(trimmed);
    }
  }
  const rawPlaybackMode = input.recommendedPlaybackMode;
  const recommendedPlaybackMode = typeof rawPlaybackMode === "string" && VALID_PLAYBACK_MODES.includes(rawPlaybackMode) ? rawPlaybackMode : "loop";
  const rawFitMode = input.recommendedFitMode;
  const recommendedFitMode = typeof rawFitMode === "string" && VALID_FIT_MODES.includes(rawFitMode) ? rawFitMode : "fill";
  const width = toOptionalPositiveNumber(input.width);
  const height = toOptionalPositiveNumber(input.height);
  const durationSec = toOptionalPositiveNumber(input.durationSec);
  return {
    ok: true,
    value: {
      name: rawName,
      description,
      tags: parsedTags,
      authorName,
      recommendedPlaybackMode,
      recommendedFitMode,
      width: width ? Math.round(width) : null,
      height: height ? Math.round(height) : null,
      durationSec,
      copyrightAccepted: true,
      copyrightTermsVersion: termsVersion
    }
  };
}
function detectMediaMagicBytes(buffer) {
  if (buffer.length < 12) {
    return null;
  }
  if (buffer[0] === 71 && buffer[1] === 73 && buffer[2] === 70 && buffer[3] === 56 && (buffer[4] === 55 || buffer[4] === 57) && buffer[5] === 97) {
    return { mediaType: "gif", mimeType: "image/gif", extension: ".gif" };
  }
  if (buffer[0] === 82 && buffer[1] === 73 && buffer[2] === 70 && buffer[3] === 70 && buffer[8] === 87 && buffer[9] === 69 && buffer[10] === 66 && buffer[11] === 80) {
    return { mediaType: "gif", mimeType: "image/webp", extension: ".webp" };
  }
  if (buffer[0] === 26 && buffer[1] === 69 && buffer[2] === 223 && buffer[3] === 163) {
    const headerAscii = String.fromCharCode(...buffer.subarray(0, Math.min(64, buffer.length)));
    if (headerAscii.includes("webm")) {
      return { mediaType: "video", mimeType: "video/webm", extension: ".webm" };
    }
    return { mediaType: "video", mimeType: "video/x-matroska", extension: ".mkv" };
  }
  if (buffer[4] === 102 && buffer[5] === 116 && buffer[6] === 121 && buffer[7] === 112) {
    const brand = String.fromCharCode(buffer[8], buffer[9], buffer[10], buffer[11]);
    if (brand === "qt  ") {
      return { mediaType: "video", mimeType: "video/quicktime", extension: ".mov" };
    }
    return { mediaType: "video", mimeType: "video/mp4", extension: ".mp4" };
  }
  return null;
}

// src/config.ts
import path from "node:path";
var DEFAULT_DOWNLOAD_URLS = {
  windows: "https://github.com/DeboraAlmeidaDevelopment/aura-wall/releases/latest/download/AuraWall-Setup-1.0.3-x64.exe",
  linuxDeb: "https://github.com/DeboraAlmeidaDevelopment/aura-wall/releases/latest/download/aurawall_1.0.3_amd64.deb",
  linuxAppImage: "https://github.com/DeboraAlmeidaDevelopment/aura-wall/releases/latest/download/AuraWall-1.0.3-x86_64.AppImage",
  linuxSnap: "https://github.com/DeboraAlmeidaDevelopment/aura-wall/releases/latest/download/aurawall_1.0.3_amd64.snap",
  releasesPage: "https://github.com/DeboraAlmeidaDevelopment/aura-wall/releases/latest"
};
function loadConfig() {
  const port = Number(process.env.PORT || 4e3);
  const maxUploadMb = Number(process.env.MAX_UPLOAD_MB || 50);
  const dataDir = path.resolve(process.env.DATA_DIR || path.join(process.cwd(), "data"));
  const linuxFallback = process.env.LINUX_DOWNLOAD_URL?.trim() || DEFAULT_DOWNLOAD_URLS.linuxDeb;
  return {
    port: Number.isFinite(port) && port > 0 ? port : 4e3,
    dataDir,
    maxUploadBytes: Math.max(1, maxUploadMb) * 1024 * 1024,
    corsOrigin: process.env.CORS_ORIGIN || "*",
    publicBaseUrl: process.env.PUBLIC_BASE_URL?.trim() || null,
    adminApiKey: process.env.ADMIN_API_KEY?.trim() || null,
    trustProxy: process.env.TRUST_PROXY !== "false",
    adsenseClientId: process.env.ADSENSE_CLIENT_ID?.trim() || null,
    adsenseSlotHeader: process.env.ADSENSE_SLOT_HEADER?.trim() || null,
    adsenseSlotCatalog: process.env.ADSENSE_SLOT_CATALOG?.trim() || null,
    adsenseSlotDetail: process.env.ADSENSE_SLOT_DETAIL?.trim() || null,
    contactEmail: process.env.CONTACT_EMAIL?.trim() || "contato@aurawall.app",
    proCheckoutUrl: process.env.PRO_CHECKOUT_URL?.trim() || null,
    windowsDownloadUrl: process.env.WINDOWS_DOWNLOAD_URL?.trim() || DEFAULT_DOWNLOAD_URLS.windows,
    linuxDownloadUrl: linuxFallback,
    linuxDebDownloadUrl: process.env.LINUX_DEB_DOWNLOAD_URL?.trim() || linuxFallback,
    linuxAppImageDownloadUrl: process.env.LINUX_APPIMAGE_DOWNLOAD_URL?.trim() || DEFAULT_DOWNLOAD_URLS.linuxAppImage,
    linuxSnapDownloadUrl: process.env.LINUX_SNAP_DOWNLOAD_URL?.trim() || DEFAULT_DOWNLOAD_URLS.linuxSnap,
    releasesPageUrl: process.env.RELEASES_PAGE_URL?.trim() || DEFAULT_DOWNLOAD_URLS.releasesPage
  };
}

// src/db/database.ts
import fs from "node:fs";
import path2 from "node:path";
import { DatabaseSync } from "node:sqlite";
var WallpaperRepository = class {
  db;
  constructor(dbPath) {
    fs.mkdirSync(path2.dirname(dbPath), { recursive: true });
    this.db = new DatabaseSync(dbPath);
    this.initSchema();
  }
  initSchema() {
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
        badge TEXT NOT NULL DEFAULT 'An\xFAncio',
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
    const countRow = this.db.prepare("SELECT COUNT(*) AS count FROM ad_placements").get();
    if (countRow.count === 0) {
      const insertAd = this.db.prepare(`
        INSERT INTO ad_placements (id, slot, title, description, cta_label, target_url, badge, active)
        VALUES (?, ?, ?, ?, ?, ?, ?, 1)
      `);
      insertAd.run(
        "ad-studio-footer-1",
        "studio-footer",
        "Explore o Cat\xE1logo Web do AuraWall",
        "Pesquise pap\xE9is de parede animados no navegador ou ative o AuraWall Pro sem an\xFAncios.",
        "Abrir Cat\xE1logo",
        "/galeria",
        "Patrocinado"
      );
      insertAd.run(
        "ad-community-inline-1",
        "community-inline",
        "AuraWall Pro \u2014 Experi\xEAncia sem an\xFAncios",
        "Remova os banners do Est\xFAdio em todos os seus recursos com uma chave vital\xEDcia.",
        "Conhecer Pro",
        "/pro",
        "AuraWall Pro"
      );
    }
  }
  insertWallpaper(input) {
    this.db.exec("BEGIN");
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
          "INSERT OR IGNORE INTO wallpaper_tags (wallpaper_id, tag) VALUES (?, ?)"
        );
        for (const tag of input.tags) {
          tagStmt.run(input.id, tag);
        }
      }
      this.db.exec("COMMIT");
    } catch (err) {
      this.db.exec("ROLLBACK");
      throw err;
    }
    const created = this.findById(input.id);
    if (!created) {
      throw new Error("Falha ao recuperar wallpaper rec\xE9m-criado.");
    }
    return created;
  }
  findById(id) {
    const row = this.db.prepare(`SELECT * FROM wallpapers WHERE id = ? AND status = 'published'`).get(id);
    return row ?? null;
  }
  listWallpapers(query, baseUrl, clientId) {
    const page = Math.max(1, Math.floor(query.page || 1));
    const limit = Math.min(48, Math.max(1, Math.floor(query.limit || 20)));
    const offset = (page - 1) * limit;
    const conditions = [`w.status = 'published'`];
    const params = [];
    if (query.mediaType === "video" || query.mediaType === "gif") {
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
    const whereClause = `WHERE ${conditions.join(" AND ")}`;
    let orderClause = "ORDER BY w.created_at DESC";
    if (query.sort === "popular") {
      orderClause = "ORDER BY w.downloads_count DESC, w.created_at DESC";
    } else if (query.sort === "likes") {
      orderClause = "ORDER BY w.likes_count DESC, w.created_at DESC";
    }
    const totalRow = this.db.prepare(`SELECT COUNT(*) AS count FROM wallpapers w ${whereClause}`).get(...params);
    const rows = this.db.prepare(
      `SELECT w.* FROM wallpapers w ${whereClause} ${orderClause} LIMIT ? OFFSET ?`
    ).all(...params, limit, offset);
    const total = Number(totalRow.count || 0);
    const likedIds = clientId && rows.length > 0 ? this.getLikedWallpaperIds(
      clientId,
      rows.map((r) => r.id)
    ) : /* @__PURE__ */ new Set();
    return {
      items: rows.map((row) => mapWallpaperRowToDto(row, baseUrl, likedIds.has(row.id))),
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit))
    };
  }
  getPopularTags(limit = 16) {
    const safeLimit = Math.min(30, Math.max(1, limit));
    const rows = this.db.prepare(
      `
        SELECT wt.tag, COUNT(*) AS count
        FROM wallpaper_tags wt
        INNER JOIN wallpapers w ON w.id = wt.wallpaper_id
        WHERE w.status = 'published'
        GROUP BY wt.tag
        ORDER BY count DESC, wt.tag ASC
        LIMIT ?
      `
    ).all(safeLimit);
    return rows.map((r) => ({ tag: r.tag, count: Number(r.count) }));
  }
  incrementDownloads(id) {
    const info = this.db.prepare(
      `UPDATE wallpapers SET downloads_count = downloads_count + 1 WHERE id = ? AND status = 'published'`
    ).run(id);
    if (info.changes === 0) {
      return null;
    }
    return this.findById(id);
  }
  hasClientLiked(wallpaperId, clientId) {
    const row = this.db.prepare(`SELECT 1 AS found FROM wallpaper_likes WHERE wallpaper_id = ? AND client_id = ?`).get(wallpaperId, clientId);
    return Boolean(row);
  }
  getLikedWallpaperIds(clientId, wallpaperIds) {
    if (!clientId || wallpaperIds.length === 0) {
      return /* @__PURE__ */ new Set();
    }
    const placeholders = wallpaperIds.map(() => "?").join(", ");
    const rows = this.db.prepare(
      `SELECT wallpaper_id FROM wallpaper_likes WHERE client_id = ? AND wallpaper_id IN (${placeholders})`
    ).all(clientId, ...wallpaperIds);
    return new Set(rows.map((r) => r.wallpaper_id));
  }
  toggleLike(id, clientId) {
    const existing = this.findById(id);
    if (!existing) {
      return null;
    }
    let likedByMe = false;
    this.db.exec("BEGIN");
    try {
      const alreadyLiked = this.hasClientLiked(id, clientId);
      if (alreadyLiked) {
        this.db.prepare(`DELETE FROM wallpaper_likes WHERE wallpaper_id = ? AND client_id = ?`).run(id, clientId);
        this.db.prepare(`UPDATE wallpapers SET likes_count = MAX(0, likes_count - 1) WHERE id = ?`).run(id);
        likedByMe = false;
      } else {
        this.db.prepare(
          `INSERT INTO wallpaper_likes (wallpaper_id, client_id, created_at) VALUES (?, ?, ?)`
        ).run(id, clientId, (/* @__PURE__ */ new Date()).toISOString());
        this.db.prepare(`UPDATE wallpapers SET likes_count = likes_count + 1 WHERE id = ?`).run(id);
        likedByMe = true;
      }
      this.db.exec("COMMIT");
    } catch (err) {
      this.db.exec("ROLLBACK");
      throw err;
    }
    const updated = this.findById(id);
    if (!updated) {
      return null;
    }
    return { row: updated, likedByMe };
  }
  addCopyrightReport(input) {
    const exists = this.findById(input.wallpaperId);
    if (!exists) {
      return null;
    }
    this.db.prepare(
      `INSERT INTO copyright_reports (id, wallpaper_id, reason, details, reporter_contact, created_at)
         VALUES (?, ?, ?, ?, ?, ?)`
    ).run(
      input.id,
      input.wallpaperId,
      input.reason,
      input.details,
      input.reporterContact,
      input.createdAt
    );
    const countRow = this.db.prepare(`SELECT COUNT(*) AS count FROM copyright_reports WHERE wallpaper_id = ?`).get(input.wallpaperId);
    const reportCount = Number(countRow.count || 0);
    let flagged = false;
    if (reportCount >= 5) {
      this.db.prepare(`UPDATE wallpapers SET status = 'flagged' WHERE id = ?`).run(input.wallpaperId);
      flagged = true;
    }
    return { reportCount, flagged };
  }
  listCopyrightReports(limit = 100) {
    const safeLimit = Math.min(500, Math.max(1, Math.floor(limit || 100)));
    return this.db.prepare(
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
    ).all(safeLimit);
  }
  deleteWallpaper(id) {
    const row = this.db.prepare(`SELECT file_name, thumbnail_name FROM wallpapers WHERE id = ?`).get(id);
    if (!row) {
      return null;
    }
    this.db.prepare(`DELETE FROM wallpapers WHERE id = ?`).run(id);
    return {
      fileName: row.file_name,
      thumbnailName: row.thumbnail_name
    };
  }
  getActiveAds(slot) {
    const rows = slot ? this.db.prepare(`SELECT * FROM ad_placements WHERE active = 1 AND slot = ?`).all(slot) : this.db.prepare(`SELECT * FROM ad_placements WHERE active = 1`).all();
    return rows.map((row) => ({
      id: row.id,
      slot: row.slot,
      title: row.title,
      description: row.description,
      ctaLabel: row.cta_label,
      targetUrl: row.target_url,
      badge: row.badge
    }));
  }
  createProLicense(input) {
    const normalizedKey = input.licenseKey.trim().toUpperCase();
    const plan = input.plan?.trim() || "pro-lifetime";
    const createdAt = input.createdAt || (/* @__PURE__ */ new Date()).toISOString();
    const buyerEmail = input.buyerEmail?.trim() || null;
    this.db.prepare(
      `INSERT INTO pro_licenses (license_key, buyer_email, plan, status, activated_client_id, created_at, activated_at)
         VALUES (?, ?, ?, 'active', NULL, ?, NULL)`
    ).run(normalizedKey, buyerEmail, plan, createdAt);
    return this.db.prepare(`SELECT * FROM pro_licenses WHERE license_key = ?`).get(normalizedKey);
  }
  listProLicenses(limit = 100) {
    const safeLimit = Math.min(500, Math.max(1, Math.floor(limit || 100)));
    return this.db.prepare(`SELECT * FROM pro_licenses ORDER BY created_at DESC LIMIT ?`).all(safeLimit);
  }
  revokeProLicense(licenseKey) {
    const normalizedKey = licenseKey.trim().toUpperCase();
    const res = this.db.prepare(`UPDATE pro_licenses SET status = 'revoked' WHERE license_key = ?`).run(normalizedKey);
    return Number(res.changes || 0) > 0;
  }
  activateProLicense(licenseKey, clientId) {
    const normalizedKey = licenseKey.trim().toUpperCase();
    const row = this.db.prepare(`SELECT * FROM pro_licenses WHERE license_key = ?`).get(normalizedKey);
    if (!row) {
      return { ok: false, code: 404, error: "Chave de licen\xE7a n\xE3o encontrada." };
    }
    if (row.status !== "active") {
      return { ok: false, code: 403, error: "Esta chave de licen\xE7a foi revogada." };
    }
    if (row.activated_client_id && clientId && row.activated_client_id !== clientId) {
      return {
        ok: false,
        code: 409,
        error: "Esta licen\xE7a j\xE1 est\xE1 ativada em outro dispositivo."
      };
    }
    const activatedAt = row.activated_at || (/* @__PURE__ */ new Date()).toISOString();
    if (!row.activated_client_id || !row.activated_at) {
      this.db.prepare(
        `UPDATE pro_licenses SET activated_client_id = ?, activated_at = ? WHERE license_key = ?`
      ).run(row.activated_client_id || clientId, activatedAt, normalizedKey);
    }
    return {
      ok: true,
      plan: row.plan,
      activatedAt
    };
  }
  close() {
    this.db.close();
  }
};
function mapWallpaperRowToDto(row, baseUrl, likedByMe = false) {
  let tags = [];
  try {
    const parsed = JSON.parse(row.tags_json);
    if (Array.isArray(parsed)) {
      tags = parsed.filter((t) => typeof t === "string");
    }
  } catch {
    tags = [];
  }
  const normalizedBase = baseUrl.replace(/\/+$/, "");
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
    thumbnailUrl: row.thumbnail_name ? `${normalizedBase}/api/wallpapers/${row.id}/thumbnail` : null
  };
}

// src/services/storageService.ts
import fs2 from "node:fs";
import path3 from "node:path";
var StorageService = class {
  mediaDir;
  thumbsDir;
  tempDir;
  constructor(dataDir) {
    this.mediaDir = path3.join(dataDir, "uploads", "media");
    this.thumbsDir = path3.join(dataDir, "uploads", "thumbs");
    this.tempDir = path3.join(dataDir, "uploads", "tmp");
    fs2.mkdirSync(this.mediaDir, { recursive: true });
    fs2.mkdirSync(this.thumbsDir, { recursive: true });
    fs2.mkdirSync(this.tempDir, { recursive: true });
  }
  resolveSafePath(baseDir, fileName) {
    const safeName = path3.basename(fileName);
    const fullPath = path3.resolve(baseDir, safeName);
    const resolvedBase = path3.resolve(baseDir);
    if (!fullPath.startsWith(resolvedBase + path3.sep) && fullPath !== resolvedBase) {
      throw new Error("Caminho de arquivo inv\xE1lido.");
    }
    return fullPath;
  }
  getMediaPath(fileName) {
    return this.resolveSafePath(this.mediaDir, fileName);
  }
  getThumbnailPath(fileName) {
    return this.resolveSafePath(this.thumbsDir, fileName);
  }
  async readFileHeader(filePath, bytes = 64) {
    const fd = await fs2.promises.open(filePath, "r");
    try {
      const buffer = new Uint8Array(bytes);
      const { bytesRead } = await fd.read(buffer, 0, bytes, 0);
      return buffer.subarray(0, bytesRead);
    } finally {
      await fd.close();
    }
  }
  async promoteTempFile(tempPath, targetDir, targetName) {
    const dest = this.resolveSafePath(targetDir, targetName);
    await fs2.promises.rename(tempPath, dest);
    return dest;
  }
  async safeUnlink(filePath) {
    if (!filePath) return;
    try {
      await fs2.promises.unlink(filePath);
    } catch {
    }
  }
};

// src/web/pages.ts
function escapeHtml(value) {
  return String(value ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}
function normalizeUrl(url) {
  const trimmed = url.trim();
  if (/^https?:\/\//i.test(trimmed) || trimmed.startsWith("/")) {
    return trimmed;
  }
  return "#";
}
function buildCatalogQueryString(params) {
  const sp = new URLSearchParams();
  if (params.q?.trim()) sp.set("q", params.q.trim());
  if (params.tag?.trim()) sp.set("tag", params.tag.trim());
  if (params.mediaType && params.mediaType !== "all") sp.set("mediaType", params.mediaType);
  if (params.sort && params.sort !== "recent") sp.set("sort", params.sort);
  if (params.page && params.page > 1) sp.set("page", String(params.page));
  const qs = sp.toString();
  return qs ? `?${qs}` : "";
}
function renderAdSlot(config2, slotId, label) {
  if (config2.adsenseClientId && slotId) {
    return `
      <aside class="ad-box" aria-label="${escapeHtml(label)}">
        <span class="ad-label">Publicidade</span>
        <ins class="adsbygoogle"
          style="display:block"
          data-ad-client="${escapeHtml(config2.adsenseClientId)}"
          data-ad-slot="${escapeHtml(slotId)}"
          data-ad-format="auto"
          data-full-width-responsive="true"></ins>
        <script>(adsbygoogle = window.adsbygoogle || []).push({});</script>
      </aside>`;
  }
  return `
    <aside class="ad-box ad-house" aria-label="${escapeHtml(label)}">
      <div class="ad-house-content">
        <span class="ad-label">AuraWall Pro</span>
        <p class="ad-house-text">
          Espa\xE7o reservado para an\xFAncios Google AdSense. Prefere usar o aplicativo sem propagandas?
        </p>
      </div>
      <a class="btn btn-secondary btn-sm" href="/pro">Conhecer AuraWall Pro</a>
    </aside>`;
}
function renderLayout(opts) {
  const baseUrl = configBaseUrl(opts.config.baseUrl);
  const canonicalUrl = `${baseUrl}${opts.canonicalPath}`;
  const defaultOgImage = `${baseUrl}/brand/og-image.jpg`;
  const rawOgImage = opts.ogImageUrl?.trim();
  const resolvedOgImage = rawOgImage && /^https?:\/\//i.test(rawOgImage) ? rawOgImage : rawOgImage && rawOgImage.startsWith("/") ? `${baseUrl}${rawOgImage}` : defaultOgImage;
  const isDefaultOgImage = resolvedOgImage === defaultOgImage;
  const ogImageAlt = opts.ogImageAlt || "AuraWall \u2014 Live Wallpapers Animados e Prote\xE7\xE3o de Tela";
  const ogType = opts.ogType || "website";
  const ogImageType = /\.png(\?|$)/i.test(resolvedOgImage) ? "image/png" : /\.webp(\?|$)/i.test(resolvedOgImage) ? "image/webp" : "image/jpeg";
  const structuredData = JSON.stringify({
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Organization",
        name: "AuraWall",
        url: baseUrl,
        logo: `${baseUrl}/brand/logo-512.png`
      },
      {
        "@type": "WebSite",
        name: "AuraWall",
        url: baseUrl
      },
      {
        "@type": "SoftwareApplication",
        name: "AuraWall",
        operatingSystem: "Windows 10, Windows 11, Ubuntu Linux",
        applicationCategory: "DesktopEnhancementApplication",
        url: baseUrl,
        image: defaultOgImage,
        description: "Aplicativo desktop de pap\xE9is de parede animados em v\xEDdeo/GIF, prote\xE7\xE3o de tela com modo Boomerang HD e cat\xE1logo da comunidade.",
        offers: {
          "@type": "Offer",
          price: "0",
          priceCurrency: "BRL"
        }
      }
    ]
  }).replace(/</g, "\\u003c");
  const adsenseHead = opts.config.adsenseClientId ? `<script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${encodeURIComponent(
    opts.config.adsenseClientId
  )}" crossorigin="anonymous"></script>` : "";
  return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <meta name="theme-color" content="#090b10" />
  <title>${escapeHtml(opts.title)}</title>
  <meta name="description" content="${escapeHtml(opts.description)}" />
  <link rel="canonical" href="${escapeHtml(canonicalUrl)}" />
  <link rel="icon" href="/favicon.ico" sizes="any" />
  <link rel="icon" type="image/png" sizes="32x32" href="/brand/favicon-32.png" />
  <link rel="icon" type="image/png" sizes="48x48" href="/brand/favicon-48.png" />
  <link rel="icon" type="image/png" sizes="192x192" href="/brand/logo-192.png" />
  <link rel="apple-touch-icon" sizes="180x180" href="/brand/apple-touch-icon.png" />
  <link rel="manifest" href="/site.webmanifest" />
  <meta property="og:site_name" content="AuraWall" />
  <meta property="og:locale" content="pt_BR" />
  <meta property="og:type" content="${escapeHtml(ogType)}" />
  <meta property="og:title" content="${escapeHtml(opts.title)}" />
  <meta property="og:description" content="${escapeHtml(opts.description)}" />
  <meta property="og:url" content="${escapeHtml(canonicalUrl)}" />
  <meta property="og:image" content="${escapeHtml(resolvedOgImage)}" />
  <meta property="og:image:secure_url" content="${escapeHtml(resolvedOgImage)}" />
  <meta property="og:image:type" content="${escapeHtml(ogImageType)}" />
  ${isDefaultOgImage ? '<meta property="og:image:width" content="1200" />\n  <meta property="og:image:height" content="630" />' : ""}
  <meta property="og:image:alt" content="${escapeHtml(ogImageAlt)}" />
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content="${escapeHtml(opts.title)}" />
  <meta name="twitter:description" content="${escapeHtml(opts.description)}" />
  <meta name="twitter:image" content="${escapeHtml(resolvedOgImage)}" />
  <script type="application/ld+json">${structuredData}</script>
  ${adsenseHead}
  <style>
    :root {
      color-scheme: dark;
      --bg: #090b10;
      --surface: #111622;
      --surface-alt: #171e2e;
      --border: #252f45;
      --text: #eef2ff;
      --muted: #a6b5cc;
      --accent: #4f46e5;
      --accent-hover: #4338ca;
      --cyan: #38bdf8;
      --emerald: #34d399;
    }
    * { box-sizing: border-box; }
    html, body { margin: 0; padding: 0; background: var(--bg); color: var(--text); font-family: Inter, "Segoe UI", system-ui, -apple-system, sans-serif; line-height: 1.55; }
    a { color: inherit; text-decoration: none; }
    :focus-visible { outline: 2px solid var(--cyan); outline-offset: 2px; }
    .sr-only { position: absolute; width: 1px; height: 1px; padding: 0; margin: -1px; overflow: hidden; clip: rect(0, 0, 0, 0); white-space: nowrap; border: 0; }
    .skip-link { position: absolute; left: -9999px; top: 8px; z-index: 50; background: var(--accent); color: #fff; padding: 10px 16px; border-radius: 10px; font-weight: 600; font-size: 0.88rem; }
    .skip-link:focus { left: 16px; }
    .container { width: 100%; max-width: 1180px; margin: 0 auto; padding: 0 20px; }
    .site-header { position: sticky; top: 0; z-index: 20; border-bottom: 1px solid var(--border); background: rgba(9, 11, 16, 0.9); backdrop-filter: blur(10px); }
    .nav-bar { display: flex; align-items: center; justify-content: space-between; gap: 16px; min-height: 64px; flex-wrap: wrap; padding: 10px 20px; }
    .brand { display: inline-flex; align-items: center; gap: 10px; font-weight: 800; font-size: 1.05rem; letter-spacing: -0.02em; }
    .brand-logo { width: 34px; height: 34px; border-radius: 10px; display: block; object-fit: cover; flex-shrink: 0; }
    .nav-mobile-actions { display: none; align-items: center; gap: 8px; }
    .nav-toggle { display: inline-flex; align-items: center; justify-content: center; width: 40px; height: 40px; border-radius: 10px; border: 1px solid var(--border); background: var(--surface-alt); color: var(--text); cursor: pointer; padding: 0; }
    .nav-toggle:hover { border-color: var(--accent); }
    .nav-links { display: flex; align-items: center; gap: 14px; flex-wrap: wrap; font-size: 0.9rem; color: var(--muted); }
    .nav-links a { padding: 6px 4px; display: inline-block; }
    .nav-links a:hover { color: #fff; }
    .nav-cta { background: var(--accent); color: #fff !important; padding: 8px 14px !important; border-radius: 10px; font-weight: 600; font-size: 0.85rem; }
    .nav-cta:hover { background: var(--accent-hover); }
    main.container { padding: 36px 20px 64px; min-height: 75vh; }
    [id] { scroll-margin-top: 84px; }
    .hero { padding: 40px 28px; border: 1px solid var(--border); border-radius: 24px; background: radial-gradient(circle at top right, rgba(99,102,241,0.22), transparent 50%), radial-gradient(circle at bottom left, rgba(56,189,248,0.14), transparent 50%), var(--surface); }
    .hero-kicker { display: inline-flex; align-items: center; gap: 8px; padding: 5px 12px; border-radius: 999px; background: rgba(99,102,241,0.16); border: 1px solid rgba(99,102,241,0.4); color: #c7d2fe; font-size: 0.78rem; font-weight: 600; margin-bottom: 14px; }
    .hero h1 { font-size: clamp(1.9rem, 3.6vw, 3rem); line-height: 1.12; margin: 0 0 14px; letter-spacing: -0.03em; }
    .hero p { max-width: 720px; color: var(--muted); font-size: 1.02rem; margin: 0 0 24px; }
    .btn-row { display: flex; flex-wrap: wrap; gap: 12px; align-items: center; }
    .btn { display: inline-flex; align-items: center; justify-content: center; gap: 8px; border-radius: 12px; padding: 11px 18px; font-size: 0.9rem; font-weight: 600; border: 1px solid transparent; cursor: pointer; transition: 0.15s ease; }
    .btn-sm { padding: 8px 14px; font-size: 0.82rem; border-radius: 10px; }
    .btn-primary { background: var(--accent); color: #fff; }
    .btn-primary:hover { background: var(--accent-hover); }
    .btn-secondary { background: var(--surface-alt); border-color: var(--border); color: var(--text); }
    .btn-secondary:hover { border-color: var(--accent); }
    .btn-pro { background: linear-gradient(135deg, #fbbf24, #f59e0b); color: #090b10; font-weight: 700; }
    .btn-pro:hover { filter: brightness(1.06); }
    .section { margin-top: 38px; }
    .section-head { display: flex; justify-content: space-between; align-items: flex-end; gap: 16px; flex-wrap: wrap; margin-bottom: 18px; }
    .section-head h2 { margin: 0; font-size: 1.45rem; letter-spacing: -0.02em; }
    .section-head p { margin: 4px 0 0; color: var(--muted); font-size: 0.92rem; }
    .features-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(230px, 1fr)); gap: 16px; margin-top: 24px; }
    .card { border: 1px solid var(--border); background: var(--surface); border-radius: 18px; padding: 18px; }
    .card h2, .card h3 { margin: 0 0 8px; font-size: 1rem; }
    .card p { margin: 0; color: var(--muted); font-size: 0.88rem; }
    .ad-box { margin: 26px 0; border: 1px solid var(--border); background: var(--surface); border-radius: 16px; padding: 14px 18px; }
    .ad-house { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 12px; background: linear-gradient(90deg, rgba(99,102,241,0.12), rgba(56,189,248,0.08)); }
    .ad-label { display: inline-block; font-size: 0.7rem; font-weight: 700; text-transform: uppercase; letter-spacing: 0.06em; color: var(--cyan); background: rgba(56,189,248,0.12); padding: 3px 8px; border-radius: 6px; }
    .ad-house-text { margin: 6px 0 0; color: var(--muted); font-size: 0.86rem; }
    .filter-form { display: flex; flex-wrap: wrap; gap: 10px; padding: 14px; border: 1px solid var(--border); background: var(--surface); border-radius: 16px; margin-bottom: 14px; }
    .input, .select { background: var(--surface-alt); border: 1px solid var(--border); color: var(--text); border-radius: 10px; padding: 10px 12px; font-size: 0.88rem; outline: none; }
    .input { flex: 1 1 240px; }
    .input:focus, .select:focus { border-color: var(--accent); }
    .tags-row { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; margin-bottom: 18px; }
    .tag-pill { font-size: 0.78rem; padding: 5px 10px; border-radius: 8px; background: var(--surface); border: 1px solid var(--border); color: var(--muted); }
    .tag-pill.active, .tag-pill:hover { background: var(--accent); border-color: var(--accent); color: #fff; }
    .catalog-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(280px, 1fr)); gap: 18px; }
    .wp-card { display: flex; flex-direction: column; overflow: hidden; border: 1px solid var(--border); border-radius: 18px; background: var(--surface); transition: border-color 0.15s ease, transform 0.15s ease; }
    .wp-card:hover { border-color: var(--accent); transform: translateY(-2px); }
    .wp-thumb { position: relative; aspect-ratio: 16 / 9; background: #000; overflow: hidden; }
    .wp-thumb img, .wp-thumb video { width: 100%; height: 100%; object-fit: cover; display: block; }
    .wp-badge { position: absolute; left: 10px; top: 10px; font-size: 0.7rem; font-weight: 700; text-transform: uppercase; background: rgba(0,0,0,0.75); color: #e2e8f0; padding: 3px 8px; border-radius: 6px; }
    .wp-body { padding: 14px 16px; display: flex; flex-direction: column; gap: 8px; flex: 1; justify-content: space-between; }
    .wp-title { margin: 0; font-size: 0.98rem; font-weight: 700; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .wp-desc { margin: 0; font-size: 0.82rem; color: var(--muted); display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
    .wp-meta { display: flex; justify-content: space-between; align-items: center; font-size: 0.78rem; color: var(--muted); border-top: 1px solid var(--border); padding-top: 10px; margin-top: 6px; }
    .plans-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(290px, 1fr)); gap: 18px; }
    .plan-card { border: 1px solid var(--border); background: var(--surface); border-radius: 20px; padding: 24px; }
    .plan-card.pro { border-color: rgba(245,158,11,0.55); background: radial-gradient(circle at top right, rgba(245,158,11,0.12), transparent 55%), var(--surface); }
    .plan-card ul { padding-left: 18px; color: var(--muted); font-size: 0.9rem; }
    .plan-card li { margin-bottom: 6px; }
    .prose { max-width: 820px; border: 1px solid var(--border); border-radius: 20px; background: var(--surface); padding: 28px; }
    .prose h1 { margin-top: 0; font-size: 1.8rem; }
    .prose h2 { margin-top: 24px; font-size: 1.15rem; color: #fff; }
    .prose p, .prose li { color: var(--muted); font-size: 0.94rem; }
    .detail-box { border: 1px solid var(--border); background: var(--surface); border-radius: 22px; overflow: hidden; }
    .detail-media { background: #000; max-height: 540px; display: flex; align-items: center; justify-content: center; }
    .detail-media video, .detail-media img { width: 100%; max-height: 540px; object-fit: contain; display: block; }
    .detail-info { padding: 24px; }
    .pagination { display: flex; justify-content: center; gap: 10px; margin-top: 26px; }
    .site-footer { border-top: 1px solid var(--border); padding: 28px 0; color: var(--muted); font-size: 0.85rem; }
    .footer-inner { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 16px; }
    .footer-brand { display: inline-flex; align-items: center; gap: 10px; }
    .footer-logo { width: 28px; height: 28px; border-radius: 8px; display: block; object-fit: cover; flex-shrink: 0; }
    .footer-links { display: flex; flex-wrap: wrap; gap: 12px; }
    .footer-links a { padding: 6px 4px; display: inline-block; }
    .footer-links a:hover { color: #fff; }
    pre.terms-text { white-space: pre-wrap; font-family: inherit; background: var(--surface-alt); padding: 16px; border-radius: 12px; border: 1px solid var(--border); color: var(--muted); font-size: 0.88rem; }
    @media (max-width: 768px) {
      .nav-bar { min-height: 58px; padding: 8px 20px; gap: 10px; }
      .nav-mobile-actions { display: inline-flex; }
      .nav-cta-mobile { padding: 8px 12px !important; font-size: 0.82rem; white-space: nowrap; }
      .nav-links { display: none; width: 100%; flex-direction: column; align-items: stretch; gap: 4px; padding: 10px 0 6px; border-top: 1px solid var(--border); }
      .nav-links.is-open { display: flex; }
      .nav-links a { display: block; width: 100%; padding: 10px 12px; border-radius: 10px; }
      .nav-links a:hover { background: var(--surface-alt); }
      .nav-links .nav-cta-desktop { text-align: center; margin-top: 4px; padding: 10px 14px !important; }
      .footer-inner { flex-direction: column; align-items: stretch; gap: 18px; }
      .footer-brand { padding-bottom: 14px; border-bottom: 1px solid var(--border); }
      .footer-links { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 6px 16px; }
      .footer-links a { padding: 6px 0; }
    }
    @media (max-width: 640px) {
      main.container { padding: 24px 20px 48px; }
      .hero { padding: 24px 18px; border-radius: 18px; }
      .plan-card { padding: 18px; }
      .plan-card code { overflow-wrap: anywhere; }
      .filter-form { flex-direction: column; }
      .filter-form .input, .filter-form .select, .filter-form .btn { width: 100%; flex: 1 1 auto; }
      .hero .btn-row { flex-direction: column; align-items: stretch; }
    }
  </style>
</head>
<body>
  <a class="skip-link" href="#conteudo">Pular para o conte\xFAdo</a>
  <header class="site-header">
    <div class="container nav-bar">
      <a class="brand" href="/">
        <img class="brand-logo" src="/brand/logo-72.png" alt="" width="34" height="34" decoding="async" />
        <span>AuraWall</span>
      </a>
      <div class="nav-mobile-actions">
        <a class="nav-cta nav-cta-mobile" href="/#download">Baixar</a>
        <button type="button" class="nav-toggle" aria-expanded="false" aria-controls="site-nav" aria-label="Abrir menu de navega\xE7\xE3o">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true">
            <line x1="4" y1="7" x2="20" y2="7"></line>
            <line x1="4" y1="12" x2="20" y2="12"></line>
            <line x1="4" y1="17" x2="20" y2="17"></line>
          </svg>
        </button>
      </div>
      <nav class="nav-links" id="site-nav" aria-label="Navega\xE7\xE3o principal">
        <a href="/">In\xEDcio</a>
        <a href="/galeria">Cat\xE1logo Web</a>
        <a href="/pro">AuraWall Pro</a>
        <a href="/sobre">Sobre</a>
        <a href="/contato">Contato</a>
        <a class="nav-cta nav-cta-desktop" href="/#download">Baixar App</a>
      </nav>
    </div>
  </header>

  <main class="container" id="conteudo">
    ${opts.bodyHtml}
  </main>

  <footer class="site-footer">
    <div class="container footer-inner">
      <div class="footer-brand">
        <img class="footer-logo" src="/brand/logo-72.png" alt="" width="28" height="28" decoding="async" />
        <span>\xA9 ${(/* @__PURE__ */ new Date()).getFullYear()} AuraWall Studio \u2014 Windows & Linux Desktop</span>
      </div>
      <nav class="footer-links" aria-label="Links do rodap\xE9">
        <a href="/galeria">Cat\xE1logo</a>
        <a href="/pro">AuraWall Pro</a>
        <a href="/privacidade">Privacidade & AdSense</a>
        <a href="/termos">Termos & DMCA</a>
        <a href="/sobre">Sobre</a>
        <a href="/contato">Contato</a>
      </nav>
    </div>
  </footer>
  <script>
    (() => {
      const btn = document.querySelector('.nav-toggle');
      const nav = document.getElementById('site-nav');
      if (!btn || !nav) return;
      const setOpen = (open) => {
        nav.classList.toggle('is-open', open);
        btn.setAttribute('aria-expanded', String(open));
        btn.setAttribute('aria-label', open ? 'Fechar menu de navega\xE7\xE3o' : 'Abrir menu de navega\xE7\xE3o');
      };
      btn.addEventListener('click', () => setOpen(!nav.classList.contains('is-open')));
      nav.querySelectorAll('a').forEach((a) => a.addEventListener('click', () => setOpen(false)));
      document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && nav.classList.contains('is-open')) setOpen(false);
      });
    })();
  </script>
</body>
</html>`;
}
function configBaseUrl(baseUrl) {
  return baseUrl.replace(/\/+$/, "");
}
function renderCatalogFilters(actionPath, anchor, filters, popularTags) {
  const qVal = filters.q || "";
  const typeVal = filters.mediaType || "all";
  const sortVal = filters.sort || "recent";
  const tagsHtml = popularTags.length > 0 ? `<div class="tags-row">
          <span style="font-size:0.8rem;color:var(--muted);">Tags populares:</span>
          <a class="tag-pill ${!filters.tag ? "active" : ""}" href="${actionPath}${anchor}">Todas</a>
          ${popularTags.slice(0, 12).map((t) => {
    const href = `${actionPath}${buildCatalogQueryString({
      q: filters.q,
      tag: filters.tag === t.tag ? "" : t.tag,
      mediaType: filters.mediaType,
      sort: filters.sort
    })}${anchor}`;
    return `<a class="tag-pill ${filters.tag === t.tag ? "active" : ""}" href="${escapeHtml(
      href
    )}">#${escapeHtml(t.tag)} (${t.count})</a>`;
  }).join("")}
        </div>` : "";
  return `
    <form class="filter-form" method="GET" action="${escapeHtml(actionPath)}${escapeHtml(anchor)}">
      <label class="sr-only" for="catalog-search">Buscar wallpapers</label>
      <input class="input" id="catalog-search" type="search" name="q" aria-label="Buscar wallpapers" value="${escapeHtml(
    qVal
  )}" placeholder="Buscar wallpapers por nome, descri\xE7\xE3o, tag ou autor..." />
      ${filters.tag ? `<input type="hidden" name="tag" value="${escapeHtml(filters.tag)}" />` : ""}
      <select class="select" name="mediaType" aria-label="Formato">
        <option value="all" ${typeVal === "all" ? "selected" : ""}>Todos os formatos</option>
        <option value="video" ${typeVal === "video" ? "selected" : ""}>Somente V\xEDdeos</option>
        <option value="gif" ${typeVal === "gif" ? "selected" : ""}>Somente GIFs</option>
      </select>
      <select class="select" name="sort" aria-label="Ordena\xE7\xE3o">
        <option value="recent" ${sortVal === "recent" ? "selected" : ""}>Mais recentes</option>
        <option value="popular" ${sortVal === "popular" ? "selected" : ""}>Mais baixados</option>
        <option value="likes" ${sortVal === "likes" ? "selected" : ""}>Mais curtidos</option>
      </select>
      <button class="btn btn-primary btn-sm" type="submit">Buscar</button>
    </form>
    ${tagsHtml}`;
}
function renderWallpaperCards(items, headingTag = "h3") {
  if (items.length === 0) {
    return `
      <div class="card" style="text-align:center;padding:38px 20px;">
        <${headingTag}>Nenhum wallpaper encontrado no cat\xE1logo ainda</${headingTag}>
        <p style="margin-top:8px;">
          Abra o aplicativo AuraWall Desktop, importe seu v\xEDdeo ou GIF na Biblioteca e publique na aba Comunidade \u2014 ele aparecer\xE1 aqui automaticamente.
        </p>
      </div>`;
  }
  return `
    <div class="catalog-grid">
      ${items.map((item) => {
    const mediaPreview = item.thumbnailUrl ? `<img src="${escapeHtml(item.thumbnailUrl)}" alt="${escapeHtml(item.name)}" loading="lazy" />` : item.mediaType === "gif" ? `<img src="${escapeHtml(item.mediaUrl)}" alt="${escapeHtml(item.name)}" loading="lazy" />` : `<video src="${escapeHtml(item.mediaUrl)}" muted loop playsinline preload="metadata"></video>`;
    return `
            <a class="wp-card" href="/wallpaper/${escapeHtml(item.id)}">
              <div class="wp-thumb">
                ${mediaPreview}
                <span class="wp-badge">${escapeHtml(item.mediaType)} \u2022 ${escapeHtml(
      item.recommendedPlaybackMode
    )}</span>
              </div>
              <div class="wp-body">
                <div>
                  <${headingTag} class="wp-title">${escapeHtml(item.name)}</${headingTag}>
                  <p class="wp-desc">${escapeHtml(
      item.description || "Dispon\xEDvel tamb\xE9m diretamente na aba Comunidade do AuraWall Desktop."
    )}</p>
                </div>
                <div class="wp-meta">
                  <span>\u2665 ${item.likesCount} \u2022 \u2193 ${item.downloadsCount}</span>
                  <span>${escapeHtml(item.authorName || "Comunidade")}</span>
                </div>
              </div>
            </a>`;
  }).join("")}
    </div>`;
}
function renderLandingPage(params) {
  const { config: config2, catalog, popularTags, filters } = params;
  const bodyHtml = `
    <section class="hero">
      <div class="hero-kicker">Windows 10/11 (Microsoft Store) \u2022 Ubuntu / Linux (Snap & AppImage)</div>
      <h1>Transforme seu Desktop com V\xEDdeos, GIFs e Prote\xE7\xE3o de Tela em Alta Defini\xE7\xE3o</h1>
      <p>
        O <strong>AuraWall</strong> aplica pap\xE9is de parede animados em MP4, WebM ou GIF atr\xE1s dos seus \xEDcones sem consumir bateria em jogos em tela cheia, inclui modo <strong>Boomerang HD</strong> sem travamentos e sincroniza em tempo real com o cat\xE1logo da comunidade abaixo.
      </p>
      <div class="btn-row">
        <a class="btn btn-primary" href="${escapeHtml(
    normalizeUrl(config2.windowsDownloadUrl)
  )}" download>Baixar para Windows (.exe)</a>
        <a class="btn btn-secondary" href="${escapeHtml(
    normalizeUrl(config2.linuxDebDownloadUrl)
  )}" download>Baixar para Ubuntu (.deb)</a>
        <a class="btn btn-secondary" href="#download">Outros formatos Linux</a>
        <a class="btn btn-secondary" href="#catalogo">Explorar Wallpapers</a>
        <a class="btn btn-pro" href="/pro">Conhecer AuraWall Pro</a>
      </div>
    </section>

    <section class="features-grid" aria-label="Recursos principais">
      <div class="card">
        <h2>V\xEDdeos e GIFs no Plano de Fundo</h2>
        <p>Renderiza\xE7\xE3o leve acelerada por GPU com suporte a m\xFAltiplos monitores (Duplicar, Estender ou por tela).</p>
      </div>
      <div class="card">
        <h2>Boomerang HD sem Engasgos</h2>
        <p>Pr\xE9-processamento de ida e volta com FFmpeg para loops perfeitos e suaves no desktop e screensaver.</p>
      </div>
      <div class="card">
        <h2>Pausa Autom\xE1tica Inteligente</h2>
        <p>Pausa o papel de parede e suprime a prote\xE7\xE3o de tela quando voc\xEA joga ou assiste v\xEDdeos em tela cheia.</p>
      </div>
      <div class="card">
        <h2>Sincronizado com o Aplicativo</h2>
        <p>Todos os itens listados neste cat\xE1logo web tamb\xE9m aparecem na aba Comunidade dentro do AuraWall Desktop.</p>
      </div>
    </section>

    <section class="section" id="download">
      <div class="section-head">
        <div>
          <h2>Baixar AuraWall Desktop</h2>
          <p>Download direto dos instaladores oficiais para Windows 10/11 e Ubuntu / Linux (x64).</p>
        </div>
        <a class="btn btn-secondary btn-sm" href="${escapeHtml(
    normalizeUrl(config2.releasesPageUrl)
  )}" target="_blank" rel="noopener noreferrer">Ver Release no GitHub \u2192</a>
      </div>
      <div class="plans-grid">
        <div class="plan-card">
          <h3>Windows 10/11 (x64)</h3>
          <p style="margin:6px 0 14px;color:var(--muted);font-size:0.9rem;">
            Instalador padr\xE3o para desktop (<code>AuraWall-Setup-1.0.3-x64.exe</code>) j\xE1 conectado ao cat\xE1logo oficial.
          </p>
          <div class="btn-row">
            <a class="btn btn-primary btn-sm" href="${escapeHtml(
    normalizeUrl(config2.windowsDownloadUrl)
  )}" download>Baixar .exe (Windows)</a>
          </div>
          <p style="margin:10px 0 0;color:var(--muted);font-size:0.8rem;">Como o instalador <code>.exe</code> ainda n\xE3o possui certificado pago, o Windows Defender SmartScreen pode exibir um alerta: clique em <strong>Mais informa\xE7\xF5es</strong> \u2192 <strong>Executar assim mesmo</strong>.</p>
          <p style="margin:8px 0 0;color:var(--muted);font-size:0.8rem;">Assinatura digital Open Source gratuita por <a href="https://signpath.io/" target="_blank" rel="noopener noreferrer" style="color:var(--cyan);text-decoration:underline;">SignPath.io</a>, certificado por <a href="https://signpath.org/" target="_blank" rel="noopener noreferrer" style="color:var(--cyan);text-decoration:underline;">SignPath Foundation</a> (Free code signing provided by SignPath.io, certificate by SignPath Foundation).</p>
        </div>
        <div class="plan-card">
          <h3>Ubuntu / Linux (x64)</h3>
          <p style="margin:6px 0 12px;color:var(--muted);font-size:0.9rem;">
            Escolha o formato ideal para sua distribui\xE7\xE3o Ubuntu ou derivada:
          </p>
          <div class="btn-row" style="margin-bottom:12px;">
            <a class="btn btn-primary btn-sm" href="${escapeHtml(
    normalizeUrl(config2.linuxDebDownloadUrl)
  )}" download>Ubuntu / Debian (.deb) \u2014 Recomendado</a>
            <a class="btn btn-secondary btn-sm" href="${escapeHtml(
    normalizeUrl(config2.linuxAppImageDownloadUrl)
  )}" download>Port\xE1til (.AppImage)</a>
            <a class="btn btn-secondary btn-sm" href="${escapeHtml(
    normalizeUrl(config2.linuxSnapDownloadUrl)
  )}" download>Pacote Snap (.snap)</a>
          </div>
          <p style="margin:0;color:var(--muted);font-size:0.82rem;">
            Instala\xE7\xE3o r\xE1pida no Ubuntu: <code>sudo apt install ./aurawall_1.0.3_amd64.deb</code>
          </p>
          <p style="margin:8px 0 0;color:var(--muted);font-size:0.8rem;">
            Compat\xEDvel com <strong>Ubuntu 24.04 / 26.04 (GNOME Wayland e X11)</strong>: ao abrir o AuraWall pela primeira vez, ele instala a extens\xE3o GNOME integrada; fa\xE7a <strong>logout/login 1 vez</strong> para ativar o Live Wallpaper atr\xE1s dos \xEDcones. Est\xFAdio e Prote\xE7\xE3o de Tela funcionam imediatamente.
          </p>
        </div>
      </div>
    </section>

    ${renderAdSlot(config2, config2.adsenseSlotHeader, "An\xFAncio do topo")}

    <section class="section" id="catalogo">
      <div class="section-head">
        <div>
          <h2>Cat\xE1logo da Comunidade (${catalog.total})</h2>
          <p>Busque pap\xE9is de parede animados abaixo \u2014 todos tamb\xE9m dispon\xEDveis dentro do programa AuraWall.</p>
        </div>
        <a class="btn btn-secondary btn-sm" href="/galeria">Abrir cat\xE1logo completo \u2192</a>
      </div>

      ${renderCatalogFilters("/", "#catalogo", filters, popularTags)}
      ${renderWallpaperCards(catalog.items)}
    </section>

    ${renderAdSlot(config2, config2.adsenseSlotCatalog, "An\xFAncio do cat\xE1logo")}

    <section class="section">
      <div class="section-head">
        <div>
          <h2>Gratuito vs. AuraWall Pro</h2>
          <p>Use todos os recursos de plano de fundo de gra\xE7a ou ative uma chave Pro para remover banners no Est\xFAdio.</p>
        </div>
      </div>
      <div class="plans-grid">
        <div class="plan-card">
          <h3>AuraWall Gratuito</h3>
          <ul>
            <li>V\xEDdeos e GIFs no plano de fundo e prote\xE7\xE3o de tela</li>
            <li>Modo Boomerang HD com FFmpeg e multi-monitores</li>
            <li>Download e envio ilimitados na Comunidade</li>
            <li>Suporte ao projeto mantido por an\xFAncios discretos no Est\xFAdio e Web</li>
          </ul>
          <a class="btn btn-secondary btn-sm" href="/galeria">Explorar gr\xE1tis</a>
        </div>
        <div class="plan-card pro">
          <h3>AuraWall Pro</h3>
          <ul>
            <li><strong>100% livre de an\xFAncios</strong> na janela do AuraWall Studio</li>
            <li>Ativa\xE7\xE3o instant\xE2nea por chave de licen\xE7a dentro de Configura\xE7\xF5es</li>
            <li>Funciona no Windows e no Ubuntu / Linux</li>
            <li>Apoia diretamente novas atualiza\xE7\xF5es e hospedagem da comunidade</li>
          </ul>
          <a class="btn btn-pro btn-sm" href="/pro">Obter chave Pro</a>
        </div>
      </div>
    </section>`;
  return renderLayout({
    title: "AuraWall \u2014 Live Wallpapers Animados, Screensaver e Cat\xE1logo Online",
    description: "Baixe v\xEDdeos e GIFs animados para papel de parede e prote\xE7\xE3o de tela no Windows e Ubuntu Linux, com modo Boomerang HD e galeria da comunidade.",
    canonicalPath: "/",
    config: config2,
    bodyHtml
  });
}
function renderCatalogPage(params) {
  const { config: config2, catalog, popularTags, filters } = params;
  const prevHref = catalog.page > 1 ? `/galeria${buildCatalogQueryString({ ...filters, page: catalog.page - 1 })}` : null;
  const nextHref = catalog.page < catalog.totalPages ? `/galeria${buildCatalogQueryString({ ...filters, page: catalog.page + 1 })}` : null;
  const bodyHtml = `
    <div class="section-head" style="margin-top:0;">
      <div>
        <h1 style="margin:0;font-size:1.85rem;">Cat\xE1logo da Comunidade</h1>
        <p>${catalog.total} pap\xE9is de parede dispon\xEDveis online e dentro da aba Comunidade do AuraWall Desktop.</p>
      </div>
      <a class="btn btn-pro btn-sm" href="/pro">Usar sem an\xFAncios (Pro)</a>
    </div>

    ${renderAdSlot(config2, config2.adsenseSlotHeader, "An\xFAncio superior do cat\xE1logo")}
    ${renderCatalogFilters("/galeria", "", filters, popularTags)}
    ${renderWallpaperCards(catalog.items, "h2")}
    ${renderAdSlot(config2, config2.adsenseSlotCatalog, "An\xFAncio inferior do cat\xE1logo")}

    <div class="pagination">
      ${prevHref ? `<a class="btn btn-secondary btn-sm" href="${escapeHtml(prevHref)}">\u2190 Anterior</a>` : ""}
      <span style="align-self:center;color:var(--muted);font-size:0.85rem;">P\xE1gina ${catalog.page} de ${catalog.totalPages}</span>
      ${nextHref ? `<a class="btn btn-secondary btn-sm" href="${escapeHtml(nextHref)}">Pr\xF3xima \u2192</a>` : ""}
    </div>`;
  return renderLayout({
    title: "Cat\xE1logo Web \u2014 AuraWall Live Wallpapers",
    description: "Pesquise v\xEDdeos e GIFs animados enviados pela comunidade para o AuraWall no Windows e Linux.",
    canonicalPath: "/galeria",
    config: config2,
    bodyHtml
  });
}
function renderWallpaperDetailPage(params) {
  const { config: config2, item } = params;
  if (!item) {
    return renderLayout({
      title: "Wallpaper n\xE3o encontrado \u2014 AuraWall",
      description: "O papel de parede solicitado n\xE3o foi encontrado no cat\xE1logo.",
      canonicalPath: "/galeria",
      config: config2,
      bodyHtml: `
        <div class="prose">
          <h1>Wallpaper n\xE3o encontrado</h1>
          <p>Este item pode ter sido removido pelo autor ou por modera\xE7\xE3o de direitos autorais.</p>
          <a class="btn btn-primary btn-sm" href="/galeria">Voltar ao cat\xE1logo</a>
        </div>`
    });
  }
  const player = item.mediaType === "gif" ? `<img src="${escapeHtml(item.mediaUrl)}" alt="${escapeHtml(item.name)}" />` : `<video src="${escapeHtml(item.mediaUrl)}" controls autoplay loop muted playsinline></video>`;
  const tagsMarkup = item.tags.length > 0 ? `<div class="tags-row" style="margin-top:12px;">
          ${item.tags.map(
    (t) => `<a class="tag-pill" href="/galeria?tag=${encodeURIComponent(t)}">#${escapeHtml(t)}</a>`
  ).join("")}
        </div>` : "";
  const sizeMb = (item.fileSize / (1024 * 1024)).toFixed(2);
  const bodyHtml = `
    <div style="margin-bottom:16px;">
      <a class="btn btn-secondary btn-sm" href="/galeria">\u2190 Voltar ao cat\xE1logo</a>
    </div>

    <div class="detail-box">
      <div class="detail-media">${player}</div>
      <div class="detail-info">
        <h1 style="margin:0 0 8px;font-size:1.6rem;">${escapeHtml(item.name)}</h1>
        <p style="margin:0;color:var(--muted);">
          Enviado por <strong>${escapeHtml(item.authorName || "Criador da Comunidade")}</strong> \u2022
          Formato: <strong>${escapeHtml(item.mediaType.toUpperCase())}</strong> (${sizeMb} MB) \u2022
          Modo recomendado: <strong>${escapeHtml(item.recommendedPlaybackMode)}</strong> \u2022
          \u2665 ${item.likesCount} curtidas \u2022 \u2193 ${item.downloadsCount} downloads
        </p>
        ${item.description ? `<p style="margin-top:14px;">${escapeHtml(item.description)}</p>` : ""}
        ${tagsMarkup}

        <div class="btn-row" style="margin-top:18px;">
          <a class="btn btn-primary" href="${escapeHtml(item.mediaUrl)}" download>Baixar arquivo (${escapeHtml(
    item.mediaType.toUpperCase()
  )})</a>
          <a class="btn btn-secondary" href="/#download">Baixar AuraWall Desktop</a>
        </div>
        <p style="margin-top:12px;font-size:0.84rem;color:var(--muted);">
          Dica: no AuraWall Desktop, procure por <strong>${escapeHtml(item.name)}</strong> na aba <strong>Comunidade</strong> e clique em <strong>Baixar e Usar</strong> para aplicar com um clique.
        </p>
      </div>
    </div>

    ${renderAdSlot(config2, config2.adsenseSlotDetail, "An\xFAncio na p\xE1gina do wallpaper")}`;
  return renderLayout({
    title: `${item.name} \u2014 Cat\xE1logo AuraWall`,
    description: item.description || `Baixe ${item.name} para usar como papel de parede animado no AuraWall.`,
    canonicalPath: `/wallpaper/${encodeURIComponent(item.id)}`,
    config: config2,
    bodyHtml,
    ogImageUrl: item.thumbnailUrl || void 0,
    ogImageAlt: item.name
  });
}
function renderProPage(config2) {
  const ctaHtml = config2.proCheckoutUrl ? `<a class="btn btn-pro" href="${escapeHtml(
    normalizeUrl(config2.proCheckoutUrl)
  )}" target="_blank" rel="noopener noreferrer">Adquirir Licen\xE7a AuraWall Pro</a>` : `<a class="btn btn-pro" href="/contato">Solicitar Chave AuraWall Pro</a>`;
  const bodyHtml = `
    <div class="prose" style="max-width:920px;">
      <span class="ad-label" style="margin-bottom:12px;">Vers\xE3o Pro sem an\xFAncios</span>
      <h1>AuraWall Pro</h1>
      <p>
        O aplicativo AuraWall \xE9 gratuito com todas as fun\xE7\xF5es de Live Wallpaper e Prote\xE7\xE3o de Tela. Adquirindo uma chave <strong>AuraWall Pro</strong>, voc\xEA remove permanentemente os banners de an\xFAncio dentro do AuraWall Studio.
      </p>

      <h2>O que voc\xEA recebe com a licen\xE7a Pro</h2>
      <ul>
        <li>Remo\xE7\xE3o completa dos banners promocionais dentro da janela do Est\xFAdio.</li>
        <li>Chave de ativa\xE7\xE3o \xFAnica validada diretamente pelo servidor oficial do AuraWall.</li>
        <li>Compat\xEDvel com Windows 10/11 e Ubuntu / Linux.</li>
        <li>Ajuda a custear servidores, banda de downloads da comunidade e novas atualiza\xE7\xF5es.</li>
      </ul>

      <div class="btn-row" style="margin:22px 0;">
        ${ctaHtml}
        <a class="btn btn-secondary" href="/galeria">Explorar Cat\xE1logo Gr\xE1tis</a>
      </div>

      <h2>Como ativar no aplicativo</h2>
      <p>
        Ap\xF3s receber sua chave no formato <code>AURA-XXXX-XXXX-XXXX</code>, abra o AuraWall Desktop, v\xE1 em <strong>Configura\xE7\xF5es \u2192 AuraWall Pro</strong>, cole a chave e clique em <strong>Ativar Licen\xE7a Pro</strong>.
      </p>
    </div>`;
  return renderLayout({
    title: "AuraWall Pro \u2014 Remova an\xFAncios e apoie o projeto",
    description: "Adquira uma licen\xE7a AuraWall Pro para remover an\xFAncios do Est\xFAdio no Windows e Linux.",
    canonicalPath: "/pro",
    config: config2,
    bodyHtml
  });
}
function renderPrivacyPage(config2) {
  const bodyHtml = `
    <article class="prose">
      <h1>Pol\xEDtica de Privacidade</h1>
      <p><strong>\xDAltima atualiza\xE7\xE3o:</strong> ${(/* @__PURE__ */ new Date()).toISOString().slice(0, 10)}</p>
      <p>
        Esta Pol\xEDtica de Privacidade explica como o site e o aplicativo desktop <strong>AuraWall</strong> tratam dados t\xE9cnicos e cookies em conformidade com a LGPD e com as pol\xEDticas do Google AdSense.
      </p>

      <h2>1. Cookies e Publicidade (Google AdSense)</h2>
      <p>
        Este site pode exibir an\xFAncios fornecidos pelo <strong>Google AdSense</strong>. Fornecedores terceiros, incluindo o Google, usam cookies para veicular an\xFAncios com base em visitas anteriores a este ou a outros sites na internet.
      </p>
      <p>
        O uso de cookies de publicidade permite que o Google e seus parceiros apresentem an\xFAncios aos usu\xE1rios com base na visita ao AuraWall e/ou outros sites. Voc\xEA pode desativar a publicidade personalizada acessando as <a href="https://adssettings.google.com" target="_blank" rel="noopener noreferrer" style="color:var(--cyan);text-decoration:underline;">Configura\xE7\xF5es de an\xFAncios do Google</a>.
      </p>

      <h2>2. Dados coletados pelo servidor da Comunidade</h2>
      <ul>
        <li><strong>Identificador t\xE9cnico de instala\xE7\xE3o (<code>clientId</code>):</strong> UUID aleat\xF3rio gerado localmente para controlar curtidas \xFAnicas (1 por instala\xE7\xE3o) e ativa\xE7\xE3o de licen\xE7a Pro, sem exigir nome real ou login obrigat\xF3rio.</li>
        <li><strong>Uploads p\xFAblicos:</strong> Nome, descri\xE7\xE3o opcional, tags, apelido opcional e registro de aceite dos Termos de Direitos Autorais (al\xE9m de hash criptogr\xE1fico resumido do IP para preven\xE7\xE3o de abuso e spam).</li>
        <li><strong>Den\xFAncias DMCA:</strong> Motivo, detalhes e contato opcional informados voluntariamente por quem reportar conte\xFAdo.</li>
      </ul>

      <h2>3. Aplicativo Desktop</h2>
      <p>
        Suas m\xEDdias locais, configura\xE7\xF5es de papel de parede e prote\xE7\xE3o de tela permanecem armazenadas apenas no seu dispositivo. O AuraWall n\xE3o coleta arquivos pessoais nem hist\xF3rico de navega\xE7\xE3o fora do aplicativo.
      </p>

      <h2>4. Contato</h2>
      <p>
        Para d\xFAvidas sobre privacidade ou remo\xE7\xE3o de dados, escreva para <a href="mailto:${escapeHtml(
    config2.contactEmail
  )}" style="color:var(--cyan);text-decoration:underline;">${escapeHtml(config2.contactEmail)}</a>.
      </p>
    </article>`;
  return renderLayout({
    title: "Pol\xEDtica de Privacidade \u2014 AuraWall",
    description: "Pol\xEDtica de Privacidade do AuraWall Web e Desktop, cookies do Google AdSense e LGPD.",
    canonicalPath: "/privacidade",
    config: config2,
    bodyHtml
  });
}
function renderTermsPage(config2, terms) {
  const bodyHtml = `
    <article class="prose">
      <h1>Termos de Uso, Direitos Autorais e DMCA</h1>
      <p><strong>Vers\xE3o vigente dos termos de envio:</strong> ${escapeHtml(terms.version)}</p>
      <pre class="terms-text">${escapeHtml(terms.text)}</pre>

      <h2>Uso do Cat\xE1logo Web e Licen\xE7as AuraWall Pro</h2>
      <p>
        Cada licen\xE7a <strong>AuraWall Pro</strong> \xE9 pessoal e vinculada ao dispositivo ativado, podendo ser revogada em caso de compartilhamento p\xFAblico indevido ou fraude de pagamento.
      </p>

      <h2>Canal DMCA e Remo\xE7\xE3o de Conte\xFAdo</h2>
      <p>
        Caso identifique qualquer conte\xFAdo que viole seus direitos autorais, utilize o bot\xE3o <strong>Denunciar</strong> no aplicativo ou envie notifica\xE7\xE3o detalhada com o link/ID do item para <a href="mailto:${escapeHtml(
    config2.contactEmail
  )}" style="color:var(--cyan);text-decoration:underline;">${escapeHtml(config2.contactEmail)}</a>.
      </p>
    </article>`;
  return renderLayout({
    title: "Termos de Uso e Direitos Autorais \u2014 AuraWall",
    description: "Termos de Uso, Direitos Autorais e pol\xEDtica DMCA da comunidade AuraWall.",
    canonicalPath: "/termos",
    config: config2,
    bodyHtml
  });
}
function renderAboutPage(config2) {
  const bodyHtml = `
    <article class="prose">
      <h1>Sobre o AuraWall</h1>
      <p>
        O <strong>AuraWall</strong> nasceu para oferecer uma alternativa moderna, leve e multiplataforma para pap\xE9is de parede animados (MP4, WebM, GIF e WebP) e prote\xE7\xE3o de tela no <strong>Windows 10/11</strong> e no <strong>Ubuntu / Linux</strong>.
      </p>
      <h2>Principais diferenciais</h2>
      <ul>
        <li>Anexa\xE7\xE3o nativa ao Desktop no Windows 10/11 (incluindo Windows 11 24H2+) e suporte X11 no Linux.</li>
        <li>Modo Boomerang HD processado localmente com FFmpeg sem travamentos de loop reverso.</li>
        <li>Pausa autom\xE1tica real ao detectar jogos e v\xEDdeos em tela cheia.</li>
        <li>Cat\xE1logo unificado entre o site web e o aplicativo desktop.</li>
      </ul>
      <div class="btn-row" style="margin-top:20px;">
        <a class="btn btn-primary btn-sm" href="/galeria">Explorar Cat\xE1logo</a>
        <a class="btn btn-secondary btn-sm" href="/contato">Falar com a equipe</a>
      </div>
    </article>`;
  return renderLayout({
    title: "Sobre o AuraWall",
    description: "Conhe\xE7a o AuraWall: pap\xE9is de parede animados e prote\xE7\xE3o de tela para Windows e Linux.",
    canonicalPath: "/sobre",
    config: config2,
    bodyHtml
  });
}
function renderContactPage(config2) {
  const bodyHtml = `
    <article class="prose">
      <h1>Contato & Suporte</h1>
      <p>Entre em contato com a equipe do AuraWall para suporte t\xE9cnico, compra de licen\xE7as AuraWall Pro, parcerias comerciais ou notifica\xE7\xF5es de direitos autorais (DMCA).</p>
      <h2>Canais oficiais</h2>
      <ul>
        <li><strong>E-mail de suporte e DMCA:</strong> <a href="mailto:${escapeHtml(
    config2.contactEmail
  )}" style="color:var(--cyan);text-decoration:underline;">${escapeHtml(config2.contactEmail)}</a></li>
        <li><strong>Reposit\xF3rio oficial:</strong> <a href="https://github.com/DeboraAlmeidaDevelopment/aura-wall" target="_blank" rel="noopener noreferrer" style="color:var(--cyan);text-decoration:underline;">github.com/DeboraAlmeidaDevelopment/aura-wall</a></li>
      </ul>
    </article>`;
  return renderLayout({
    title: "Contato \u2014 AuraWall",
    description: "Fale com o suporte do AuraWall para d\xFAvidas, licen\xE7as Pro ou solicita\xE7\xF5es DMCA.",
    canonicalPath: "/contato",
    config: config2,
    bodyHtml
  });
}

// src/app.ts
function createMemoryRateLimiter(maxRequests, windowMs) {
  const buckets = /* @__PURE__ */ new Map();
  return (req, res, next) => {
    const key = req.ip || "local";
    const now = Date.now();
    const existing = buckets.get(key);
    if (!existing || existing.resetAt <= now) {
      buckets.set(key, { count: 1, resetAt: now + windowMs });
      next();
      return;
    }
    if (existing.count >= maxRequests) {
      res.status(429).json({
        error: "Muitas requisi\xE7\xF5es em sequ\xEAncia. Tente novamente em alguns instantes."
      });
      return;
    }
    existing.count += 1;
    next();
  };
}
function resolveRequestBaseUrl(req, configuredBaseUrl) {
  if (configuredBaseUrl) {
    return configuredBaseUrl;
  }
  const protocol = req.protocol || "http";
  const host = req.get("host") || "localhost:4000";
  return `${protocol}://${host}`;
}
function hashIp(ip) {
  if (!ip) return null;
  return crypto.createHash("sha256").update(ip).digest("hex").slice(0, 24);
}
function extractClientId(req) {
  const raw = req.header("x-client-id") ?? (typeof req.body?.clientId === "string" ? req.body.clientId : void 0) ?? (typeof req.query.clientId === "string" ? req.query.clientId : void 0);
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim();
  if (trimmed.length < 4 || trimmed.length > 128) return null;
  return trimmed;
}
function streamFileWithRange(req, res, filePath, mimeType) {
  if (!fs3.existsSync(filePath)) {
    res.status(404).json({ error: "Arquivo n\xE3o encontrado no armazenamento." });
    return;
  }
  const stat = fs3.statSync(filePath);
  const totalSize = stat.size;
  const rangeHeader = req.headers.range;
  res.setHeader("Accept-Ranges", "bytes");
  res.setHeader("Content-Type", mimeType);
  res.setHeader("Cache-Control", "public, max-age=86400");
  res.setHeader("Cross-Origin-Resource-Policy", "cross-origin");
  if (!rangeHeader) {
    res.setHeader("Content-Length", totalSize);
    fs3.createReadStream(filePath).pipe(res);
    return;
  }
  const match = /^bytes=(\d*)-(\d*)$/.exec(rangeHeader.trim());
  if (!match) {
    res.status(416).setHeader("Content-Range", `bytes */${totalSize}`).end();
    return;
  }
  const start = match[1] ? Number(match[1]) : 0;
  const end = match[2] ? Math.min(Number(match[2]), totalSize - 1) : totalSize - 1;
  if (!Number.isFinite(start) || !Number.isFinite(end) || start > end || start >= totalSize) {
    res.status(416).setHeader("Content-Range", `bytes */${totalSize}`).end();
    return;
  }
  const chunkSize = end - start + 1;
  res.status(206);
  res.setHeader("Content-Range", `bytes ${start}-${end}/${totalSize}`);
  res.setHeader("Content-Length", chunkSize);
  fs3.createReadStream(filePath, { start, end }).pipe(res);
}
function extractAdminToken(req) {
  const headerKey = req.header("x-admin-key");
  if (typeof headerKey === "string" && headerKey.trim()) {
    return headerKey.trim();
  }
  const auth = req.header("authorization");
  if (typeof auth === "string") {
    const match = /^Bearer\s+(.+)$/i.exec(auth.trim());
    if (match?.[1]?.trim()) {
      return match[1].trim();
    }
  }
  return null;
}
function timingSafeSecretEquals(provided, expected) {
  const providedBuf = Buffer.from(provided, "utf8");
  const expectedBuf = Buffer.from(expected, "utf8");
  if (providedBuf.length !== expectedBuf.length) {
    return false;
  }
  return crypto.timingSafeEqual(providedBuf, expectedBuf);
}
function createApp(options) {
  const maxUploadBytes = options.maxUploadBytes ?? 50 * 1024 * 1024;
  const storage = new StorageService(options.dataDir);
  const repo2 = new WallpaperRepository(path4.join(options.dataDir, "aurawall.db"));
  const app2 = express();
  if (options.trustProxy !== false) {
    app2.set("trust proxy", 1);
  }
  app2.use(
    helmet({
      contentSecurityPolicy: false,
      crossOriginResourcePolicy: { policy: "cross-origin" }
    })
  );
  app2.use(cors({ origin: options.corsOrigin || "*" }));
  app2.use(express.json({ limit: "1mb" }));
  const currentDir = path4.dirname(fileURLToPath(import.meta.url));
  const publicDirCandidates = [
    path4.resolve(currentDir, "../public"),
    path4.resolve(currentDir, "./public"),
    path4.resolve(process.cwd(), "public"),
    path4.resolve(process.cwd(), "apps/server/public")
  ];
  const publicDir = publicDirCandidates.find((dir) => fs3.existsSync(dir));
  if (publicDir) {
    app2.use(
      express.static(publicDir, {
        maxAge: "30d",
        setHeaders: (res, filePath) => {
          res.setHeader("Cross-Origin-Resource-Policy", "cross-origin");
          const normalized = filePath.replace(/\\/g, "/");
          if (normalized.includes("/brand/")) {
            res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
          } else {
            res.setHeader("Cache-Control", "public, max-age=2592000");
          }
        }
      })
    );
  }
  const uploadMiddleware = multer({
    dest: storage.tempDir,
    limits: {
      fileSize: maxUploadBytes,
      files: 2
    }
  });
  const uploadRateLimit = createMemoryRateLimiter(60, 15 * 60 * 1e3);
  const reportRateLimit = createMemoryRateLimiter(30, 15 * 60 * 1e3);
  const proActivateRateLimit = createMemoryRateLimiter(20, 15 * 60 * 1e3);
  const buildWebConfig = (req) => {
    const linuxFallback = options.linuxDownloadUrl?.trim() || DEFAULT_DOWNLOAD_URLS.linuxDeb;
    return {
      baseUrl: resolveRequestBaseUrl(req, options.publicBaseUrl),
      adsenseClientId: options.adsenseClientId?.trim() || null,
      adsenseSlotHeader: options.adsenseSlotHeader?.trim() || null,
      adsenseSlotCatalog: options.adsenseSlotCatalog?.trim() || null,
      adsenseSlotDetail: options.adsenseSlotDetail?.trim() || null,
      contactEmail: options.contactEmail?.trim() || "contato@aurawall.app",
      proCheckoutUrl: options.proCheckoutUrl?.trim() || null,
      windowsDownloadUrl: options.windowsDownloadUrl?.trim() || DEFAULT_DOWNLOAD_URLS.windows,
      linuxDownloadUrl: linuxFallback,
      linuxDebDownloadUrl: options.linuxDebDownloadUrl?.trim() || linuxFallback,
      linuxAppImageDownloadUrl: options.linuxAppImageDownloadUrl?.trim() || DEFAULT_DOWNLOAD_URLS.linuxAppImage,
      linuxSnapDownloadUrl: options.linuxSnapDownloadUrl?.trim() || DEFAULT_DOWNLOAD_URLS.linuxSnap,
      releasesPageUrl: options.releasesPageUrl?.trim() || DEFAULT_DOWNLOAD_URLS.releasesPage
    };
  };
  const parseCatalogParams = (req) => {
    const q = typeof req.query.q === "string" ? req.query.q : void 0;
    const tag = typeof req.query.tag === "string" ? req.query.tag : void 0;
    const rawType = typeof req.query.mediaType === "string" ? req.query.mediaType : void 0;
    const mediaType = rawType === "video" || rawType === "gif" ? rawType : void 0;
    const rawSort = typeof req.query.sort === "string" ? req.query.sort : "recent";
    const sort = rawSort === "popular" || rawSort === "likes" || rawSort === "recent" ? rawSort : "recent";
    const page = Number(req.query.page || 1);
    return { q, tag, mediaType, sort, page };
  };
  const requireAdmin = (req, res, next) => {
    const configuredKey = options.adminApiKey?.trim();
    if (!configuredKey) {
      res.status(503).json({
        error: "ADMIN_API_KEY n\xE3o configurada no servidor."
      });
      return;
    }
    const provided = extractAdminToken(req);
    if (!provided || !timingSafeSecretEquals(provided, configuredKey)) {
      res.status(401).json({ error: "Chave administrativa ausente ou inv\xE1lida." });
      return;
    }
    next();
  };
  app2.get("/", (req, res) => {
    const accept = (req.header("accept") || "").toLowerCase();
    if (accept.includes("application/json") && !accept.includes("text/html")) {
      res.json({
        ok: true,
        service: "aurawall-community-api",
        health: "/api/health"
      });
      return;
    }
    const webConfig = buildWebConfig(req);
    const filters = parseCatalogParams(req);
    const catalog = repo2.listWallpapers(
      { ...filters, page: 1, limit: 12 },
      webConfig.baseUrl
    );
    const popularTags = repo2.getPopularTags(12);
    res.type("html").send(
      renderLandingPage({
        config: webConfig,
        catalog,
        popularTags,
        filters: {
          q: filters.q,
          tag: filters.tag,
          mediaType: filters.mediaType ?? "all",
          sort: filters.sort
        }
      })
    );
  });
  app2.get("/galeria", (req, res) => {
    const webConfig = buildWebConfig(req);
    const filters = parseCatalogParams(req);
    const catalog = repo2.listWallpapers(
      { ...filters, limit: 24 },
      webConfig.baseUrl
    );
    const popularTags = repo2.getPopularTags(16);
    res.type("html").send(
      renderCatalogPage({
        config: webConfig,
        catalog,
        popularTags,
        filters: {
          q: filters.q,
          tag: filters.tag,
          mediaType: filters.mediaType ?? "all",
          sort: filters.sort
        }
      })
    );
  });
  app2.get("/wallpaper/:id", (req, res) => {
    const webConfig = buildWebConfig(req);
    const row = repo2.findById(String(req.params.id));
    if (!row) {
      res.status(404).type("html").send(renderWallpaperDetailPage({ config: webConfig, item: null }));
      return;
    }
    res.type("html").send(
      renderWallpaperDetailPage({
        config: webConfig,
        item: mapWallpaperRowToDto(row, webConfig.baseUrl)
      })
    );
  });
  app2.get("/pro", (req, res) => {
    res.type("html").send(renderProPage(buildWebConfig(req)));
  });
  app2.get("/privacidade", (req, res) => {
    res.type("html").send(renderPrivacyPage(buildWebConfig(req)));
  });
  app2.get("/termos", (req, res) => {
    res.type("html").send(renderTermsPage(buildWebConfig(req), getCopyrightTerms()));
  });
  app2.get("/sobre", (req, res) => {
    res.type("html").send(renderAboutPage(buildWebConfig(req)));
  });
  app2.get("/contato", (req, res) => {
    res.type("html").send(renderContactPage(buildWebConfig(req)));
  });
  app2.get("/robots.txt", (req, res) => {
    const baseUrl = resolveRequestBaseUrl(req, options.publicBaseUrl).replace(/\/+$/, "");
    res.type("text/plain").send(`User-agent: *
Allow: /
Sitemap: ${baseUrl}/sitemap.xml
`);
  });
  app2.get("/sitemap.xml", (req, res) => {
    const baseUrl = resolveRequestBaseUrl(req, options.publicBaseUrl).replace(/\/+$/, "");
    const escapeXml = (val) => val.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&apos;");
    const staticPaths = ["/", "/galeria", "/pro", "/sobre", "/contato", "/privacidade", "/termos"];
    const urls = staticPaths.map((p) => ({
      loc: `${baseUrl}${p}`
    }));
    const maxDynamic = 500;
    let collected = 0;
    for (let page = 1; collected < maxDynamic && page <= 12; page += 1) {
      const batch = repo2.listWallpapers({ sort: "recent", page, limit: 48 }, baseUrl);
      if (batch.items.length === 0) break;
      for (const item of batch.items) {
        if (collected >= maxDynamic) break;
        urls.push({
          loc: `${baseUrl}/wallpaper/${encodeURIComponent(item.id)}`,
          lastmod: item.createdAt ? item.createdAt.slice(0, 10) : void 0
        });
        collected += 1;
      }
      if (page >= batch.totalPages) break;
    }
    const xml = [
      '<?xml version="1.0" encoding="UTF-8"?>',
      '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
      ...urls.map(
        (entry) => entry.lastmod ? `  <url><loc>${escapeXml(entry.loc)}</loc><lastmod>${escapeXml(entry.lastmod)}</lastmod></url>` : `  <url><loc>${escapeXml(entry.loc)}</loc></url>`
      ),
      "</urlset>"
    ].join("\n");
    res.type("application/xml").send(`${xml}
`);
  });
  app2.get("/ads.txt", (_req, res) => {
    const rawId = options.adsenseClientId?.trim() || "";
    const match = /(pub-\d+)/i.exec(rawId);
    if (match?.[1]) {
      res.type("text/plain").send(`google.com, ${match[1].toLowerCase()}, DIRECT, f08c47fec0942fa0
`);
      return;
    }
    res.type("text/plain").send("# Defina ADSENSE_CLIENT_ID=ca-pub-XXXXXXXXXXXXXXXX nas vari\xE1veis de ambiente.\n");
  });
  app2.get("/api/health", (_req, res) => {
    res.json({
      ok: true,
      service: "aurawall-community-api",
      timestamp: (/* @__PURE__ */ new Date()).toISOString()
    });
  });
  app2.get("/api/terms/copyright", (_req, res) => {
    res.json(getCopyrightTerms());
  });
  app2.get("/api/ads/placements", (req, res) => {
    const slot = typeof req.query.slot === "string" ? req.query.slot : void 0;
    const baseUrl = resolveRequestBaseUrl(req, options.publicBaseUrl).replace(/\/+$/, "");
    const items = repo2.getActiveAds(slot).map((item) => {
      if (item.targetUrl.startsWith("/")) {
        return { ...item, targetUrl: `${baseUrl}${item.targetUrl}` };
      }
      if (item.id === "ad-studio-footer-1" && item.targetUrl === "https://apps.microsoft.com/") {
        return { ...item, targetUrl: `${baseUrl}/galeria` };
      }
      if (item.id === "ad-community-inline-1" && item.targetUrl === "https://learn.microsoft.com/windows/apps/") {
        return { ...item, targetUrl: `${baseUrl}/pro` };
      }
      return item;
    });
    res.json({ items });
  });
  app2.get("/api/wallpapers/tags/popular", (req, res) => {
    const limit = Number(req.query.limit || 16);
    res.json({ tags: repo2.getPopularTags(Number.isFinite(limit) ? limit : 16) });
  });
  app2.get("/api/wallpapers", (req, res) => {
    const q = typeof req.query.q === "string" ? req.query.q : void 0;
    const tag = typeof req.query.tag === "string" ? req.query.tag : void 0;
    const rawType = typeof req.query.mediaType === "string" ? req.query.mediaType : void 0;
    const mediaType = rawType === "video" || rawType === "gif" ? rawType : void 0;
    const rawSort = typeof req.query.sort === "string" ? req.query.sort : "recent";
    const sort = rawSort === "popular" || rawSort === "likes" || rawSort === "recent" ? rawSort : "recent";
    const page = Number(req.query.page || 1);
    const limit = Number(req.query.limit || 20);
    const baseUrl = resolveRequestBaseUrl(req, options.publicBaseUrl);
    const clientId = extractClientId(req);
    res.json(repo2.listWallpapers({ q, tag, mediaType, sort, page, limit }, baseUrl, clientId));
  });
  app2.get("/api/wallpapers/:id", (req, res) => {
    const row = repo2.findById(req.params.id);
    if (!row) {
      res.status(404).json({ error: "Plano de fundo n\xE3o encontrado." });
      return;
    }
    const baseUrl = resolveRequestBaseUrl(req, options.publicBaseUrl);
    const clientId = extractClientId(req);
    const likedByMe = clientId ? repo2.hasClientLiked(row.id, clientId) : false;
    res.json(mapWallpaperRowToDto(row, baseUrl, likedByMe));
  });
  app2.post(
    "/api/wallpapers",
    uploadRateLimit,
    uploadMiddleware.fields([
      { name: "file", maxCount: 1 },
      { name: "thumbnail", maxCount: 1 }
    ]),
    async (req, res) => {
      const files = req.files;
      const mediaFile = files?.file?.[0];
      const thumbFile = files?.thumbnail?.[0];
      const cleanupTemp = async () => {
        await storage.safeUnlink(mediaFile?.path);
        await storage.safeUnlink(thumbFile?.path);
      };
      try {
        if (!mediaFile) {
          await cleanupTemp();
          res.status(400).json({ error: "Selecione um arquivo de v\xEDdeo ou GIF para enviar." });
          return;
        }
        const validation = validateUploadMetadata(req.body ?? {});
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
            error: "Formato de arquivo n\xE3o suportado ou corrompido. Envie apenas MP4, WebM, MOV, MKV, GIF ou WebP v\xE1lido."
          });
          return;
        }
        const id = uuidv4();
        const mediaFileName = `${id}${detected.extension}`;
        await storage.promoteTempFile(mediaFile.path, storage.mediaDir, mediaFileName);
        let thumbnailName = null;
        if (thumbFile) {
          const thumbExt = thumbFile.mimetype === "image/png" ? ".png" : ".jpg";
          thumbnailName = `${id}${thumbExt}`;
          await storage.promoteTempFile(thumbFile.path, storage.thumbsDir, thumbnailName);
        }
        const created = repo2.insertWallpaper({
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
          copyrightAcceptedAt: (/* @__PURE__ */ new Date()).toISOString(),
          uploaderIpHash: hashIp(req.ip),
          createdAt: (/* @__PURE__ */ new Date()).toISOString()
        });
        const baseUrl = resolveRequestBaseUrl(req, options.publicBaseUrl);
        res.status(201).json(mapWallpaperRowToDto(created, baseUrl));
      } catch (err) {
        await cleanupTemp();
        console.error("[AuraWall Server] Erro no upload:", err);
        res.status(500).json({ error: "Erro interno ao processar publica\xE7\xE3o do plano de fundo." });
      }
    }
  );
  app2.get("/api/wallpapers/:id/media", (req, res) => {
    const row = repo2.findById(req.params.id);
    if (!row) {
      res.status(404).json({ error: "Plano de fundo n\xE3o encontrado." });
      return;
    }
    const filePath = storage.getMediaPath(row.file_name);
    streamFileWithRange(req, res, filePath, row.mime_type);
  });
  app2.get("/api/wallpapers/:id/thumbnail", (req, res) => {
    const row = repo2.findById(req.params.id);
    if (!row || !row.thumbnail_name) {
      res.status(404).json({ error: "Miniatura n\xE3o dispon\xEDvel." });
      return;
    }
    const filePath = storage.getThumbnailPath(row.thumbnail_name);
    const mimeType = row.thumbnail_name.endsWith(".png") ? "image/png" : "image/jpeg";
    streamFileWithRange(req, res, filePath, mimeType);
  });
  app2.post("/api/wallpapers/:id/download", (req, res) => {
    const updated = repo2.incrementDownloads(req.params.id);
    if (!updated) {
      res.status(404).json({ error: "Plano de fundo n\xE3o encontrado." });
      return;
    }
    const baseUrl = resolveRequestBaseUrl(req, options.publicBaseUrl);
    res.json(mapWallpaperRowToDto(updated, baseUrl));
  });
  app2.post("/api/wallpapers/:id/like", (req, res) => {
    const clientId = extractClientId(req) ?? (hashIp(req.ip) ? `ip:${hashIp(req.ip)}` : "anonymous");
    const result = repo2.toggleLike(String(req.params.id), clientId);
    if (!result) {
      res.status(404).json({ error: "Plano de fundo n\xE3o encontrado." });
      return;
    }
    const baseUrl = resolveRequestBaseUrl(req, options.publicBaseUrl);
    res.json(mapWallpaperRowToDto(result.row, baseUrl, result.likedByMe));
  });
  app2.post("/api/wallpapers/:id/report", reportRateLimit, (req, res) => {
    const reason = typeof req.body?.reason === "string" ? req.body.reason.trim() : "";
    const details = typeof req.body?.details === "string" && req.body.details.trim() ? req.body.details.trim().slice(0, 1e3) : null;
    const reporterContact = typeof req.body?.reporterContact === "string" && req.body.reporterContact.trim() ? req.body.reporterContact.trim().slice(0, 120) : null;
    if (reason.length < 3) {
      res.status(400).json({ error: "Informe o motivo da den\xFAncia." });
      return;
    }
    const result = repo2.addCopyrightReport({
      id: uuidv4(),
      wallpaperId: String(req.params.id),
      reason: reason.slice(0, 120),
      details,
      reporterContact,
      createdAt: (/* @__PURE__ */ new Date()).toISOString()
    });
    if (!result) {
      res.status(404).json({ error: "Plano de fundo n\xE3o encontrado." });
      return;
    }
    res.status(201).json({
      ok: true,
      message: "Den\xFAncia registrada. Nossa equipe analisar\xE1 a conformidade com direitos autorais.",
      ...result
    });
  });
  app2.post("/api/pro/activate", proActivateRateLimit, (req, res) => {
    const rawKey = typeof req.body?.licenseKey === "string" ? req.body.licenseKey.trim() : "";
    if (rawKey.length < 6 || rawKey.length > 64) {
      res.status(400).json({
        valid: false,
        error: "Informe uma chave de licen\xE7a v\xE1lida."
      });
      return;
    }
    const clientId = extractClientId(req);
    const result = repo2.activateProLicense(rawKey, clientId);
    if (!result.ok) {
      res.status(result.code).json({
        valid: false,
        error: result.error
      });
      return;
    }
    res.json({
      valid: true,
      plan: result.plan,
      activatedAt: result.activatedAt
    });
  });
  app2.get("/api/admin/reports", requireAdmin, (req, res) => {
    const limit = Number(req.query.limit || 100);
    res.json({
      items: repo2.listCopyrightReports(Number.isFinite(limit) ? limit : 100)
    });
  });
  app2.delete("/api/admin/wallpapers/:id", requireAdmin, async (req, res) => {
    const id = String(req.params.id);
    const removed = repo2.deleteWallpaper(id);
    if (!removed) {
      res.status(404).json({ error: "Plano de fundo n\xE3o encontrado." });
      return;
    }
    await storage.safeUnlink(storage.getMediaPath(removed.fileName));
    if (removed.thumbnailName) {
      await storage.safeUnlink(storage.getThumbnailPath(removed.thumbnailName));
    }
    res.json({ ok: true, id });
  });
  app2.get("/api/admin/pro/licenses", requireAdmin, (req, res) => {
    const limit = Number(req.query.limit || 100);
    res.json({
      items: repo2.listProLicenses(Number.isFinite(limit) ? limit : 100)
    });
  });
  app2.post("/api/admin/pro/licenses", requireAdmin, (req, res) => {
    const requestedKey = typeof req.body?.licenseKey === "string" && req.body.licenseKey.trim() ? req.body.licenseKey.trim().toUpperCase() : `AURA-${crypto.randomBytes(2).toString("hex").toUpperCase()}-${crypto.randomBytes(2).toString("hex").toUpperCase()}-${crypto.randomBytes(2).toString("hex").toUpperCase()}`;
    const buyerEmail = typeof req.body?.buyerEmail === "string" ? req.body.buyerEmail : null;
    const plan = typeof req.body?.plan === "string" ? req.body.plan : "pro-lifetime";
    try {
      const created = repo2.createProLicense({
        licenseKey: requestedKey,
        buyerEmail,
        plan
      });
      res.status(201).json(created);
    } catch {
      res.status(409).json({ error: "J\xE1 existe uma licen\xE7a cadastrada com essa chave." });
    }
  });
  app2.delete("/api/admin/pro/licenses/:key", requireAdmin, (req, res) => {
    const key = String(req.params.key);
    const revoked = repo2.revokeProLicense(key);
    if (!revoked) {
      res.status(404).json({ error: "Licen\xE7a n\xE3o encontrada." });
      return;
    }
    res.json({ ok: true, licenseKey: key.trim().toUpperCase(), status: "revoked" });
  });
  app2.use((err, _req, res, _next) => {
    if (err instanceof multer.MulterError) {
      if (err.code === "LIMIT_FILE_SIZE") {
        res.status(413).json({
          error: `Arquivo excede o limite m\xE1ximo permitido (${Math.round(maxUploadBytes / (1024 * 1024))} MB).`
        });
        return;
      }
      res.status(400).json({ error: `Erro no envio do arquivo: ${err.message}` });
      return;
    }
    console.error("[AuraWall Server] Erro n\xE3o tratado:", err);
    res.status(500).json({ error: "Erro interno do servidor." });
  });
  return { app: app2, repo: repo2, storage };
}

// src/index.ts
var config = loadConfig();
var { app, repo } = createApp({
  dataDir: config.dataDir,
  maxUploadBytes: config.maxUploadBytes,
  corsOrigin: config.corsOrigin,
  publicBaseUrl: config.publicBaseUrl,
  adminApiKey: config.adminApiKey,
  trustProxy: config.trustProxy,
  adsenseClientId: config.adsenseClientId,
  adsenseSlotHeader: config.adsenseSlotHeader,
  adsenseSlotCatalog: config.adsenseSlotCatalog,
  adsenseSlotDetail: config.adsenseSlotDetail,
  contactEmail: config.contactEmail,
  proCheckoutUrl: config.proCheckoutUrl,
  windowsDownloadUrl: config.windowsDownloadUrl,
  linuxDownloadUrl: config.linuxDownloadUrl,
  linuxDebDownloadUrl: config.linuxDebDownloadUrl,
  linuxAppImageDownloadUrl: config.linuxAppImageDownloadUrl,
  linuxSnapDownloadUrl: config.linuxSnapDownloadUrl,
  releasesPageUrl: config.releasesPageUrl
});
var server = app.listen(config.port, () => {
  console.log(`[AuraWall API] Servidor online em http://localhost:${config.port}`);
  console.log(`[AuraWall API] Diret\xF3rio de dados: ${config.dataDir}`);
});
function shutdown() {
  server.close(() => {
    repo.close();
    process.exit(0);
  });
}
process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
//# sourceMappingURL=server.mjs.map
