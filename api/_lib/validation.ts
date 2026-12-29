import path from 'node:path';

export const VALID_CATEGORIES = new Set(['visual', 'spatial', 'ai', 'playful', 'sites']);
export const VALID_STATUSES = new Set(['live', 'site', 'archive']);
export const VALID_MOTIFS = new Set(['acoustic', 'topography', 'matrix', 'kinetic', 'botanical', 'prism']);

export const MAX_PROJECTS_COUNT = 200;
export const MAX_JSON_BYTES = 2 * 1024 * 1024; // 2 MB
export const MAX_UPLOAD_BYTES = Math.floor(3.5 * 1024 * 1024); // 3.5 MB (fits within Vercel 4.5 MB limit)

export const MIME_TO_EXT: Record<string, string> = {
  'image/png': '.png',
  'image/jpeg': '.jpg',
  'image/webp': '.webp',
};

export function isHexColor(val: unknown): val is string {
  return typeof val === 'string' && /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(val.trim());
}

export function sanitizeSlug(raw: string): string {
  return raw
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9-_]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
}

export function isSafeUrlOrEmpty(val: unknown): boolean {
  if (val === undefined || val === null || val === '') return true;
  if (typeof val !== 'string') return false;
  const trimmed = val.trim();
  if (!trimmed) return true;
  if (/^(https?:\/\/|\/|\.\/)/i.test(trimmed)) {
    return !trimmed.includes('..');
  }
  return false;
}

export function normalizeBilingual(val: unknown, fallback = ''): { zh: string; en: string } {
  if (val && typeof val === 'object' && !Array.isArray(val)) {
    const obj = val as Record<string, unknown>;
    const zh = typeof obj.zh === 'string' ? obj.zh.trim() : '';
    const en = typeof obj.en === 'string' ? obj.en.trim() : '';
    return {
      zh: zh || en || fallback,
      en: en || zh || fallback,
    };
  }
  if (typeof val === 'string') {
    const t = val.trim() || fallback;
    return { zh: t, en: t };
  }
  return { zh: fallback, en: fallback };
}

export type ValidateProjectsResult =
  | { ok: true; projects: Record<string, unknown>[] }
  | { ok: false; error: string };

export function validateAndNormalizeProjects(input: unknown): ValidateProjectsResult {
  const rawList = Array.isArray(input)
    ? input
    : input && typeof input === 'object' && Array.isArray((input as { projects?: unknown }).projects)
      ? (input as { projects: unknown[] }).projects
      : null;

  if (!rawList) {
    return { ok: false, error: 'Payload must be an array or an object with a projects array.' };
  }

  if (rawList.length === 0) {
    return { ok: false, error: 'Projects array cannot be empty.' };
  }

  if (rawList.length > MAX_PROJECTS_COUNT) {
    return { ok: false, error: `Projects array exceeds maximum limit (${MAX_PROJECTS_COUNT}).` };
  }

  const seenIds = new Set<string>();
  const normalized: Record<string, unknown>[] = [];

  for (let i = 0; i < rawList.length; i++) {
    const item = rawList[i];
    if (!item || typeof item !== 'object' || Array.isArray(item)) {
      return { ok: false, error: `Project at index ${i} must be an object.` };
    }
    const obj = item as Record<string, unknown>;

    const rawId = typeof obj.id === 'string' && obj.id.trim() ? obj.id.trim() : '';
    const rawSlug = typeof obj.slug === 'string' && obj.slug.trim() ? obj.slug.trim() : rawId;
    const slug = sanitizeSlug(rawSlug) || `work-${i + 1}`;
    const id = sanitizeSlug(rawId) || slug;

    if (seenIds.has(id)) {
      return { ok: false, error: `Duplicate project id "${id}" at index ${i}.` };
    }
    seenIds.add(id);

    const title = normalizeBilingual(obj.title);
    if (!title.zh && !title.en) {
      return { ok: false, error: `Project "${id}" is missing a title.` };
    }

    if (obj.category !== undefined) {
      if (typeof obj.category !== 'string' || !VALID_CATEGORIES.has(obj.category)) {
        return { ok: false, error: `Project "${id}" has invalid category "${String(obj.category)}".` };
      }
    }
    const category = typeof obj.category === 'string' ? obj.category : 'visual';

    if (obj.status !== undefined) {
      if (typeof obj.status !== 'string' || !VALID_STATUSES.has(obj.status)) {
        return { ok: false, error: `Project "${id}" has invalid status "${String(obj.status)}".` };
      }
    }
    const status =
      typeof obj.status === 'string'
        ? obj.status
        : obj.kind === 'site'
          ? 'site'
          : 'live';

    if (obj.motif !== undefined) {
      if (typeof obj.motif !== 'string' || !VALID_MOTIFS.has(obj.motif)) {
        return { ok: false, error: `Project "${id}" has invalid motif "${String(obj.motif)}".` };
      }
    }
    const motif = typeof obj.motif === 'string' ? obj.motif : 'prism';

    if (obj.visible !== undefined && typeof obj.visible !== 'boolean') {
      return { ok: false, error: `Project "${id}" visible field must be a boolean.` };
    }
    if (obj.featured !== undefined && typeof obj.featured !== 'boolean') {
      return { ok: false, error: `Project "${id}" featured field must be a boolean.` };
    }

    if (!isSafeUrlOrEmpty(obj.liveUrl)) {
      return { ok: false, error: `Project "${id}" has an invalid liveUrl.` };
    }
    if (!isSafeUrlOrEmpty(obj.repoUrl)) {
      return { ok: false, error: `Project "${id}" has an invalid repoUrl.` };
    }
    if (!isSafeUrlOrEmpty(obj.previewImage)) {
      return { ok: false, error: `Project "${id}" has an invalid previewImage path.` };
    }

    const subtitle = normalizeBilingual(obj.subtitle);
    const summary = normalizeBilingual(obj.summary);
    const curatorialNote = normalizeBilingual(obj.curatorialNote);

    const rawPalette = Array.isArray(obj.palette) ? obj.palette : [];
    const palette: [string, string, string] = [
      isHexColor(rawPalette[0]) ? rawPalette[0].trim() : '#2B3A67',
      isHexColor(rawPalette[1]) ? rawPalette[1].trim() : '#5B7CFA',
      isHexColor(rawPalette[2]) ? rawPalette[2].trim() : '#E86342',
    ];

    const tech = Array.isArray(obj.tech)
      ? obj.tech
          .filter((t): t is string => typeof t === 'string')
          .map((t) => t.trim())
          .filter(Boolean)
          .slice(0, 12)
      : [];

    const catalogNumber =
      typeof obj.catalogNumber === 'string' && obj.catalogNumber.trim()
        ? obj.catalogNumber.trim().slice(0, 16)
        : String(i + 1).padStart(2, '0');

    const plateNumber =
      typeof obj.plateNumber === 'string' && obj.plateNumber.trim()
        ? obj.plateNumber.trim().slice(0, 24)
        : undefined;

    const year =
      typeof obj.year === 'string' && obj.year.trim()
        ? obj.year.trim().slice(0, 16)
        : String(new Date().getFullYear());

    const stars =
      typeof obj.stars === 'number' && Number.isFinite(obj.stars) && obj.stars > 0
        ? Math.round(obj.stars)
        : undefined;

    const liveUrl = typeof obj.liveUrl === 'string' ? obj.liveUrl.trim() : '';
    const repoUrl = typeof obj.repoUrl === 'string' ? obj.repoUrl.trim() : '';

    const previewImage =
      typeof obj.previewImage === 'string' && obj.previewImage.trim()
        ? obj.previewImage.trim()
        : undefined;

    const clean: Record<string, unknown> = {
      id,
      slug,
      catalogNumber,
      ...(plateNumber ? { plateNumber } : {}),
      title,
      subtitle,
      summary,
      curatorialNote,
      category,
      status,
      visible: typeof obj.visible === 'boolean' ? obj.visible : true,
      featured: typeof obj.featured === 'boolean' ? obj.featured : false,
      year,
      ...(stars !== undefined ? { stars } : {}),
      tech,
      liveUrl,
      repoUrl,
      ...(previewImage ? { previewImage } : {}),
      palette,
      motif,
    };

    normalized.push(clean);
  }

  return { ok: true, projects: normalized };
}

export function verifyImageMagicBytes(buf: Buffer, mime: string): boolean {
  if (buf.length < 12) return false;
  if (mime === 'image/png') {
    return buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47;
  }
  if (mime === 'image/jpeg') {
    return buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
  }
  if (mime === 'image/webp') {
    return (
      buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
      buf.subarray(8, 12).toString('ascii') === 'WEBP'
    );
  }
  return false;
}

export function buildSafePreviewFilename(rawName: unknown, mime: string): { ok: true; filename: string } | { ok: false; error: string } {
  const ext = MIME_TO_EXT[mime];
  if (!ext) {
    return { ok: false, error: 'Unsupported MIME type. Only PNG, JPG/JPEG, and WebP are allowed.' };
  }
  const rawStr = typeof rawName === 'string' ? rawName.trim() : 'cover';
  if (rawStr.includes('..') || rawStr.includes('/') || rawStr.includes('\\') || rawStr.includes('\0')) {
    return { ok: false, error: 'Invalid filename: path traversal characters are not allowed.' };
  }
  const baseName = path.basename(rawStr, path.extname(rawStr));
  const safeBase = sanitizeSlug(baseName) || 'cover';
  const filename = `${safeBase}-${Date.now().toString(36)}${ext}`;
  if (!/^[a-z0-9-_]+\.(png|jpg|webp)$/.test(filename)) {
    return { ok: false, error: 'Invalid generated filename.' };
  }
  return { ok: true, filename };
}

export function parseImageDataUrl(
  dataUrl: string,
  maxBytes = MAX_UPLOAD_BYTES
): { ok: true; mime: string; buffer: Buffer } | { ok: false; status: number; error: string } {
  const match = /^data:(image\/(?:png|jpeg|webp));base64,([A-Za-z0-9+/=\s]+)$/.exec(dataUrl);
  if (!match) {
    return {
      ok: false,
      status: 400,
      error: 'Unsupported image format. Only PNG, JPG/JPEG, and WebP are allowed.',
    };
  }
  const mime = match[1];
  const base64 = match[2].replace(/\s+/g, '');
  const buffer = Buffer.from(base64, 'base64');
  if (buffer.length === 0 || buffer.length > maxBytes) {
    return {
      ok: false,
      status: 413,
      error: `Image size must be between 1 byte and ${(maxBytes / (1024 * 1024)).toFixed(1)} MB.`,
    };
  }
  if (!verifyImageMagicBytes(buffer, mime)) {
    return {
      ok: false,
      status: 400,
      error: 'File content does not match declared image type.',
    };
  }
  return { ok: true, mime, buffer };
}
