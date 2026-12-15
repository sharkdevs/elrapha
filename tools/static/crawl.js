#!/usr/bin/env node
/*
  Link and asset crawl of the static demo (local or live).
    node tools/static/crawl.js https://sharkdevs.github.io/elrapha/ [--map https://sharkdevs.github.io/elrapha=http://localhost:9393/elrapha]
  Follows every href/src/srcset/og:image in HTML, url() in CSS and the links/images inside assets/static-data.json,
  within the site's base path. Exits non-zero when any URL does not end in HTTP 200 (redirects are followed).
  Also flags pages missing <meta name="robots" content="noindex"> and any canonical link.
*/
'use strict';
const start = new URL(process.argv[2] || 'http://localhost:9393/elrapha/');
const mapArg = (() => { const i = process.argv.indexOf('--map'); return i > -1 ? process.argv[i + 1].split('=') : null; })();
const BASEPATH = start.pathname.replace(/[^/]*$/, '');
const CONCURRENCY = 8;
const decode = (s) => s.replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'");
const mapUrl = (u) => (mapArg && u.startsWith(mapArg[0]) ? mapArg[1] + u.slice(mapArg[0].length) : u);

const seen = new Map(); const queue = []; const external = new Set(); const issues = [];
const add = (raw, from) => {
  if (!raw) return;
  raw = decode(raw.trim());
  if (/^(mailto:|tel:|data:|javascript:|blob:|#)/i.test(raw)) return;
  let u;
  try { u = new URL(mapUrl(raw.startsWith('//') ? start.protocol + raw : raw), from); } catch (e) { issues.push(`bad URL ${raw} on ${from}`); return; }
  if (/localhost/.test(u.host) && u.host !== start.host) { issues.push(`foreign localhost URL ${u} on ${from}`); return; }
  if (u.origin !== start.origin || !u.pathname.startsWith(BASEPATH)) { external.add(u.origin + u.pathname); return; }
  u.hash = '';
  const key = u.toString();
  if (!seen.has(key)) { seen.set(key, { from }); queue.push(key); }
};
const extract = (url, type, text) => {
  if (type.includes('text/html')) {
    for (const m of text.matchAll(/\s(?:href|src|poster)="([^"]*)"/g)) add(m[1], url);
    for (const m of text.matchAll(/\s(?:srcset|imagesrcset)="([^"]*)"/g)) m[1].split(',').forEach((p) => add(p.trim().split(/\s+/)[0], url));
    for (const m of text.matchAll(/<meta property="og:image(?::secure_url)?" content="([^"]*)"/g)) add(m[1], url);
    const noindex = (text.match(/<meta name="robots" content="noindex">/g) || []).length;
    if (noindex !== 1) issues.push(`robots noindex count ${noindex} on ${url}`);
    if (/rel="canonical"/.test(text)) issues.push(`canonical on ${url}`);
  } else if (type.includes('css')) {
    for (const m of text.matchAll(/url\(\s*['"]?([^'")]+)['"]?\s*\)/g)) add(m[1], url);
  } else if (url.includes('static-data.json')) {
    const d = JSON.parse(text);
    d.products.forEach((p) => { add(p.url, url); for (const m of `${p.card}${p.predictive}`.matchAll(/\s(?:href|src)="([^"]*)"/g)) add(m[1], url); for (const m of p.card.matchAll(/\ssrcset="([^"]*)"/g)) m[1].split(',').forEach((x) => add(x.trim().split(/\s+/)[0], url)); });
    d.collections.forEach((c) => add(c.url, url));
  }
};

(async () => {
  const t0 = Date.now();
  add(start.toString(), start.toString());
  const statuses = {}; const failed = []; const redirects = [];
  let pages = 0; let bytes = 0;
  const worker = async () => {
    while (queue.length) {
      const url = queue.shift();
      let res; let text = '';
      for (let attempt = 0; attempt < 4; attempt++) {
        try { res = await fetch(url, { redirect: 'follow', headers: { 'User-Agent': 'elrapha-static-crawl' } }); break; } catch (e) { if (attempt === 3) { failed.push(`ERR ${url} (${e.message}) from ${seen.get(url).from}`); } await new Promise((r) => setTimeout(r, 800 * (attempt + 1))); }
      }
      if (!res) continue;
      statuses[res.status] = (statuses[res.status] || 0) + 1;
      if (res.redirected) redirects.push(`${url} → ${res.url}`);
      const type = res.headers.get('content-type') || '';
      if (res.status !== 200) { failed.push(`${res.status} ${url} from ${seen.get(url).from}`); await res.arrayBuffer().catch(() => {}); continue; }
      if (type.includes('text/html') || type.includes('css') || url.includes('static-data.json')) { text = await res.text(); bytes += text.length; if (type.includes('text/html')) pages++; extract(res.url, type, text); }
      else bytes += (await res.arrayBuffer()).byteLength;
    }
  };
  while (queue.length) await Promise.all(Array.from({ length: CONCURRENCY }, worker));
  console.log(`Crawled ${seen.size} URLs (${pages} HTML pages, ${(bytes / 1048576).toFixed(1)} MB) from ${start} in ${((Date.now() - t0) / 1000).toFixed(1)} s`);
  console.log(`Status counts: ${JSON.stringify(statuses)}; redirects followed: ${redirects.length}`);
  redirects.slice(0, 5).forEach((r) => console.log(`  redirect ${r}`));
  console.log(`External hosts linked: ${[...new Set([...external].map((x) => new URL(x).origin))].join(', ') || 'none'}`);
  if (failed.length) { console.log(`FAILED (${failed.length}):`); failed.slice(0, 50).forEach((f) => console.log(`  ${f}`)); }
  if (issues.length) { console.log(`ISSUES (${issues.length}):`); issues.slice(0, 50).forEach((f) => console.log(`  ${f}`)); }
  if (!failed.length && !issues.length) console.log('OK: zero broken links or assets; every page has exactly one noindex robots meta and no canonical link.');
  process.exit(failed.length || issues.length ? 1 : 0);
})();
