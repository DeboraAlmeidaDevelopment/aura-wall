import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import esbuild from 'esbuild';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const serverRoot = path.resolve(__dirname, '..');
const repoRoot = path.resolve(serverRoot, '..', '..');
const outDir = path.join(repoRoot, 'deploy', 'hostinger-server');

const serverPkg = JSON.parse(fs.readFileSync(path.join(serverRoot, 'package.json'), 'utf8'));

fs.rmSync(outDir, { recursive: true, force: true });
fs.mkdirSync(outDir, { recursive: true });

await esbuild.build({
  entryPoints: [path.join(serverRoot, 'src', 'index.ts')],
  outfile: path.join(outDir, 'server.mjs'),
  bundle: true,
  platform: 'node',
  target: 'node22',
  format: 'esm',
  sourcemap: true,
  external: ['express', 'cors', 'helmet', 'multer', 'uuid', 'node:*'],
});

const dependencies = { ...serverPkg.dependencies };
delete dependencies['@aurawall/shared'];

const deployPkg = {
  name: 'aurawall-community-server',
  version: serverPkg.version || '1.0.0',
  private: true,
  type: 'module',
  main: 'server.mjs',
  engines: {
    node: '>=22.5.0',
  },
  scripts: {
    start: 'node server.mjs',
    build: "node -e \"console.log('AuraWall server bundle pronto')\"",
  },
  dependencies,
};

fs.writeFileSync(
  path.join(outDir, 'package.json'),
  `${JSON.stringify(deployPkg, null, 2)}\n`,
  'utf8'
);

const envExample = [
  '# Porta HTTP (na Hostinger Cloud geralmente e injetada automaticamente via PORT)',
  'PORT=4000',
  '',
  '# URL publica HTTPS do seu subdominio na Hostinger (ex.: https://api.seudominio.com)',
  'PUBLIC_BASE_URL=https://api.seudominio.com',
  '',
  '# Diretorio persistente fora da pasta de deploy para manter banco SQLite e midias',
  'DATA_DIR=/home/seu-usuario/aurawall-data',
  '',
  '# Tamanho maximo por upload em MB',
  'MAX_UPLOAD_MB=50',
  '',
  '# Origens permitidas no CORS (* para clientes desktop)',
  'CORS_ORIGIN=*',
  '',
  '# Habilita trust proxy para ler IP real atras do proxy reverso da Hostinger/Cloudflare',
  'TRUST_PROXY=true',
  '',
  '# Chave secreta para moderacao (GET /api/admin/reports, DELETE /api/admin/wallpapers/:id e rotas /api/admin/pro/licenses)',
  'ADMIN_API_KEY=troque-por-uma-chave-longa-e-aleatoria',
  '',
  '# Google AdSense (preencha apos aprovar seu dominio proprio no AdSense)',
  'ADSENSE_CLIENT_ID=',
  'ADSENSE_SLOT_HEADER=',
  'ADSENSE_SLOT_CATALOG=',
  'ADSENSE_SLOT_DETAIL=',
  '',
  '# Contato, Checkout AuraWall Pro e links de download',
  'CONTACT_EMAIL=contato@aurawall.app',
  'PRO_CHECKOUT_URL=',
  'WINDOWS_DOWNLOAD_URL=https://github.com/DeboraAlmeidaDevelopment/aura-wall/releases',
  'LINUX_DOWNLOAD_URL=https://github.com/DeboraAlmeidaDevelopment/aura-wall/releases',
  '',
].join('\n');

fs.writeFileSync(path.join(outDir, '.env.example'), envExample, 'utf8');

const publicSrcDir = path.join(serverRoot, 'public');
if (fs.existsSync(publicSrcDir)) {
  fs.cpSync(publicSrcDir, path.join(outDir, 'public'), { recursive: true });
}

console.log(`[package-hostinger] Pacote standalone gerado em: ${outDir}`);
