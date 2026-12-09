import { createApp } from './app.js';
import { loadConfig } from './config.js';

const config = loadConfig();
const { app, repo } = createApp({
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
  releasesPageUrl: config.releasesPageUrl,
});

const server = app.listen(config.port, () => {
  console.log(`[AuraWall API] Servidor online em http://localhost:${config.port}`);
  console.log(`[AuraWall API] Diretório de dados: ${config.dataDir}`);
});

function shutdown() {
  server.close(() => {
    repo.close();
    process.exit(0);
  });
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
