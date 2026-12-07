#!/usr/bin/env node
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const DEFAULT_CACHE = join(homedir(), '.cache', 'uiverse-galaxy');
const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const DEFAULT_PICKS = join(REPO_ROOT, 'skills', 'frontend-design-craft', 'data', 'galaxy-picks.json');
const DEFAULT_OUT = join(REPO_ROOT, 'lab', 'galaxy', 'review.html');

const VALID_REVIEWS = new Set(['pending', 'approved', 'rejected']);

const CODE_DESCRIPTIONS = {
  DIV_AS_BUTTON: '使用 div/span 等非语义元素，需改用原生交互标签',
  NO_FOCUS: '缺少 :focus-visible 焦点环',
  NO_REDUCED_MOTION: '含过渡或关键帧动画，缺少 prefers-reduced-motion 处理',
  INFINITE_ANIM: '存在 infinite 循环动画（非加载态需收敛）',
  HARDCODED_COLOR: '存在写死色值，须全部转为 CSS token',
  GLOBAL_CLASS: '含通用全局类名，须加前缀或局部变量隔离',
  SEMANTIC_TAG: '改为原生 button / input / label 并补 aria-*',
  ADD_FOCUS_RING: '补齐 3px solid :focus-visible 焦点环',
  REDUCED_MOTION_FALLBACK: '在 prefers-reduced-motion: reduce 下停止循环或退回静态提示',
  TOKENIZE_COLORS: '替换写死颜色为 :root 变量并通过 lint-hardcoded-colors',
  SCOPE_CLASS: '添加组件作用域前缀避免全局类名冲突',
  TAP_CJK_ATTRIB: '补齐 >= 44px 点击区、>= 12px 中文试排与 MIT 署名',
};

const HELP = `Generate interactive light/dark review page for galaxy-picks.json or apply exported decisions.
Usage:
  node tools/galaxy-review.mjs [--cache DIR] [--picks PATH] [--out PATH]
  node tools/galaxy-review.mjs --apply DECISIONS_JSON [--picks PATH]`;

function parseArgs(argv) {
  if (argv.includes('--help') || argv.includes('-h')) {
    console.log(HELP);
    process.exit(0);
  }
  const opts = {
    cache: DEFAULT_CACHE,
    picks: DEFAULT_PICKS,
    out: DEFAULT_OUT,
    apply: null,
  };
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    if (a === '--cache' && argv[i + 1]) opts.cache = resolve(argv[++i]);
    else if (a === '--picks' && argv[i + 1]) opts.picks = resolve(argv[++i]);
    else if (a === '--out' && argv[i + 1]) opts.out = resolve(argv[++i]);
    else if (a === '--apply' && argv[i + 1]) opts.apply = resolve(argv[++i]);
    else {
      console.error(`Invalid option: ${a}\n${HELP}`);
      process.exit(1);
    }
  }
  return opts;
}

function serializePicksPayload(obj) {
  const headerLines = [
    `  "source": ${JSON.stringify(obj.source)},`,
    `  "generatedAt": ${JSON.stringify(obj.generatedAt)},`,
    `  "totalCandidates": ${JSON.stringify(obj.totalCandidates)},`,
    `  "excludedReasons": ${JSON.stringify(obj.excludedReasons)},`,
    `  "picksCount": ${JSON.stringify(obj.picksCount)},`,
    '  "picks": [',
    obj.picks.map((p) => `    ${JSON.stringify(p)}`).join(',\n'),
    '  ]',
  ];
  return `{\n${headerLines.join('\n')}\n}\n`;
}

function applyDecisions(picksPath, decisionsPath) {
  if (!existsSync(picksPath)) {
    console.error(`picks file not found: ${picksPath}`);
    process.exit(1);
  }
  if (!existsSync(decisionsPath)) {
    console.error(`decisions file not found: ${decisionsPath}`);
    process.exit(1);
  }

  let picksData;
  let decData;
  try {
    picksData = JSON.parse(readFileSync(picksPath, 'utf8'));
    decData = JSON.parse(readFileSync(decisionsPath, 'utf8'));
  } catch (err) {
    console.error(`Failed to parse JSON: ${err.message}`);
    process.exit(1);
  }

  let rows;
  if (Array.isArray(decData)) {
    rows = decData;
  } else if (Array.isArray(decData?.decisions)) {
    rows = decData.decisions;
  } else if (decData && typeof decData === 'object') {
    rows = Object.entries(decData).map(([id, val]) => (
      typeof val === 'string' ? { id, review: val } : { id, ...(val || {}) }
    ));
  } else {
    console.error('Invalid decisions JSON format. Expected { decisions: [...] }.');
    process.exit(1);
  }

  const decisionMap = new Map();
  for (const row of rows) {
    if (!row || typeof row.id !== 'string' || !row.id) {
      console.error('Decision entry missing string id.');
      process.exit(1);
    }
    const review = String(row.review || '').trim();
    if (!VALID_REVIEWS.has(review)) {
      console.error(`Invalid review value '${review}' for '${row.id}'. Expected pending | approved | rejected.`);
      process.exit(1);
    }
    const note = typeof row.note === 'string' ? row.note.trim() : '';
    decisionMap.set(row.id, { review, note });
  }

  const picks = Array.isArray(picksData.picks) ? picksData.picks : [];
  const pickIds = new Set(picks.map((p) => p.id));
  const unknownIds = [...decisionMap.keys()].filter((id) => !pickIds.has(id));

  let updated = 0;
  const counts = { total: picks.length, approved: 0, rejected: 0, pending: 0 };
  for (const p of picks) {
    const dec = decisionMap.get(p.id);
    if (dec) {
      p.review = dec.review;
      if (dec.note) p.reviewNote = dec.note;
      else delete p.reviewNote;
      updated += 1;
    }
    const st = VALID_REVIEWS.has(p.review) ? p.review : 'pending';
    counts[st] += 1;
  }

  const serialized = serializePicksPayload(picksData);
  writeFileSync(picksPath, serialized, 'utf8');
  console.log(JSON.stringify({
    picksPath,
    decisionsPath,
    updated,
    unknownIds,
    counts,
    picksBytes: statSync(picksPath).size,
  }, null, 2));
}

function readSourceFromCache(cacheDir, id) {
  for (const ext of ['.html', '.css']) {
    const full = join(cacheDir, `${id}${ext}`);
    if (existsSync(full)) {
      const raw = readFileSync(full, 'utf8');
      if (ext === '.css') return { raw: `<style>\n${raw}\n</style>`, found: true };
      return { raw, found: true };
    }
  }
  return { raw: '<div class="missing">缓存中未找到组件源码</div>', found: false };
}

function sanitizeSource(raw) {
  return raw
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '')
    .replace(/\son[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '');
}

function escapeJsonForScript(obj) {
  return JSON.stringify(obj)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}

function buildReviewHtml(picksData, itemsPayload) {
  const embeddedData = escapeJsonForScript({
    source: picksData.source || 'https://github.com/uiverse-io/galaxy',
    generatedAt: new Date().toISOString(),
    codeDescriptions: CODE_DESCRIPTIONS,
    items: itemsPayload,
  });

  return `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Uiverse Galaxy 精选复核台（${itemsPayload.length} 个组件）</title>
<style>
  :root {
    --bg-canvas: #f4f6f9;
    --bg-surface: #ffffff;
    --bg-subtle: #eef2f6;
    --ink-primary: #141821;
    --ink-secondary: #4a5568;
    --ink-muted: #64748b;
    --line: #dbe2ea;
    --line-strong: #b6c2d0;
    --accent: #1a64d6;
    --accent-hover: #1553b5;
    --accent-soft: #eaf2ff;
    --ok: #1e6b3a;
    --ok-soft: #e6f4ec;
    --danger: #b42318;
    --danger-soft: #fdeceb;
    --warn: #8a5300;
    --warn-soft: #fdf4e3;
    --focus-ring: #1a64d6;
  }
  * { box-sizing: border-box; }
  body {
    margin: 0;
    background: var(--bg-canvas);
    color: var(--ink-primary);
    font: 14px/1.5 -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif;
  }
  .topbar {
    position: sticky;
    top: 0;
    z-index: 20;
    background: rgba(255, 255, 255, 0.94);
    backdrop-filter: blur(10px);
    border-bottom: 1px solid var(--line);
    padding: 12px 20px;
  }
  .topbar-inner {
    max-width: 1400px;
    margin: 0 auto;
    display: flex;
    flex-wrap: wrap;
    gap: 12px;
    align-items: center;
    justify-content: space-between;
  }
  .title-block h1 {
    margin: 0;
    font-size: 18px;
    line-height: 1.3;
  }
  .stats {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    margin-top: 4px;
    font-size: 12px;
    color: var(--ink-secondary);
    font-variant-numeric: tabular-nums;
  }
  .stat-pill {
    padding: 2px 8px;
    border-radius: 6px;
    background: var(--bg-subtle);
  }
  .stat-pill.ok { background: var(--ok-soft); color: var(--ok); }
  .stat-pill.danger { background: var(--danger-soft); color: var(--danger); }
  .controls {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    align-items: center;
  }
  button, select, input {
    font: inherit;
    font-size: 13px;
    min-height: 44px;
    border-radius: 8px;
    border: 1px solid var(--line-strong);
    background: var(--bg-surface);
    color: var(--ink-primary);
    padding: 0 12px;
  }
  button { cursor: pointer; font-weight: 500; }
  button:focus-visible, select:focus-visible, input:focus-visible, a:focus-visible {
    outline: 3px solid var(--focus-ring);
    outline-offset: 2px;
  }
  .btn-primary {
    background: var(--accent);
    border-color: var(--accent);
    color: #ffffff;
  }
  .btn-primary:hover { background: var(--accent-hover); }
  .btn-tab.active {
    background: var(--accent-soft);
    border-color: var(--accent);
    color: var(--accent);
  }
  main {
    max-width: 1400px;
    margin: 0 auto;
    padding: 16px 20px 48px;
  }
  .grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(560px, 1fr));
    gap: 16px;
  }
  @media (max-width: 640px) {
    .grid { grid-template-columns: 1fr; }
    .topbar { padding: 10px 12px; }
    main { padding: 12px 12px 36px; }
  }
  .card {
    background: var(--bg-surface);
    border: 1px solid var(--line);
    border-radius: 12px;
    padding: 14px;
    display: flex;
    flex-direction: column;
    gap: 12px;
  }
  .card[data-review="approved"] { border-color: var(--ok); }
  .card[data-review="rejected"] { border-color: var(--danger); opacity: 0.78; }
  .card-head {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    align-items: baseline;
    justify-content: space-between;
  }
  .card-title {
    font-weight: 600;
    font-size: 14px;
    word-break: break-all;
  }
  .meta-row {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    align-items: center;
    font-size: 12px;
    color: var(--ink-secondary);
  }
  .score-badge {
    font-weight: 700;
    font-variant-numeric: tabular-nums;
    padding: 2px 8px;
    border-radius: 999px;
    background: var(--accent-soft);
    color: var(--accent);
  }
  .preview-pair {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 10px;
  }
  @media (max-width: 520px) {
    .preview-pair { grid-template-columns: 1fr; }
  }
  .preview-box {
    border: 1px solid var(--line);
    border-radius: 10px;
    overflow: hidden;
    display: flex;
    flex-direction: column;
  }
  .preview-box.light { background: #f6f7f9; }
  .preview-box.dark { background: #111419; border-color: #2c3442; }
  .preview-label {
    font-size: 12px;
    padding: 4px 10px;
    border-bottom: 1px solid var(--line);
    color: var(--ink-secondary);
    background: rgba(255, 255, 255, 0.7);
  }
  .preview-box.dark .preview-label {
    background: rgba(20, 24, 33, 0.85);
    color: #cbd5e1;
    border-bottom-color: #2c3442;
  }
  .preview-frame {
    width: 100%;
    height: 170px;
    border: 0;
    display: block;
    background: transparent;
  }
  .codes {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    font-size: 12px;
  }
  .code-pill {
    font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
    font-size: 12px;
    padding: 2px 6px;
    border-radius: 4px;
    background: var(--warn-soft);
    color: var(--warn);
  }
  .code-pill.adopt {
    background: var(--bg-subtle);
    color: var(--ink-secondary);
  }
  .actions {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    align-items: center;
  }
  .btn-keep[aria-pressed="true"] {
    background: var(--ok-soft);
    border-color: var(--ok);
    color: var(--ok);
  }
  .btn-drop[aria-pressed="true"] {
    background: var(--danger-soft);
    border-color: var(--danger);
    color: var(--danger);
  }
  .note-input {
    flex: 1 1 200px;
    min-width: 160px;
  }
  a.ext-link {
    display: inline-flex;
    align-items: center;
    min-height: 44px;
    padding: 0 6px;
    color: var(--accent);
    text-decoration: none;
    font-size: 12px;
  }
  a.ext-link:hover { text-decoration: underline; }
  @media (prefers-reduced-motion: reduce) {
    * { transition: none !important; animation: none !important; }
  }
</style>
</head>
<body>
<header class="topbar">
  <div class="topbar-inner">
    <div class="title-block">
      <h1>Uiverse Galaxy 精选复核台</h1>
      <div class="stats" id="statsBar"></div>
    </div>
    <div class="controls">
      <button type="button" class="btn-tab active" data-filter="all">全部</button>
      <button type="button" class="btn-tab" data-filter="pending">待复核</button>
      <button type="button" class="btn-tab" data-filter="approved">保留</button>
      <button type="button" class="btn-tab" data-filter="rejected">剔除</button>
      <select id="catFilter" aria-label="按类别筛选"><option value="all">全部类别</option></select>
      <input id="searchBox" type="search" placeholder="搜索 id / 作者 / 问题码" aria-label="搜索">
      <button type="button" id="exportBtn" class="btn-primary">导出 review-decisions.json</button>
    </div>
  </div>
</header>
<main>
  <div class="grid" id="cardGrid"></div>
</main>
<script id="galaxyReviewData" type="application/json">${embeddedData}</script>
<script>
(() => {
  const STORAGE_KEY = 'galaxy_review_decisions_v1';
  const payload = JSON.parse(document.getElementById('galaxyReviewData').textContent);
  const codeDesc = payload.codeDescriptions || {};
  const items = payload.items || [];

  let saved = {};
  try {
    saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}') || {};
  } catch { saved = {}; }

  const state = new Map();
  for (const item of items) {
    const prev = saved[item.id] || {};
    state.set(item.id, {
      review: ['approved', 'rejected', 'pending'].includes(prev.review) ? prev.review : (item.review || 'pending'),
      note: typeof prev.note === 'string' ? prev.note : (item.reviewNote || ''),
    });
  }

  function persist() {
    const out = {};
    for (const [id, v] of state.entries()) out[id] = v;
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(out)); } catch {}
  }

  function buildSrcdoc(item, theme) {
    const isDark = theme === 'dark';
    const bg = isDark ? '#111419' : '#f6f7f9';
    const ink = isDark ? '#eef2f7' : '#141821';
    const twScript = item.stack === 'tailwind'
      ? '<script src="https://cdn.tailwindcss.com"><\\/script>'
      : '';
    return '<!doctype html><html><head><meta charset="utf-8">' + twScript +
      '<style>html,body{margin:0;width:100%;height:100%;background:' + bg + ';color:' + ink + ';' +
      'font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;display:flex;align-items:center;justify-content:center;overflow:hidden;padding:10px;box-sizing:border-box}' +
      '.stage{display:flex;align-items:center;justify-content:center;max-width:100%;max-height:100%}</style>' +
      '</head><body><div class="stage">' + item.html + '</div></body></html>';
  }

  const grid = document.getElementById('cardGrid');
  const catSelect = document.getElementById('catFilter');
  const cats = [...new Set(items.map(i => i.category))].sort();
  for (const c of cats) {
    const opt = document.createElement('option');
    opt.value = c;
    opt.textContent = c;
    catSelect.appendChild(opt);
  }

  let statusFilter = 'all';
  let catFilter = 'all';
  let query = '';
  const cardById = new Map();

  function renderCards() {
    grid.innerHTML = '';
    const framesToObserve = [];
    for (let idx = 0; idx < items.length; idx += 1) {
      const item = items[idx];
      const cur = state.get(item.id);

      const card = document.createElement('article');
      card.className = 'card';
      card.dataset.id = item.id;
      card.dataset.review = cur.review;

      const head = document.createElement('div');
      head.className = 'card-head';
      const title = document.createElement('div');
      title.className = 'card-title';
      title.textContent = item.id;
      const score = document.createElement('span');
      score.className = 'score-badge';
      score.textContent = '分 ' + item.score;
      head.append(title, score);

      const meta = document.createElement('div');
      meta.className = 'meta-row';
      const authorSpan = document.createElement('span');
      authorSpan.textContent = '作者: ' + item.author + ' | ' + item.stack + ' | 适配: ' + (item.fit || []).join('/');
      const ext = document.createElement('a');
      ext.className = 'ext-link';
      ext.href = item.previewUrl;
      ext.target = '_blank';
      ext.rel = 'noopener noreferrer';
      ext.textContent = 'Uiverse 原页';
      meta.append(authorSpan, ext);

      const pair = document.createElement('div');
      pair.className = 'preview-pair';
      for (const theme of ['light', 'dark']) {
        const box = document.createElement('div');
        box.className = 'preview-box ' + theme;
        const lbl = document.createElement('div');
        lbl.className = 'preview-label';
        lbl.textContent = theme === 'light' ? '浅色底 #f6f7f9' : '深色底 #111419';
        const iframe = document.createElement('iframe');
        iframe.className = 'preview-frame';
        iframe.title = item.id + ' (' + theme + ')';
        iframe.setAttribute('sandbox', item.stack === 'tailwind' ? 'allow-scripts' : '');
        iframe.dataset.theme = theme;
        iframe.dataset.itemid = item.id;
        if (idx < 12) {
          iframe.srcdoc = buildSrcdoc(item, theme);
        } else {
          framesToObserve.push({ iframe, item, theme });
        }
        box.append(lbl, iframe);
        pair.appendChild(box);
      }

      const codes = document.createElement('div');
      codes.className = 'codes';
      for (const code of (item.knownIssues || [])) {
        const span = document.createElement('span');
        span.className = 'code-pill';
        span.textContent = code;
        span.title = codeDesc[code] || code;
        codes.appendChild(span);
      }
      if ((item.knownIssues || []).length === 0) {
        const span = document.createElement('span');
        span.className = 'code-pill adopt';
        span.textContent = 'NO_KNOWN_ISSUE';
        codes.appendChild(span);
      }

      const actions = document.createElement('div');
      actions.className = 'actions';
      const btnKeep = document.createElement('button');
      btnKeep.type = 'button';
      btnKeep.className = 'btn-keep';
      btnKeep.textContent = '保留';
      btnKeep.setAttribute('aria-pressed', String(cur.review === 'approved'));

      const btnDrop = document.createElement('button');
      btnDrop.type = 'button';
      btnDrop.className = 'btn-drop';
      btnDrop.textContent = '剔除';
      btnDrop.setAttribute('aria-pressed', String(cur.review === 'rejected'));

      const noteInput = document.createElement('input');
      noteInput.type = 'text';
      noteInput.className = 'note-input';
      noteInput.placeholder = '备注（如：深色对比不足 / 替换焦距环）';
      noteInput.value = cur.note;
      noteInput.setAttribute('aria-label', item.id + ' 备注');

      btnKeep.addEventListener('click', () => {
        cur.review = cur.review === 'approved' ? 'pending' : 'approved';
        syncCardUi(card, cur, btnKeep, btnDrop);
      });
      btnDrop.addEventListener('click', () => {
        cur.review = cur.review === 'rejected' ? 'pending' : 'rejected';
        syncCardUi(card, cur, btnKeep, btnDrop);
      });
      noteInput.addEventListener('input', () => {
        cur.note = noteInput.value;
        persist();
        updateStats();
      });

      actions.append(btnKeep, btnDrop, noteInput);
      card.append(head, meta, pair, codes, actions);
      grid.appendChild(card);
      cardById.set(item.id, { card, item });
    }

    if ('IntersectionObserver' in window) {
      const obs = new IntersectionObserver((entries) => {
        for (const ent of entries) {
          if (!ent.isIntersecting) continue;
          const fr = ent.target;
          if (!fr.dataset.loaded) {
            const found = cardById.get(fr.dataset.itemid);
            if (found) fr.srcdoc = buildSrcdoc(found.item, fr.dataset.theme);
            fr.dataset.loaded = '1';
          }
          obs.unobserve(fr);
        }
      }, { rootMargin: '400px' });
      for (const f of framesToObserve) obs.observe(f.iframe);
    } else {
      for (const f of framesToObserve) f.iframe.srcdoc = buildSrcdoc(f.item, f.theme);
    }
  }

  function syncCardUi(card, cur, btnKeep, btnDrop) {
    card.dataset.review = cur.review;
    btnKeep.setAttribute('aria-pressed', String(cur.review === 'approved'));
    btnDrop.setAttribute('aria-pressed', String(cur.review === 'rejected'));
    persist();
    applyFilters();
    updateStats();
  }

  function applyFilters() {
    const q = query.trim().toLowerCase();
    for (const item of items) {
      const cur = state.get(item.id);
      const el = cardById.get(item.id)?.card;
      if (!el) continue;
      const okStatus = statusFilter === 'all' || cur.review === statusFilter;
      const okCat = catFilter === 'all' || item.category === catFilter;
      const hay = (item.id + ' ' + item.author + ' ' + (item.knownIssues || []).join(' ') + ' ' + cur.note).toLowerCase();
      const okQ = !q || hay.includes(q);
      el.style.display = okStatus && okCat && okQ ? '' : 'none';
    }
  }

  function updateStats() {
    let approved = 0;
    let rejected = 0;
    let pending = 0;
    let noted = 0;
    for (const v of state.values()) {
      if (v.review === 'approved') approved += 1;
      else if (v.review === 'rejected') rejected += 1;
      else pending += 1;
      if (v.note && v.note.trim()) noted += 1;
    }
    const bar = document.getElementById('statsBar');
    bar.innerHTML =
      '<span class="stat-pill">总计 ' + items.length + '</span>' +
      '<span class="stat-pill">待复核 ' + pending + '</span>' +
      '<span class="stat-pill ok">保留 ' + approved + '</span>' +
      '<span class="stat-pill danger">剔除 ' + rejected + '</span>' +
      '<span class="stat-pill">备注 ' + noted + '</span>';
  }

  function buildExportPayload() {
    let approved = 0;
    let rejected = 0;
    let pending = 0;
    const decisions = items.map((item) => {
      const cur = state.get(item.id);
      if (cur.review === 'approved') approved += 1;
      else if (cur.review === 'rejected') rejected += 1;
      else pending += 1;
      return { id: item.id, review: cur.review, note: (cur.note || '').trim() };
    });
    return {
      exportedAt: new Date().toISOString(),
      source: payload.source,
      counts: { total: items.length, approved, rejected, pending },
      decisions,
    };
  }

  document.querySelectorAll('.btn-tab').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.btn-tab').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      statusFilter = btn.dataset.filter;
      applyFilters();
    });
  });
  catSelect.addEventListener('change', () => {
    catFilter = catSelect.value;
    applyFilters();
  });
  document.getElementById('searchBox').addEventListener('input', (e) => {
    query = e.target.value;
    applyFilters();
  });
  document.getElementById('exportBtn').addEventListener('click', () => {
    const data = buildExportPayload();
    const blob = new Blob([JSON.stringify(data, null, 2) + '\\n'], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'review-decisions.json';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  });

  window.__GALAXY_REVIEW__ = { buildExportPayload };
  renderCards();
  updateStats();
  applyFilters();
})();
</script>
</body>
</html>
`;
}

function generateReviewHtml(opts) {
  if (!existsSync(opts.picks)) {
    console.error(`picks file not found: ${opts.picks}`);
    process.exit(1);
  }
  if (!existsSync(opts.cache)) {
    console.error(`Galaxy cache not found: ${opts.cache}. Run tools/galaxy-sync.mjs first.`);
    process.exit(1);
  }

  const picksData = JSON.parse(readFileSync(opts.picks, 'utf8'));
  const picks = Array.isArray(picksData.picks) ? picksData.picks : [];
  let missingCount = 0;

  const itemsPayload = picks.map((p) => {
    const src = readSourceFromCache(opts.cache, p.id);
    if (!src.found) missingCount += 1;
    return {
      id: p.id,
      category: p.category,
      author: p.author,
      previewUrl: p.previewUrl,
      stack: p.stack,
      fit: p.fit || [],
      knownIssues: p.knownIssues || [],
      adoptChanges: p.adoptChanges || [],
      score: p.score,
      review: p.review || 'pending',
      reviewNote: p.reviewNote || '',
      html: sanitizeSource(src.raw),
    };
  });

  mkdirSync(dirname(opts.out), { recursive: true });
  const html = buildReviewHtml(picksData, itemsPayload);
  writeFileSync(opts.out, html, 'utf8');

  console.log(JSON.stringify({
    outPath: opts.out,
    picksCount: itemsPayload.length,
    missingCacheFiles: missingCount,
    htmlBytes: statSync(opts.out).size,
  }, null, 2));
}

function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (opts.apply) {
    applyDecisions(opts.picks, opts.apply);
  } else {
    generateReviewHtml(opts);
  }
}

main();
