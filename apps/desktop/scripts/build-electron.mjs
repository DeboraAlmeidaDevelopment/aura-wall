import path from 'node:path';
import { fileURLToPath } from 'node:url';
import esbuild from 'esbuild';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const watch = process.argv.includes('--watch');

const sharedOptions = {
  bundle: true,
  platform: 'node',
  target: 'node22',
  format: 'cjs',
  sourcemap: true,
  external: ['electron', 'koffi'],
};

async function run() {
  if (watch) {
    const ctxMain = await esbuild.context({
      ...sharedOptions,
      entryPoints: [path.join(rootDir, 'src/main/index.ts')],
      outfile: path.join(rootDir, 'dist-electron/main.cjs'),
    });
    const ctxPreload = await esbuild.context({
      ...sharedOptions,
      entryPoints: [path.join(rootDir, 'src/preload/index.ts')],
      outfile: path.join(rootDir, 'dist-electron/preload.cjs'),
    });
    await Promise.all([ctxMain.watch(), ctxPreload.watch()]);
    console.log('[build-electron] Watching main and preload...');
    return;
  }

  await Promise.all([
    esbuild.build({
      ...sharedOptions,
      entryPoints: [path.join(rootDir, 'src/main/index.ts')],
      outfile: path.join(rootDir, 'dist-electron/main.cjs'),
    }),
    esbuild.build({
      ...sharedOptions,
      entryPoints: [path.join(rootDir, 'src/preload/index.ts')],
      outfile: path.join(rootDir, 'dist-electron/preload.cjs'),
    }),
  ]);
  console.log('[build-electron] Built main.cjs and preload.cjs');
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
