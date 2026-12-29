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
} from './auth.js';
import {
  fetchProjectsFromGitHub,
  getGitHubConfig,
  GitHubApiError,
  readBundledProjects,
  saveProjectsToGitHub,
  uploadPreviewToGitHub,
  type GitHubEnv,
} from './github.js';
import { isSecureRequest, jsonResponse, readJsonBodyLimited, verifyCsrfHeaders } from './http.js';
import {
  buildSafePreviewFilename,
  MAX_JSON_BYTES,
  MAX_UPLOAD_BYTES,
  MIME_TO_EXT,
  parseImageDataUrl,
  validateAndNormalizeProjects,
  verifyImageMagicBytes,
} from './validation.js';

export type AdminRuntimeEnv = AuthEnv & GitHubEnv & Record<string, string | undefined>;

export interface HandlerOptions {
  env?: AdminRuntimeEnv;
  fetchImpl?: typeof fetch;
  cwd?: string;
  failDelayMs?: number;
}

function buildSessionInfo(request: Request, env: AdminRuntimeEnv) {
  const passcodeConfigured = isPasscodeConfigured(env);
  const authenticated = passcodeConfigured
    ? isAuthenticatedFromCookieHeader(request.headers.get('cookie'), env)
    : false;
  const gh = getGitHubConfig(env);
  return {
    authenticated,
    passcodeConfigured,
    mode: gh.mode,
    repo: gh.repo,
    branch: gh.branch,
    filePath: gh.filePath,
    deployHookConfigured: Boolean(gh.deployHookUrl),
  };
}

export async function handleSession(request: Request, opts: HandlerOptions = {}): Promise<Response> {
  if (request.method !== 'GET') {
    return jsonResponse({ ok: false, error: 'Method not allowed.' }, 405, { Allow: 'GET' });
  }
  const env = opts.env ?? process.env;
  return jsonResponse({ ok: true, ...buildSessionInfo(request, env) }, 200);
}

export async function handleLogin(request: Request, opts: HandlerOptions = {}): Promise<Response> {
  if (request.method !== 'POST') {
    return jsonResponse({ ok: false, error: 'Method not allowed.' }, 405, { Allow: 'POST' });
  }
  const env = opts.env ?? process.env;
  const csrf = verifyCsrfHeaders(request);
  if (!csrf.ok) {
    return jsonResponse({ ok: false, error: csrf.error }, 403);
  }

  const expectedPasscode = getPasscode(env);
  if (!expectedPasscode) {
    return jsonResponse(
      {
        ok: false,
        error: '服务端尚未配置 ADMIN_PASSCODE，登录已禁用。请在 Vercel 环境变量中设置 ADMIN_PASSCODE。',
      },
      503
    );
  }

  const parsed = await readJsonBodyLimited(request, 16 * 1024);
  if (!parsed.ok) {
    return jsonResponse({ ok: false, error: parsed.error }, parsed.status);
  }

  const candidate =
    parsed.data && typeof parsed.data === 'object'
      ? (parsed.data as { passcode?: unknown }).passcode
      : undefined;

  if (!verifyPasscode(candidate, expectedPasscode)) {
    const waitMs = opts.failDelayMs ?? LOGIN_FAIL_DELAY_MS;
    if (waitMs > 0) await delay(waitMs);
    return jsonResponse({ ok: false, error: '口令错误，请重试。 / Invalid passcode.' }, 401);
  }

  const token = signSessionToken(env);
  const secure = isSecureRequest(request, env);
  const cookie = buildSessionCookie(token, secure);
  const gh = getGitHubConfig(env);

  return jsonResponse(
    {
      ok: true,
      authenticated: true,
      passcodeConfigured: true,
      mode: gh.mode,
      repo: gh.repo,
      branch: gh.branch,
      filePath: gh.filePath,
      deployHookConfigured: Boolean(gh.deployHookUrl),
    },
    200,
    { 'Set-Cookie': cookie }
  );
}

export async function handleLogout(request: Request, opts: HandlerOptions = {}): Promise<Response> {
  if (request.method !== 'POST') {
    return jsonResponse({ ok: false, error: 'Method not allowed.' }, 405, { Allow: 'POST' });
  }
  const env = opts.env ?? process.env;
  const csrf = verifyCsrfHeaders(request);
  if (!csrf.ok) {
    return jsonResponse({ ok: false, error: csrf.error }, 403);
  }
  const secure = isSecureRequest(request, env);
  const cookie = buildClearSessionCookie(secure);
  return jsonResponse({ ok: true, authenticated: false }, 200, { 'Set-Cookie': cookie });
}

export async function handleProjects(request: Request, opts: HandlerOptions = {}): Promise<Response> {
  const env = opts.env ?? process.env;
  const fetchImpl = opts.fetchImpl ?? fetch;

  if (request.method !== 'GET' && request.method !== 'PUT') {
    return jsonResponse({ ok: false, error: 'Method not allowed.' }, 405, { Allow: 'GET, PUT' });
  }

  // Strictly require valid session cookie for both GET and PUT
  const passcodeConfigured = isPasscodeConfigured(env);
  const authenticated = passcodeConfigured
    ? isAuthenticatedFromCookieHeader(request.headers.get('cookie'), env)
    : false;
  if (!authenticated) {
    return jsonResponse({ ok: false, error: 'Unauthorized. Please sign in first.' }, 401);
  }

  const gh = getGitHubConfig(env);

  if (request.method === 'GET') {
    if (gh.mode === 'github') {
      try {
        const result = await fetchProjectsFromGitHub(gh, fetchImpl);
        return jsonResponse(
          {
            ok: true,
            mode: 'github',
            repo: gh.repo,
            branch: gh.branch,
            filePath: gh.filePath,
            sha: result.sha,
            works: result.works,
            projects: result.works,
            updatedAt: new Date().toISOString(),
          },
          200
        );
      } catch (err) {
        const status = err instanceof GitHubApiError ? err.status : 502;
        return jsonResponse(
          { ok: false, error: err instanceof Error ? err.message : 'Failed to read from GitHub.' },
          status
        );
      }
    }

    try {
      const works = await readBundledProjects(opts.cwd);
      return jsonResponse(
        {
          ok: true,
          mode: 'github-unconfigured',
          repo: gh.repo,
          branch: gh.branch,
          filePath: gh.filePath,
          sha: null,
          works,
          projects: works,
          updatedAt: null,
        },
        200
      );
    } catch (err) {
      return jsonResponse(
        { ok: false, error: err instanceof Error ? err.message : 'Failed to load bundled projects.' },
        500
      );
    }
  }

  // PUT /api/admin/projects
  const csrf = verifyCsrfHeaders(request);
  if (!csrf.ok) {
    return jsonResponse({ ok: false, error: csrf.error }, 403);
  }

  if (gh.mode !== 'github') {
    return jsonResponse(
      {
        ok: false,
        mode: 'github-unconfigured',
        error:
          '尚未配置 GITHUB_TOKEN。请在 Vercel 项目环境变量中添加仅限 aircrushin/aircrushin-portfolio（Contents: Read and write）的 Fine-Grained PAT 后重新部署。',
      },
      503
    );
  }

  const parsed = await readJsonBodyLimited(request, MAX_JSON_BYTES);
  if (!parsed.ok) {
    return jsonResponse({ ok: false, error: parsed.error }, parsed.status);
  }

  const validated = validateAndNormalizeProjects(parsed.data);
  if (!validated.ok) {
    return jsonResponse({ ok: false, error: validated.error }, 400);
  }

  const clientSha =
    parsed.data && typeof parsed.data === 'object' && !Array.isArray(parsed.data)
      ? typeof (parsed.data as { sha?: unknown }).sha === 'string'
        ? (parsed.data as { sha: string }).sha
        : undefined
      : undefined;

  try {
    const result = await saveProjectsToGitHub(gh, validated.projects, clientSha, fetchImpl);
    return jsonResponse(
      {
        ok: true,
        mode: 'github',
        repo: gh.repo,
        branch: gh.branch,
        filePath: gh.filePath,
        commitSha: result.commitSha,
        commitUrl: result.commitUrl,
        sha: result.sha,
        deployTriggered: result.deployTriggered,
        savedAt: result.savedAt,
        count: validated.projects.length,
        projects: validated.projects,
        works: validated.projects,
      },
      200
    );
  } catch (err) {
    if (err instanceof GitHubApiError) {
      return jsonResponse(
        { ok: false, conflict: err.conflict, error: err.message },
        err.status
      );
    }
    return jsonResponse(
      { ok: false, error: err instanceof Error ? err.message : 'Failed to write to GitHub.' },
      500
    );
  }
}

export async function handleUploadPreview(
  request: Request,
  opts: HandlerOptions = {}
): Promise<Response> {
  if (request.method !== 'POST') {
    return jsonResponse({ ok: false, error: 'Method not allowed.' }, 405, { Allow: 'POST' });
  }

  const env = opts.env ?? process.env;
  const fetchImpl = opts.fetchImpl ?? fetch;

  const passcodeConfigured = isPasscodeConfigured(env);
  const authenticated = passcodeConfigured
    ? isAuthenticatedFromCookieHeader(request.headers.get('cookie'), env)
    : false;
  if (!authenticated) {
    return jsonResponse({ ok: false, error: 'Unauthorized. Please sign in first.' }, 401);
  }

  const csrf = verifyCsrfHeaders(request);
  if (!csrf.ok) {
    return jsonResponse({ ok: false, error: csrf.error }, 403);
  }

  const gh = getGitHubConfig(env);
  if (gh.mode !== 'github') {
    return jsonResponse(
      {
        ok: false,
        mode: 'github-unconfigured',
        error: 'GITHUB_TOKEN 未配置，无法上传封面图到 GitHub 仓库。',
      },
      503
    );
  }

  const contentType = (request.headers.get('content-type') || '').toLowerCase();
  let mime = '';
  let buffer: Buffer;
  let rawFilename: unknown = 'cover';

  if (contentType.includes('multipart/form-data')) {
    try {
      const form = await request.formData();
      const file = form.get('file');
      if (!(file instanceof File)) {
        return jsonResponse({ ok: false, error: 'Missing file field in multipart upload.' }, 400);
      }
      if (file.size === 0 || file.size > MAX_UPLOAD_BYTES) {
        return jsonResponse(
          { ok: false, error: 'Image size must be between 1 byte and 3.5 MB.' },
          413
        );
      }
      mime = file.type;
      if (!MIME_TO_EXT[mime]) {
        return jsonResponse(
          { ok: false, error: 'Unsupported image format. Only PNG, JPG/JPEG, and WebP are allowed.' },
          400
        );
      }
      buffer = Buffer.from(await file.arrayBuffer());
      if (!verifyImageMagicBytes(buffer, mime)) {
        return jsonResponse(
          { ok: false, error: 'File content does not match declared image type.' },
          400
        );
      }
      rawFilename = form.get('filename') || file.name;
    } catch {
      return jsonResponse({ ok: false, error: 'Failed to parse multipart form data.' }, 400);
    }
  } else {
    const parsed = await readJsonBodyLimited(request, Math.ceil(MAX_UPLOAD_BYTES * 1.45));
    if (!parsed.ok) {
      return jsonResponse({ ok: false, error: parsed.error }, parsed.status);
    }
    const body =
      parsed.data && typeof parsed.data === 'object'
        ? (parsed.data as { filename?: unknown; dataUrl?: unknown })
        : {};
    const dataUrl = typeof body.dataUrl === 'string' ? body.dataUrl : '';
    const img = parseImageDataUrl(dataUrl, MAX_UPLOAD_BYTES);
    if (!img.ok) {
      return jsonResponse({ ok: false, error: img.error }, img.status);
    }
    mime = img.mime;
    buffer = img.buffer;
    rawFilename = body.filename;
  }

  const nameResult = buildSafePreviewFilename(rawFilename, mime);
  if (!nameResult.ok) {
    return jsonResponse({ ok: false, error: nameResult.error }, 400);
  }

  try {
    const uploaded = await uploadPreviewToGitHub(gh, nameResult.filename, buffer, fetchImpl);
    return jsonResponse({ ok: true, mode: 'github', ...uploaded }, 200);
  } catch (err) {
    if (err instanceof GitHubApiError) {
      return jsonResponse({ ok: false, error: err.message }, err.status);
    }
    return jsonResponse(
      { ok: false, error: err instanceof Error ? err.message : 'Failed to upload preview.' },
      500
    );
  }
}
