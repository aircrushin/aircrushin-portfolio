import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const OUT_DIR = path.join(ROOT, 'public', 'previews');
const MANIFEST_PATH = path.join(ROOT, 'src', 'data', 'preview-manifest.ts');

// All 18 verified HTTP 200 live works + 2 personal sites
const TARGETS = [
  { slug: 'lucids', url: 'https://lucids.top', waitMs: 2600 },
  { slug: 'yidu', url: 'https://aircrushin.github.io/yidu/', waitMs: 3200 },
  { slug: 'wenchuang-quzhou', url: 'https://aircrushin.github.io/wenchuang-quzhou/', waitMs: 2600 },
  { slug: 'quzhou-ancient-city', url: 'https://aircrushin.github.io/quzhou-ancient-city/', waitMs: 3200 },
  { slug: 'organic-city-art', url: 'https://aircrushin.github.io/organic-city-art/', waitMs: 2000, waitForNotLoading: true, wheelSteps: 40 },
  { slug: 'prompt-minder', url: 'https://prompt-minder.com', waitMs: 2200 },
  { slug: 'chairmemo', url: 'https://aircrushin.github.io/chairmemo/', waitMs: 2200 },
  { slug: 'mccourt', url: 'https://mccourt.vercel.app', waitMs: 2200 },
  { slug: 'affui', url: 'https://affui.vercel.app', waitMs: 2200 },
  { slug: 'livedrop', url: 'https://live.lucids.top/', waitMs: 2200 },
  { slug: 'wq-alpha-agent', url: 'https://wq.lucids.top/', waitMs: 2200 },
  { slug: 'restor', url: 'https://restor-theta.vercel.app', waitMs: 2200 },
  { slug: 'auto-attack', url: 'https://auto-attack.vercel.app', waitMs: 2000 },
  { slug: 'git-year', url: 'https://git-year.vercel.app/', waitMs: 2200 },
  { slug: 'llm-readify', url: 'https://llm-readify.vercel.app', waitMs: 2000 },
  { slug: 'pulse', url: 'https://pu1se.vercel.app', waitMs: 2000 },
  { slug: 'magic-nine-square', url: 'https://magic-nine-square-grid.vercel.app', waitMs: 2200 },
  { slug: 'scentelli', url: 'https://5120-onboarding-tm1.vercel.app', waitMs: 2000 },
  { slug: 'indieai-blog', url: 'https://aircrushin.github.io/', waitMs: 1800 },
  { slug: 'yuhan-me', url: 'https://aircrushin.vercel.app', waitMs: 1800 },
];

async function captureOne(browser, target) {
  const context = await browser.newContext({
    viewport: { width: 1280, height: 800 },
    deviceScaleFactor: 1,
    ignoreHTTPSErrors: true,
    locale: 'zh-CN',
    userAgent:
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/134.0.0.0 Safari/537.36',
  });

  const page = await context.newPage();
  page.on('dialog', (dialog) => dialog.dismiss().catch(() => {}));

  // Block audio/media heavy streams that stall load
  await page.route('**/*.{mp3,wav,ogg,flac,mp4,webm}', (route) => route.abort());

  const outFile = path.join(OUT_DIR, `${target.slug}.png`);

  try {
    const response = await page.goto(target.url, {
      waitUntil: 'domcontentloaded',
      timeout: 22000,
    });

    const status = response ? response.status() : 0;
    if (!response || status >= 400) {
      throw new Error(`HTTP ${status}`);
    }

    // Best-effort wait for networkidle
    await page.waitForLoadState('networkidle', { timeout: target.waitForNotLoading ? 35000 : 6500 }).catch(() => {});
    if (target.waitForNotLoading) {
      await page.waitForFunction(() => !document.body.classList.contains('loading'), { timeout: 25000 }).catch(() => {});
    }
    await page.waitForTimeout(target.waitMs);
    if (target.wheelSteps) {
      for (let i = 0; i < target.wheelSteps; i++) {
        await page.mouse.wheel(0, 480);
        await page.waitForTimeout(140);
      }
      await page.waitForTimeout(1600);
    }

    // Inspect page content to avoid capturing error pages or empty canvases
    const health = await page.evaluate(() => {
      const title = (document.title || '').trim();
      const text = (document.body?.innerText || '').trim();
      const hasCanvas = document.querySelectorAll('canvas').length > 0;
      const hasSvg = document.querySelectorAll('svg').length > 0;
      const hasImg = document.querySelectorAll('img').length > 0;
      const isErrorText =
        /404\s*[:|-]?\s*not found|this page could not be found|deployment_not_found/i.test(
          `${title} ${text.slice(0, 300)}`
        );
      return {
        title,
        textLen: text.length,
        hasVisual: hasCanvas || hasSvg || hasImg,
        isErrorText,
      };
    });

    if (health.isErrorText) {
      throw new Error(`Detected error page (${health.title})`);
    }
    if (health.textLen < 4 && !health.hasVisual) {
      throw new Error('Blank page detected');
    }

    await page.screenshot({
      path: outFile,
      type: 'png',
      animations: 'allow',
      timeout: 12000,
    });

    const stat = await fs.stat(outFile);
    if (stat.size < 6000) {
      await fs.unlink(outFile).catch(() => {});
      throw new Error(`Screenshot too small (${stat.size} bytes)`);
    }

    console.log(`  [OK]   ${target.slug.padEnd(22)} ${(stat.size / 1024).toFixed(1).padStart(7)} KB  (${health.title.slice(0, 40) || target.url})`);
    return { slug: target.slug, ok: true, size: stat.size, file: `./previews/${target.slug}.png` };
  } catch (err) {
    await fs.unlink(outFile).catch(() => {});
    console.log(`  [FALLBACK] ${target.slug.padEnd(18)} ${err.message}`);
    return { slug: target.slug, ok: false, reason: err.message };
  } finally {
    await context.close().catch(() => {});
  }
}

async function findChromiumExecutable() {
  try {
    const defaultPath = chromium.executablePath();
    await fs.access(defaultPath);
    return defaultPath;
  } catch {
    // Fallback to any installed chromium revision in ms-playwright
  }
  const base = path.join(process.env.LOCALAPPDATA || '', 'ms-playwright');
  try {
    const entries = await fs.readdir(base);
    const chromiumDirs = entries
      .filter((e) => e.startsWith('chromium-'))
      .sort()
      .reverse();
    for (const dir of chromiumDirs) {
      const candidate = path.join(base, dir, 'chrome-win64', 'chrome.exe');
      try {
        await fs.access(candidate);
        return candidate;
      } catch {
        // continue
      }
    }
  } catch {
    // ignore
  }
  return undefined;
}

async function run() {
  await fs.mkdir(OUT_DIR, { recursive: true });
  const executablePath = await findChromiumExecutable();
  console.log(`Capturing ${TARGETS.length} live site previews to ${OUT_DIR}...`);
  if (executablePath) {
    console.log(`Using Chromium: ${executablePath}\n`);
  }

  const browser = await chromium.launch({
    headless: true,
    executablePath,
    args: [
      '--mute-audio',
      '--disable-gpu-sandbox',
      '--use-gl=angle',
      '--use-angle=swiftshader',
      '--enable-unsafe-swiftshader',
      '--autoplay-policy=no-user-gesture-required',
    ],
  });

  const results = [];
  const CONCURRENCY = 4;
  let idx = 0;

  async function worker() {
    while (idx < TARGETS.length) {
      const current = TARGETS[idx++];
      const res = await captureOne(browser, current);
      results.push(res);
    }
  }

  await Promise.all(Array.from({ length: CONCURRENCY }, () => worker()));
  await browser.close();

  const map = {};
  for (const r of results) {
    if (r.ok) map[r.slug] = r.file;
  }

  const orderedKeys = TARGETS.map((t) => t.slug).filter((s) => map[s]);
  const manifestLines = [
    '// Auto-generated by scripts/capture-previews.mjs',
    'export const PREVIEW_IMAGES: Record<string, string> = {',
    ...orderedKeys.map((k) => `  '${k}': '${map[k]}',`),
    '};',
    '',
  ];
  await fs.writeFile(MANIFEST_PATH, manifestLines.join('\n'), 'utf8');

  const okList = results.filter((r) => r.ok).map((r) => r.slug);
  const failList = results.filter((r) => !r.ok);
  console.log(`\nDone! Captured: ${okList.length}/${TARGETS.length}`);
  if (failList.length > 0) {
    console.log('Generative plate fallback:', failList.map((f) => `${f.slug} (${f.reason})`).join(', '));
  }
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
