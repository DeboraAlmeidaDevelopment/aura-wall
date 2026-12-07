import type { MediaType, PlaybackMode, ScreenFitMode, UploadWallpaperMetadata } from './types.js';

export const MAX_NAME_LENGTH = 80;
export const MIN_NAME_LENGTH = 2;
export const MAX_DESCRIPTION_LENGTH = 500;
export const MAX_TAGS_COUNT = 10;
export const MAX_TAG_LENGTH = 24;
export const MAX_AUTHOR_LENGTH = 50;

const VALID_PLAYBACK_MODES: readonly PlaybackMode[] = ['loop', 'boomerang'];
const VALID_FIT_MODES: readonly ScreenFitMode[] = ['fill', 'fit', 'stretch', 'center', 'tile'];

export function normalizeTags(input?: string | string[] | null): string[] {
  if (!input) {
    return [];
  }

  const rawItems = Array.isArray(input) ? input : input.split(',');
  const seen = new Set<string>();
  const result: string[] = [];

  for (const item of rawItems) {
    const cleaned = item
      .trim()
      .toLowerCase()
      .replace(/^#+/, '')
      .replace(/\s+/g, '-')
      .replace(/[^\p{L}\p{N}_-]/gu, '')
      .slice(0, MAX_TAG_LENGTH);

    if (cleaned.length >= 2 && !seen.has(cleaned)) {
      seen.add(cleaned);
      result.push(cleaned);
      if (result.length >= MAX_TAGS_COUNT) {
        break;
      }
    }
  }

  return result;
}

export interface ValidatedUploadMetadata {
  name: string;
  description: string | null;
  tags: string[];
  authorName: string | null;
  recommendedPlaybackMode: PlaybackMode;
  recommendedFitMode: ScreenFitMode;
  width: number | null;
  height: number | null;
  durationSec: number | null;
  copyrightAccepted: true;
  copyrightTermsVersion: string;
}

export type ValidationResult =
  | { ok: true; value: ValidatedUploadMetadata }
  | { ok: false; error: string; field?: string };

function toOptionalPositiveNumber(value: unknown): number | null {
  if (value === undefined || value === null || value === '') {
    return null;
  }
  const num = Number(value);
  if (!Number.isFinite(num) || num <= 0) {
    return null;
  }
  return num;
}

function parseBooleanFlag(value: unknown): boolean {
  if (typeof value === 'boolean') {
    return value;
  }
  if (typeof value === 'string') {
    const normalized = value.trim().toLowerCase();
    return normalized === 'true' || normalized === '1' || normalized === 'yes';
  }
  return false;
}

export function validateUploadMetadata(
  input: Partial<UploadWallpaperMetadata> & Record<string, unknown>
): ValidationResult {
  const rawName = typeof input.name === 'string' ? input.name.trim() : '';
  if (rawName.length < MIN_NAME_LENGTH) {
    return {
      ok: false,
      field: 'name',
      error: `O nome do plano de fundo é obrigatório e deve ter pelo menos ${MIN_NAME_LENGTH} caracteres.`,
    };
  }
  if (rawName.length > MAX_NAME_LENGTH) {
    return {
      ok: false,
      field: 'name',
      error: `O nome do plano de fundo deve ter no máximo ${MAX_NAME_LENGTH} caracteres.`,
    };
  }

  let description: string | null = null;
  if (typeof input.description === 'string') {
    const trimmedDesc = input.description.trim();
    if (trimmedDesc.length > MAX_DESCRIPTION_LENGTH) {
      return {
        ok: false,
        field: 'description',
        error: `A descrição deve ter no máximo ${MAX_DESCRIPTION_LENGTH} caracteres.`,
      };
    }
    description = trimmedDesc.length > 0 ? trimmedDesc : null;
  }

  let authorName: string | null = null;
  if (typeof input.authorName === 'string') {
    const trimmedAuthor = input.authorName.trim();
    if (trimmedAuthor.length > MAX_AUTHOR_LENGTH) {
      return {
        ok: false,
        field: 'authorName',
        error: `O nome do autor deve ter no máximo ${MAX_AUTHOR_LENGTH} caracteres.`,
      };
    }
    authorName = trimmedAuthor.length > 0 ? trimmedAuthor : null;
  }

  const copyrightAccepted = parseBooleanFlag(input.copyrightAccepted);
  if (!copyrightAccepted) {
    return {
      ok: false,
      field: 'copyrightAccepted',
      error: 'Você precisa aceitar os Termos de Direitos Autorais antes de compartilhar.',
    };
  }

  const termsVersion =
    typeof input.copyrightTermsVersion === 'string' ? input.copyrightTermsVersion.trim() : '';
  if (!termsVersion) {
    return {
      ok: false,
      field: 'copyrightTermsVersion',
      error: 'A versão dos Termos de Direitos Autorais é obrigatória.',
    };
  }

  let parsedTags: string[] = [];
  if (Array.isArray(input.tags)) {
    parsedTags = normalizeTags(input.tags.filter((t): t is string => typeof t === 'string'));
  } else if (typeof input.tags === 'string') {
    const trimmed = input.tags.trim();
    if (trimmed.startsWith('[')) {
      try {
        const arr = JSON.parse(trimmed);
        if (Array.isArray(arr)) {
          parsedTags = normalizeTags(arr.filter((t): t is string => typeof t === 'string'));
        }
      } catch {
        parsedTags = normalizeTags(trimmed);
      }
    } else {
      parsedTags = normalizeTags(trimmed);
    }
  }

  const rawPlaybackMode = input.recommendedPlaybackMode;
  const recommendedPlaybackMode: PlaybackMode =
    typeof rawPlaybackMode === 'string' &&
    (VALID_PLAYBACK_MODES as readonly string[]).includes(rawPlaybackMode)
      ? (rawPlaybackMode as PlaybackMode)
      : 'loop';

  const rawFitMode = input.recommendedFitMode;
  const recommendedFitMode: ScreenFitMode =
    typeof rawFitMode === 'string' && (VALID_FIT_MODES as readonly string[]).includes(rawFitMode)
      ? (rawFitMode as ScreenFitMode)
      : 'fill';

  const width = toOptionalPositiveNumber(input.width);
  const height = toOptionalPositiveNumber(input.height);
  const durationSec = toOptionalPositiveNumber(input.durationSec);

  return {
    ok: true,
    value: {
      name: rawName,
      description,
      tags: parsedTags,
      authorName,
      recommendedPlaybackMode,
      recommendedFitMode,
      width: width ? Math.round(width) : null,
      height: height ? Math.round(height) : null,
      durationSec,
      copyrightAccepted: true,
      copyrightTermsVersion: termsVersion,
    },
  };
}

export interface DetectedMediaFormat {
  mediaType: MediaType;
  mimeType: string;
  extension: string;
}

export function detectMediaMagicBytes(buffer: Uint8Array): DetectedMediaFormat | null {
  if (buffer.length < 12) {
    return null;
  }

  // GIF87a / GIF89a
  if (
    buffer[0] === 0x47 &&
    buffer[1] === 0x49 &&
    buffer[2] === 0x46 &&
    buffer[3] === 0x38 &&
    (buffer[4] === 0x37 || buffer[4] === 0x39) &&
    buffer[5] === 0x61
  ) {
    return { mediaType: 'gif', mimeType: 'image/gif', extension: '.gif' };
  }

  // WebP: RIFF....WEBP
  if (
    buffer[0] === 0x52 &&
    buffer[1] === 0x49 &&
    buffer[2] === 0x46 &&
    buffer[3] === 0x46 &&
    buffer[8] === 0x57 &&
    buffer[9] === 0x45 &&
    buffer[10] === 0x42 &&
    buffer[11] === 0x50
  ) {
    return { mediaType: 'gif', mimeType: 'image/webp', extension: '.webp' };
  }

  // WebM / Matroska EBML header: 1A 45 DF A3
  if (
    buffer[0] === 0x1a &&
    buffer[1] === 0x45 &&
    buffer[2] === 0xdf &&
    buffer[3] === 0xa3
  ) {
    const headerAscii = String.fromCharCode(...buffer.subarray(0, Math.min(64, buffer.length)));
    if (headerAscii.includes('webm')) {
      return { mediaType: 'video', mimeType: 'video/webm', extension: '.webm' };
    }
    return { mediaType: 'video', mimeType: 'video/x-matroska', extension: '.mkv' };
  }

  // ISO Base Media File Format (MP4 / MOV): ....ftyp
  if (
    buffer[4] === 0x66 &&
    buffer[5] === 0x74 &&
    buffer[6] === 0x79 &&
    buffer[7] === 0x70
  ) {
    const brand = String.fromCharCode(buffer[8], buffer[9], buffer[10], buffer[11]);
    if (brand === 'qt  ') {
      return { mediaType: 'video', mimeType: 'video/quicktime', extension: '.mov' };
    }
    return { mediaType: 'video', mimeType: 'video/mp4', extension: '.mp4' };
  }

  return null;
}

export function isSupportedExtension(filePath: string): MediaType | null {
  const lower = filePath.toLowerCase();
  if (lower.endsWith('.gif') || lower.endsWith('.webp')) {
    return 'gif';
  }
  if (
    lower.endsWith('.mp4') ||
    lower.endsWith('.webm') ||
    lower.endsWith('.mov') ||
    lower.endsWith('.mkv') ||
    lower.endsWith('.m4v')
  ) {
    return 'video';
  }
  return null;
}
