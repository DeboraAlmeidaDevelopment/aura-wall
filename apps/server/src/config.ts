import path from 'node:path';

export interface ServerConfig {
  port: number;
  dataDir: string;
  maxUploadBytes: number;
  corsOrigin: string;
  publicBaseUrl: string | null;
  adminApiKey: string | null;
  trustProxy: boolean;
}

export function loadConfig(): ServerConfig {
  const port = Number(process.env.PORT || 4000);
  const maxUploadMb = Number(process.env.MAX_UPLOAD_MB || 50);
  const dataDir = path.resolve(process.env.DATA_DIR || path.join(process.cwd(), 'data'));

  return {
    port: Number.isFinite(port) && port > 0 ? port : 4000,
    dataDir,
    maxUploadBytes: Math.max(1, maxUploadMb) * 1024 * 1024,
    corsOrigin: process.env.CORS_ORIGIN || '*',
    publicBaseUrl: process.env.PUBLIC_BASE_URL?.trim() || null,
    adminApiKey: process.env.ADMIN_API_KEY?.trim() || null,
    trustProxy: process.env.TRUST_PROXY !== 'false',
  };
}
