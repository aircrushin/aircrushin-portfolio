import fs from 'node:fs/promises';
import path from 'node:path';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { loadEnv, type Plugin } from 'vite';
import {
  buildClearSessionCookie,
  buildSessionCookie,
  delay,
  getPasscode,
  isAuthenticatedFromCookieHeader,
  isPasscodeConfigured,
  LOGIN_FAIL_DELAY_MS,
  signSessionToken,
  verifyPasscode,
  type AuthEnv,
} from './api/_lib/auth.js';
import {
  buildSafePreviewFilename,
  MAX_JSON_BYTES,
  MIME_TO_EXT,
  parseImageDataUrl,
  validateAndNormalizeProjects,
  verifyImageMagicBytes,
} from './api/_lib/validation.js';

const LOCAL_MAX_UPLOAD_BYTES = 5 * 1024 * 1024; // 5 MB in local dev

function sendJson(
  res: ServerResponse,
  status: number,
  payload: unknown,
  extraHeaders?: Record<string, string>
): void {
  const body = JSON.stringify(payload);
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  if (extraHeaders) {
    for (const [k, v] of Object.entries(extraHeaders)) {
      res.setHeader(k, v);
    }
  }
  res.end(body);
}

async function readRawBody(req: IncomingMessage, maxBytes: number): Promise<Buffer> {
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
      resolve(Buffer.concat(chunks));
    });
    req.on('error', (err) => reject(err));
  });
}

function verifyLocalCsrf(req: IncomingMessage): { ok: true } | { ok: false; error: string } {
  const host = (req.headers.host || '').toLowerCase();
  const origin = req.headers.origin;
  if (origin && host) {
    try {
      if (new URL(origin).host.toLowerCase() !== host) {
        return { ok: false, error: 'Cross-origin request rejected.' };
      }
    } catch {
      return { ok: false, error: 'Invalid Origin header.' };
    }
  }
  return { ok: true };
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
  let modeName = 'development';
  let loadedEnv: AuthEnv & Record<string, string | undefined> = {};
  let writeChain: Promise<void> = Promise.resolve();

  const getAuthEnv = (): AuthEnv & Record<string, string | undefined> => ({
    ...loadedEnv,
    ...process.env,
  });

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

      const env = getAuthEnv();
      const passcodeConfigured = isPasscodeConfigured(env);
      const isAuthed = !passcodeConfigured
        ? true
        : isAuthenticatedFromCookieHeader(req.headers.cookie, env);

      // GET /api/admin/session
      if (pathname === '/api/admin/session' && req.method === 'GET') {
        sendJson(res, 200, {
          ok: true,
          authenticated: isAuthed,
          passcodeConfigured,
          mode: 'local-disk',
          repo: env.GITHUB_REPO || 'aircrushin/aircrushin-portfolio',
          branch: env.GITHUB_BRANCH || 'main',
          filePath: env.GITHUB_FILE_PATH || 'src/data/projects.json',
          deployHookConfigured: Boolean(env.VERCEL_DEPLOY_HOOK_URL),
        });
        return;
      }

      // POST /api/admin/login
      if (pathname === '/api/admin/login' && req.method === 'POST') {
        const csrf = verifyLocalCsrf(req);
        if (!csrf.ok) {
          sendJson(res, 403, { ok: false, error: csrf.error });
          return;
        }
        if (!passcodeConfigured) {
          sendJson(res, 200, {
            ok: true,
            authenticated: true,
            passcodeConfigured: false,
            mode: 'local-disk',
            repo: env.GITHUB_REPO || 'aircrushin/aircrushin-portfolio',
            branch: env.GITHUB_BRANCH || 'main',
            filePath: env.GITHUB_FILE_PATH || 'src/data/projects.json',
            deployHookConfigured: false,
          });
          return;
        }
        try {
          const raw = (await readRawBody(req, 16 * 1024)).toString('utf8');
          const body = JSON.parse(raw) as { passcode?: unknown };
          if (!verifyPasscode(body.passcode, getPasscode(env))) {
            await delay(LOGIN_FAIL_DELAY_MS);
            sendJson(res, 401, { ok: false, error: '口令错误，请重试。 / Invalid passcode.' });
            return;
          }
          const token = signSessionToken(env);
          const cookie = buildSessionCookie(token, false);
          sendJson(
            res,
            200,
            {
              ok: true,
              authenticated: true,
              passcodeConfigured: true,
              mode: 'local-disk',
              repo: env.GITHUB_REPO || 'aircrushin/aircrushin-portfolio',
              branch: env.GITHUB_BRANCH || 'main',
              filePath: env.GITHUB_FILE_PATH || 'src/data/projects.json',
              deployHookConfigured: false,
            },
            { 'Set-Cookie': cookie }
          );
        } catch {
          sendJson(res, 400, { ok: false, error: 'Invalid JSON body.' });
        }
        return;
      }

      // POST /api/admin/logout
      if (pathname === '/api/admin/logout' && req.method === 'POST') {
        const csrf = verifyLocalCsrf(req);
        if (!csrf.ok) {
          sendJson(res, 403, { ok: false, error: csrf.error });
          return;
        }
        const cookie = buildClearSessionCookie(false);
        sendJson(
          res,
          200,
          { ok: true, authenticated: !passcodeConfigured },
          { 'Set-Cookie': cookie }
        );
        return;
      }

      // GET /api/admin/projects
      if (pathname === '/api/admin/projects' && req.method === 'GET') {
        if (!isAuthed) {
          sendJson(res, 401, { ok: false, error: 'Unauthorized. Please sign in first.' });
          return;
        }
        try {
          const [raw, stat] = await Promise.all([
            fs.readFile(projectsFile, 'utf8'),
            fs.stat(projectsFile),
          ]);
          const projects = JSON.parse(raw);
          sendJson(res, 200, {
            ok: true,
            mode: 'local-disk',
            filePath: 'src/data/projects.json',
            updatedAt: stat.mtime.toISOString(),
            works: projects,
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
        if (!isAuthed) {
          sendJson(res, 401, { ok: false, error: 'Unauthorized. Please sign in first.' });
          return;
        }
        const csrf = verifyLocalCsrf(req);
        if (!csrf.ok) {
          sendJson(res, 403, { ok: false, error: csrf.error });
          return;
        }
        try {
          const bodyText = (await readRawBody(req, MAX_JSON_BYTES)).toString('utf8');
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

          const formatted = `${JSON.stringify(validated.projects, null, 2)}
`;

          // Serialize disk writes to prevent concurrent rename races
          const writeTask = writeChain.then(() => atomicWriteText(projectsFile, formatted));
          writeChain = writeTask.catch(() => {});
          await writeTask;

          sendJson(res, 200, {
            ok: true,
            mode: 'local-disk',
            filePath: 'src/data/projects.json',
            count: validated.projects.length,
            updatedAt: new Date().toISOString(),
            works: validated.projects,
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
        if (!isAuthed) {
          sendJson(res, 401, { ok: false, error: 'Unauthorized. Please sign in first.' });
          return;
        }
        const csrf = verifyLocalCsrf(req);
        if (!csrf.ok) {
          sendJson(res, 403, { ok: false, error: csrf.error });
          return;
        }
        try {
          const contentType = String(req.headers['content-type'] || '').toLowerCase();
          let mime = '';
          let buffer: Buffer;
          let rawName: unknown = 'cover';

          if (contentType.includes('multipart/form-data')) {
            const rawBuf = await readRawBody(req, Math.ceil(LOCAL_MAX_UPLOAD_BYTES * 1.2));
            const webRes = new Response(new Uint8Array(rawBuf), {
              headers: { 'content-type': String(req.headers['content-type']) },
            });
            const form = await webRes.formData();
            const file = form.get('file');
            if (!(file instanceof File)) {
              sendJson(res, 400, { ok: false, error: 'Missing file field in upload.' });
              return;
            }
            if (file.size === 0 || file.size > LOCAL_MAX_UPLOAD_BYTES) {
              sendJson(res, 413, { ok: false, error: 'Image size must be between 1 byte and 5 MB.' });
              return;
            }
            mime = file.type;
            if (!MIME_TO_EXT[mime]) {
              sendJson(res, 400, {
                ok: false,
                error: 'Unsupported image format. Only PNG, JPG/JPEG, and WebP are allowed.',
              });
              return;
            }
            buffer = Buffer.from(await file.arrayBuffer());
            if (!verifyImageMagicBytes(buffer, mime)) {
              sendJson(res, 400, { ok: false, error: 'File content does not match declared image type.' });
              return;
            }
            rawName = form.get('filename') || file.name;
          } else {
            const bodyText = (await readRawBody(req, Math.ceil(LOCAL_MAX_UPLOAD_BYTES * 1.45))).toString('utf8');
            let parsedBody: { filename?: unknown; dataUrl?: unknown };
            try {
              parsedBody = JSON.parse(bodyText);
            } catch {
              sendJson(res, 400, { ok: false, error: 'Invalid JSON body.' });
              return;
            }
            const dataUrl = typeof parsedBody.dataUrl === 'string' ? parsedBody.dataUrl : '';
            const img = parseImageDataUrl(dataUrl, LOCAL_MAX_UPLOAD_BYTES);
            if (!img.ok) {
              sendJson(res, img.status, { ok: false, error: img.error });
              return;
            }
            mime = img.mime;
            buffer = img.buffer;
            rawName = parsedBody.filename;
          }

          const safeName = buildSafePreviewFilename(rawName, mime);
          if (!safeName.ok) {
            sendJson(res, 400, { ok: false, error: safeName.error });
            return;
          }

          const finalFileName = safeName.filename;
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
            mode: 'local-disk',
            path: `/previews/${finalFileName}`,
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
      modeName = config.mode;
      loadedEnv = loadEnv(modeName, rootDir, '');
    },
    configureServer(server) {
      attachMiddleware(server.middlewares, false);
    },
    configurePreviewServer(server) {
      attachMiddleware(server.middlewares, true);
    },
    handleHotUpdate(ctx) {
      const normalizedFile = ctx.file.replace(/\\/g, '/');
      if (normalizedFile.endsWith('/src/data/projects.json')) {
        return [];
      }
      return undefined;
    },
  };
}
