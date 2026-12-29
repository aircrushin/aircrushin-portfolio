import fs from 'node:fs/promises';
import path from 'node:path';
import type { IncomingMessage, ServerResponse } from 'node:http';
import type { Plugin } from 'vite';

const VALID_CATEGORIES = new Set(['visual', 'spatial', 'ai', 'playful', 'sites']);
const VALID_STATUSES = new Set(['live', 'site', 'archive']);
const VALID_MOTIFS = new Set(['acoustic', 'topography', 'matrix', 'kinetic', 'botanical', 'prism']);

const MAX_JSON_BYTES = 2 * 1024 * 1024; // 2 MB
const MAX_UPLOAD_BYTES = 5 * 1024 * 1024; // 5 MB

const MIME_TO_EXT: Record<string, string> = {
  'image/png': '.png',
  'image/jpeg': '.jpg',
  'image/webp': '.webp',
};

function sendJson(res: ServerResponse, status: number, payload: unknown): void {
  const body = JSON.stringify(payload);
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(body);
}

async function readBody(req: IncomingMessage, maxBytes: number): Promise<string> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let total = 0;
    req.on('data', (chunk: Buffer) => {
      total += chunk.length;
      if (total > maxBytes) {
        reject(new Error('PAYLOAD_TOO_LARGE'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      resolve(Buffer.concat(chunks).toString('utf8'));
    });
    req.on('error', (err) => reject(err));
  });
}

function isHexColor(val: unknown): val is string {
  return typeof val === 'string' && /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(val.trim());
}

function normalizeBilingual(val: unknown, fallback = ''): { zh: string; en: string } {
  if (val && typeof val === 'object') {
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

function sanitizeSlug(raw: string): string {
  return raw
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9-_]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
}

function validateAndNormalizeProjects(input: unknown): { ok: true; projects: Record<string, unknown>[] } | { ok: false; error: string } {
  const rawList = Array.isArray(input)
    ? input
    : input && typeof input === 'object' && Array.isArray((input as { projects?: unknown }).projects)
      ? (input as { projects: unknown[] }).projects
      : null;

  if (!rawList) {
    return { ok: false, error: 'Payload must be an array or an object with a projects array.' };
  }

  const seenIds = new Set<string>();
  const normalized: Record<string, unknown>[] = [];

  for (let i = 0; i < rawList.length; i++) {
    const item = rawList[i];
    if (!item || typeof item !== 'object') {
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

    const subtitle = normalizeBilingual(obj.subtitle);
    const summary = normalizeBilingual(obj.summary);
    const curatorialNote = normalizeBilingual(obj.curatorialNote);

    const category = typeof obj.category === 'string' && VALID_CATEGORIES.has(obj.category)
      ? obj.category
      : 'visual';

    const status = typeof obj.status === 'string' && VALID_STATUSES.has(obj.status)
      ? obj.status
      : obj.kind === 'site'
        ? 'site'
        : 'live';

    const motif = typeof obj.motif === 'string' && VALID_MOTIFS.has(obj.motif)
      ? obj.motif
      : 'prism';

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

function verifyImageMagicBytes(buf: Buffer, mime: string): boolean {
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

async function atomicWriteText(targetPath: string, content: string): Promise<void> {
  const dir = path.dirname(targetPath);
  const tmpPath = path.join(dir, `.projects.json.tmp.${process.pid}.${Date.now()}`);
  await fs.writeFile(tmpPath, content, 'utf8');
  try {
    await fs.rename(tmpPath, targetPath);
  } catch {
    // Fallback for transient Windows file locks
    await fs.writeFile(targetPath, content, 'utf8');
    await fs.unlink(tmpPath).catch(() => {});
  }
}

export function portfolioAdminPlugin(): Plugin {
  let rootDir = process.cwd();
  let writeChain: Promise<void> = Promise.resolve();

  const attachMiddleware = (
    middlewares: {
      use: (
        fn: (
          req: IncomingMessage,
          res: ServerResponse,
          next: () => void
        ) => void | Promise<void>
      ) => void;
    },
    isPreview: boolean
  ) => {
    const projectsFile = path.resolve(rootDir, 'src', 'data', 'projects.json');
    const previewsDir = path.resolve(rootDir, 'public', 'previews');
    const distDir = path.resolve(rootDir, 'dist');

    middlewares.use(async (req, res, next) => {
      const rawUrl = req.url || '/';
      const parsed = new URL(rawUrl, 'http://localhost');
      const pathname = parsed.pathname;

      // Normalize trailing slash on /admin/ so relative assets resolve cleanly from root
      if (req.method === 'GET' && pathname === '/admin/') {
        res.statusCode = 302;
        res.setHeader('Location', '/admin' + parsed.search);
        res.end();
        return;
      }

      // GET /api/admin/projects
      if (pathname === '/api/admin/projects' && req.method === 'GET') {
        try {
          const [raw, stat] = await Promise.all([
            fs.readFile(projectsFile, 'utf8'),
            fs.stat(projectsFile),
          ]);
          const projects = JSON.parse(raw);
          sendJson(res, 200, {
            ok: true,
            mode: 'local-file',
            filePath: 'src/data/projects.json',
            updatedAt: stat.mtime.toISOString(),
            projects,
          });
        } catch (err) {
          sendJson(res, 500, {
            ok: false,
            error: err instanceof Error ? err.message : 'Failed to read projects.json',
          });
        }
        return;
      }

      // PUT /api/admin/projects
      if (pathname === '/api/admin/projects' && req.method === 'PUT') {
        try {
          const bodyText = await readBody(req, MAX_JSON_BYTES);
          let parsedBody: unknown;
          try {
            parsedBody = JSON.parse(bodyText);
          } catch {
            sendJson(res, 400, { ok: false, error: 'Invalid JSON body.' });
            return;
          }

          const validated = validateAndNormalizeProjects(parsedBody);
          if (!validated.ok) {
            sendJson(res, 400, { ok: false, error: validated.error });
            return;
          }

          const formatted = `${JSON.stringify(validated.projects, null, 2)}\n`;

          // Serialize disk writes to prevent concurrent rename races
          const writeTask = writeChain.then(() => atomicWriteText(projectsFile, formatted));
          writeChain = writeTask.catch(() => {});
          await writeTask;

          sendJson(res, 200, {
            ok: true,
            mode: 'local-file',
            filePath: 'src/data/projects.json',
            count: validated.projects.length,
            updatedAt: new Date().toISOString(),
            projects: validated.projects,
          });
        } catch (err) {
          if (err instanceof Error && err.message === 'PAYLOAD_TOO_LARGE') {
            sendJson(res, 413, { ok: false, error: 'Payload too large (max 2MB).' });
            return;
          }
          sendJson(res, 500, {
            ok: false,
            error: err instanceof Error ? err.message : 'Failed to persist projects.json',
          });
        }
        return;
      }

      // POST /api/admin/upload-preview
      if (pathname === '/api/admin/upload-preview' && req.method === 'POST') {
        try {
          const bodyText = await readBody(req, Math.ceil(MAX_UPLOAD_BYTES * 1.45));
          let parsedBody: { filename?: unknown; dataUrl?: unknown };
          try {
            parsedBody = JSON.parse(bodyText);
          } catch {
            sendJson(res, 400, { ok: false, error: 'Invalid JSON body.' });
            return;
          }

          const dataUrl = typeof parsedBody.dataUrl === 'string' ? parsedBody.dataUrl : '';
          const match = /^data:(image\/(?:png|jpeg|webp));base64,([A-Za-z0-9+/=\s]+)$/.exec(dataUrl);
          if (!match) {
            sendJson(res, 400, {
              ok: false,
              error: 'Unsupported image format. Only PNG, JPG/JPEG, and WebP are allowed.',
            });
            return;
          }

          const mime = match[1];
          const ext = MIME_TO_EXT[mime];
          if (!ext) {
            sendJson(res, 400, { ok: false, error: 'Unsupported MIME type.' });
            return;
          }

          const base64 = match[2].replace(/\s+/g, '');
          const buffer = Buffer.from(base64, 'base64');
          if (buffer.length === 0 || buffer.length > MAX_UPLOAD_BYTES) {
            sendJson(res, 413, {
              ok: false,
              error: 'Image size must be between 1 byte and 5 MB.',
            });
            return;
          }

          if (!verifyImageMagicBytes(buffer, mime)) {
            sendJson(res, 400, {
              ok: false,
              error: 'File content does not match declared image type.',
            });
            return;
          }

          const rawName = typeof parsedBody.filename === 'string' ? parsedBody.filename : 'cover';
          const baseName = path.basename(rawName, path.extname(rawName));
          const safeBase = sanitizeSlug(baseName) || 'cover';
          const finalFileName = `${safeBase}-${Date.now().toString(36)}${ext}`;

          await fs.mkdir(previewsDir, { recursive: true });
          const targetPath = path.resolve(previewsDir, finalFileName);
          if (!targetPath.startsWith(previewsDir + path.sep)) {
            sendJson(res, 400, { ok: false, error: 'Invalid file path.' });
            return;
          }

          await fs.writeFile(targetPath, buffer);

          // In preview mode, also mirror to dist/previews so preview server serves it immediately
          if (isPreview) {
            const distPreviewsDir = path.resolve(distDir, 'previews');
            const distTarget = path.resolve(distPreviewsDir, finalFileName);
            if (distTarget.startsWith(distPreviewsDir + path.sep)) {
              await fs.mkdir(distPreviewsDir, { recursive: true }).catch(() => {});
              await fs.writeFile(distTarget, buffer).catch(() => {});
            }
          }

          sendJson(res, 200, {
            ok: true,
            path: `./previews/${finalFileName}`,
            filename: finalFileName,
            size: buffer.length,
          });
        } catch (err) {
          if (err instanceof Error && err.message === 'PAYLOAD_TOO_LARGE') {
            sendJson(res, 413, { ok: false, error: 'Upload payload too large (max 5MB).' });
            return;
          }
          sendJson(res, 500, {
            ok: false,
            error: err instanceof Error ? err.message : 'Failed to save preview image.',
          });
        }
        return;
      }

      // Preview-server SPA fallback for /admin so refreshing /admin never 404s
      if (isPreview && req.method === 'GET' && pathname === '/admin') {
        try {
          const html = await fs.readFile(path.join(distDir, 'index.html'), 'utf8');
          res.statusCode = 200;
          res.setHeader('Content-Type', 'text/html; charset=utf-8');
          res.end(html);
          return;
        } catch {
          // fall through to default preview handler
        }
      }

      next();
    });
  };

  return {
    name: 'portfolio-admin-persistence',
    configResolved(config) {
      rootDir = config.root;
    },
    configureServer(server) {
      attachMiddleware(server.middlewares, false);
    },
    configurePreviewServer(server) {
      attachMiddleware(server.middlewares, true);
    },
    handleHotUpdate(ctx) {
      const normalizedFile = ctx.file.replaceAll('\\', '/');
      if (normalizedFile.endsWith('/src/data/projects.json')) {
        // Prevent full-page HMR reload when the Admin Console persists to projects.json;
        // client state updates optimistically and re-syncs from /api/admin/projects.
        return [];
      }
      return undefined;
    },
  };
}
