/*
  Local preview for the Elrapha Orthomed Shopify theme.

  Renders the real theme files (layout, JSON templates, section groups, sections, snippets, locales,
  settings_schema defaults) with LiquidJS and Shopify-like objects built from the same import files
  that go to Shopify:
    import/shopify-products.csv (via the image-mapped preview copy in work/preview-products.csv)
    import/collections.json, import/pages.json, import/navigation.json, import/product-images/
  It is a development preview, not Shopify. Shopify-only behaviour (checkout, Search & Discovery,
  customer accounts) is emulated just enough to exercise the theme.
*/
'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');
const { URL } = require('url');
const { Liquid, Drop, Tag, Hash } = require('liquidjs');

const ROOT = path.resolve(__dirname, '..', '..');
const THEME = path.join(ROOT, 'theme');
const IMPORT = path.join(ROOT, 'import');
const PORT = +(process.env.PORT || process.argv[2] || 9292);
const CSV_PATH = process.env.PREVIEW_CSV || path.join(ROOT, 'work', 'preview-products.csv');
// Local-only log of preview form posts; kept out of evidence/ and out of every release archive.
const SUBMISSIONS = process.env.PREVIEW_SUBMISSIONS || path.join(ROOT, 'work', 'preview-runtime', 'contact-submissions.jsonl');
const SHOP_URL = `http://localhost:${PORT}`;

/* ---------------- CSV ---------------- */
function parseCSV(text) {
  const rows = []; let row = []; let cell = ''; let q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += c;
    } else if (c === '"') q = true;
    else if (c === ',') { row.push(cell); cell = ''; }
    else if (c === '\n') { row.push(cell); rows.push(row); row = []; cell = ''; }
    else if (c !== '\r') cell += c;
  }
  if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
  const head = rows.shift().map((h) => h.replace(/^\ufeff/, ''));
  return rows.filter((r) => r.some((x) => x !== '')).map((r) => Object.fromEntries(head.map((h, i) => [h, r[i] ?? ''])));
}

/* ---------------- Data ---------------- */
let nextId = 1000;
const handleize = (s) => String(s ?? '').toLowerCase().replace(/['"]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
const imageSizes = {};
function imageDims(file) {
  if (imageSizes[file]) return imageSizes[file];
  let w = 1200; let h = 1200;
  try {
    const b = fs.readFileSync(file);
    if (b[0] === 0xff && b[1] === 0xd8) { // JPEG SOF scan
      let o = 2;
      while (o < b.length) {
        if (b[o] !== 0xff) { o++; continue; }
        const m = b[o + 1]; const len = b.readUInt16BE(o + 2);
        if (m >= 0xc0 && m <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(m)) { h = b.readUInt16BE(o + 5); w = b.readUInt16BE(o + 7); break; }
        o += 2 + len;
      }
    } else if (b.toString('ascii', 1, 4) === 'PNG') { w = b.readUInt32BE(16); h = b.readUInt32BE(20); }
  } catch (e) { /* default */ }
  imageSizes[file] = { w, h };
  return imageSizes[file];
}

class ImageDrop extends Drop {
  constructor(src, alt, pos) {
    super();
    this.src = src; this.alt = alt || ''; this.position = pos || 1; this.id = nextId++;
    this.media_type = 'image';
    const file = path.join(IMPORT, 'product-images', path.basename(src.split('?')[0]));
    const d = imageDims(file); this.width = d.w; this.height = d.h; this.aspect_ratio = d.w / d.h;
    this.preview_image = this;
  }
  valueOf() { return this.src; }
  toString() { return this.src; }
}

function loadData() {
  const csv = parseCSV(fs.readFileSync(CSV_PATH, 'utf8'));
  const products = []; const byHandle = {};
  for (const r of csv) {
    const h = r['URL handle'];
    let p = byHandle[h];
    if (!p) {
      p = byHandle[h] = { handle: h, rows: [], images: [], variants: [] };
      products.push(p);
    }
    p.rows.push(r);
    if (r.Title) {
      Object.assign(p, {
        title: r.Title, body_html: r.Description, vendor: r.Vendor, type: r.Type,
        tags: r.Tags ? r.Tags.split(',').map((t) => t.trim()).filter(Boolean) : [],
        status: r.Status, published: (r['Published on online store'] || 'TRUE').toUpperCase() === 'TRUE',
        seo_title: r['SEO title'], seo_description: r['SEO description'],
        options: [r['Option1 name'], r['Option2 name'], r['Option3 name']].filter((x) => x && x !== 'Title')
      });
    }
    if (r['Option1 value'] || r.SKU) {
      p.variants.push({
        id: nextId++, option1: r['Option1 value'], option2: r['Option2 value'], option3: r['Option3 value'], sku: r.SKU,
        price: Math.round(parseFloat(r.Price || '0') * 100), compare_at_price: r['Compare-at price'] ? Math.round(parseFloat(r['Compare-at price']) * 100) : null,
        tracker: r['Inventory tracker'], qty: parseInt(r['Inventory quantity'] || '0', 10), policy: (r['Continue selling when out of stock'] || 'DENY').toUpperCase(),
        image: r['Variant image URL']
      });
    }
    if (r['Product image URL']) p.images.push({ src: r['Product image URL'], alt: r['Image alt text'], pos: +r['Image position'] || p.images.length + 1 });
  }
  const collectionsDef = JSON.parse(fs.readFileSync(path.join(IMPORT, 'collections.json'), 'utf8'));
  const pages = JSON.parse(fs.readFileSync(path.join(IMPORT, 'pages.json'), 'utf8'));
  const nav = JSON.parse(fs.readFileSync(path.join(IMPORT, 'navigation.json'), 'utf8'));
  return { products: products.filter((p) => p.status !== 'draft' && p.published), collectionsDef, pages, nav };
}

const imgUrl = (src) => {
  if (!src) return src;
  const base = path.basename(String(src).split('?')[0]);
  return `/files/${base}`;
};

class VariantDrop extends Drop {
  constructor(v, p) {
    super();
    this._p = p; this.id = v.id; this.sku = v.sku || ''; this.price = v.price; this.compare_at_price = v.compare_at_price;
    this.options = [v.option1, v.option2, v.option3].filter((x) => x !== undefined && x !== '');
    this.option1 = v.option1; this.option2 = v.option2 || null; this.option3 = v.option3 || null;
    this.title = this.options.length ? this.options.join(' / ') : 'Default Title';
    this.inventory_quantity = v.qty;
    this.inventory_policy = v.policy === 'CONTINUE' ? 'continue' : 'deny';
    this.available = v.tracker ? (v.qty > 0 || v.policy === 'CONTINUE') : true;
    this.url = `/products/${p.handle}?variant=${v.id}`;
    this.featured_media = v.image ? new ImageDrop(imgUrl(v.image), p.title) : null;
    this.featured_image = this.featured_media;
  }
}

class ProductDrop extends Drop {
  constructor(p) {
    super();
    Object.assign(this, { id: nextId++, handle: p.handle, title: p.title, vendor: p.vendor, type: p.type, tags: p.tags, description: p.body_html, content: p.body_html });
    this._raw = p;
    this.url = `/products/${p.handle}`;
    this.media = p.images.sort((a, b) => a.pos - b.pos).map((i, k) => new ImageDrop(imgUrl(i.src), i.alt, k + 1));
    this.images = this.media;
    this.featured_media = this.media[0] || null;
    this.featured_image = this.featured_media;
    this.variants = p.variants.map((v) => new VariantDrop(v, p));
    this.has_only_default_variant = this.variants.length === 1 && this.variants[0].title === 'Default Title';
    this.options = p.options.length ? p.options : ['Title'];
    this.available = this.variants.some((v) => v.available);
    const prices = this.variants.map((v) => v.price);
    this.price = Math.min(...prices); this.price_min = this.price; this.price_max = Math.max(...prices);
    this.price_varies = this.price_min !== this.price_max;
    this.compare_at_price = null;
    this.first_available_variant = this.variants.find((v) => v.available) || this.variants[0];
    this.selected_or_first_available_variant = this.first_available_variant;
    this.selected_variant = null;
    this.collections = [];
    this.metafields = { custom: {} };
    this.seo_title = p.seo_title; this.seo_description = p.seo_description;
    this.published_at = '2026-12-15T09:00:00+03:00';
  }
  get options_with_values() {
    return this.options.map((name, i) => {
      const values = [...new Set(this.variants.map((v) => v.options[i]))];
      return { name, position: i + 1, values, selected_value: this.selected_or_first_available_variant.options[i] };
    });
  }
  withVariant(id) {
    const v = this.variants.find((x) => String(x.id) === String(id));
    if (!v) return this;
    const o = Object.create(this); o.selected_variant = v; o.selected_or_first_available_variant = v; return o;
  }
}

function buildStore() {
  const data = loadData();
  const products = data.products.map((p) => new ProductDrop(p));
  const byHandle = Object.fromEntries(products.map((p) => [p.handle, p]));
  const matchRule = (p, r) => {
    const val = { type: p.type, tag: p.tags, title: p.title, vendor: p.vendor }[r.column];
    if (r.relation === 'equals') return Array.isArray(val) ? val.includes(r.condition) : val === r.condition;
    if (r.relation === 'contains') return String(val).includes(r.condition);
    return false;
  };
  const collections = [];
  const mk = (def, list) => {
    const c = new CollectionDrop(def, list);
    list.forEach((p) => { if (def.handle !== 'all') p.collections.push(c); });
    return c;
  };
  for (const def of data.collectionsDef) {
    let list = products;
    if (def.rules && def.rules.length) list = products.filter((p) => (def.disjunctive ? def.rules.some((r) => matchRule(p, r)) : def.rules.every((r) => matchRule(p, r))));
    if (def.product_handles) list = def.product_handles.map((h) => byHandle[h]).filter(Boolean);
    if (def.sort_order === 'alpha-asc') list = [...list].sort((a, b) => a.title.localeCompare(b.title));
    collections.push(mk(def, list));
  }
  const all = new CollectionDrop({ handle: 'all', title: 'Products', body_html: '' }, products);
  const collMap = Object.fromEntries(collections.map((c) => [c.handle, c]));
  collMap.all = all;
  return { products, byHandle, collections, collMap, all, pages: data.pages, nav: data.nav };
}

const SORTS = [
  { value: 'manual', name: 'Featured' }, { value: 'best-selling', name: 'Best selling' },
  { value: 'title-ascending', name: 'Alphabetically, A-Z' }, { value: 'title-descending', name: 'Alphabetically, Z-A' },
  { value: 'price-ascending', name: 'Price, low to high' }, { value: 'price-descending', name: 'Price, high to low' },
  { value: 'created-ascending', name: 'Date, old to new' }, { value: 'created-descending', name: 'Date, new to old' }
];

class CollectionDrop extends Drop {
  constructor(def, list) {
    super();
    this.id = nextId++; this.handle = def.handle; this.title = def.title; this.description = def.body_html || '';
    this.url = `/collections/${def.handle}`;
    this._all = list; this.products = list; this.products_count = list.length; this.all_products_count = list.length;
    this.all_tags = [...new Set(list.flatMap((p) => p.tags))].sort();
    this.image = def.image ? new ImageDrop(def.image) : null;
    this.default_sort_by = def.sort_order === 'alpha-asc' ? 'title-ascending' : 'manual';
    this.sort_by = null; this.sort_options = SORTS; this.filters = []; this.metafields = { custom: {} };
    this.seo_title = def.seo_title; this.seo_description = def.seo_description;
  }
}

/* Filters similar to Shopify Search & Discovery: availability, price, product type, material, side, anatomy (tag) */
function applyFilters(list, params, baseUrl) {
  const active = (k) => params.getAll(k);
  const defs = [
    { label: 'Product type', param: 'filter.p.product_type', get: (p) => [p.type] },
    { label: 'Anatomy', param: 'filter.p.tag', get: (p) => p.tags.filter((t) => t.startsWith('bone-')) },
    { label: 'Material', param: 'filter.v.option.material', get: (p) => p.options_with_values.filter((o) => o.name === 'Material').flatMap((o) => o.values) },
    { label: 'Side', param: 'filter.v.option.side', get: (p) => p.options_with_values.filter((o) => o.name === 'Side').flatMap((o) => o.values) },
    { label: 'Availability', param: 'filter.v.availability', get: (p) => [p.available ? '1' : '0'], labels: { 1: 'In stock', 0: 'Out of stock' } }
  ];
  let result = list;
  for (const d of defs) { const a = active(d.param); if (a.length) result = result.filter((p) => d.get(p).some((v) => a.includes(v))); }
  const filters = defs.map((d) => {
    const others = list.filter((p) => defs.every((o) => o === d || !active(o.param).length || o.get(p).some((v) => active(o.param).includes(v))));
    const counts = {};
    others.forEach((p) => d.get(p).forEach((v) => { counts[v] = (counts[v] || 0) + 1; }));
    list.forEach((p) => d.get(p).forEach((v) => { if (!(v in counts)) counts[v] = 0; }));
    const values = Object.keys(counts).sort().map((v) => {
      const on = active(d.param).includes(v);
      const u = new URLSearchParams(params); u.delete(d.param); active(d.param).filter((x) => x !== v).forEach((x) => u.append(d.param, x));
      return { label: d.labels ? d.labels[v] : v, value: v, param_name: d.param, count: counts[v], active: on, url_to_remove: `${baseUrl}?${u}` };
    });
    return { label: d.label, type: 'list', param_name: d.param, values, active_values: values.filter((v) => v.active) };
  }).filter((f) => f.values.length > 1 || f.active_values.length);
  // Shopify also returns a price_range filter when enabled in Search & Discovery.
  const maxPrice = Math.max(0, ...list.map((p) => p.price_max || 0));
  filters.push({ label: 'Price', type: 'price_range', param_name: 'filter.v.price', range_max: maxPrice, active_values: [], min_value: { param_name: 'filter.v.price.gte', value: null }, max_value: { param_name: 'filter.v.price.lte', value: null } });
  return { result, filters };
}
function sortList(list, sort) {
  const l = [...list];
  switch (sort) {
    case 'title-ascending': return l.sort((a, b) => a.title.localeCompare(b.title));
    case 'title-descending': return l.sort((a, b) => b.title.localeCompare(a.title));
    case 'price-ascending': return l.sort((a, b) => a.price - b.price);
    case 'price-descending': return l.sort((a, b) => b.price - a.price);
    default: return l;
  }
}

/* ---------------- Liquid engine ---------------- */
// Parsed-template cache keyed by file path; entries are invalidated when the file's mtime changes.
const tplCache = {
  m: new Map(),
  read(k) {
    const e = this.m.get(k); if (!e) return undefined;
    const now = Date.now();
    if (now - e.c > 1500) { e.c = now; try { if (fs.statSync(k).mtimeMs !== e.t) { this.m.delete(k); return undefined; } } catch (_) { return undefined; } }
    return e.v;
  },
  write(k, v) { let t = 0; try { t = fs.statSync(k).mtimeMs; } catch (_) { /* virtual */ } this.m.set(k, { t, v, c: Date.now() }); },
  remove(k) { this.m.delete(k); },
  clear() { this.m.clear(); },
};
// File-system adapter that memoises lookups (LiquidJS's default stats/realpaths every render).
const existsMemo = new Map();
const liquidFs = {
  existsSync: (f) => { if (!existsMemo.has(f)) existsMemo.set(f, fs.existsSync(f)); return existsMemo.get(f); },
  exists: async (f) => liquidFs.existsSync(f),
  readFileSync: (f) => fs.readFileSync(f, 'utf8'),
  readFile: async (f) => fs.readFileSync(f, 'utf8'),
  resolve: (root, file, ext) => path.resolve(root, path.extname(file) ? file : file + ext),
  contains: (root, file) => path.resolve(file).toLowerCase().startsWith(path.resolve(root).toLowerCase()),
  sep: path.sep,
  dirname: path.dirname,
};
const engine = new Liquid({ fs: liquidFs, root: [THEME], partials: path.join(THEME, 'snippets'), extname: '.liquid', cache: tplCache, jsTruthy: false, strictFilters: true, outputEscape: undefined, ownPropertyOnly: false });
const locale = JSON.parse(fs.readFileSync(path.join(THEME, 'locales', 'en.default.json'), 'utf8'));
const schemaDefaults = (() => {
  const out = {};
  for (const group of JSON.parse(fs.readFileSync(path.join(THEME, 'config', 'settings_schema.json'), 'utf8'))) for (const s of group.settings || []) if (s.id) out[s.id] = s.default ?? (s.type === 'checkbox' ? false : null);
  return out;
})();
const kw = (args) => Object.fromEntries(args.filter((a) => Array.isArray(a)));
const pos = (args) => args.filter((a) => !Array.isArray(a));
const escAttr = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
const fmtMoney = (cents, withCur) => { const v = (Number(cents || 0) / 100).toLocaleString('en-KE', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); return withCur ? `KSh ${v} KES` : `KSh ${v}`; };

engine.registerFilter('t', function (key, ...args) {
  const vars = kw(args);
  let v = String(key).split('.').reduce((o, k) => (o ? o[k] : undefined), locale);
  if (v && typeof v === 'object' && 'count' in vars) v = vars.count === 1 ? v.one : v.other;
  if (v === undefined) return `translation missing: en.${key}`;
  return String(v).replace(/{{\s*(\w+)\s*}}/g, (_, k) => (vars[k] ?? ''));
});
// Shopify returns protocol-relative CDN URLs (//cdn.shopify.com/...); mimic that so 'https:' prefixes in the theme behave the same.
const CDN = `//localhost:${PORT}`;
engine.registerFilter('asset_url', (f) => {
  let v = '';
  try { v = `?v=${Math.floor(fs.statSync(path.join(THEME, 'assets', String(f))).mtimeMs)}`; } catch (e) { /* missing asset */ }
  return `${CDN}/assets/${f}${v}`;
});
engine.registerFilter('stylesheet_tag', (u) => `<link href="${u}" rel="stylesheet" type="text/css" media="all" />`);
engine.registerFilter('script_tag', (u) => `<script src="${u}" type="text/javascript"></script>`);
engine.registerFilter('preload_tag', (u, ...a) => { const k = kw(a); return `<link href="${u}" rel="preload" as="${k.as || ''}"${k.type ? ` type="${k.type}"` : ''}${k.crossorigin ? ` crossorigin="${k.crossorigin}"` : ''}>`; });
engine.registerFilter('image_url', (img, ...a) => {
  if (!img) return '';
  const src = typeof img === 'string' ? img : img.src;
  const k = kw(a); const q = [];
  if (k.width) q.push(`width=${k.width}`); if (k.height) q.push(`height=${k.height}`);
  const out = new String(`${src.startsWith('/') && !src.startsWith('//') ? CDN + src : src}${q.length ? `?${q.join('&')}` : ''}`);
  out._img = typeof img === 'string' ? null : img; out._w = k.width;
  return out;
});
engine.registerFilter('image_tag', (u, ...a) => {
  const k = kw(a); const img = u && u._img; const src = String(u);
  const w = (img && img.width) || k.width || 1200; const h = (img && img.height) || 1200;
  const dw = u._w ? Math.min(u._w, w) : w; const dh = Math.round(dw * h / w);
  const attrs = { src, alt: k.alt !== undefined ? k.alt : (img ? img.alt : ''), width: dw, height: dh };
  if (k.widths) attrs.srcset = String(k.widths).split(',').map((x) => `${src.split('?')[0]}?width=${x.trim()} ${x.trim()}w`).join(', ');
  for (const [key, val] of Object.entries(k)) if (!['widths', 'alt', 'width', 'height'].includes(key)) attrs[key.replace(/_/g, '-')] = val;
  return `<img ${Object.entries(attrs).map(([key, val]) => (val === '' && key.startsWith('data-') ? key : `${key}="${escAttr(val)}"`)).join(' ')}>`;
});
engine.registerFilter('placeholder_svg_tag', () => '<svg class="placeholder-svg" viewBox="0 0 100 100" aria-hidden="true"><rect width="100" height="100" fill="#e3ebf9"/></svg>');
engine.registerFilter('money', (c) => fmtMoney(c));
engine.registerFilter('money_with_currency', (c) => fmtMoney(c, true));
engine.registerFilter('money_without_currency', (c) => (Number(c || 0) / 100).toFixed(2));
engine.registerFilter('handle', handleize);
engine.registerFilter('handleize', handleize);
engine.registerFilter('default_errors', (e) => (Array.isArray(e) ? e.join('<br>') : String(e || '')));
engine.registerFilter('time_tag', (d) => { const dt = new Date(d); return `<time datetime="${dt.toISOString()}">${dt.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}</time>`; });
engine.registerFilter('format_address', (a) => String(a || ''));
engine.registerFilter('format_code', (a) => String(a || ''));
engine.registerFilter('metafield_tag', (a) => String((a && a.value) || a || ''));
engine.registerFilter('link_to', (t, u) => `<a href="${u}">${t}</a>`);

const renderTagHTML = (attrs) => Object.entries(attrs).filter(([, v]) => v !== undefined && v !== null).map(([k, v]) => (v === '' ? k : `${k}="${escAttr(v)}"`)).join(' ');

engine.registerTag('schema', { parse(tok, remain) { this.tpls = []; let t; while ((t = remain.shift())) { if (t.name === 'endschema') return; } }, * render() { return ''; } });
for (const n of ['style', 'stylesheet', 'javascript']) {
  engine.registerTag(n, {
    parse(tok, remain) {
      this.tpls = []; const stream = this.liquid.parser.parseStream(remain);
      stream.on(`tag:end${n}`, () => stream.stop()).on('template', (tpl) => this.tpls.push(tpl)).on('end', () => { throw new Error(`tag ${n} not closed`); });
      stream.start();
    },
    * render(ctx, emitter) {
      if (n === 'style') emitter.write('<style data-shopify>');
      const html = yield this.liquid.renderer.renderTemplates(this.tpls, ctx);
      if (n === 'style') { emitter.write(html); emitter.write('</style>'); }
    }
  });
}
engine.registerTag('layout', { parse(tok) { this.v = tok.args.replace(/['"]/g, '').trim(); }, * render(ctx) { ctx.environments.__layout = this.v; return ''; } });

engine.registerTag('form', {
  parse(tok, remain) {
    const m = tok.args.match(/^\s*(['"])(.+?)\1\s*(.*)$/s);
    this.type = m[2]; this.rest = m[3].replace(/^,\s*/, '');
    const parts = this.rest.split(/,(?=\s*[\w-]+\s*:)/); // object arg then named args
    this.objExpr = parts[0] && !/^\s*[\w-]+\s*:/.test(parts[0]) ? parts.shift().trim() : null;
    this.hash = new Hash(parts.join(' ').replace(/,\s*$/, ''));
    this.tpls = []; const stream = this.liquid.parser.parseStream(remain);
    stream.on('tag:endform', () => stream.stop()).on('template', (t) => this.tpls.push(t)).on('end', () => { throw new Error('form not closed'); });
    stream.start();
  },
  * render(ctx, emitter) {
    const h = yield this.hash.render(ctx);
    const actions = { product: '/cart/add', contact: '/contact#contact_form', customer_login: '/account/login', create_customer: '/account', recover_customer_password: '/account/recover', storefront_password: '/password', customer_address: '/account/addresses', activate_customer_password: '/account/activate', reset_customer_password: '/account/reset', localization: '/localization' };
    const req = ctx.environments.__req || {};
    const posted = req.contactPosted && this.type === 'contact';
    const attrs = { method: 'post', action: actions[this.type] || '/', id: h.id, class: h.class, 'accept-charset': 'UTF-8' };
    if (this.type === 'product') attrs.enctype = 'multipart/form-data';
    for (const [k, v] of Object.entries(h)) if (k.startsWith('data-') || k === 'novalidate') attrs[k] = v;
    emitter.write(`<form ${renderTagHTML(attrs)}><input type="hidden" name="form_type" value="${this.type}"><input type="hidden" name="utf8" value="✓">`);
    if (this.type === 'product') { /* id input is provided by the theme */ }
    ctx.push({ form: { 'posted_successfully?': !!posted, errors: null, name: '', email: '', phone: '', body: '' } });
    emitter.write(yield this.liquid.renderer.renderTemplates(this.tpls, ctx));
    ctx.pop();
    emitter.write('</form>');
  }
});

engine.registerTag('paginate', {
  parse(tok, remain) {
    const m = tok.args.match(/^\s*([\w.[\]'"-]+)\s+by\s+(\S+)/);
    this.expr = m[1]; this.by = m[2];
    this.tpls = []; const stream = this.liquid.parser.parseStream(remain);
    stream.on('tag:endpaginate', () => stream.stop()).on('template', (t) => this.tpls.push(t)).on('end', () => { throw new Error('paginate not closed'); });
    stream.start();
  },
  * render(ctx, emitter) {
    const segs = this.expr.split('.');
    const full = (yield this.liquid.evalValue(this.expr, ctx)) || [];
    const per = +(yield this.liquid.evalValue(this.by, ctx)) || 50;
    const req = ctx.environments.__req || {};
    const page = Math.max(1, +(req.query && req.query.get('page')) || 1);
    const pages = Math.max(1, Math.ceil(full.length / per));
    const slice = full.slice((page - 1) * per, page * per);
    const base = req.path || '/';
    const qs = (p) => { const u = new URLSearchParams(req.query); u.set('page', p); return `${base}?${u}`; };
    const parts = [];
    for (let i = 1; i <= pages; i++) parts.push(i === page ? { title: i, is_link: false } : { title: i, is_link: true, url: qs(i) });
    const paginate = { current_page: page, current_offset: (page - 1) * per, items: full.length, page_size: per, pages, parts, previous: page > 1 ? { url: qs(page - 1), title: '←' } : null, next: page < pages ? { url: qs(page + 1), title: '→' } : null };
    // Replace the paginated array on a cloned path
    const rootName = segs[0]; const root = yield this.liquid.evalValue(rootName, ctx);
    const clone = (obj, i) => { const o = Object.create(obj); if (i === segs.length - 1) Object.defineProperty(o, segs[i], { value: slice, enumerable: true }); else Object.defineProperty(o, segs[i], { value: clone(obj[segs[i]], i + 1), enumerable: true }); return o; };
    const scope = { paginate }; scope[rootName] = segs.length > 1 ? clone(root, 1) : slice;
    ctx.environments.__current_page = page;
    ctx.push(scope);
    emitter.write(yield this.liquid.renderer.renderTemplates(this.tpls, ctx));
    ctx.pop();
  }
});

const sectionFile = (type) => path.join(THEME, 'sections', `${type}.liquid`);
function readSchema(type) {
  const src = fs.readFileSync(sectionFile(type), 'utf8');
  const m = src.match(/{%-?\s*schema\s*-?%}([\s\S]*?){%-?\s*endschema\s*-?%}/);
  return m ? JSON.parse(m[1]) : {};
}
function resolveSetting(def, val, store) {
  if (val === undefined || val === null) val = def.default;
  if (val === undefined) val = def.type === 'checkbox' ? false : null;
  switch (def.type) {
    case 'collection': return val ? store.collMap[val] || null : null;
    case 'collection_list': return (val || []).map((h) => store.collMap[h]).filter(Boolean);
    case 'product': return val ? store.byHandle[val] || null : null;
    case 'product_list': return (val || []).map((h) => store.byHandle[h]).filter(Boolean);
    case 'link_list': return val ? (store.nav[val] ? { handle: val, links: store.nav[val] } : null) : null;
    case 'image_picker': return null;
    case 'link_list_handle': return val;
    default: return val;
  }
}
function buildSection(id, cfg, store) {
  const schema = readSchema(cfg.type);
  const settings = {};
  for (const s of schema.settings || []) if (s.id) settings[s.id] = resolveSetting(s, (cfg.settings || {})[s.id], store);
  const blocks = (cfg.block_order || Object.keys(cfg.blocks || {})).map((bid) => {
    const b = cfg.blocks[bid]; const bdef = (schema.blocks || []).find((x) => x.type === b.type) || {};
    const bs = {}; for (const s of bdef.settings || []) if (s.id) bs[s.id] = resolveSetting(s, (b.settings || {})[s.id], store);
    return { id: bid, type: b.type, settings: bs, shopify_attributes: '' };
  });
  return { schema, section: { id, settings, blocks, location: 'template' } };
}
async function renderSection(id, cfg, store, globals, scope) {
  const { schema, section } = buildSection(id, cfg, store);
  const tpl = engine.parse(fs.readFileSync(sectionFile(cfg.type), 'utf8'), sectionFile(cfg.type));
  const html = await engine.render(tpl, { ...scope, section }, { globals });
  const tag = schema.tag || 'div';
  return `<${tag} id="shopify-section-${id}" class="shopify-section${schema.class ? ` ${schema.class}` : ''}">${html}</${tag}>`;
}

engine.registerTag('sections', {
  parse(tok) { this.name = tok.args.replace(/['"]/g, '').trim(); },
  * render(ctx, emitter) {
    const env = ctx.environments; const g = JSON.parse(fs.readFileSync(path.join(THEME, 'sections', `${this.name}.json`), 'utf8'));
    for (const id of g.order) {
      const cfg = g.sections[id]; if (cfg.disabled) continue;
      emitter.write(yield renderSection(`sections--${this.name}__${id}`, cfg, env.__store, ctx.globals, {}));
    }
  }
});
engine.registerTag('section', {
  parse(tok) { this.name = tok.args.replace(/['"]/g, '').trim(); },
  * render(ctx, emitter) { emitter.write(yield renderSection(this.name, { type: this.name, settings: {} }, ctx.environments.__store, ctx.globals, {})); }
});

/* ---------------- Request handling ---------------- */
let store = buildStore();
const cart = { items: [], note: '' };
const cartDrop = () => {
  const items = cart.items.map((i) => {
    const p = store.byHandle[i.handle]; const v = p.variants.find((x) => x.id === i.variant_id);
    return { key: `${v.id}:${i.idx}`, id: v.id, product: p, variant: v, title: p.title, sku: v.sku, quantity: i.quantity, final_price: v.price, final_line_price: v.price * i.quantity, image: p.featured_media, url: v.url, properties: i.properties || {}, url_to_remove: `/cart/change?line=${i.idx}&quantity=0` };
  });
  return { item_count: items.reduce((n, i) => n + i.quantity, 0), items, total_price: items.reduce((n, i) => n + i.final_line_price, 0), currency: { iso_code: 'KES' }, note: cart.note, attributes: {} };
};
const renumber = () => cart.items.forEach((i, k) => { i.idx = k + 1; });
function addToCart(variantId, qty, properties) {
  for (const p of store.products) {
    const v = p.variants.find((x) => String(x.id) === String(variantId));
    if (!v) continue;
    if (!v.available) return { status: 422, message: 'Cart Error', description: `The product '${p.title} - ${v.title}' is already sold out.` };
    const ex = cart.items.find((i) => i.variant_id === v.id && JSON.stringify(i.properties || {}) === JSON.stringify(properties || {}));
    if (ex) ex.quantity += qty; else cart.items.push({ handle: p.handle, variant_id: v.id, quantity: qty, properties });
    renumber();
    return { id: v.id, quantity: qty, title: p.title, sku: v.sku };
  }
  return { status: 404, message: 'Cart Error', description: 'Cannot find variant' };
}

function readBody(req) {
  return new Promise((resolve) => { let b = ''; req.on('data', (c) => { b += c; }); req.on('end', () => resolve(b)); });
}
function parseForm(body, ct) {
  if ((ct || '').includes('application/json')) return JSON.parse(body || '{}');
  if ((ct || '').includes('multipart/form-data')) {
    const boundary = ct.split('boundary=')[1]; const out = new URLSearchParams();
    body.split(`--${boundary}`).forEach((part) => { const m = part.match(/name="([^"]+)"\r\n\r\n([\s\S]*?)\r\n$/); if (m) out.append(m[1], m[2]); });
    return out;
  }
  return new URLSearchParams(body);
}

function baseGlobals(req, extra) {
  const settings = { ...schemaDefaults };
  const linklists = Object.fromEntries(Object.entries(store.nav).map(([k, v]) => [k, { handle: k, links: v }]));
  const collections = Object.assign(Object.create({ [Symbol.iterator]: function* () { yield* store.collections; } }), store.collMap);
  const iterCollections = store.collections.slice();
  Object.assign(iterCollections, store.collMap);
  return {
    settings, shop: { name: 'Elrapha Orthomed Supplies', url: SHOP_URL, description: settings.seo_default_description, money_format: 'KSh {{amount}}', password_message: '', email: settings.contact_email, domain: `localhost:${PORT}` },
    request: { locale: { iso_code: 'en' }, page_type: extra.page_type, host: `localhost:${PORT}`, path: req.path, design_mode: false },
    routes: { root_url: '/', search_url: '/search', predictive_search_url: '/search/suggest', cart_url: '/cart', cart_add_url: '/cart/add', cart_change_url: '/cart/change', collections_url: '/collections', all_products_collection_url: '/collections/all', account_url: '/account', account_login_url: '/account/login', account_logout_url: '/account/logout', account_register_url: '/account/register', account_addresses_url: '/account/addresses', product_recommendations_url: '/recommendations/products' },
    canonical_url: SHOP_URL + (extra.canonical || req.path), page_title: extra.page_title || 'Elrapha Orthomed Supplies', page_description: extra.page_description || null, page_image: null,
    template: extra.template, cart: cartDrop(), collections: iterCollections, linklists, current_tags: extra.current_tags || null, current_page: 1,
    customer: null, content_for_header: '<!-- content_for_header (preview) -->', ...extra.objects
  };
}
class TemplateName { constructor(name, suffix, dir) { this.name = name; this.suffix = suffix || null; this.directory = dir || null; } valueOf() { return (this.directory ? `${this.directory}/` : '') + this.name + (this.suffix ? `.${this.suffix}` : ''); } toString() { return this.valueOf(); } indexOf(s) { return this.valueOf().indexOf(s); } }

async function renderPage(req, res, opts) {
  const templateFile = path.join(THEME, 'templates', `${opts.templateKey}.json`);
  const liquidFile = path.join(THEME, 'templates', `${opts.templateKey}.liquid`);
  const tname = opts.templateKey.split('/').pop().split('.');
  const template = new TemplateName(tname[0], tname[1], opts.templateKey.includes('/') ? opts.templateKey.split('/')[0] : null);
  const globals = baseGlobals(req, { ...opts, template });
  const env = { __store: store, __req: req };
  let layout = 'theme'; let body = '';
  if (fs.existsSync(templateFile)) {
    const t = JSON.parse(fs.readFileSync(templateFile, 'utf8'));
    if (t.layout === false) layout = null; else if (t.layout) layout = t.layout;
    for (const id of t.order) {
      const cfg = t.sections[id]; if (cfg.disabled) continue;
      const { schema, section } = buildSection(id, cfg, store);
      const tpl = engine.parse(fs.readFileSync(sectionFile(cfg.type), 'utf8'), sectionFile(cfg.type));
      const html = await engine.render(tpl, { ...env, section, ...opts.objects }, { globals });
      const tag = schema.tag || 'div';
      body += `<${tag} id="shopify-section-template--${id}" class="shopify-section${schema.class ? ` ${schema.class}` : ''}">${html}</${tag}>`;
    }
  } else {
    const ctxEnv = { ...env, ...opts.objects };
    const tpl = engine.parse(fs.readFileSync(liquidFile, 'utf8'), liquidFile);
    body = await engine.render(tpl, ctxEnv, { globals });
    if (ctxEnv.__layout === 'none') layout = null;
  }
  let html = body;
  if (layout) {
    const lt = engine.parse(fs.readFileSync(path.join(THEME, 'layout', `${layout}.liquid`), 'utf8'), `${layout}.liquid`);
    html = await engine.render(lt, { ...env, ...opts.objects, content_for_layout: body }, { globals });
  }
  res.writeHead(opts.status || 200, { 'Content-Type': opts.contentType || 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(html);
}

const MIME = { '.css': 'text/css', '.js': 'application/javascript', '.woff2': 'font/woff2', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.ico': 'image/x-icon' };
function serveFile(res, file) {
  if (!fs.existsSync(file) || !fs.statSync(file).isFile()) { res.writeHead(404); res.end('Not found'); return; }
  res.writeHead(200, { 'Content-Type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream', 'Cache-Control': 'public, max-age=300' });
  fs.createReadStream(file).pipe(res);
}

function searchProducts(q, list = store.products) {
  const terms = q.toLowerCase().split(/\s+/).filter(Boolean);
  const hay = (p) => [p.title, p.type, p.tags.join(' '), p.variants.map((v) => `${v.sku} ${v.title}`).join(' '), String(p.description).replace(/<[^>]+>/g, ' ')].join(' ').toLowerCase();
  const scored = list.map((p) => {
    const h = hay(p); const t = p.title.toLowerCase(); const skus = p.variants.map((v) => v.sku.toLowerCase());
    if (!terms.every((w) => h.includes(w) || h.split(/[^a-z0-9.]+/).some((x) => x.startsWith(w)))) return null;
    let s = 0; terms.forEach((w) => { if (t.includes(w)) s += 5; if (skus.some((k) => k.includes(w))) s += 8; });
    return { p, s };
  }).filter(Boolean);
  return scored.sort((a, b) => b.s - a.s).map((x) => x.p);
}

const server = http.createServer(async (req, res) => {
  try {
    const u = new URL(req.url, SHOP_URL);
    req.path = decodeURIComponent(u.pathname.replace(/\/+$/, '') || '/');
    req.query = u.searchParams;
    req.contactPosted = u.searchParams.get('contact_posted') === 'true';
    const p = req.path;
    if (process.env.PREVIEW_PROFILE && p === '/__exit') { res.end('bye'); setTimeout(() => process.exit(0), 50); return; }

    if (p.startsWith('/assets/')) return serveFile(res, path.join(THEME, 'assets', path.basename(p)));
    if (p.startsWith('/files/')) return serveFile(res, path.join(IMPORT, 'product-images', path.basename(p)));
    if (p === '/__reload') { store = buildStore(); res.end('reloaded'); return; }

    if (req.method === 'POST') {
      const body = await readBody(req); const ct = req.headers['content-type'];
      if (p === '/contact') {
        const f = parseForm(body, ct); const entry = { at: new Date().toISOString(), fields: Object.fromEntries(f.entries()) };
        fs.mkdirSync(path.dirname(SUBMISSIONS), { recursive: true }); fs.appendFileSync(SUBMISSIONS, `${JSON.stringify(entry)}\n`);
        const back = (req.headers.referer || '/').split('#')[0].split('?')[0];
        res.writeHead(302, { Location: `${back}?contact_posted=true#contact_form` }); res.end(); return;
      }
      if (p === '/cart/add.js' || p === '/cart/add') {
        const f = parseForm(body, ct);
        const items = f.items ? f.items : [{ id: f.get ? f.get('id') : f.id, quantity: +(f.get ? f.get('quantity') : f.quantity) || 1, properties: f.get ? Object.fromEntries([...f.entries()].filter(([k, v]) => k.startsWith('properties[') && v).map(([k, v]) => [k.slice(11, -1), v])) : f.properties }];
        const results = items.map((i) => addToCart(i.id, +i.quantity || 1, i.properties));
        const err = results.find((r) => r.status);
        if (p.endsWith('.js')) { res.writeHead(err ? err.status : 200, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(err || { items: results })); return; }
        res.writeHead(302, { Location: err ? `/cart?error=${encodeURIComponent(err.description)}` : '/cart' }); res.end(); return;
      }
      if (p === '/cart' || p === '/cart/update') {
        const f = parseForm(body, ct); const ups = f.getAll('updates[]');
        ups.forEach((q, k) => { if (cart.items[k]) cart.items[k].quantity = +q; });
        cart.items = cart.items.filter((i) => i.quantity > 0); renumber();
        if (f.get('note') !== null) cart.note = f.get('note');
        if (f.has('checkout')) { res.writeHead(302, { Location: '/checkout' }); res.end(); return; }
        res.writeHead(302, { Location: '/cart' }); res.end(); return;
      }
      res.writeHead(404); res.end('POST not supported in preview'); return;
    }

    if (p === '/cart/change') { const line = +req.query.get('line'); const q = +req.query.get('quantity'); const it = cart.items[line - 1]; if (it) it.quantity = q; cart.items = cart.items.filter((i) => i.quantity > 0); renumber(); res.writeHead(302, { Location: '/cart' }); res.end(); return; }
    if (p === '/cart.js') { res.writeHead(200, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(cartDrop(), (k, v) => (k === 'product' || k === 'variant' ? undefined : v))); return; }
    if (p === '/checkout') {
      const c = cartDrop();
      const blocked = c.total_price === 0 || c.items.some((i) => i.final_price === 0 || i.product.tags.includes('quote-only') || !i.variant.available);
      res.writeHead(blocked ? 422 : 200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(`<!doctype html><title>Checkout (preview stub)</title><body style="font-family:sans-serif;padding:40px"><h1>${blocked ? 'Checkout refused' : 'Shopify checkout (preview stub)'}</h1><p>${blocked ? 'Cart contains unpriced, quote-only or unavailable items.' : `Total ${fmtMoney(c.total_price, true)} for ${c.item_count} item(s). On Shopify this hands over to native checkout.`}</p></body>`);
      return;
    }

    if (p === '/robots.txt') {
      // Shape of Shopify's robots object: user_agent/rules/sitemap each have directive + value and print as "Directive: value".
      const line = (directive, value) => ({ directive, value, toString() { return `${directive}: ${value}`; } });
      const groups = [{ user_agent: line('User-agent', '*'), rules: ['/admin', '/cart', '/orders', '/checkouts/', '/checkout', '/account', '/search', '/policies/'].map((d) => line('Disallow', d)), sitemap: line('Sitemap', `${SHOP_URL}/sitemap.xml`) }];
      const custom = path.join(THEME, 'templates', 'robots.txt.liquid');
      let out;
      if (fs.existsSync(custom)) out = await engine.render(engine.parse(fs.readFileSync(custom, 'utf8')), { robots: { default_groups: groups } }, { globals: {} });
      else out = `# Preview approximation of Shopify's default robots.txt (the theme does not override it).\n${groups.map((g) => [g.user_agent, ...g.rules, g.sitemap].map(String).join('\n')).join('\n\n')}\n`;
      res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' }); res.end(out); return;
    }
    if (p === '/sitemap.xml') {
      const urls = ['/', '/collections', ...store.collections.map((c) => c.url), ...store.products.map((x) => x.url), ...store.pages.filter((x) => !x.noindex).map((x) => `/pages/${x.handle}`)];
      res.writeHead(200, { 'Content-Type': 'application/xml' });
      res.end(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map((x) => `  <url><loc>${SHOP_URL}${x}</loc></url>`).join('\n')}\n</urlset>`); return;
    }

    if (p === '/') return renderPage(req, res, { templateKey: 'index', page_type: 'index', page_title: 'Elrapha Orthomed Supplies – Orthopaedic Trauma Implants in Kenya', page_description: schemaDefaults.seo_default_description, canonical: '/' });

    // Static-export data (tools/static/export.js): theme-rendered cards, predictive items and labels for the client-side index.
    if (process.env.PREVIEW_EXPORT && p === '/__export/data.json') {
      const globals = baseGlobals(req, { template: new TemplateName('search'), page_type: 'search' });
      const scope = { __store: store, __req: req };
      const cardTpl = engine.parse("{%- render 'product-card', product: product, heading: 'h2' -%}");
      const predTpl = engine.parse(fs.readFileSync(sectionFile('predictive-search'), 'utf8'));
      const tagTpl = engine.parse("{%- render 'tag-label', tag: tag -%}");
      const iconTpl = engine.parse("{%- render 'icon', name: name, class: 'icon--sm' -%}");
      const item = (html) => (html.match(/<a class="predictive__item"[\s\S]*?<\/a>/) || [''])[0];
      const plain = (h) => String(h || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
      const products = [];
      for (const prod of store.products) {
        const pred = await engine.render(predTpl, { predictive_search: { performed: true, terms: '', resources: { products: [prod], collections: [] } } }, { globals });
        products.push({
          handle: prod.handle, title: prod.title, type: prod.type, tags: prod.tags, url: prod.url, text: plain(prod.description),
          available: prod.available, price: prod.price,
          variants: prod.variants.map((v) => ({ sku: v.sku, title: v.title })),
          options: prod.options_with_values.map((o) => ({ name: o.name, values: o.values })),
          card: (await engine.render(cardTpl, { ...scope, product: prod }, { globals })).trim(), predictive: item(pred)
        });
      }
      const collections = [];
      for (const c of store.collections) {
        const pred = await engine.render(predTpl, { predictive_search: { performed: true, terms: '', resources: { products: [], collections: [c] } } }, { globals });
        collections.push({ handle: c.handle, title: c.title, url: c.url, products: c._all.map((x) => x.handle), default_sort_by: c.default_sort_by, predictive: item(pred) });
      }
      collections.push({ handle: 'all', title: store.all.title, url: store.all.url, products: store.all._all.map((x) => x.handle), default_sort_by: store.all.default_sort_by, predictive: '', virtual: true });
      const tags = {};
      for (const t of new Set(store.products.flatMap((x) => x.tags))) tags[t] = (await engine.render(tagTpl, { tag: t }, { globals })).trim();
      const collectionTpl = JSON.parse(fs.readFileSync(path.join(THEME, 'templates', 'collection.json'), 'utf8'));
      const out = {
        products, collections, tags, locale,
        icons: { filter: (await engine.render(iconTpl, { name: 'filter' }, { globals })).trim() },
        settings: { show_price_filters: !!globals.settings.show_price_filters, quote_page_url: globals.settings.quote_page_url || '/pages/quote', contact_email: globals.settings.quote_email || globals.settings.contact_email },
        perPage: { collection: (collectionTpl.sections.main.settings || {}).per_page || 24, search: 24 },
        sorts: { collection: SORTS, search: [{ value: 'relevance', name: 'Relevance' }, ...SORTS.slice(2)] }
      };
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' }); res.end(JSON.stringify(out)); return;
    }

    if (p === '/search/suggest') {
      const q = req.query.get('q') || '';
      const prods = searchProducts(q).slice(0, +(req.query.get('resources[limit]') || 6));
      const cols = store.collections.filter((c) => c.title.toLowerCase().includes(q.toLowerCase())).slice(0, 4);
      const tpl = engine.parse(fs.readFileSync(sectionFile('predictive-search'), 'utf8'));
      const html = await engine.render(tpl, { predictive_search: { performed: true, terms: q, resources: { products: prods, collections: cols } } }, { globals: baseGlobals(req, { template: new TemplateName('search') }) });
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }); res.end(`<div id="shopify-section-predictive-search" class="shopify-section">${html}</div>`); return;
    }
    if (p === '/search') {
      const q = (req.query.get('q') || '').trim();
      const base = q ? searchProducts(q) : [];
      const { result, filters } = applyFilters(base, req.query, '/search');
      const sorted = sortList(result, req.query.get('sort_by'));
      const types = req.query.getAll('type').flatMap((t) => t.split(',')).filter(Boolean);
      const search = { performed: !!q, terms: q, types: types.length ? types : ['article', 'page', 'product'], results: sorted, results_count: sorted.length, filters, sort_by: req.query.get('sort_by') || 'relevance', sort_options: [{ value: 'relevance', name: 'Relevance' }, ...SORTS.slice(2)] };
      return renderPage(req, res, { templateKey: 'search', page_type: 'search', page_title: q ? `Search: ${result.length} results found for "${q}"` : 'Search', objects: { search }, canonical: '/search' });
    }
    if (p === '/collections') return renderPage(req, res, { templateKey: 'list-collections', page_type: 'list-collections', page_title: 'Collections' });

    let m = p.match(/^\/collections\/([^/]+)\/products\/([^/]+)$/) || p.match(/^\/products\/([^/]+)$/);
    if (m) {
      const handle = m[2] || m[1]; const prod = store.byHandle[handle];
      if (!prod) return renderPage(req, res, { templateKey: '404', page_type: '404', page_title: '404 Not Found', status: 404 });
      const pd = req.query.get('variant') ? prod.withVariant(req.query.get('variant')) : prod;
      return renderPage(req, res, { templateKey: 'product', page_type: 'product', page_title: prod.seo_title || prod.title, page_description: prod.seo_description, canonical: prod.url, objects: { product: pd } });
    }
    m = p.match(/^\/collections\/([^/]+)(?:\/([^/]+))?$/);
    if (m) {
      const col = store.collMap[m[1]];
      if (!col) return renderPage(req, res, { templateKey: '404', page_type: '404', page_title: '404 Not Found', status: 404 });
      const tags = m[2] ? m[2].split('+') : null;
      let list = col._all;
      if (tags) list = list.filter((x) => tags.every((t) => x.tags.map(handleize).includes(handleize(t))));
      const { result, filters } = applyFilters(list, req.query, p);
      const sortBy = req.query.get('sort_by');
      const view = Object.create(col);
      Object.assign(view, { products: sortList(result, sortBy || col.default_sort_by), products_count: result.length, filters, sort_by: sortBy });
      const realTags = tags ? tags.map((t) => col.all_tags.find((x) => handleize(x) === handleize(t)) || t) : null;
      return renderPage(req, res, { templateKey: 'collection', page_type: 'collection', page_title: col.seo_title || col.title, page_description: col.seo_description || String(col.description).replace(/<[^>]+>/g, '').slice(0, 300), canonical: p, current_tags: realTags, objects: { collection: view } });
    }
    m = p.match(/^\/pages\/([^/]+)$/);
    if (m) {
      const pg = store.pages.find((x) => x.handle === m[1]);
      if (!pg) return renderPage(req, res, { templateKey: '404', page_type: '404', page_title: '404 Not Found', status: 404 });
      const key = pg.template_suffix ? `page.${pg.template_suffix}` : 'page';
      const bodyFile = pg.body_file ? path.join(IMPORT, pg.body_file) : null;
      const content = bodyFile && fs.existsSync(bodyFile) ? fs.readFileSync(bodyFile, 'utf8') : (pg.body_html || '');
      const page = { id: nextId++, handle: pg.handle, title: pg.title, content, url: `/pages/${pg.handle}`, template_suffix: pg.template_suffix || null };
      // Shopify serves every page template as text/html, including layout-none Liquid templates.
      return renderPage(req, res, { templateKey: key, page_type: 'page', page_title: pg.seo_title || pg.title, page_description: pg.seo_description, canonical: page.url, objects: { page } });
    }
    if (p === '/cart') return renderPage(req, res, { templateKey: 'cart', page_type: 'cart', page_title: 'Your Shopping Cart' });
    if (p === '/account/login') return renderPage(req, res, { templateKey: 'customers/login', page_type: 'customers/login', page_title: 'Account' });
    if (p === '/password') return renderPage(req, res, { templateKey: 'password', page_type: 'password', page_title: 'Elrapha Orthomed Supplies' });
    return renderPage(req, res, { templateKey: '404', page_type: '404', page_title: '404 Not Found', status: 404 });
  } catch (err) {
    console.error(err);
    res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' }); res.end(`Preview render error:\n${err.stack}`);
  }
});

server.listen(PORT, () => console.log(`Elrapha theme preview running at ${SHOP_URL}`));
