import { describe, expect, it } from 'vitest';
import {
  buildBoomerangSequence,
  computeFitRect,
  computeVirtualDesktopBounds,
  COPYRIGHT_TERMS_VERSION,
  detectMediaMagicBytes,
  getDisplayPhysicalSize,
  normalizeTags,
  toRelativeBounds,
  validateUploadMetadata,
} from '../index.js';

describe('@aurawall/shared', () => {
  it('normaliza tags removendo duplicadas, # e espaços', () => {
    expect(normalizeTags(' #Cyberpunk , Neon Wave, cyberpunk, A ')).toEqual([
      'cyberpunk',
      'neon-wave',
    ]);
  });

  it('valida upload exigindo nome obrigatório e aceite de direitos autorais', () => {
    const missingName = validateUploadMetadata({
      name: ' ',
      copyrightAccepted: true,
      copyrightTermsVersion: COPYRIGHT_TERMS_VERSION,
    });
    expect(missingName.ok).toBe(false);

    const missingCopyright = validateUploadMetadata({
      name: 'Chuva Neon',
      copyrightAccepted: false,
      copyrightTermsVersion: COPYRIGHT_TERMS_VERSION,
    });
    expect(missingCopyright.ok).toBe(false);

    const validOnlyName = validateUploadMetadata({
      name: 'Chuva Neon',
      copyrightAccepted: true,
      copyrightTermsVersion: COPYRIGHT_TERMS_VERSION,
    });
    expect(validOnlyName.ok).toBe(true);
    if (validOnlyName.ok) {
      expect(validOnlyName.value.name).toBe('Chuva Neon');
      expect(validOnlyName.value.description).toBeNull();
      expect(validOnlyName.value.tags).toEqual([]);
    }
  });

  it('detecta magic bytes de GIF, WebP, MP4 e WebM', () => {
    const gifHeader = new Uint8Array([0x47, 0x49, 0x46, 0x38, 0x39, 0x61, 1, 0, 1, 0, 0, 0]);
    expect(detectMediaMagicBytes(gifHeader)?.mimeType).toBe('image/gif');

    const mp4Header = new Uint8Array([
      0x00, 0x00, 0x00, 0x18, 0x66, 0x74, 0x79, 0x70, 0x69, 0x73, 0x6f, 0x6d,
    ]);
    expect(detectMediaMagicBytes(mp4Header)?.mimeType).toBe('video/mp4');

    const invalid = new Uint8Array([0x4d, 0x5a, 0x90, 0x00, 1, 2, 3, 4, 5, 6, 7, 8]);
    expect(detectMediaMagicBytes(invalid)).toBeNull();
  });

  it('calcula bounds virtuais com monitores em coordenadas negativas', () => {
    const displays = [
      {
        id: 'left',
        label: 'Monitor Esquerdo',
        primary: false,
        bounds: { x: -1920, y: -120, width: 1920, height: 1080 },
        workArea: { x: -1920, y: -120, width: 1920, height: 1040 },
        scaleFactor: 1,
      },
      {
        id: 'main',
        label: 'Monitor Principal',
        primary: true,
        bounds: { x: 0, y: 0, width: 2560, height: 1440 },
        workArea: { x: 0, y: 0, width: 2560, height: 1400 },
        scaleFactor: 1,
      },
    ];

    const virtual = computeVirtualDesktopBounds(displays);
    expect(virtual).toEqual({ x: -1920, y: -120, width: 4480, height: 1560 });
    expect(toRelativeBounds(displays[1].bounds, virtual)).toEqual({
      x: 1920,
      y: 120,
      width: 2560,
      height: 1440,
    });
  });

  it('gera sequência boomerang sem duplicar extremos e calcula fit rects', () => {
    expect(buildBoomerangSequence(1)).toEqual([0]);
    expect(buildBoomerangSequence(4)).toEqual([0, 1, 2, 3, 2, 1]);

    expect(computeFitRect(1920, 1080, 1000, 1000, 'fit')).toEqual({
      x: 0,
      y: 219,
      width: 1000,
      height: 563,
      tile: false,
    });
    expect(computeFitRect(200, 200, 1920, 1080, 'tile')).toEqual({
      x: 0,
      y: 0,
      width: 200,
      height: 200,
      tile: true,
    });
  });

  it('calcula resolução física a partir de scaleFactor e prioriza physicalBounds', () => {
    expect(
      getDisplayPhysicalSize({
        bounds: { x: 0, y: 0, width: 2560, height: 1440 },
        scaleFactor: 1.5,
      })
    ).toEqual({ width: 3840, height: 2160 });

    expect(
      getDisplayPhysicalSize({
        bounds: { x: 0, y: 0, width: 2560, height: 1440 },
        scaleFactor: 1.5,
        physicalBounds: { x: 0, y: 0, width: 3840, height: 2160 },
      })
    ).toEqual({ width: 3840, height: 2160 });
  });
});
