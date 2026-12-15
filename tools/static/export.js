#!/usr/bin/env node
/*
  Static demo export of the real theme for a Shopify-free preview host (e.g. GitHub Pages).

    node tools/static/export.js [--base /elrapha] [--origin https://sharkdevs.github.io] [--out site] [--port 9494]

  It starts tools/preview/server.js (the LiquidJS renderer of theme/ + import/ data), crawls every page
  reachable from the home page plus all products, collections and pages, and writes plain HTML:
    - every URL is rewritten under --base; collection pagination becomes /collections/<h>[/<tag>]/page/<n>
    - <meta name="robots" content="noindex"> on every page, no canonical links, a "Preview site" banner
    - the header cart link is removed and the cart page explains that ordering is disabled;
      tools/static/static-demo.js replaces server-only features (predictive search, search page,
      collection filters/sorting, ?variant= links, contact/quote forms → prefilled email) using
      assets/static-data.json, built from the same renderer run.
  Nothing is sent to third parties. The Shopify theme itself is not modified.
*/
'use strict';
const { spawn } = require('child_process');
const crypto = require('crypto');
const fs = require('fs');
const os = require('os');
const path = require('path');

const ROOT = path.resolve(__dirname, '..', '..');
const arg = (name, def) => { const i = process.argv.indexOf(`--${name}`); return i > -1 ? process.argv[i + 1] : def; };
const BASE = arg('base', '/elrapha').replace(/\/+$/, '');
const ORIGIN = arg('origin', 'https://sharkdevs.github.io').replace(/\/+$/, '');
const SITE = ORIGIN + BASE;
const OUT = path.resolve(ROOT, arg('out', 'site'));
const PORT = +arg('port', 9494);
const LOCAL = `http://localhost:${PORT}`;
const CONCURRENCY = 6;

const PAGE_PREFIXES = ['/products', '/collections', '/pages', '/search', '/cart', '/files', '/assets', '/account', '/contact', '/policies', '/blogs', '/recommendations'];

/* ---------- URL mapping ---------- */
const collectionPath = (p) => /^\/collections\/[^/]+(\/[^/]+)?$/.test(p);
const pageOnly = (u) => { const keys = [...u.searchParams.keys()]; return keys.length > 0 && keys.every((k) => k === 'page'); };
// Output key (path without .html) and fetch URL for a server URL, or null if it is not a crawlable page.
function keyFor(serverUrl) {
  const u = new URL(serverUrl, LOCAL);
  const p = u.pathname.replace(/\/+$/, '') || '/';
  if (p.startsWith('/assets/') || p.startsWith('/files/') || p === '/search/suggest' || p.startsWith('/cart/') || p === '/contact' || p === '/checkout') return null;
  if (collectionPath(p) && pageOnly(u)) {
    const n = Math.max(1, +u.searchParams.get('page') || 1);
    return { key: n > 1 ? `${p}/page/${n}` : p, url: n > 1 ? `${p}?page=${n}` : p };
  }
  return { key: p, url: p };
}
// Root-relative server URL → URL on the static host.
function mapUrl(val) {
  if (!val.startsWith('/') || val.startsWith('//') || val === BASE || val.startsWith(`${BASE}/`)) return val;
  const hashAt = val.indexOf('#'); const hash = hashAt > -1 ? val.slice(hashAt) : '';
  const u = new URL(hashAt > -1 ? val.slice(0, hashAt) : val, LOCAL);
  const p = u.pathname.replace(/\/+$/, '') || '/';
  if (collectionPath(p) && pageOnly(u)) {
    const n = Math.max(1, +u.searchParams.get('page') || 1);
    return `${BASE}${p}${n > 1 ? `/page/${n}` : ''}${hash}`;
  }
  if (p === '/') return `${BASE}/${u.search}${hash}`;
  return `${BASE}${u.pathname}${u.search}${hash}`;
}

/* ---------- HTML rewriting ---------- */
const decodeAttr = (s) => s.replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
const encodeAttr = (s) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;');
const reEsc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const LOCAL_ABS = new RegExp(`https?:\\/\\/localhost:${PORT}`, 'g');
const LOCAL_ABS_ENC = new RegExp(`https?%3A%2F%2Flocalhost%3A${PORT}`, 'gi');
const LOCAL_CDN = new RegExp(`\\/\\/localhost:${PORT}`, 'g');
const JSON_PATH = new RegExp(`(["']|&quot;)(\\/(?:${PAGE_PREFIXES.map((x) => reEsc(x.slice(1))).join('|')})(?=[\\/?#"'&])[^"'<>\\s]*?)(?=["']|&quot;)`, 'g');

function rewriteFragment(html) {
  let h = html.replace(LOCAL_ABS_ENC, encodeURIComponent(SITE)).replace(LOCAL_ABS, SITE).replace(LOCAL_CDN, BASE);
  h = h.replace(/(\s(?:href|src|action|content|poster|value|data-href|data-src|data-url)=")(\/(?!\/)[^"]*)"/g, (m, pre, val) => `${pre}${encodeAttr(mapUrl(decodeAttr(val)))}"`);
  h = h.replace(/(\s(?:srcset|imagesrcset)=")([^"]*)"/g, (m, pre, val) => `${pre}${val.split(',').map((part) => {
    const [u, ...rest] = part.trim().split(/\s+/);
    return [u && u.startsWith('/') && !u.startsWith('//') && !u.startsWith(`${BASE}/`) ? BASE + u : u, ...rest].join(' ');
  }).join(', ')}"`);
  h = h.replace(JSON_PATH, (m, q, val) => q + BASE + val);
  return h;
}

const BANNER_TEXT = '<strong>Preview site</strong> <span>Demo of the Elrapha Orthomed Supplies storefront. Nothing is sold or paid for here; quote requests open your own email app.</span>';
const CART_NOTICE = `<div class="page-width section-pad static-cart"><h1 class="h2">Ordering is not available on this preview</h1><p>This demo of the Elrapha Orthomed Supplies storefront has no cart or checkout. Add items to a quote list and send it from your own email app, or contact the team directly.</p><p><a class="btn btn--grad" href="${BASE}/pages/quote">Open quote list</a> <a class="btn btn--ghost" href="${BASE}/collections">Browse catalogue</a></p></div>`;
let adapterVersion = '';
function rewritePage(html, key) {
  let h = html;
  h = h.replace(/[ \t]*<link rel="canonical"[^>]*>\s*/g, '');
  h = h.replace(/[ \t]*<meta name="robots"[^>]*>\s*/g, '');
  h = h.replace(/<a class="icon-btn" href="\/cart"[\s\S]*?<\/a>/g, '');
  h = rewriteFragment(h);
  h = h.replace(/root: "\/",/, `root: "${BASE}/",`);
  h = h.replace(/<head>/, '<head>\n    <meta name="robots" content="noindex">');
  if (key === '/cart') h = h.replace(/(<main\b[^>]*>)[\s\S]*?(<\/main>)/, `$1${CART_NOTICE}$2`);
  const themeJs = h.match(/<script src="[^"]*\/assets\/theme\.js[^"]*"[^>]*><\/script>/);
  if (themeJs) {
    const inject = `<link rel="stylesheet" href="${BASE}/assets/static-demo.css?v=${adapterVersion}">\n    <script>window.ElraphaStatic = ${JSON.stringify({ base: BASE, data: `${BASE}/assets/static-data.json?v=${adapterVersion}` })};</script>\n    <script src="${BASE}/assets/static-demo.js?v=${adapterVersion}" defer></script>\n    `;
    h = h.replace(themeJs[0], inject + themeJs[0]);
    const banner = `<div class="preview-banner" role="note">${BANNER_TEXT}</div>`;
    if (/<a class="skip-link"[^>]*>[^<]*<\/a>/.test(h)) h = h.replace(/(<a class="skip-link"[^>]*>[^<]*<\/a>)/, `$1\n${banner}`);
    else h = h.replace(/(<body[^>]*>)/, `$1\n${banner}`);
  } else {
    h = h.replace(/(<body[^>]*>)/, `$1\n<p role="note" style="margin:0 0 16px;padding:8px 12px;border-radius:8px;background:#f3f1fb;font:14px/1.4 system-ui,sans-serif">${BANNER_TEXT}</p>`);
  }
  return h;
}

/* ---------- helpers ---------- */
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function get(url) {
  for (let attempt = 0; ; attempt++) {
    try {
      const res = await fetch(LOCAL + url, { redirect: 'manual' });
      return { status: res.status, type: res.headers.get('content-type') || '', text: await res.text() };
    } catch (e) { if (attempt > 4) throw e; await sleep(500 * (attempt + 1)); }
  }
}
function writeFile(rel, content) {
  const file = path.join(OUT, rel);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, content);
}
function copyDir(src, dest, filter = () => true) {
  fs.mkdirSync(dest, { recursive: true });
  let n = 0;
  for (const f of fs.readdirSync(src)) {
    const s = path.join(src, f);
    if (fs.statSync(s).isFile() && filter(f)) { fs.copyFileSync(s, path.join(dest, f)); n++; }
  }
  return n;
}

async function startServer() {
  const child = spawn(process.execPath, [path.join(ROOT, 'tools', 'preview', 'server.js'), String(PORT)], {
    env: { ...process.env, PREVIEW_EXPORT: '1', PREVIEW_SUBMISSIONS: path.join(os.tmpdir(), 'elrapha-static-export-submissions.jsonl') },
    stdio: ['ignore', 'pipe', 'inherit']
  });
  await new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error('preview server did not start')), 120000);
    child.stdout.on('data', (d) => { if (String(d).includes('running at')) { clearTimeout(t); resolve(); } });
    child.on('exit', (c) => reject(new Error(`preview server exited (${c})`)));
  });
  return child;
}

async function main() {
  const t0 = Date.now();
  fs.rmSync(OUT, { recursive: true, force: true });
  fs.mkdirSync(OUT, { recursive: true });
  const adapterSrc = ['static-demo.js', 'static-demo.css'].map((f) => fs.readFileSync(path.join(__dirname, f)));
  adapterVersion = crypto.createHash('sha1').update(Buffer.concat(adapterSrc)).update(String(Date.now())).digest('hex').slice(0, 10);

  const server = await startServer();
  try {
    /* Data for the client-side index */
    const dataRes = await get('/__export/data.json');
    if (dataRes.status !== 200) throw new Error(`export data: HTTP ${dataRes.status}\n${dataRes.text.slice(0, 2000)}`);
    const data = JSON.parse(dataRes.text);
    for (const p of data.products) { p.url = BASE + p.url; p.card = rewriteFragment(p.card); p.predictive = rewriteFragment(p.predictive); }
    for (const c of data.collections) { c.url = BASE + c.url; c.predictive = rewriteFragment(c.predictive); }
    data.icons.filter = rewriteFragment(data.icons.filter);
    data.settings.quote_page_url = mapUrl(data.settings.quote_page_url);
    data.base = BASE;

    /* Crawl */
    const pages = new Map(); const queued = new Set(); const queue = [];
    const enqueue = (u) => { const k = keyFor(u); if (!k || queued.has(k.key)) return; queued.add(k.key); queue.push(k); };
    ['/', '/collections', '/collections/all', '/search', '/cart'].forEach(enqueue);
    data.collections.forEach((c) => enqueue(c.url.slice(BASE.length)));
    data.products.forEach((p) => enqueue(p.url.slice(BASE.length)));
    JSON.parse(fs.readFileSync(path.join(ROOT, 'import', 'pages.json'), 'utf8')).forEach((pg) => enqueue(`/pages/${pg.handle}`));
    const failures = [];
    const worker = async () => {
      while (queue.length) {
        const { key, url } = queue.shift();
        const r = await get(url);
        if (r.status !== 200 || !r.type.includes('text/html')) { failures.push(`${r.status} ${url}`); continue; }
        pages.set(key, r.text);
        for (const m of r.text.matchAll(/\shref="(\/(?!\/)[^"#]*)[^"]*"/g)) enqueue(decodeAttr(m[1]));
      }
    };
    while (queue.length) await Promise.all(Array.from({ length: CONCURRENCY }, worker));
    if (failures.length) throw new Error(`crawl failures:\n${failures.join('\n')}`);

    /* Write pages: <key>.html, plus <key>/index.html when <key> is also a directory */
    const keys = [...pages.keys()];
    const isDir = (k) => keys.some((x) => x !== k && x.startsWith(`${k}/`));
    let files = 0;
    for (const [key, html] of pages) {
      const out = rewritePage(html, key);
      if (key === '/') { writeFile('index.html', out); files++; continue; }
      writeFile(`${key.slice(1)}.html`, out); files++;
      if (isDir(key)) { writeFile(`${key.slice(1)}/index.html`, out); files++; }
    }
    const nf = await get('/__static-export-not-found');
    if (nf.status !== 404) throw new Error(`404 page: HTTP ${nf.status}`);
    writeFile('404.html', rewritePage(nf.text, '/404')); files++;

    /* Assets, product photos, adapter, index */
    const assets = copyDir(path.join(ROOT, 'theme', 'assets'), path.join(OUT, 'assets'), (f) => !f.endsWith('.liquid'));
    const photos = copyDir(path.join(ROOT, 'import', 'product-images'), path.join(OUT, 'files'), (f) => /\.(jpe?g|png|webp)$/i.test(f));
    fs.copyFileSync(path.join(__dirname, 'static-demo.js'), path.join(OUT, 'assets', 'static-demo.js'));
    fs.copyFileSync(path.join(__dirname, 'static-demo.css'), path.join(OUT, 'assets', 'static-demo.css'));
    writeFile('assets/static-data.json', JSON.stringify(data));
    writeFile('.nojekyll', '');
    writeFile('README.md', `# Elrapha Orthomed Supplies – storefront preview\n\nStatic demo of the Shopify theme on the \`master\` branch, generated by \`tools/static/export.js\`.\nPublished at ${SITE}/ for review only (noindex). This branch is build output; do not edit it by hand.\n`);

    /* Self-checks on the output */
    const problems = [];
    const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]));
    for (const f of walk(OUT).filter((x) => x.endsWith('.html'))) {
      const h = fs.readFileSync(f, 'utf8'); const rel = path.relative(OUT, f);
      if (h.includes('localhost')) problems.push(`${rel}: contains "localhost"`);
      if (/rel="canonical"/.test(h)) problems.push(`${rel}: canonical link`);
      if ((h.match(/<meta name="robots" content="noindex">/g) || []).length !== 1) problems.push(`${rel}: robots meta count`);
      const bad = h.match(new RegExp(`\\s(?:href|src|action|srcset)="\\/(?!\\/|${reEsc(BASE.slice(1))}\\/)[^"]*"`, 'g'));
      if (bad) problems.push(`${rel}: unprefixed ${bad.slice(0, 3).join(' ')}`);
      if (/href="[^"]*\/cart"/.test(h) && !rel.startsWith('cart')) problems.push(`${rel}: cart link`);
    }
    if (problems.length) throw new Error(`output checks failed:\n${problems.slice(0, 40).join('\n')}`);
    const kb = Math.round(fs.statSync(path.join(OUT, 'assets', 'static-data.json')).size / 1024);
    console.log(`Exported ${pages.size} pages (${files} HTML files incl. 404), ${assets} theme assets, ${photos} photos, index of ${data.products.length} products (${kb} KB) → ${path.relative(ROOT, OUT)} for ${SITE}/ in ${((Date.now() - t0) / 1000).toFixed(1)} s`);
  } finally {
    server.kill();
  }
}

main().catch((e) => { console.error(e.message || e); process.exit(1); });
