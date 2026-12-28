import fs from 'node:fs/promises';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const SHOT_DIR = path.join(ROOT, 'verify-screenshots');
const PORT = 4179;
const BASE_URL = `http://127.0.0.1:${PORT}`;

async function findChromiumExecutable() {
  try {
    const defaultPath = chromium.executablePath();
    await fs.access(defaultPath);
    return defaultPath;
  } catch {
    // Fallback
  }
  const base = path.join(process.env.LOCALAPPDATA || '', 'ms-playwright');
  try {
    const entries = await fs.readdir(base);
    const chromiumDirs = entries.filter((e) => e.startsWith('chromium-')).sort().reverse();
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

async function waitForServer(url, timeoutMs = 15000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`Preview server did not start within ${timeoutMs}ms`);
}

function assert(cond, msg) {
  if (!cond) {
    throw new Error(`Assertion failed: ${msg}`);
  }
}

async function main() {
  await fs.mkdir(SHOT_DIR, { recursive: true });

  const viteBin = path.join(ROOT, 'node_modules', 'vite', 'bin', 'vite.js');
  const server = spawn(process.execPath, [viteBin, 'preview', '--host', '127.0.0.1', '--port', String(PORT), '--strictPort'], {
    cwd: ROOT,
    stdio: ['ignore', 'pipe', 'pipe'],
  });

  let browser;
  try {
    await waitForServer(BASE_URL);
    const executablePath = await findChromiumExecutable();
    browser = await chromium.launch({ headless: true, executablePath });

    // ================= DESKTOP 1440x900 =================
    const desktopCtx = await browser.newContext({
      viewport: { width: 1440, height: 900 },
      deviceScaleFactor: 1,
    });
    const page = await desktopCtx.newPage();

    const consoleErrors = [];
    const pageErrors = [];
    const failedRequests = [];

    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });
    page.on('pageerror', (err) => pageErrors.push(err.message));
    page.on('response', (res) => {
      if (res.status() >= 400 && res.url().startsWith(BASE_URL)) {
        failedRequests.push(`${res.status()} ${res.url()}`);
      }
    });

    await page.goto(BASE_URL, { waitUntil: 'networkidle' });
    await page.waitForTimeout(800);

    // Screenshot 1: Desktop Paper Hero
    await page.screenshot({ path: path.join(SHOT_DIR, 'desktop-paper-hero.png') });

    // Scroll through entire page to trigger all lazy images
    const totalHeight = await page.evaluate(() => document.body.scrollHeight);
    for (let y = 0; y <= totalHeight; y += 500) {
      await page.evaluate((pos) => window.scrollTo({ top: pos, behavior: 'instant' }), y);
      await page.waitForTimeout(160);
    }
    await page.waitForTimeout(600);

    // Verify all rendered images loaded properly
    const imgStats = await page.evaluate(() => {
      const imgs = Array.from(document.querySelectorAll('img'));
      return {
        total: imgs.length,
        broken: imgs
          .filter((img) => !img.complete || img.naturalWidth === 0)
          .map((img) => img.getAttribute('src')),
      };
    });
    assert(imgStats.total >= 10, `Expected >= 10 images on page, got ${imgStats.total}`);
    assert(imgStats.broken.length === 0, `Broken images found: ${imgStats.broken.join(', ')}`);

    // Check no horizontal overflow on desktop
    const desktopOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth
    );
    assert(desktopOverflow <= 1, `Desktop horizontal overflow detected: ${desktopOverflow}px`);

    // Screenshot 2: Curated Exhibition Plates
    await page.locator('#exhibition').scrollIntoViewIfNeeded();
    await page.waitForTimeout(350);
    await page.screenshot({ path: path.join(SHOT_DIR, 'desktop-paper-plates.png') });

    // Test Index default count (18 live works)
    const initialRows = await page.locator('[data-testid^="index-row-"]').count();
    assert(initialRows === 18, `Expected 18 live works by default, got ${initialRows}`);

    // Hover an index row to trigger floating preview & capture screenshot
    await page.locator('#index').scrollIntoViewIfNeeded();
    await page.waitForTimeout(300);
    const affuiRow = page.getByTestId('index-row-affui');
    await affuiRow.scrollIntoViewIfNeeded();
    await affuiRow.hover();
    await page.waitForTimeout(550);
    await page.screenshot({ path: path.join(SHOT_DIR, 'desktop-paper-index.png') });

    // Test Category Filter
    await page.getByTestId('filter-visual').click();
    const visualCount = await page.locator('[data-testid^="index-row-"]').count();
    assert(visualCount === 6, `Expected 6 live visual works, got ${visualCount}`);
    await page.getByTestId('filter-all').click();

    // Test Archive Toggle (+8 -> 26)
    await page.getByTestId('archive-toggle').click();
    const withArchiveCount = await page.locator('[data-testid^="index-row-"]').count();
    assert(withArchiveCount === 26, `Expected 26 works with archive enabled, got ${withArchiveCount}`);
    const jinjiangStatus = await page.getByTestId('index-row-jinjiang-3d').getAttribute('data-status');
    assert(jinjiangStatus === 'archive', `Expected jinjiang-3d status=archive, got ${jinjiangStatus}`);

    // Test Search
    await page.getByTestId('index-search').fill('PromptMinder');
    const searchCount = await page.locator('[data-testid^="index-row-"]').count();
    assert(searchCount === 1, `Expected 1 result for PromptMinder, got ${searchCount}`);
    await page.getByTestId('index-search').fill('');

    // Test Monograph Drawer: Open -> Next -> Archive Item -> Close with Esc
    await page.locator('[data-testid="plate-lucids"] button').first().click();
    await page.waitForSelector('[data-testid="monograph-drawer"]');
    await page.waitForTimeout(450);
    const title1 = await page.getByTestId('drawer-title').textContent();
    assert(title1?.includes('Lucids'), `Expected drawer title Lucids, got ${title1}`);
    await page.screenshot({ path: path.join(SHOT_DIR, 'desktop-drawer.png') });

    await page.getByTestId('drawer-next').click();
    await page.waitForTimeout(250);
    const title2 = await page.getByTestId('drawer-title').textContent();
    assert(title2?.includes('已读'), `Expected next drawer title 已读, got ${title2}`);

    await page.keyboard.press('Escape');
    await page.waitForTimeout(250);
    const drawerStillVisible = await page.locator('[data-testid="monograph-drawer"]').count();
    assert(drawerStillVisible === 0, 'Drawer should close on Escape');

    // Test Archive work drawer (generative plate rendering)
    await page.getByTestId('index-row-jinjiang-3d').click();
    await page.waitForSelector('[data-testid="monograph-drawer"]');
    await page.waitForTimeout(350);
    await page.screenshot({ path: path.join(SHOT_DIR, 'desktop-drawer-archive.png') });
    await page.getByTestId('drawer-close').click();
    await page.waitForTimeout(250);

    // Test Copy Email
    await page.locator('#colophon').scrollIntoViewIfNeeded();
    await page.getByTestId('copy-email').click();
    await page.waitForTimeout(200);
    const copyText = await page.getByTestId('copy-email').textContent();
    assert(copyText?.includes('已复制'), `Expected copy button feedback 已复制, got ${copyText}`);

    // Test Theme Toggle -> Nocturne & Language Toggle -> EN
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
    await page.getByTestId('theme-toggle').click();
    await page.getByTestId('lang-toggle').click();
    await page.waitForTimeout(550);

    const themeAttr = await page.evaluate(() => document.documentElement.getAttribute('data-theme'));
    const langAttr = await page.evaluate(() => document.documentElement.lang);
    assert(themeAttr === 'nocturne', `Expected theme=nocturne, got ${themeAttr}`);
    assert(langAttr === 'en', `Expected lang=en, got ${langAttr}`);

    await page.screenshot({ path: path.join(SHOT_DIR, 'desktop-nocturne-hero.png') });

    await page.locator('#colophon').scrollIntoViewIfNeeded();
    await page.waitForTimeout(350);
    await page.screenshot({ path: path.join(SHOT_DIR, 'desktop-nocturne-colophon.png') });

    assert(consoleErrors.length === 0, `Desktop console errors: ${consoleErrors.join(' | ')}`);
    assert(pageErrors.length === 0, `Desktop page errors: ${pageErrors.join(' | ')}`);
    assert(failedRequests.length === 0, `Desktop 404/failed requests: ${failedRequests.join(' | ')}`);

    await desktopCtx.close();

    // ================= MOBILE 390x844 =================
    const mobileCtx = await browser.newContext({
      viewport: { width: 390, height: 844 },
      deviceScaleFactor: 2,
      isMobile: true,
      hasTouch: true,
    });
    const mPage = await mobileCtx.newPage();
    const mErrors = [];
    mPage.on('console', (msg) => {
      if (msg.type() === 'error') mErrors.push(msg.text());
    });
    mPage.on('pageerror', (err) => mErrors.push(err.message));
    mPage.on('response', (res) => {
      if (res.status() >= 400 && res.url().startsWith(BASE_URL)) {
        mErrors.push(`${res.status()} ${res.url()}`);
      }
    });

    await mPage.goto(BASE_URL, { waitUntil: 'networkidle' });
    await mPage.waitForTimeout(600);

    const mobileOverflow = await mPage.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth
    );
    assert(mobileOverflow <= 1, `Mobile horizontal overflow detected: ${mobileOverflow}px`);

    await mPage.screenshot({ path: path.join(SHOT_DIR, 'mobile-paper-top.png') });

    await mPage.getByTestId('theme-toggle').click();
    await mPage.locator('#index').scrollIntoViewIfNeeded();
    await mPage.waitForTimeout(450);
    await mPage.screenshot({ path: path.join(SHOT_DIR, 'mobile-nocturne-index.png') });

    assert(mErrors.length === 0, `Mobile errors: ${mErrors.join(' | ')}`);
    await mobileCtx.close();

    console.log('\n=== VERIFICATION PASSED ===');
    console.log(`Desktop images verified: ${imgStats.total}/${imgStats.total} (0 broken)`);
    console.log('Desktop overflow: 0px | Mobile overflow: 0px');
    console.log('Console errors: 0 | Page errors: 0 | Failed local requests: 0');
    console.log('Verified interactions: theme toggle, bilingual toggle, category filter, archive toggle (18->26), search, floating preview, monograph drawer (open/next/esc/archive), copy email.');
    console.log(`Screenshots saved to: ${SHOT_DIR}`);
  } finally {
    if (browser) await browser.close().catch(() => {});
    server.kill('SIGTERM');
  }
}

main().catch((err) => {
  console.error('\nVERIFICATION FAILED:', err.message);
  process.exit(1);
});
