import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import zlib from 'node:zlib';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const buildDir = path.resolve(__dirname, '..', 'build');
const appxDir = path.join(buildDir, 'appx');
const linuxIconsDir = path.join(buildDir, 'icons');

function crc32(buffer) {
  let crc = 0xffffffff;
  for (let i = 0; i < buffer.length; i += 1) {
    crc ^= buffer[i];
    for (let j = 0; j < 8; j += 1) {
      crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function makeChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

function encodePng(width, height, pixelFn) {
  const raw = Buffer.alloc((width * 4 + 1) * height);
  for (let y = 0; y < height; y += 1) {
    const rowStart = y * (width * 4 + 1);
    raw[rowStart] = 0; // filter type None
    for (let x = 0; x < width; x += 1) {
      const [r, g, b, a] = pixelFn(x, y, width, height);
      const offset = rowStart + 1 + x * 4;
      raw[offset] = r;
      raw[offset + 1] = g;
      raw[offset + 2] = b;
      raw[offset + 3] = a;
    }
  }

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const compressed = zlib.deflateSync(raw, { level: 9 });
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

  return Buffer.concat([
    signature,
    makeChunk('IHDR', ihdr),
    makeChunk('IDAT', compressed),
    makeChunk('IEND', Buffer.alloc(0)),
  ]);
}

function auraPixel(x, y, w, h) {
  const minDim = Math.min(w, h);
  const cx = w / 2;
  const cy = h / 2;
  const nx = (x - cx) / (minDim * 0.5);
  const ny = (y - cy) / (minDim * 0.5);

  // Fundo arredondado quando quadrado
  const corner = Math.max(Math.abs((x - cx) / (w * 0.5)), Math.abs((y - cy) / (h * 0.5)));
  if (w === h && corner > 0.94) {
    const distCorner = Math.hypot(
      Math.max(0, Math.abs(x - cx) - w * 0.36),
      Math.max(0, Math.abs(y - cy) - h * 0.36)
    );
    if (distCorner > w * 0.14) {
      return [0, 0, 0, 0];
    }
  }

  // Gradiente moderno azul-índigo para ciano-violeta
  const t = Math.min(1, Math.max(0, (x / w) * 0.65 + (y / h) * 0.35));
  let r = Math.round(18 + t * 56);
  let g = Math.round(32 + t * 88);
  let b = Math.round(92 + t * 145);

  // Halo luminoso central
  const dist = Math.hypot(nx, ny);
  if (dist < 0.72) {
    const glow = Math.pow(1 - dist / 0.72, 2) * 0.55;
    r = Math.min(255, Math.round(r + glow * 90));
    g = Math.min(255, Math.round(g + glow * 150));
    b = Math.min(255, Math.round(b + glow * 255));
  }

  // Símbolo geométrico "A" + triângulo play estilizado
  const inOuterTriangle =
    ny > -0.44 &&
    ny < 0.44 &&
    Math.abs(nx) < (ny + 0.46) * 0.54;
  const inInnerCut =
    ny > -0.05 &&
    ny < 0.45 &&
    Math.abs(nx) < (ny + 0.08) * 0.3;

  if (inOuterTriangle && !inInnerCut) {
    return [240, 248, 255, 255];
  }

  // Anel orbital suave
  if (Math.abs(dist - 0.64) < 0.045) {
    return [125, 211, 252, 235];
  }

  return [r, g, b, 255];
}

function buildIcoFromPng(pngBuffer, size) {
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0); // reserved
  header.writeUInt16LE(1, 2); // type = icon
  header.writeUInt16LE(1, 4); // count = 1

  const entry = Buffer.alloc(16);
  entry[0] = size >= 256 ? 0 : size;
  entry[1] = size >= 256 ? 0 : size;
  entry[2] = 0;
  entry[3] = 0;
  entry.writeUInt16LE(1, 4); // planes
  entry.writeUInt16LE(32, 6); // bpp
  entry.writeUInt32LE(pngBuffer.length, 8);
  entry.writeUInt32LE(22, 12); // offset

  return Buffer.concat([header, entry, pngBuffer]);
}

fs.mkdirSync(buildDir, { recursive: true });
fs.mkdirSync(appxDir, { recursive: true });
fs.mkdirSync(linuxIconsDir, { recursive: true });

const iconPngPath = path.join(buildDir, 'icon.png');
const linux512Path = path.join(linuxIconsDir, '512x512.png');

if (fs.existsSync(iconPngPath) && fs.existsSync(linux512Path)) {
  if (!fs.existsSync(path.join(buildDir, 'icon.ico'))) {
    const png256 = fs.existsSync(path.join(linuxIconsDir, '256x256.png'))
      ? fs.readFileSync(path.join(linuxIconsDir, '256x256.png'))
      : fs.readFileSync(iconPngPath);
    fs.writeFileSync(path.join(buildDir, 'icon.ico'), buildIcoFromPng(png256, 256));
  }
  if (!fs.existsSync(path.join(buildDir, 'tray.png'))) {
    const traySrc = fs.existsSync(path.join(linuxIconsDir, '32x32.png'))
      ? path.join(linuxIconsDir, '32x32.png')
      : iconPngPath;
    fs.copyFileSync(traySrc, path.join(buildDir, 'tray.png'));
  }
  console.log('[generate-assets] Assets personalizados detectados em build/ — preservados.');
  process.exit(0);
}

const png512 = encodePng(512, 512, auraPixel);
const png256 = encodePng(256, 256, auraPixel);
const png128 = encodePng(128, 128, auraPixel);
const png64 = encodePng(64, 64, auraPixel);
const png32 = encodePng(32, 32, auraPixel);

fs.writeFileSync(path.join(buildDir, 'icon.png'), png512);
fs.writeFileSync(path.join(buildDir, 'icon.ico'), buildIcoFromPng(png256, 256));
fs.writeFileSync(path.join(buildDir, 'tray.png'), png32);

// Ícones Linux / Snap / AppImage / DEB (hicolor)
fs.writeFileSync(path.join(linuxIconsDir, '32x32.png'), png32);
fs.writeFileSync(path.join(linuxIconsDir, '64x64.png'), png64);
fs.writeFileSync(path.join(linuxIconsDir, '128x128.png'), png128);
fs.writeFileSync(path.join(linuxIconsDir, '256x256.png'), png256);
fs.writeFileSync(path.join(linuxIconsDir, '512x512.png'), png512);

// Assets exigidos para empacotamento Microsoft Store (APPX/MSIX)
fs.writeFileSync(path.join(appxDir, 'StoreLogo.png'), encodePng(50, 50, auraPixel));
fs.writeFileSync(path.join(appxDir, 'Square44x44Logo.png'), encodePng(44, 44, auraPixel));
fs.writeFileSync(path.join(appxDir, 'Square150x150Logo.png'), encodePng(150, 150, auraPixel));
fs.writeFileSync(path.join(appxDir, 'Wide310x150Logo.png'), encodePng(310, 150, auraPixel));

console.log('[generate-assets] Ícones e assets Windows/Linux gerados em build/');
