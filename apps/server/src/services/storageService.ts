import fs from 'node:fs';
import path from 'node:path';

export class StorageService {
  readonly mediaDir: string;
  readonly thumbsDir: string;
  readonly tempDir: string;

  constructor(dataDir: string) {
    this.mediaDir = path.join(dataDir, 'uploads', 'media');
    this.thumbsDir = path.join(dataDir, 'uploads', 'thumbs');
    this.tempDir = path.join(dataDir, 'uploads', 'tmp');

    fs.mkdirSync(this.mediaDir, { recursive: true });
    fs.mkdirSync(this.thumbsDir, { recursive: true });
    fs.mkdirSync(this.tempDir, { recursive: true });
  }

  resolveSafePath(baseDir: string, fileName: string): string {
    const safeName = path.basename(fileName);
    const fullPath = path.resolve(baseDir, safeName);
    const resolvedBase = path.resolve(baseDir);
    if (!fullPath.startsWith(resolvedBase + path.sep) && fullPath !== resolvedBase) {
      throw new Error('Caminho de arquivo inválido.');
    }
    return fullPath;
  }

  getMediaPath(fileName: string): string {
    return this.resolveSafePath(this.mediaDir, fileName);
  }

  getThumbnailPath(fileName: string): string {
    return this.resolveSafePath(this.thumbsDir, fileName);
  }

  async readFileHeader(filePath: string, bytes = 64): Promise<Uint8Array> {
    const fd = await fs.promises.open(filePath, 'r');
    try {
      const buffer = new Uint8Array(bytes);
      const { bytesRead } = await fd.read(buffer, 0, bytes, 0);
      return buffer.subarray(0, bytesRead);
    } finally {
      await fd.close();
    }
  }

  async promoteTempFile(tempPath: string, targetDir: string, targetName: string): Promise<string> {
    const dest = this.resolveSafePath(targetDir, targetName);
    await fs.promises.rename(tempPath, dest);
    return dest;
  }

  async safeUnlink(filePath?: string | null): Promise<void> {
    if (!filePath) return;
    try {
      await fs.promises.unlink(filePath);
    } catch {
      // Ignora caso arquivo já tenha sido removido
    }
  }
}
