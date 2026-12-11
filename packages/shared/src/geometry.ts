import type { DisplayBounds, DisplayInfo, ScreenFitMode } from './types.js';

export function computeVirtualDesktopBounds(displays: DisplayInfo[]): DisplayBounds {
  if (displays.length === 0) {
    return { x: 0, y: 0, width: 1920, height: 1080 };
  }

  let minX = Number.POSITIVE_INFINITY;
  let minY = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;

  for (const display of displays) {
    const { x, y, width, height } = display.bounds;
    if (x < minX) minX = x;
    if (y < minY) minY = y;
    if (x + width > maxX) maxX = x + width;
    if (y + height > maxY) maxY = y + height;
  }

  return {
    x: minX,
    y: minY,
    width: Math.max(1, maxX - minX),
    height: Math.max(1, maxY - minY),
  };
}

export function toRelativeBounds(
  target: DisplayBounds,
  virtualOrigin: Pick<DisplayBounds, 'x' | 'y'>
): DisplayBounds {
  return {
    x: target.x - virtualOrigin.x,
    y: target.y - virtualOrigin.y,
    width: target.width,
    height: target.height,
  };
}

export function getDisplayPhysicalSize(
  display: Pick<DisplayInfo, 'bounds' | 'scaleFactor' | 'physicalBounds'>
): { width: number; height: number } {
  if (
    display.physicalBounds &&
    display.physicalBounds.width > 0 &&
    display.physicalBounds.height > 0
  ) {
    return {
      width: Math.round(display.physicalBounds.width),
      height: Math.round(display.physicalBounds.height),
    };
  }
  const scale =
    Number.isFinite(display.scaleFactor) && display.scaleFactor > 0 ? display.scaleFactor : 1;
  return {
    width: Math.max(1, Math.round(display.bounds.width * scale)),
    height: Math.max(1, Math.round(display.bounds.height * scale)),
  };
}

/**
 * Gera a sequência de índices de frames para reprodução em boomerang sem duplicar extremos.
 * Ex: frameCount = 4 -> [0, 1, 2, 3, 2, 1]
 */
export function buildBoomerangSequence(frameCount: number): number[] {
  if (!Number.isFinite(frameCount) || frameCount <= 1) {
    return [0];
  }

  const total = Math.floor(frameCount);
  const seq: number[] = [];
  for (let i = 0; i < total; i += 1) {
    seq.push(i);
  }
  for (let i = total - 2; i >= 1; i -= 1) {
    seq.push(i);
  }
  return seq;
}

export interface FitRectResult {
  x: number;
  y: number;
  width: number;
  height: number;
  tile: boolean;
}

export function computeFitRect(
  mediaWidth: number,
  mediaHeight: number,
  screenWidth: number,
  screenHeight: number,
  fitMode: ScreenFitMode
): FitRectResult {
  const safeMediaW = Math.max(1, mediaWidth);
  const safeMediaH = Math.max(1, mediaHeight);
  const safeScreenW = Math.max(1, screenWidth);
  const safeScreenH = Math.max(1, screenHeight);

  switch (fitMode) {
    case 'stretch':
      return { x: 0, y: 0, width: safeScreenW, height: safeScreenH, tile: false };

    case 'center':
      return {
        x: Math.round((safeScreenW - safeMediaW) / 2),
        y: Math.round((safeScreenH - safeMediaH) / 2),
        width: safeMediaW,
        height: safeMediaH,
        tile: false,
      };

    case 'tile':
      return { x: 0, y: 0, width: safeMediaW, height: safeMediaH, tile: true };

    case 'fit': {
      const scale = Math.min(safeScreenW / safeMediaW, safeScreenH / safeMediaH);
      const width = Math.round(safeMediaW * scale);
      const height = Math.round(safeMediaH * scale);
      return {
        x: Math.round((safeScreenW - width) / 2),
        y: Math.round((safeScreenH - height) / 2),
        width,
        height,
        tile: false,
      };
    }

    case 'fill':
    default: {
      const scale = Math.max(safeScreenW / safeMediaW, safeScreenH / safeMediaH);
      const width = Math.round(safeMediaW * scale);
      const height = Math.round(safeMediaH * scale);
      return {
        x: Math.round((safeScreenW - width) / 2),
        y: Math.round((safeScreenH - height) / 2),
        width,
        height,
        tile: false,
      };
    }
  }
}
