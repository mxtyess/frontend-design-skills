#!/usr/bin/env node
import { createRequire } from 'node:module';
import { existsSync } from 'node:fs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const HELP = `Capture a page across viewports and browsers with layout/a11y telemetry.
node capture-viewports.mjs --url URL --out DIR [--project DIR]
  [--viewports 1440x900,768x1024,390x844] [--dpr 1|2|3] [--full-dpr 1|2|3]
  [--color-scheme light|dark] [--browser chromium|webkit|firefox|all]
  [--channel chrome|msedge] [--ready SELECTOR] [--wait MS]
  [--storage-state FILE] [--reduced-motion] [--no-full]
  [--baseline REPORT_JSON] [--fail-on-a11y] [--touch]
Requires playwright or @playwright/test in --project (default: current directory).
Default DPR: 3 when viewport width <= 430, otherwise 1 (override with --dpr).
Default --full-dpr: 2 when primary DPR is 3, otherwise matches primary DPR.
--fail-on-a11y fails on < 24px (WCAG 2.5.8) & < 12px on all viewports, and on < 44px when width <= 768 or --touch.
Outputs initial, first, optional full screenshots and report.json.
Exit 0: checks passed. Exit 1: option/startup error. Exit 2: page check or capture failure.
Captures do not replace visual inspection or functional checks.`;

function parseArgs(argv) {
  if (argv.includes('--help') || argv.includes('-h')) {
    console.log(HELP);
    process.exit(0);
  }
  const opts = {};
  const flags = new Set(['--reduced-motion', '--no-full', '--fail-on-a11y', '--touch']);
  const valued = new Set([
    '--url', '--out', '--project', '--ready', '--wait', '--channel',
    '--browser', '--viewports', '--dpr', '--full-dpr', '--color-scheme',
    '--storage-state', '--baseline',
  ]);
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    if (flags.has(a)) {
      opts[a] = true;
    } else if (valued.has(a) && argv[i + 1] && !argv[i + 1].startsWith('--')) {
      opts[a] = argv[++i];
    } else {
      console.error(`Invalid option: ${a}\n${HELP}`);
      process.exit(1);
    }
  }
  if (!opts['--url'] || !opts['--out']) {
    console.error(HELP);
    process.exit(1);
  }
  return opts;
}

function parseViewports(spec) {
  const raw = spec || '1440x900,768x1024,390x844';
  return raw.split(',').map((part) => {
    const m = part.trim().match(/^(\d+)x(\d+)$/i);
    if (!m) {
      throw new Error(`Invalid viewport "${part}". Expected WxH (e.g. 1440x900).`);
    }
    const width = Number(m[1]);
    const height = Number(m[2]);
    if (width < 100 || height < 100) {
      throw new Error(`Viewport "${part}" dimensions must be >= 100.`);
    }
    return [width, height];
  });
}

function parseBrowsers(spec) {
  const raw = (spec || 'chromium').toLowerCase();
  if (raw === 'all') return ['chromium', 'webkit', 'firefox'];
  const allowed = new Set(['chromium', 'webkit', 'firefox']);
  const list = raw.split(',').map((b) => b.trim()).filter(Boolean);
  if (!list.length || list.some((b) => !allowed.has(b))) {
    throw new Error(`Invalid --browser "${spec}". Use chromium, webkit, firefox, all, or a comma-separated subset.`);
  }
  return [...new Set(list)];
}

function parseIssueSignatures(baselineData) {
  const map = new Map();
  if (!baselineData || !Array.isArray(baselineData.viewports)) return map;
  for (const vp of baselineData.viewports) {
    const browser = vp.browser || 'chromium';
    const key = `${browser}|${vp.width}x${vp.height}`;
    const sigs = new Set();
    for (const msg of vp.pageErrors || []) sigs.add(`pageError:${msg}`);
    for (const msg of vp.consoleErrors || []) sigs.add(`consoleError:${msg}`);
    for (const req of vp.failedRequests || []) sigs.add(`failedRequest:${req.url}|${req.error || ''}`);
    for (const res of vp.httpErrors || []) sigs.add(`httpError:${res.status}|${res.url}`);
    for (const src of vp.layout?.brokenImages || []) sigs.add(`brokenImage:${src}`);
    if (vp.layout?.horizontalOverflow) sigs.add('horizontalOverflow');
    if (vp.captureError) sigs.add(`captureError:${vp.captureError}`);
    map.set(key, sigs);
  }
  return map;
}

function collectViewportIssues(item, failOnA11y, touch) {
  const issues = [];
  for (const msg of item.pageErrors) issues.push(`pageError:${msg}`);
  for (const msg of item.consoleErrors) issues.push(`consoleError:${msg}`);
  for (const req of item.failedRequests) issues.push(`failedRequest:${req.url}|${req.error || ''}`);
  for (const res of item.httpErrors) issues.push(`httpError:${res.status}|${res.url}`);
  for (const src of item.layout?.brokenImages || []) issues.push(`brokenImage:${src}`);
  if (item.layout?.horizontalOverflow) issues.push('horizontalOverflow');
  if (item.captureError) issues.push(`captureError:${item.captureError}`);
  if (failOnA11y) {
    if ((item.smallTapTargets24?.count || 0) > 0) issues.push(`smallTapTargets24:${item.smallTapTargets24.count}`);
    if ((item.width <= 768 || touch) && (item.smallTapTargets44?.count || 0) > 0) {
      issues.push(`smallTapTargets44:${item.smallTapTargets44.count}`);
    }
    if ((item.smallTextNodes?.count || 0) > 0) issues.push(`smallTextNodes:${item.smallTextNodes.count}`);
  }
  return issues;
}

async function navigateAndSweep(page, urlHref, readySelector, waitMs) {
  await page.goto(urlHref, { waitUntil: 'load', timeout: 30000 });
  if (readySelector) {
    await page.locator(readySelector).waitFor({ state: 'visible', timeout: 15000 });
  }
  if (waitMs > 0) {
    await page.waitForTimeout(waitMs);
  }
  await page.evaluate(async () => {
    await Promise.race([
      document.fonts.ready,
      new Promise((_, reject) => setTimeout(() => reject(new Error('Fonts timed out')), 10000)),
    ]);
  });
}

async function sweepAndSettle(page) {
  let steps = 0;
  for (; steps < 60; steps += 1) {
    const bottom = await page.evaluate(() => {
      window.scrollBy(0, Math.max(200, innerHeight * 0.75));
      return scrollY + innerHeight >= document.documentElement.scrollHeight - 2;
    });
    await page.waitForTimeout(100);
    if (bottom) break;
  }
  await page.evaluate(async () => {
    await Promise.race([
      Promise.all([document.fonts.ready, ...[...document.images].map((img) => img.decode().catch(() => {}))]),
      new Promise((_, reject) => setTimeout(() => reject(new Error('Fonts/images timed out')), 10000)),
    ]);
    window.scrollTo(0, 0);
  });
  await page.waitForTimeout(800);
  return steps === 60;
}

let opts;
let url;
let viewports;
let browsers;
let explicitDpr = null;
let explicitFullDpr = null;
let colorScheme = 'light';
let waitMs = 0;
let storageState;
let baselineMap = new Map();

try {
  opts = parseArgs(process.argv.slice(2));
  url = new URL(opts['--url']);
  if (!['http:', 'https:', 'file:'].includes(url.protocol)) {
    throw new Error('Use an http, https or file URL.');
  }
  viewports = parseViewports(opts['--viewports']);
  browsers = parseBrowsers(opts['--browser']);
  if (opts['--dpr'] !== undefined) {
    if (!['1', '2', '3'].includes(opts['--dpr'])) {
      throw new Error('--dpr must be 1, 2, or 3.');
    }
    explicitDpr = Number(opts['--dpr']);
  }
  if (opts['--full-dpr'] !== undefined) {
    if (!['1', '2', '3'].includes(opts['--full-dpr'])) {
      throw new Error('--full-dpr must be 1, 2, or 3.');
    }
    explicitFullDpr = Number(opts['--full-dpr']);
  }
  if (opts['--color-scheme'] !== undefined) {
    if (!['light', 'dark'].includes(opts['--color-scheme'])) {
      throw new Error('--color-scheme must be light or dark.');
    }
    colorScheme = opts['--color-scheme'];
  }
  if (opts['--wait'] !== undefined) {
    waitMs = Number(opts['--wait']);
    if (!Number.isFinite(waitMs) || waitMs < 0) {
      throw new Error('--wait must be a non-negative number of milliseconds.');
    }
  }
  if (opts['--storage-state']) {
    storageState = resolve(opts['--storage-state']);
    if (!existsSync(storageState)) {
      throw new Error(`--storage-state file not found: ${storageState}`);
    }
  }
  if (opts['--baseline']) {
    const baselinePath = resolve(opts['--baseline']);
    if (!existsSync(baselinePath)) {
      throw new Error(`--baseline file not found: ${baselinePath}`);
    }
    const baselineJson = JSON.parse(await readFile(baselinePath, 'utf8'));
    baselineMap = parseIssueSignatures(baselineJson);
  }
} catch (err) {
  console.error(err.message);
  process.exit(1);
}

const project = resolve(opts['--project'] || process.cwd());
const require = createRequire(pathToFileURL(join(project, 'package.json')));
let playwrightPkg;
for (const pkg of ['playwright', '@playwright/test']) {
  try {
    playwrightPkg = require(pkg);
    break;
  } catch (e) {
    if (e.code !== 'MODULE_NOT_FOUND') throw e;
  }
}
if (!playwrightPkg) {
  console.error(`Install playwright in ${project}, or pass --project pointing to a Playwright installation.`);
  process.exit(1);
}

const out = resolve(opts['--out']);
await mkdir(out, { recursive: true });

const report = {
  url: url.href,
  capturedAt: new Date().toISOString(),
  browsers,
  colorScheme,
  reducedMotion: Boolean(opts['--reduced-motion']),
  noFull: Boolean(opts['--no-full']),
  failOnA11y: Boolean(opts['--fail-on-a11y']),
  touch: Boolean(opts['--touch']),
  baselineApplied: Boolean(opts['--baseline']),
  viewports: [],
};

const multiBrowser = browsers.length > 1;
let failed = false;

for (const browserName of browsers) {
  const launcher = playwrightPkg[browserName];
  if (!launcher) {
    console.error(`Browser "${browserName}" is unavailable in Playwright.`);
    process.exit(1);
  }
  const launchOpts = { headless: true };
  if (browserName === 'chromium' && opts['--channel']) {
    launchOpts.channel = opts['--channel'];
  }
  let browser;
  try {
    browser = await launcher.launch(launchOpts);
  } catch (err) {
    console.error(`Failed to launch ${browserName}: ${err.message}`);
    process.exit(1);
  }

  try {
    for (const [width, height] of viewports) {
      const dpr = explicitDpr ?? (width <= 430 ? 3 : 1);
      const fullDpr = opts['--no-full'] ? null : (explicitFullDpr ?? (dpr === 3 ? 2 : dpr));
      const prefix = multiBrowser ? `${browserName}-` : '';
      const item = {
        browser: browserName,
        width,
        height,
        dpr,
        fullDpr,
        colorScheme,
        pageErrors: [],
        consoleErrors: [],
        failedRequests: [],
        httpErrors: [],
      };
      report.viewports.push(item);

      const baseContextOpts = {
        viewport: { width, height },
        locale: 'zh-CN',
        colorScheme,
        reducedMotion: opts['--reduced-motion'] ? 'reduce' : 'no-preference',
        ...(storageState ? { storageState } : {}),
      };

      const context = await browser.newContext({ ...baseContextOpts, deviceScaleFactor: dpr });
      const page = await context.newPage();
      page.on('pageerror', (e) => item.pageErrors.push(e.message));
      page.on('console', (m) => { if (m.type() === 'error') item.consoleErrors.push(m.text()); });
      page.on('requestfailed', (req) => item.failedRequests.push({ url: req.url(), error: req.failure()?.errorText }));
      page.on('response', (res) => { if (res.status() >= 400) item.httpErrors.push({ url: res.url(), status: res.status() }); });

      let primarySucceeded = false;
      try {
        await navigateAndSweep(page, url.href, opts['--ready'], waitMs);
        await page.screenshot({ path: join(out, `${prefix}${width}-initial.png`), timeout: 15000 });
        item.revealSweepCapped = await sweepAndSettle(page);

        const metrics = await page.evaluate(() => {
          const isVisible = (el) => {
            const st = getComputedStyle(el);
            if (st.display === 'none' || st.visibility === 'hidden' || Number(st.opacity) === 0) return false;
            const r = el.getBoundingClientRect();
            return r.width > 0 && r.height > 0;
          };

          const tapCandidates = document.querySelectorAll(
            'a, button, input:not([type="hidden"]), select, textarea, [role="button"], [role="link"], [role="tab"]'
          );
          const smallTap24Samples = [];
          const smallTap44Samples = [];
          let smallTap24Count = 0;
          let smallTap44Count = 0;
          for (const el of tapCandidates) {
            if (!isVisible(el)) continue;
            const r = el.getBoundingClientRect();
            const isUnder24 = r.width < 23.5 || r.height < 23.5;
            const isUnder44 = r.width < 43.5 || r.height < 43.5;
            if (isUnder24) {
              smallTap24Count += 1;
              if (smallTap24Samples.length < 15) {
                smallTap24Samples.push({
                  tag: el.tagName.toLowerCase(),
                  text: (el.innerText || el.getAttribute('aria-label') || '').trim().slice(0, 40),
                  width: Math.round(r.width * 10) / 10,
                  height: Math.round(r.height * 10) / 10,
                });
              }
            }
            if (isUnder44) {
              smallTap44Count += 1;
              if (smallTap44Samples.length < 15) {
                smallTap44Samples.push({
                  tag: el.tagName.toLowerCase(),
                  text: (el.innerText || el.getAttribute('aria-label') || '').trim().slice(0, 40),
                  width: Math.round(r.width * 10) / 10,
                  height: Math.round(r.height * 10) / 10,
                });
              }
            }
          }

          const smallTextSamples = [];
          let smallTextCount = 0;
          const seenElements = new Set();
          const walker = document.createTreeWalker(document.body || document.documentElement, NodeFilter.SHOW_TEXT);
          let node;
          while ((node = walker.nextNode())) {
            if (!node.nodeValue || !node.nodeValue.trim()) continue;
            const parent = node.parentElement;
            if (!parent || seenElements.has(parent)) continue;
            const tag = parent.tagName.toLowerCase();
            if (tag === 'script' || tag === 'style' || tag === 'noscript') continue;
            if (!isVisible(parent)) continue;
            seenElements.add(parent);
            const fontSize = parseFloat(getComputedStyle(parent).fontSize);
            if (Number.isFinite(fontSize) && fontSize < 11.9) {
              smallTextCount += 1;
              if (smallTextSamples.length < 15) {
                smallTextSamples.push({
                  tag,
                  fontSize: Math.round(fontSize * 10) / 10,
                  text: (parent.innerText || node.nodeValue).trim().slice(0, 40),
                });
              }
            }
          }

          return {
            layout: {
              viewportWidth: innerWidth,
              documentWidth: document.documentElement.scrollWidth,
              horizontalOverflow: document.documentElement.scrollWidth > innerWidth + 1,
              brokenImages: [...document.images]
                .filter((i) => !i.complete || !i.naturalWidth)
                .map((i) => i.currentSrc || i.src),
              fontsStatus: document.fonts.status,
            },
            smallTapTargets24: { count: smallTap24Count, samples: smallTap24Samples },
            smallTapTargets44: { count: smallTap44Count, samples: smallTap44Samples },
            smallTextNodes: { count: smallTextCount, samples: smallTextSamples },
          };
        });

        item.layout = metrics.layout;
        item.smallTapTargets24 = metrics.smallTapTargets24;
        item.smallTapTargets44 = metrics.smallTapTargets44;
        item.smallTextNodes = metrics.smallTextNodes;

        await page.screenshot({ path: join(out, `${prefix}${width}-first.png`), timeout: 15000 });
        if (!opts['--no-full'] && fullDpr === dpr) {
          await page.screenshot({ path: join(out, `${prefix}${width}-full.png`), fullPage: true, timeout: 15000 });
        }
        primarySucceeded = true;
      } catch (e) {
        item.captureError = e.message;
      } finally {
        await context.close();
      }

      if (primarySucceeded && !opts['--no-full'] && fullDpr !== dpr) {
        const fullContext = await browser.newContext({ ...baseContextOpts, deviceScaleFactor: fullDpr });
        const fullPage = await fullContext.newPage();
        try {
          await navigateAndSweep(fullPage, url.href, opts['--ready'], waitMs);
          await sweepAndSettle(fullPage);
          await fullPage.screenshot({ path: join(out, `${prefix}${width}-full.png`), fullPage: true, timeout: 15000 });
        } catch (e) {
          item.captureError = item.captureError || e.message;
        } finally {
          await fullContext.close();
        }
      }

      const issues = collectViewportIssues(item, Boolean(opts['--fail-on-a11y']), Boolean(opts['--touch']));
      const baseSet = baselineMap.get(`${browserName}|${width}x${height}`) || new Set();
      const suppressed = issues.filter((sig) => baseSet.has(sig));
      const fresh = issues.filter((sig) => !baseSet.has(sig));
      item.suppressedIssues = suppressed;
      item.newIssues = fresh;
      if (fresh.length > 0) failed = true;

      const statusText = item.captureError
        || (item.layout?.horizontalOverflow ? 'overflow' : (fresh.length ? `${fresh.length} issue(s)` : 'captured'));
      const dprTag = fullDpr && fullDpr !== dpr ? `${dpr}x/full@${fullDpr}x` : `${dpr}x`;
      console.log(
        `${browserName} ${width}x${height}@${dprTag} (${colorScheme}): ${statusText} | <24px=${item.smallTapTargets24?.count ?? '-'}, <44px=${item.smallTapTargets44?.count ?? '-'}, <12px=${item.smallTextNodes?.count ?? '-'}`
      );
    }
  } finally {
    await browser.close();
  }
}

await writeFile(join(out, 'report.json'), JSON.stringify(report, null, 2) + '\n');
if (failed) process.exitCode = 2;
