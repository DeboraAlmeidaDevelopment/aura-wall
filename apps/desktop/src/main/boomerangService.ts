import { execFile } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

export interface BoomerangBakeResult {
  mode: 'baked-video' | 'realtime-fallback';
  filePath: string;
  bakeError?: string;
}

function findFfmpegInWingetPackages(): string | null {
  const localAppData = process.env.LOCALAPPDATA;
  if (!localAppData) return null;

  const wingetLink = path.join(localAppData, 'Microsoft', 'WinGet', 'Links', 'ffmpeg.exe');
  if (fs.existsSync(wingetLink)) {
    return wingetLink;
  }

  const packagesDir = path.join(localAppData, 'Microsoft', 'WinGet', 'Packages');
  if (!fs.existsSync(packagesDir)) return null;

  try {
    const entries = fs.readdirSync(packagesDir, { withFileTypes: true });
    for (const entry of entries) {
      if (!entry.isDirectory() || !entry.name.toLowerCase().includes('ffmpeg')) continue;
      const pkgDir = path.join(packagesDir, entry.name);
      const directBin = path.join(pkgDir, 'bin', 'ffmpeg.exe');
      if (fs.existsSync(directBin)) return directBin;

      const subEntries = fs.readdirSync(pkgDir, { withFileTypes: true });
      for (const sub of subEntries) {
        if (!sub.isDirectory()) continue;
        const nestedBin = path.join(pkgDir, sub.name, 'bin', 'ffmpeg.exe');
        if (fs.existsSync(nestedBin)) return nestedBin;
      }
    }
  } catch {
    return null;
  }

  return null;
}

function resolveFfprobeFromFfmpeg(ffmpegBin: string): string {
  if (ffmpegBin === 'ffmpeg') {
    return 'ffprobe';
  }
  const dir = path.dirname(ffmpegBin);
  const exe = process.platform === 'win32' ? 'ffprobe.exe' : 'ffprobe';
  const sibling = path.join(dir, exe);
  return fs.existsSync(sibling) ? sibling : 'ffprobe';
}

function parseFractionFps(raw: string): number {
  const cleaned = raw.trim();
  if (!cleaned) return 30;
  if (cleaned.includes('/')) {
    const [numStr, denStr] = cleaned.split('/');
    const num = Number(numStr);
    const den = Number(denStr);
    if (Number.isFinite(num) && Number.isFinite(den) && den > 0) {
      return num / den;
    }
  }
  const num = Number(cleaned);
  return Number.isFinite(num) && num > 0 ? num : 30;
}

export class BoomerangService {
  private readonly cacheDir: string;
  private ffmpegBinary: string | null = null;
  private ffmpegAvailable: boolean | null = null;
  private ffmpegVersion: string | null = null;
  private readonly inFlight = new Map<string, Promise<BoomerangBakeResult>>();

  constructor(cacheDir: string) {
    this.cacheDir = path.join(cacheDir, 'boomerang');
    fs.mkdirSync(this.cacheDir, { recursive: true });
  }

  async resolveFfmpegBinary(): Promise<string | null> {
    if (this.ffmpegAvailable !== null) {
      return this.ffmpegBinary;
    }

    const candidates: string[] = ['ffmpeg'];
    if (process.platform === 'win32') {
      const winget = findFfmpegInWingetPackages();
      if (winget) candidates.push(winget);
      candidates.push('C:\\ffmpeg\\bin\\ffmpeg.exe');
    }

    for (const candidate of candidates) {
      if (candidate !== 'ffmpeg' && !fs.existsSync(candidate)) {
        continue;
      }
      try {
        const { stdout } = await execFileAsync(candidate, ['-version'], {
          timeout: 4000,
          maxBuffer: 2 * 1024 * 1024,
        });
        const firstLine = stdout.split(/\r?\n/)[0]?.trim() || 'ffmpeg';
        this.ffmpegBinary = candidate;
        this.ffmpegAvailable = true;
        this.ffmpegVersion = firstLine;
        return candidate;
      } catch {
        // Tenta próximo candidato
      }
    }

    this.ffmpegBinary = null;
    this.ffmpegAvailable = false;
    this.ffmpegVersion = null;
    return null;
  }

  async checkFfmpeg(): Promise<{ available: boolean; version: string | null }> {
    await this.resolveFfmpegBinary();
    return {
      available: Boolean(this.ffmpegAvailable),
      version: this.ffmpegVersion,
    };
  }

  private async probeSourceFps(ffprobeBin: string, sourcePath: string): Promise<number> {
    try {
      const { stdout } = await execFileAsync(
        ffprobeBin,
        [
          '-v',
          'error',
          '-select_streams',
          'v:0',
          '-show_entries',
          'stream=r_frame_rate,avg_frame_rate',
          '-of',
          'default=noprint_wrappers=1:nokey=1',
          sourcePath,
        ],
        { timeout: 5000, maxBuffer: 1024 * 1024 }
      );
      const lines = stdout
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter(Boolean);
      const rates = lines.map(parseFractionFps).filter((r) => r > 0 && r <= 240);
      return rates.length > 0 ? Math.max(...rates) : 30;
    } catch {
      return 30;
    }
  }

  async prepareBoomerang(sourcePath: string): Promise<BoomerangBakeResult> {
    const bin = await this.resolveFfmpegBinary();
    if (!bin) {
      return {
        mode: 'realtime-fallback',
        filePath: sourcePath,
        bakeError: 'FFmpeg não encontrado no sistema.',
      };
    }
    if (!fs.existsSync(sourcePath)) {
      return {
        mode: 'realtime-fallback',
        filePath: sourcePath,
        bakeError: 'Arquivo de mídia não encontrado.',
      };
    }

    const stat = await fs.promises.stat(sourcePath);
    const cacheKey = crypto
      .createHash('sha1')
      .update(`v4|${path.resolve(sourcePath)}|${stat.size}|${stat.mtimeMs}`)
      .digest('hex');

    const outputPath = path.join(this.cacheDir, `${cacheKey}.mp4`);
    if (fs.existsSync(outputPath) && fs.statSync(outputPath).size > 0) {
      return { mode: 'baked-video', filePath: outputPath };
    }

    const existingJob = this.inFlight.get(cacheKey);
    if (existingJob) {
      return existingJob;
    }

    const job = this.bakeWithFfmpeg(bin, sourcePath, outputPath).finally(() => {
      this.inFlight.delete(cacheKey);
    });
    this.inFlight.set(cacheKey, job);
    return job;
  }

  async prepareVideoBoomerang(sourcePath: string): Promise<BoomerangBakeResult> {
    return this.prepareBoomerang(sourcePath);
  }

  private async bakeWithFfmpeg(
    ffmpegBin: string,
    sourcePath: string,
    outputPath: string
  ): Promise<BoomerangBakeResult> {
    const workDir = `${outputPath}.work`;
    const tempOut = `${outputPath}.tmp.mp4`;

    try {
      await fs.promises.rm(workDir, { recursive: true, force: true });
      await fs.promises.mkdir(workDir, { recursive: true });

      const ffprobeBin = resolveFfprobeFromFfmpeg(ffmpegBin);
      const srcFps = await this.probeSourceFps(ffprobeBin, sourcePath);
      const targetFps = srcFps >= 48 ? 60 : 30;
      const segmentSec = targetFps === 60 ? 2 : 3;

      const execOpts = { timeout: 120000, maxBuffer: 16 * 1024 * 1024 };

      // Passo 1: Normaliza (CFR, 1080p max, yuv420p, dims pares) e divide em segmentos curtos com keyframes exatos
      await execFileAsync(
        ffmpegBin,
        [
          '-y',
          '-loglevel',
          'error',
          '-i',
          sourcePath,
          '-t',
          '60',
          '-an',
          '-vf',
          `fps=${targetFps},scale='min(1920,iw)':'min(1080,ih)':force_original_aspect_ratio=decrease,scale=trunc(iw/2)*2:trunc(ih/2)*2,setsar=1,format=yuv420p`,
          '-c:v',
          'libx264',
          '-preset',
          'veryfast',
          '-crf',
          '21',
          '-pix_fmt',
          'yuv420p',
          '-g',
          String(targetFps),
          '-keyint_min',
          String(targetFps),
          '-sc_threshold',
          '0',
          '-force_key_frames',
          `expr:gte(t,n_forced*${segmentSec})`,
          '-f',
          'segment',
          '-segment_time',
          String(segmentSec),
          '-reset_timestamps',
          '1',
          path.join(workDir, 'fwd_%04d.mp4'),
        ],
        execOpts
      );

      const dirEntries = await fs.promises.readdir(workDir);
      const fwdFiles = dirEntries
        .filter((f) => /^fwd_\d+\.mp4$/i.test(f))
        .sort()
        .map((f) => path.join(workDir, f))
        .filter((p) => fs.statSync(p).size > 0);

      if (fwdFiles.length === 0) {
        throw new Error('Nenhum segmento de vídeo válido gerado pelo FFmpeg.');
      }

      // Passo 2: Reverte cada segmento curto individualmente (baixo uso de RAM mesmo para vídeos 1080p longos)
      const revFiles: string[] = [];
      for (let i = 0; i < fwdFiles.length; i += 1) {
        const fwdPath = fwdFiles[i];
        const revPath = path.join(workDir, `rev_${String(i).padStart(4, '0')}.mp4`);
        await execFileAsync(
          ffmpegBin,
          [
            '-y',
            '-loglevel',
            'error',
            '-i',
            fwdPath,
            '-an',
            '-vf',
            'reverse,setpts=PTS-STARTPTS',
            '-c:v',
            'libx264',
            '-preset',
            'veryfast',
            '-crf',
            '21',
            '-pix_fmt',
            'yuv420p',
            '-g',
            String(targetFps),
            '-sc_threshold',
            '0',
            revPath,
          ],
          execOpts
        );
        revFiles.push(revPath);
      }

      // Passo 3: Concatena ida (0..N) + volta (N..0) com -c copy (instantâneo e com PTS contínuo)
      const concatListPath = path.join(workDir, 'concat.txt');
      const orderedPaths = [...fwdFiles, ...[...revFiles].reverse()];
      const concatLines = orderedPaths.map((p) => {
        const posix = p.replace(/\\/g, '/').replace(/'/g, "'\\''");
        return `file '${posix}'`;
      });
      await fs.promises.writeFile(concatListPath, concatLines.join('\n'), 'utf8');

      await execFileAsync(
        ffmpegBin,
        [
          '-y',
          '-loglevel',
          'error',
          '-f',
          'concat',
          '-safe',
          '0',
          '-i',
          concatListPath,
          '-c',
          'copy',
          '-movflags',
          '+faststart',
          tempOut,
        ],
        execOpts
      );

      await fs.promises.rename(tempOut, outputPath);
      console.log(
        `[BoomerangService] Gerado com sucesso (${targetFps}fps, ${fwdFiles.length} segmentos): ${outputPath}`
      );
      return { mode: 'baked-video', filePath: outputPath };
    } catch (err) {
      const detail = err instanceof Error ? err.message : String(err);
      console.warn('[BoomerangService] Falha no FFmpeg, usando fallback em tempo real:', detail);
      try {
        await fs.promises.unlink(tempOut);
      } catch {
        // Ignora
      }
      return {
        mode: 'realtime-fallback',
        filePath: sourcePath,
        bakeError: detail,
      };
    } finally {
      try {
        await fs.promises.rm(workDir, { recursive: true, force: true });
      } catch {
        // Ignora erro ao limpar pasta temporária
      }
    }
  }
}
