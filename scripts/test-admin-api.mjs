import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { createRequire } from 'node:module';

const ROOT = process.cwd();
const require = createRequire(import.meta.url);

// Resolve esbuild from vite's installed dependency tree
function loadEsbuild() {
  try {
    return require('esbuild');
  } catch {
    const vitePkg = require.resolve('vite/package.json');
    const viteRequire = createRequire(vitePkg);
    return viteRequire('esbuild');
  }
}

async function compileServerModules(tmpDir) {
  const esbuild = loadEsbuild();
  await esbuild.build({
    entryPoints: [
      path.join(ROOT, 'api/_lib/auth.ts'),
      path.join(ROOT, 'api/_lib/validation.ts'),
      path.join(ROOT, 'api/_lib/handlers.ts'),
    ],
    outdir: tmpDir,
    bundle: true,
    format: 'esm',
    platform: 'node',
    target: 'node22',
    splitting: false,
    outExtension: { '.js': '.mjs' },
  });
  const auth = await import(pathToFileURL(path.join(tmpDir, 'auth.mjs')).href);
  const validation = await import(pathToFileURL(path.join(tmpDir, 'validation.mjs')).href);
  const handlers = await import(pathToFileURL(path.join(tmpDir, 'handlers.mjs')).href);
  return { auth, validation, handlers };
}

const SAMPLE_WORK = {
  id: 'sample-work',
  slug: 'sample-work',
  catalogNumber: '01',
  title: { zh: '测试作品', en: 'Sample Work' },
  subtitle: { zh: '副标题', en: 'Subtitle' },
  summary: { zh: '简介', en: 'Summary' },
  curatorialNote: { zh: '策展短评', en: 'Curatorial Note' },
  category: 'ai',
  status: 'live',
  visible: true,
  featured: true,
  year: '2026',
  tech: ['React', 'TypeScript'],
  liveUrl: 'https://example.com',
  repoUrl: 'https://github.com/aircrushin/sample',
  palette: ['#2B3A67', '#5B7CFA', '#E86342'],
  motif: 'prism',
};

// Minimal valid 1x1 PNG buffer
const TINY_PNG = Buffer.from(
  '89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000a49444154789c63000100000500010d0a2db40000000049454e44ae426082',
  'hex'
);

async function run() {
  const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'portfolio-api-test-'));
  let passed = 0;
  const test = async (name, fn) => {
    await fn();
    passed += 1;
    console.log(`  PASS  ${name}`);
  };

  try {
    const { auth, validation, handlers } = await compileServerModules(tmpDir);

    const baseEnv = {
      ADMIN_PASSCODE: 'TEST-PASS-9988-XYZZ',
      GITHUB_TOKEN: 'github_pat_mock_token_never_leak',
      GITHUB_REPO: 'aircrushin/aircrushin-portfolio',
      GITHUB_BRANCH: 'main',
      GITHUB_FILE_PATH: 'src/data/projects.json',
      VERCEL_DEPLOY_HOOK_URL: 'https://api.vercel.com/v1/integrations/deploy/mock_hook',
      VERCEL: '1',
    };

    await test('Passcode timing-safe verification', async () => {
      assert.equal(auth.verifyPasscode('TEST-PASS-9988-XYZZ', baseEnv.ADMIN_PASSCODE), true);
      assert.equal(auth.verifyPasscode('wrong-pass', baseEnv.ADMIN_PASSCODE), false);
      assert.equal(auth.verifyPasscode('', baseEnv.ADMIN_PASSCODE), false);
      assert.equal(auth.verifyPasscode(null, baseEnv.ADMIN_PASSCODE), false);
    });

    await test('Session token signing, tamper rejection, and expiry', async () => {
      const now = 1_700_000_000;
      const token = auth.signSessionToken(baseEnv, now);
      assert.ok(auth.verifySessionToken(token, baseEnv, now + 10));

      // Tampered signature
      const [p, s] = token.split('.');
      const tamperedSig = `${p}.${s.slice(0, -1)}${s.endsWith('a') ? 'b' : 'a'}`;
      assert.equal(auth.verifySessionToken(tamperedSig, baseEnv, now + 10), null);

      // Tampered payload
      const tamperedPayload = `${p.slice(0, -1)}${p.endsWith('a') ? 'b' : 'a'}.${s}`;
      assert.equal(auth.verifySessionToken(tamperedPayload, baseEnv, now + 10), null);

      // Expired token
      assert.equal(auth.verifySessionToken(token, baseEnv, now + auth.SESSION_TTL_SECONDS + 1), null);

      // Wrong secret
      assert.equal(
        auth.verifySessionToken(token, { ...baseEnv, ADMIN_PASSCODE: 'DIFFERENT-CODE' }, now + 10),
        null
      );
    });

    await test('GET /api/admin/session never leaks secrets', async () => {
      const req = new Request('https://portfolio.example.com/api/admin/session', { method: 'GET' });
      const res = await handlers.handleSession(req, { env: baseEnv });
      assert.equal(res.status, 200);
      assert.equal(res.headers.get('cache-control'), 'no-store');
      const text = await res.text();
      assert.ok(!text.includes(baseEnv.ADMIN_PASSCODE));
      assert.ok(!text.includes(baseEnv.GITHUB_TOKEN));
      assert.ok(!text.includes(baseEnv.VERCEL_DEPLOY_HOOK_URL));
      const data = JSON.parse(text);
      assert.equal(data.authenticated, false);
      assert.equal(data.passcodeConfigured, true);
      assert.equal(data.mode, 'github');
      assert.equal(data.deployHookConfigured, true);
    });

    await test('POST /api/admin/login enforces CSRF, 503 when unconfigured, 401 on wrong passcode', async () => {
      // Missing X-Admin-Request -> 403
      const noCsrf = await handlers.handleLogin(
        new Request('https://portfolio.example.com/api/admin/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ passcode: baseEnv.ADMIN_PASSCODE }),
        }),
        { env: baseEnv, failDelayMs: 0 }
      );
      assert.equal(noCsrf.status, 403);

      // Cross-origin mismatch -> 403
      const badOrigin = await handlers.handleLogin(
        new Request('https://portfolio.example.com/api/admin/login', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-Admin-Request': '1',
            Host: 'portfolio.example.com',
            Origin: 'https://evil.example.net',
          },
          body: JSON.stringify({ passcode: baseEnv.ADMIN_PASSCODE }),
        }),
        { env: baseEnv, failDelayMs: 0 }
      );
      assert.equal(badOrigin.status, 403);

      // Unconfigured ADMIN_PASSCODE -> 503
      const unconfigured = await handlers.handleLogin(
        new Request('https://portfolio.example.com/api/admin/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'X-Admin-Request': '1' },
          body: JSON.stringify({ passcode: 'anything' }),
        }),
        { env: {}, failDelayMs: 0 }
      );
      assert.equal(unconfigured.status, 503);

      // Wrong passcode -> 401
      const wrong = await handlers.handleLogin(
        new Request('https://portfolio.example.com/api/admin/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'X-Admin-Request': '1' },
          body: JSON.stringify({ passcode: 'WRONG-PASS' }),
        }),
        { env: baseEnv, failDelayMs: 0 }
      );
      assert.equal(wrong.status, 401);
      assert.equal(wrong.headers.get('set-cookie'), null);
    });

    let validCookieHeader = '';

    await test('POST /api/admin/login succeeds and issues HttpOnly Secure SameSite=Lax cookie', async () => {
      const res = await handlers.handleLogin(
        new Request('https://portfolio.example.com/api/admin/login', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-Admin-Request': '1',
            Host: 'portfolio.example.com',
            Origin: 'https://portfolio.example.com',
          },
          body: JSON.stringify({ passcode: baseEnv.ADMIN_PASSCODE }),
        }),
        { env: baseEnv, failDelayMs: 0 }
      );
      assert.equal(res.status, 200);
      const setCookie = res.headers.get('set-cookie') || '';
      assert.ok(setCookie.includes('ac_admin_session='));
      assert.ok(setCookie.includes('HttpOnly'));
      assert.ok(setCookie.includes('SameSite=Lax'));
      assert.ok(setCookie.includes('Path=/'));
      assert.ok(setCookie.includes('Max-Age=604800'));
      assert.ok(setCookie.includes('Secure'));
      validCookieHeader = setCookie.split(';')[0];

      // Session check with valid cookie -> authenticated: true
      const sessionRes = await handlers.handleSession(
        new Request('https://portfolio.example.com/api/admin/session', {
          headers: { Cookie: validCookieHeader },
        }),
        { env: baseEnv }
      );
      const sessionData = await sessionRes.json();
      assert.equal(sessionData.authenticated, true);
    });

    await test('Unauthenticated GET/PUT /api/admin/projects & POST upload strictly return 401', async () => {
      const getRes = await handlers.handleProjects(
        new Request('https://portfolio.example.com/api/admin/projects', { method: 'GET' }),
        { env: baseEnv }
      );
      assert.equal(getRes.status, 401);

      const putRes = await handlers.handleProjects(
        new Request('https://portfolio.example.com/api/admin/projects', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ projects: [SAMPLE_WORK] }),
        }),
        { env: baseEnv }
      );
      assert.equal(putRes.status, 401);

      const uploadRes = await handlers.handleUploadPreview(
        new Request('https://portfolio.example.com/api/admin/upload-preview', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ filename: 'a.png', dataUrl: 'data:image/png;base64,AA==' }),
        }),
        { env: baseEnv }
      );
      assert.equal(uploadRes.status, 401);
    });

    await test('Strict projects validation accepts Owner current src/data/projects.json and rejects malformed data', async () => {
      const realJson = JSON.parse(
        await fs.readFile(path.join(ROOT, 'src/data/projects.json'), 'utf8')
      );
      const realCheck = validation.validateAndNormalizeProjects(realJson);
      assert.equal(realCheck.ok, true, realCheck.ok ? '' : realCheck.error);
      assert.equal(realCheck.projects.length, realJson.length);

      assert.equal(validation.validateAndNormalizeProjects([]).ok, false);
      assert.equal(
        validation.validateAndNormalizeProjects([SAMPLE_WORK, SAMPLE_WORK]).ok,
        false
      );
      assert.equal(
        validation.validateAndNormalizeProjects([{ ...SAMPLE_WORK, status: 'bogus' }]).ok,
        false
      );
      assert.equal(
        validation.validateAndNormalizeProjects([{ ...SAMPLE_WORK, liveUrl: 'javascript:alert(1)' }]).ok,
        false
      );
      assert.equal(
        validation.validateAndNormalizeProjects([{ ...SAMPLE_WORK, previewImage: '../secret.png' }]).ok,
        false
      );
    });

    await test('GitHub GET & PUT write-back + Deploy Hook trigger (mocked fetch)', async () => {
      const calls = [];
      const mockFetch = async (url, init = {}) => {
        calls.push({ url: String(url), method: init.method || 'GET', body: init.body });
        if (String(url).includes('/contents/src/data/projects.json') && (init.method || 'GET') === 'GET') {
          const content = Buffer.from(JSON.stringify([SAMPLE_WORK], null, 2) + '\n').toString('base64');
          return new Response(JSON.stringify({ sha: 'sha_initial_123', content }), { status: 200 });
        }
        if (String(url).includes('/contents/src/data/projects.json') && init.method === 'PUT') {
          const parsed = JSON.parse(String(init.body));
          assert.equal(parsed.sha, 'sha_initial_123');
          assert.equal(parsed.branch, 'main');
          const decoded = Buffer.from(parsed.content, 'base64').toString('utf8');
          assert.ok(decoded.endsWith('\n'));
          return new Response(
            JSON.stringify({
              content: { sha: 'sha_next_456' },
              commit: {
                sha: 'abcdef1234567890',
                html_url: 'https://github.com/aircrushin/aircrushin-portfolio/commit/abcdef1234567890',
              },
            }),
            { status: 200 }
          );
        }
        if (String(url) === baseEnv.VERCEL_DEPLOY_HOOK_URL && init.method === 'POST') {
          return new Response(JSON.stringify({ job: { id: 'dpl_1' } }), { status: 201 });
        }
        return new Response('Not found', { status: 404 });
      };

      const getRes = await handlers.handleProjects(
        new Request('https://portfolio.example.com/api/admin/projects', {
          method: 'GET',
          headers: { Cookie: validCookieHeader },
        }),
        { env: baseEnv, fetchImpl: mockFetch }
      );
      assert.equal(getRes.status, 200);
      const getData = await getRes.json();
      assert.equal(getData.mode, 'github');
      assert.equal(getData.sha, 'sha_initial_123');
      assert.equal(getData.works.length, 1);

      const putRes = await handlers.handleProjects(
        new Request('https://portfolio.example.com/api/admin/projects', {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            'X-Admin-Request': '1',
            Cookie: validCookieHeader,
          },
          body: JSON.stringify({ projects: [{ ...SAMPLE_WORK, visible: false }], sha: 'sha_initial_123' }),
        }),
        { env: baseEnv, fetchImpl: mockFetch }
      );
      assert.equal(putRes.status, 200);
      const putData = await putRes.json();
      assert.equal(putData.ok, true);
      assert.equal(putData.commitSha, 'abcdef1234567890');
      assert.equal(putData.deployTriggered, true);
      assert.equal(putData.sha, 'sha_next_456');
      assert.equal(calls.length, 3);
    });

    await test('GitHub PUT handles 409 Conflict cleanly', async () => {
      const conflictFetch = async () =>
        new Response(JSON.stringify({ message: 'src/data/projects.json does not match' }), { status: 409 });

      const res = await handlers.handleProjects(
        new Request('https://portfolio.example.com/api/admin/projects', {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            'X-Admin-Request': '1',
            Cookie: validCookieHeader,
          },
          body: JSON.stringify({ projects: [SAMPLE_WORK], sha: 'stale_sha' }),
        }),
        { env: baseEnv, fetchImpl: conflictFetch }
      );
      assert.equal(res.status, 409);
      const data = await res.json();
      assert.equal(data.conflict, true);
    });

    await test('Unconfigured GITHUB_TOKEN falls back to bundled read on GET and 503 on PUT', async () => {
      const noGhEnv = { ...baseEnv, GITHUB_TOKEN: '' };
      const getRes = await handlers.handleProjects(
        new Request('https://portfolio.example.com/api/admin/projects', {
          method: 'GET',
          headers: { Cookie: validCookieHeader },
        }),
        { env: noGhEnv, cwd: ROOT }
      );
      assert.equal(getRes.status, 200);
      const getData = await getRes.json();
      assert.equal(getData.mode, 'github-unconfigured');
      assert.ok(Array.isArray(getData.projects) && getData.projects.length === 28);

      const putRes = await handlers.handleProjects(
        new Request('https://portfolio.example.com/api/admin/projects', {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            'X-Admin-Request': '1',
            Cookie: validCookieHeader,
          },
          body: JSON.stringify({ projects: [SAMPLE_WORK] }),
        }),
        { env: noGhEnv }
      );
      assert.equal(putRes.status, 503);
    });

    await test('POST /api/admin/upload-preview validates path traversal, magic bytes, and uploads to GitHub', async () => {
      const dataUrl = `data:image/png;base64,${TINY_PNG.toString('base64')}`;

      // Path traversal rejected
      const traversalRes = await handlers.handleUploadPreview(
        new Request('https://portfolio.example.com/api/admin/upload-preview', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-Admin-Request': '1',
            Cookie: validCookieHeader,
          },
          body: JSON.stringify({ filename: '../../evil.png', dataUrl }),
        }),
        { env: baseEnv }
      );
      assert.equal(traversalRes.status, 400);

      // Spoofed magic bytes rejected
      const fakePngRes = await handlers.handleUploadPreview(
        new Request('https://portfolio.example.com/api/admin/upload-preview', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-Admin-Request': '1',
            Cookie: validCookieHeader,
          },
          body: JSON.stringify({
            filename: 'fake.png',
            dataUrl: `data:image/png;base64,${Buffer.from('not a real png image at all').toString('base64')}`,
          }),
        }),
        { env: baseEnv }
      );
      assert.equal(fakePngRes.status, 400);

      // Valid PNG upload succeeds
      const uploadFetch = async (url, init = {}) => {
        if ((init.method || 'GET') === 'GET') {
          return new Response('Not Found', { status: 404 });
        }
        assert.ok(String(url).includes('/contents/public/previews/cover-shot-'));
        return new Response(
          JSON.stringify({ commit: { sha: 'imgsha999', html_url: 'https://github.com/test/commit/imgsha999' } }),
          { status: 201 }
        );
      };
      const okRes = await handlers.handleUploadPreview(
        new Request('https://portfolio.example.com/api/admin/upload-preview', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-Admin-Request': '1',
            Cookie: validCookieHeader,
          },
          body: JSON.stringify({ filename: 'cover-shot.png', dataUrl }),
        }),
        { env: baseEnv, fetchImpl: uploadFetch }
      );
      assert.equal(okRes.status, 200);
      const okData = await okRes.json();
      assert.equal(okData.ok, true);
      assert.ok(okData.path.startsWith('/previews/cover-shot-'));
      assert.equal(okData.commitSha, 'imgsha999');
    });

    await test('POST /api/admin/logout clears session cookie', async () => {
      const res = await handlers.handleLogout(
        new Request('https://portfolio.example.com/api/admin/logout', {
          method: 'POST',
          headers: { 'X-Admin-Request': '1', Cookie: validCookieHeader },
        }),
        { env: baseEnv }
      );
      assert.equal(res.status, 200);
      const setCookie = res.headers.get('set-cookie') || '';
      assert.ok(setCookie.includes('Max-Age=0'));
    });

    console.log(`\nAll ${passed} admin API unit tests passed.`);
  } finally {
    await fs.rm(tmpDir, { recursive: true, force: true }).catch(() => {});
  }
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
