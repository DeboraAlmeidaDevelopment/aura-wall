import fs from 'node:fs';
import path from 'node:path';
import { Readable } from 'node:stream';
import { protocol } from 'electron';

export const MEDIA_SCHEME = 'aurawall-media';

const MIME_BY_EXT: Record<string, string> = {
  '.mp4': 'video/mp4',
  '.m4v': 'video/mp4',
  '.webm': 'video/webm',
  '.mov': 'video/quicktime',
  '.mkv': 'video/x-matroska',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
};

export function registerMediaSchemePrivileges(): void {
  protocol.registerSchemesAsPrivileged([
    {
      scheme: MEDIA_SCHEME,
      privileges: {
        standard: true,
        secure: true,
        supportFetchAPI: true,
        stream: true,
        corsEnabled: true,
      },
    },
  ]);
}

export function buildLocalMediaUrl(filePath: string): string {
  const encoded = Buffer.from(path.resolve(filePath), 'utf8').toString('base64url');
  return `${MEDIA_SCHEME}://local/${encoded}`;
}

export function decodeLocalMediaUrl(requestUrl: string): string | null {
  try {
    const url = new URL(requestUrl);
    if (url.protocol !== `${MEDIA_SCHEME}:`) {
      return null;
    }
    const token = url.pathname.replace(/^\/+/, '');
    if (!token) return null;
    return path.resolve(Buffer.from(token, 'base64url').toString('utf8'));
  } catch {
    return null;
  }
}

function isPathInsideAllowedRoots(targetPath: string, allowedRoots: string[]): boolean {
  const resolved = path.resolve(targetPath).toLowerCase();
  return allowedRoots.some((root) => {
    const resolvedRoot = path.resolve(root).toLowerCase();
    return resolved === resolvedRoot || resolved.startsWith(resolvedRoot + path.sep);
  });
}

export function registerMediaProtocolHandler(
  getAllowedRoots: () => string[],
  isAllowedExtraFile?: (resolvedPath: string) => boolean
): void {
  protocol.handle(MEDIA_SCHEME, async (request) => {
    const filePath = decodeLocalMediaUrl(request.url);
    const allowed =
      Boolean(filePath) &&
      (isPathInsideAllowedRoots(filePath!, getAllowedRoots()) ||
        Boolean(isAllowedExtraFile?.(filePath!)));

    if (!filePath || !allowed) {
      return new Response('Acesso negado', { status: 403 });
    }

    if (!fs.existsSync(filePath)) {
      return new Response('Arquivo não encontrado', { status: 404 });
    }

    const stat = await fs.promises.stat(filePath);
    const totalSize = stat.size;
    const ext = path.extname(filePath).toLowerCase();
    const mimeType = MIME_BY_EXT[ext] || 'application/octet-stream';

    const rangeHeader = request.headers.get('range');
    if (!rangeHeader) {
      const stream = fs.createReadStream(filePath);
      request.signal?.addEventListener('abort', () => stream.destroy(), { once: true });
      return new Response(Readable.toWeb(stream) as ReadableStream, {
        status: 200,
        headers: {
          'Content-Type': mimeType,
          'Content-Length': String(totalSize),
          'Accept-Ranges': 'bytes',
          'Cache-Control': 'no-store',
        },
      });
    }

    const match = /^bytes=(\d*)-(\d*)$/.exec(rangeHeader.trim());
    if (!match) {
      return new Response(null, {
        status: 416,
        headers: { 'Content-Range': `bytes */${totalSize}` },
      });
    }

    const start = match[1] ? Number(match[1]) : 0;
    const end = match[2] ? Math.min(Number(match[2]), totalSize - 1) : totalSize - 1;
    if (!Number.isFinite(start) || !Number.isFinite(end) || start > end || start >= totalSize) {
      return new Response(null, {
        status: 416,
        headers: { 'Content-Range': `bytes */${totalSize}` },
      });
    }

    const chunkSize = end - start + 1;
    const stream = fs.createReadStream(filePath, { start, end });
    request.signal?.addEventListener('abort', () => stream.destroy(), { once: true });
    return new Response(Readable.toWeb(stream) as ReadableStream, {
      status: 206,
      headers: {
        'Content-Type': mimeType,
        'Content-Range': `bytes ${start}-${end}/${totalSize}`,
        'Content-Length': String(chunkSize),
        'Accept-Ranges': 'bytes',
        'Cache-Control': 'no-store',
      },
    });
  });
}
