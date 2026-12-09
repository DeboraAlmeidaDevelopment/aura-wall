import fs from 'node:fs';
import path from 'node:path';
import { v4 as uuidv4 } from 'uuid';
import {
  detectMediaMagicBytes,
  isSupportedExtension,
  type AppSettings,
  type CommunityWallpaperDto,
  type LocalWallpaperItem,
} from '@aurawall/shared';

const DEFAULT_SETTINGS: AppSettings = {
  clientId: '',
  startWithWindows: false,
  minimizeToTray: true,
  pauseOnFullscreen: true,
  suppressScreensaverOnFullscreen: true,
  pauseOnBattery: false,
  wallpaperEnabled: false,
  spanMode: 'duplicate',
  globalWallpaper: {
    mediaId: null,
    playbackMode: 'loop',
    fitMode: 'fill',
    muted: true,
    volume: 0.4,
    playbackRate: 1,
    backgroundColor: '#090b10',
    brightness: 1,
  },
  perMonitorWallpapers: {},
  screensaver: {
    enabled: false,
    idleTimeoutSeconds: 180,
    useSameAsWallpaper: true,
    mediaId: null,
    playbackMode: 'loop',
    fitMode: 'fill',
    spanMode: 'duplicate',
    muted: true,
    volume: 0.25,
    playbackRate: 1,
    backgroundColor: '#000000',
    brightness: 1,
  },
  communityApiUrl:
    process.env.AURAWALL_API_URL || 'https://peaceful-forestgreen-mink-60.hostingersite.com',
  adsConsentPersonalized: false,
  proAdFreeUnlocked: false,
  proLicenseKey: null,
};

function readJsonSafe<T>(filePath: string, fallback: T): T {
  try {
    if (!fs.existsSync(filePath)) {
      return fallback;
    }
    const raw = fs.readFileSync(filePath, 'utf8');
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeJsonAtomic(filePath: string, data: unknown): void {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  const temp = `${filePath}.tmp`;
  fs.writeFileSync(temp, JSON.stringify(data, null, 2), 'utf8');
  fs.renameSync(temp, filePath);
}

export class AppStore {
  readonly baseDir: string;
  readonly libraryDir: string;
  readonly cacheDir: string;
  private readonly configPath: string;
  private readonly libraryPath: string;
  private settings: AppSettings;
  private library: LocalWallpaperItem[];

  constructor(userDataDir: string) {
    this.baseDir = userDataDir;
    this.libraryDir = path.join(userDataDir, 'library');
    this.cacheDir = path.join(userDataDir, 'cache');
    this.configPath = path.join(userDataDir, 'config.json');
    this.libraryPath = path.join(userDataDir, 'library.json');

    fs.mkdirSync(this.libraryDir, { recursive: true });
    fs.mkdirSync(this.cacheDir, { recursive: true });

    const saved = readJsonSafe<Partial<AppSettings>>(this.configPath, {});
    this.settings = {
      ...DEFAULT_SETTINGS,
      ...saved,
      globalWallpaper: {
        ...DEFAULT_SETTINGS.globalWallpaper,
        ...(saved.globalWallpaper ?? {}),
      },
      screensaver: {
        ...DEFAULT_SETTINGS.screensaver,
        ...(saved.screensaver ?? {}),
      },
      perMonitorWallpapers: {
        ...(saved.perMonitorWallpapers ?? {}),
      },
    };

    if (this.settings.globalWallpaper.fitMode === 'tile') {
      this.settings.globalWallpaper.fitMode = 'fill';
    }
    if (this.settings.screensaver.fitMode === 'tile') {
      this.settings.screensaver.fitMode = 'fill';
    }
    for (const preset of Object.values(this.settings.perMonitorWallpapers)) {
      if (preset.fitMode === 'tile') {
        preset.fitMode = 'fill';
      }
    }

    if (!this.settings.clientId) {
      this.settings.clientId = uuidv4();
      writeJsonAtomic(this.configPath, this.settings);
    }

    const items = readJsonSafe<LocalWallpaperItem[]>(this.libraryPath, []);
    this.library = items.filter((item) => fs.existsSync(item.filePath));
  }

  getSettings(): AppSettings {
    return structuredClone(this.settings);
  }

  updateSettings(patch: Partial<AppSettings>): AppSettings {
    this.settings = {
      ...this.settings,
      ...patch,
      globalWallpaper: patch.globalWallpaper
        ? { ...this.settings.globalWallpaper, ...patch.globalWallpaper }
        : this.settings.globalWallpaper,
      screensaver: patch.screensaver
        ? { ...this.settings.screensaver, ...patch.screensaver }
        : this.settings.screensaver,
      perMonitorWallpapers: patch.perMonitorWallpapers
        ? { ...this.settings.perMonitorWallpapers, ...patch.perMonitorWallpapers }
        : this.settings.perMonitorWallpapers,
    };
    writeJsonAtomic(this.configPath, this.settings);
    return this.getSettings();
  }

  getLibrary(): LocalWallpaperItem[] {
    return structuredClone(this.library);
  }

  findLibraryItem(id: string | null | undefined): LocalWallpaperItem | null {
    if (!id) return null;
    const found = this.library.find((item) => item.id === id);
    return found ? structuredClone(found) : null;
  }

  async importLocalFiles(filePaths: string[]): Promise<LocalWallpaperItem[]> {
    const res = await this.importLocalFilesDetailed(filePaths);
    return res.library;
  }

  async importLocalFilesDetailed(
    filePaths: string[],
    metadata?: {
      name?: string;
      description?: string;
      tags?: string[];
      authorName?: string;
    }
  ): Promise<{ library: LocalWallpaperItem[]; imported: LocalWallpaperItem[] }> {
    const imported: LocalWallpaperItem[] = [];
    const customName = metadata?.name?.trim();
    const customDescription = metadata?.description?.trim() || undefined;
    const customTags = metadata?.tags ?? [];
    const customAuthor = metadata?.authorName?.trim() || undefined;

    for (let index = 0; index < filePaths.length; index += 1) {
      const sourcePath = filePaths[index];
      if (!fs.existsSync(sourcePath)) continue;

      const extType = isSupportedExtension(sourcePath);
      const fd = await fs.promises.open(sourcePath, 'r');
      let detected = null;
      try {
        const buf = new Uint8Array(64);
        const { bytesRead } = await fd.read(buf, 0, 64, 0);
        detected = detectMediaMagicBytes(buf.subarray(0, bytesRead));
      } finally {
        await fd.close();
      }

      if (!detected && !extType) {
        continue;
      }

      const id = uuidv4();
      const ext = detected?.extension || path.extname(sourcePath).toLowerCase() || '.mp4';
      const destFile = path.join(this.libraryDir, `${id}${ext}`);
      await fs.promises.copyFile(sourcePath, destFile);
      const stat = await fs.promises.stat(destFile);

      const baseName = path.basename(sourcePath, path.extname(sourcePath));
      const resolvedName =
        customName && (filePaths.length === 1 || index === 0)
          ? customName.slice(0, 80)
          : baseName.slice(0, 80) || 'Mídia importada';

      const newItem: LocalWallpaperItem = {
        id,
        name: resolvedName,
        description: customDescription,
        tags: customTags,
        filePath: destFile,
        mediaType: detected?.mediaType || extType || 'video',
        mimeType: detected?.mimeType || (ext === '.gif' ? 'image/gif' : 'video/mp4'),
        fileSize: stat.size,
        createdAt: new Date().toISOString(),
        source: 'local',
        authorName: customAuthor,
      };

      this.library.unshift(newItem);
      imported.push(structuredClone(newItem));
    }

    if (imported.length > 0) {
      writeJsonAtomic(this.libraryPath, this.library);
    }
    return { library: this.getLibrary(), imported };
  }

  async downloadFromCommunity(dto: CommunityWallpaperDto): Promise<LocalWallpaperItem> {
    const existing = this.library.find((item) => item.communityId === dto.id);
    if (existing && fs.existsSync(existing.filePath)) {
      return structuredClone(existing);
    }

    const res = await fetch(dto.mediaUrl);
    if (!res.ok) {
      throw new Error(`Falha ao baixar mídia da comunidade (HTTP ${res.status}).`);
    }

    const arrayBuf = await res.arrayBuffer();
    const bytes = new Uint8Array(arrayBuf);
    const detected = detectMediaMagicBytes(bytes.subarray(0, 64));
    const ext =
      detected?.extension ||
      (dto.mediaType === 'gif' ? '.gif' : '.mp4');

    const id = uuidv4();
    const destFile = path.join(this.libraryDir, `${id}${ext}`);
    await fs.promises.writeFile(destFile, bytes);

    let thumbPath: string | undefined;
    if (dto.thumbnailUrl) {
      try {
        const thumbRes = await fetch(dto.thumbnailUrl);
        if (thumbRes.ok) {
          const thumbBytes = new Uint8Array(await thumbRes.arrayBuffer());
          const thumbDest = path.join(this.libraryDir, `${id}.thumb.jpg`);
          await fs.promises.writeFile(thumbDest, thumbBytes);
          thumbPath = thumbDest;
        }
      } catch {
        // Miniatura é opcional
      }
    }

    const newItem: LocalWallpaperItem = {
      id,
      name: dto.name,
      description: dto.description ?? undefined,
      tags: dto.tags,
      filePath: destFile,
      thumbnailPath: thumbPath,
      mediaType: dto.mediaType,
      mimeType: detected?.mimeType || dto.mimeType,
      width: dto.width ?? undefined,
      height: dto.height ?? undefined,
      durationSec: dto.durationSec ?? undefined,
      fileSize: bytes.byteLength,
      createdAt: new Date().toISOString(),
      source: 'community',
      communityId: dto.id,
      authorName: dto.authorName ?? undefined,
    };

    this.library.unshift(newItem);
    writeJsonAtomic(this.libraryPath, this.library);

    // Registra estatística de download no servidor em segundo plano (best effort)
    const apiBase = this.settings.communityApiUrl.replace(/\/+$/, '');
    fetch(`${apiBase}/api/wallpapers/${dto.id}/download`, { method: 'POST' }).catch(() => {});

    return structuredClone(newItem);
  }

  deleteLibraryItem(id: string): LocalWallpaperItem[] {
    const idx = this.library.findIndex((item) => item.id === id);
    if (idx !== -1) {
      const [removed] = this.library.splice(idx, 1);
      try {
        if (fs.existsSync(removed.filePath)) fs.unlinkSync(removed.filePath);
        if (removed.thumbnailPath && fs.existsSync(removed.thumbnailPath)) {
          fs.unlinkSync(removed.thumbnailPath);
        }
      } catch {
        // Ignora erro de arquivo em uso
      }
      writeJsonAtomic(this.libraryPath, this.library);
    }
    return this.getLibrary();
  }
}
