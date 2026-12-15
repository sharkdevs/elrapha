#!/usr/bin/env node
/*
  Idempotent Admin API sync of the Elrapha storefront into a Shopify store (no theme CLI login needed).

    node tools/shopify/sync.js <step> [--store x.myshopify.com] [--publish] [--source <theme zip URL>]

  Steps (run in this order for a new store; each can be re-run safely):
    theme        install dist/elrapha-orthomed-theme.zip as theme "Elrapha Orthomed" (staged upload → themeCreate),
                 verify every file against theme/, write explicit contact settings; --publish makes it MAIN
    definitions  metafield definitions used by the theme (custom.catalogue_page, custom.summary, collection custom.guide)
    products     productSet upsert by handle from import/shopify-products.csv + photos from import/product-images
                 (price 0, tracked, 0 available at the first location, DENY); published to Online Store only
    collections  18 smart collections from import/collections.json (rules, description, SEO, catalogue order)
    pages        6 pages from import/pages.json with template suffixes (the theme must be MAIN first)
    menus        main-menu and footer from import/navigation.json
    redirects    /llms.txt → /pages/llms
    verify       counts and purchasability checks

  Auth: `shopify store auth` stored credentials, used through `shopify store execute` (see admin.js).
*/
'use strict';
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { gql, check, stagedUpload, parseCsv, sleep, STORE } = require('./admin');

const ROOT = path.resolve(__dirname, '..', '..');
const IMPORT = path.join(ROOT, 'import');
const STATE_FILE = path.join(ROOT, 'work', 'shopify', 'state.json');
const THEME_NAME = 'Elrapha Orthomed';
const CATEGORY = 'gid://shopify/TaxonomyCategory/bi-19-7'; // Business & Industrial > Medical > Medical Supplies
const arg = (name) => { const i = process.argv.indexOf(`--${name}`); return i > -1 ? (process.argv[i + 1] && !process.argv[i + 1].startsWith('--') ? process.argv[i + 1] : true) : null; };
const state = fs.existsSync(STATE_FILE) ? JSON.parse(fs.readFileSync(STATE_FILE, 'utf8')) : {};
const save = () => { fs.mkdirSync(path.dirname(STATE_FILE), { recursive: true }); fs.writeFileSync(STATE_FILE, JSON.stringify(state, null, 2)); };
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);
const chunk = (a, n) => Array.from({ length: Math.ceil(a.length / n) }, (_, i) => a.slice(i * n, i * n + n));

async function paginate(query, vars, pick) {
  const all = []; let after = null;
  for (;;) {
    const d = await gql(query, { ...vars, after });
    const conn = pick(d);
    all.push(...conn.nodes);
    if (!conn.pageInfo.hasNextPage) return all;
    after = conn.pageInfo.endCursor;
  }
}
async function basics() {
  const d = await gql('{ locations(first: 5) { nodes { id name } } publications(first: 10) { nodes { id name } } }');
  const online = d.publications.nodes.find((p) => p.name === 'Online Store');
  if (!online) throw new Error('Online Store publication not found');
  return { location: d.locations.nodes[0], online, others: d.publications.nodes.filter((p) => p.id !== online.id) };
}
async function publishAll(ids, publicationId) {
  for (const group of chunk(ids, 20)) {
    const q = `mutation(${group.map((_, i) => `$id${i}: ID!`).join(', ')}, $pub: ID!) { ${group.map((_, i) => `p${i}: publishablePublish(id: $id${i}, input: [{ publicationId: $pub }]) { userErrors { field message } }`).join(' ')} }`;
    const d = await gql(q, { ...Object.fromEntries(group.map((id, i) => [`id${i}`, id])), pub: publicationId }, { mutate: true });
    group.forEach((_, i) => check(d[`p${i}`], `publish ${group[i]}`));
  }
}

/* ---------------- theme ---------------- */
const md5 = (b) => crypto.createHash('md5').update(b).digest('hex');
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]));
const stripJsonComment = (s) => s.replace(/^\s*\/\*[\s\S]*?\*\/\s*/, '');
async function themeFiles(id) {
  return paginate(`query($id: ID!, $after: String) { theme(id: $id) { files(first: 250, after: $after) { nodes { filename size checksumMd5 } pageInfo { hasNextPage endCursor } } } }`, { id }, (d) => d.theme.files);
}
async function stepTheme() {
  const zip = path.join(ROOT, 'dist', 'elrapha-orthomed-theme.zip');
  let themes = (await gql('{ themes(first: 20) { nodes { id name role processing processingFailed } } }')).themes.nodes;
  let theme = themes.find((t) => t.name === THEME_NAME);
  if (!theme) {
    let source = typeof arg('source') === 'string' ? arg('source') : null;
    if (!source) {
      log('staging theme zip', path.relative(ROOT, zip), fs.statSync(zip).size, 'bytes');
      [{ resourceUrl: source }] = await stagedUpload([{ path: zip, mimeType: 'application/zip' }], 'FILE');
    }
    const d = await gql('mutation($source: URL!, $name: String!) { themeCreate(source: $source, name: $name, role: UNPUBLISHED) { theme { id name role processing } userErrors { field message code } } }', { source, name: THEME_NAME }, { mutate: true });
    theme = check(d.themeCreate, 'themeCreate').theme;
    log('created theme', theme.id, theme.role);
  } else log('theme exists', theme.id, theme.role);
  state.themeId = theme.id; save();
  for (let i = 0; i < 60; i++) {
    const t = (await gql('query($id: ID!) { theme(id: $id) { id role processing processingFailed } }', { id: theme.id })).theme;
    if (t.processingFailed) throw new Error('theme processing failed');
    if (!t.processing) { theme = { ...theme, ...t }; break; }
    log('theme processing…'); await sleep(5000);
  }

  // Explicit brand facts in settings_data (values from the theme's own schema defaults, i.e. the catalogue).
  const schema = JSON.parse(fs.readFileSync(path.join(ROOT, 'theme', 'config', 'settings_schema.json'), 'utf8'));
  const defaults = Object.fromEntries(schema.flatMap((g) => g.settings || []).filter((s) => s.id && s.default !== undefined).map((s) => [s.id, s.default]));
  const facts = Object.fromEntries(['contact_email', 'contact_phone_display', 'contact_phone_e164'].map((k) => [k, defaults[k]]));
  const local = JSON.parse(fs.readFileSync(path.join(ROOT, 'theme', 'config', 'settings_data.json'), 'utf8'));
  const settingsData = { current: { ...(typeof local.current === 'object' ? local.current : {}), ...facts }, presets: local.presets || { Default: {} } };
  const up = await gql('mutation($id: ID!, $files: [OnlineStoreThemeFilesUpsertFileInput!]!) { themeFilesUpsert(themeId: $id, files: $files) { upsertedThemeFiles { filename } userErrors { field message code filename } } }',
    { id: theme.id, files: [{ filename: 'config/settings_data.json', body: { type: 'TEXT', value: JSON.stringify(settingsData, null, 2) } }] }, { mutate: true });
  check(up.themeFilesUpsert, 'themeFilesUpsert settings_data');
  log('settings_data.json set:', JSON.stringify(facts));

  // Verify every local theme file is present and identical (JSON compared after parsing; settings_data was set above).
  // Missing or different files are upserted from theme/ once, then verified again.
  const verifyFiles = async () => {
    const remote = Object.fromEntries((await themeFiles(theme.id)).map((f) => [f.filename, f]));
    const localFiles = walk(path.join(ROOT, 'theme')).map((f) => path.relative(path.join(ROOT, 'theme'), f).replace(/\\/g, '/'));
    const missing = localFiles.filter((f) => !remote[f]);
    const mismatched = localFiles.filter((f) => remote[f] && f !== 'config/settings_data.json' && remote[f].checksumMd5 && remote[f].checksumMd5 !== md5(fs.readFileSync(path.join(ROOT, 'theme', f))));
    const jsonOnly = [];
    for (const group of chunk(mismatched.filter((f) => f.endsWith('.json')), 20)) {
      const d = await gql('query($id: ID!, $names: [String!]) { theme(id: $id) { files(filenames: $names, first: 50) { nodes { filename body { ... on OnlineStoreThemeFileBodyText { content } } } } } }', { id: theme.id, names: group });
      for (const n of d.theme.files.nodes) {
        try { if (JSON.stringify(JSON.parse(stripJsonComment(n.body.content))) === JSON.stringify(JSON.parse(stripJsonComment(fs.readFileSync(path.join(ROOT, 'theme', n.filename), 'utf8'))))) jsonOnly.push(n.filename); } catch (e) { /* real mismatch */ }
      }
    }
    return { remote, localFiles, missing, mismatched: mismatched.filter((f) => !jsonOnly.includes(f)), jsonOnly, extra: Object.keys(remote).filter((f) => !localFiles.includes(f)) };
  };
  let v = await verifyFiles();
  if (v.missing.length || v.mismatched.length) {
    const files = [...v.missing, ...v.mismatched].map((f) => {
      const buf = fs.readFileSync(path.join(ROOT, 'theme', f));
      const text = /\.(liquid|json|css|js|svg|txt)$/i.test(f);
      return { filename: f, body: text ? { type: 'TEXT', value: buf.toString('utf8') } : { type: 'BASE64', value: buf.toString('base64') } };
    });
    log(`upserting ${files.length} file(s): ${files.map((f) => f.filename).join(', ')}`);
    for (const group of chunk(files, 10)) {
      const d = await gql('mutation($id: ID!, $files: [OnlineStoreThemeFilesUpsertFileInput!]!) { themeFilesUpsert(themeId: $id, files: $files) { upsertedThemeFiles { filename } userErrors { field message code filename } } }', { id: theme.id, files: group }, { mutate: true });
      check(d.themeFilesUpsert, 'themeFilesUpsert');
    }
    await sleep(3000);
    v = await verifyFiles();
  }
  const { remote, localFiles, missing, jsonOnly, extra } = v; const realMismatch = v.mismatched;
  state.themeVerify = { local: localFiles.length, remote: Object.keys(remote).length, missing, mismatched: realMismatch, jsonReformatted: jsonOnly, extraRemote: extra };
  save();
  log(`theme files: local ${localFiles.length}, remote ${Object.keys(remote).length}, missing ${missing.length}, content mismatches ${realMismatch.length}, JSON re-serialised but equal ${jsonOnly.length}, remote-only ${extra.length}`);
  if (missing.length || realMismatch.length) throw new Error(`theme verification failed: missing ${missing.join(', ')} mismatched ${realMismatch.join(', ')}`);

  if (arg('publish') && theme.role !== 'MAIN') {
    const d = await gql('mutation($id: ID!) { themePublish(id: $id) { theme { id name role } userErrors { field message code } } }', { id: theme.id }, { mutate: true });
    theme = check(d.themePublish, 'themePublish').theme;
    log('published', theme.id, theme.role);
  }
  themes = (await gql('{ themes(first: 20) { nodes { id name role } } }')).themes.nodes;
  log('themes now:', themes.map((t) => `${t.name}=${t.role}`).join(', '));
}

/* ---------------- metafield definitions ---------------- */
async function stepDefinitions() {
  const wanted = [
    { ownerType: 'PRODUCT', namespace: 'custom', key: 'catalogue_page', name: 'Catalogue page', type: 'number_integer', description: 'Page of the printed Elrapha Orthomed trauma catalogue that lists this product.' },
    { ownerType: 'PRODUCT', namespace: 'custom', key: 'summary', name: 'Summary', type: 'multi_line_text_field', description: 'Optional short summary shown on the product page and in structured data instead of the first description paragraph.' },
    { ownerType: 'COLLECTION', namespace: 'custom', key: 'guide', name: 'Buying guide', type: 'rich_text_field', description: 'Optional guide shown below the product grid on the first collection page.' }
  ];
  for (const w of wanted) {
    const d = await gql('query($o: MetafieldOwnerType!) { metafieldDefinitions(first: 50, ownerType: $o, namespace: "custom") { nodes { key type { name } } } }', { o: w.ownerType });
    const ex = d.metafieldDefinitions.nodes.find((n) => n.key === w.key);
    if (ex) { log(`definition ${w.ownerType} custom.${w.key} exists (${ex.type.name})`); continue; }
    const r = await gql('mutation($def: MetafieldDefinitionInput!) { metafieldDefinitionCreate(definition: $def) { createdDefinition { id } userErrors { field message code } } }', { def: w }, { mutate: true });
    check(r.metafieldDefinitionCreate, `definition ${w.key}`);
    log(`definition ${w.ownerType} custom.${w.key} created`);
  }
}

/* ---------------- products ---------------- */
function loadProducts() {
  const rows = parseCsv(fs.readFileSync(path.join(IMPORT, 'shopify-products.csv'), 'utf8'));
  const images = Object.fromEntries(parseCsv(fs.readFileSync(path.join(IMPORT, 'product-images-manifest.csv'), 'utf8')).map((r) => [r.handle, r]));
  const products = []; const byHandle = {};
  for (const r of rows) {
    let p = byHandle[r['URL handle']];
    if (!p) {
      const names = [r['Option1 name'], r['Option2 name'], r['Option3 name']].filter(Boolean);
      const page = (r.Description.match(/data-catalogue-page="(\d+)"/) || [])[1];
      p = byHandle[r['URL handle']] = {
        handle: r['URL handle'], title: r.Title, descriptionHtml: r.Description, vendor: r.Vendor, productType: r.Type,
        tags: r.Tags.split(',').map((t) => t.trim()).filter(Boolean), status: r.Status.toUpperCase(), seo: { title: r['SEO title'], description: r['SEO description'] },
        optionNames: names.length ? names : ['Title'], variants: [], catalogue_page: page ? +page : null, image: images[r['URL handle']] || null
      };
      products.push(p);
    }
    const values = [r['Option1 value'], r['Option2 value'], r['Option3 value']].slice(0, p.optionNames.length);
    p.variants.push({ values: values.map((v) => v || 'Default Title'), sku: r.SKU, price: r.Price || '0.00', taxable: r['Charge tax'] !== 'FALSE', policy: r['Continue selling when out of stock'] || 'DENY', qty: +(r['Inventory quantity'] || 0), tracked: r['Inventory tracker'] === 'shopify', requiresShipping: r['Requires shipping'] !== 'FALSE' });
  }
  return products;
}
async function existingProducts() {
  const nodes = await paginate(`query($after: String) { products(first: 100, after: $after) { nodes { id handle media(first: 10) { nodes { id alt mediaContentType } } variants(first: 100) { nodes { id selectedOptions { name value } } } } pageInfo { hasNextPage endCursor } } }`, {}, (d) => d.products);
  return Object.fromEntries(nodes.map((n) => [n.handle, n]));
}
async function stepProducts() {
  const products = loadProducts();
  const { location, online, others } = await basics();
  const existing = await existingProducts();
  log(`${products.length} products / ${products.reduce((n, p) => n + p.variants.length, 0)} variants in CSV; ${Object.keys(existing).length} already in store`);
  const only = typeof arg('only') === 'string' ? arg('only').split(',') : null;
  const todo = products.filter((p) => !only || only.includes(p.handle));

  // Photos: upload only for products that have no media yet.
  const needUpload = todo.filter((p) => p.image && !(existing[p.handle] && existing[p.handle].media.nodes.length));
  const staged = {};
  if (needUpload.length) {
    log(`uploading ${needUpload.length} photos`);
    const up = await stagedUpload(needUpload.map((p) => ({ path: path.join(IMPORT, 'product-images', p.image.filename), mimeType: 'image/jpeg', handle: p.handle })), 'IMAGE');
    up.forEach((u) => { staged[u.handle] = u.resourceUrl; });
  }

  const inputFor = (p) => {
    const ex = existing[p.handle];
    const exVariant = (values) => ex && ex.variants.nodes.find((v) => p.optionNames.every((n, i) => (v.selectedOptions.find((o) => o.name === n) || {}).value === values[i]));
    const input = {
      handle: p.handle, title: p.title, descriptionHtml: p.descriptionHtml, vendor: p.vendor, productType: p.productType, tags: p.tags,
      status: p.status || 'ACTIVE', category: CATEGORY, seo: p.seo,
      productOptions: p.optionNames.map((name, i) => ({ name, position: i + 1, values: [...new Set(p.variants.map((v) => v.values[i]))].map((v) => ({ name: v })) })),
      variants: p.variants.map((v, k) => {
        const ev = exVariant(v.values);
        return {
          ...(ev ? { id: ev.id } : {}), position: k + 1,
          optionValues: p.optionNames.map((n, i) => ({ optionName: n, name: v.values[i] })),
          ...(v.sku ? { sku: v.sku } : {}), price: v.price, taxable: v.taxable, inventoryPolicy: v.policy,
          inventoryItem: { tracked: v.tracked, requiresShipping: v.requiresShipping },
          inventoryQuantities: [{ locationId: location.id, name: 'available', quantity: v.qty }]
        };
      }),
      metafields: p.catalogue_page ? [{ namespace: 'custom', key: 'catalogue_page', type: 'number_integer', value: String(p.catalogue_page) }] : []
    };
    if (p.image) {
      const media = ex && ex.media.nodes.find((m) => m.mediaContentType === 'IMAGE');
      if (media) input.files = [{ id: media.id, alt: p.image.alt }];
      else if (staged[p.handle]) input.files = [{ originalSource: staged[p.handle], alt: p.image.alt, contentType: 'IMAGE', filename: p.image.filename }];
    }
    return input;
  };

  state.products = state.products || {};
  const failures = [];
  const BATCH = +(arg('batch') || 8);
  let n = 0;
  for (const group of chunk(todo, BATCH)) {
    const q = `mutation(${group.map((_, i) => `$in${i}: ProductSetInput!, $idf${i}: ProductSetIdentifiers`).join(', ')}) { ${group.map((_, i) => `p${i}: productSet(input: $in${i}, identifier: $idf${i}, synchronous: true) { product { id handle variantsCount { count } media(first: 1) { nodes { id } } } userErrors { field message code } }`).join(' ')} }`;
    const vars = Object.fromEntries(group.flatMap((p, i) => [[`in${i}`, inputFor(p)], [`idf${i}`, { handle: p.handle }]]));
    const d = await gql(q, vars, { mutate: true, timeoutMs: 300000 });
    group.forEach((p, i) => {
      const r = d[`p${i}`];
      if (r.userErrors.length || !r.product) failures.push({ handle: p.handle, errors: r.userErrors });
      else state.products[p.handle] = r.product.id;
    });
    n += group.length; save();
    log(`productSet ${n}/${todo.length}${failures.length ? ` (${failures.length} failed)` : ''}`);
  }
  if (failures.length) { console.error(JSON.stringify(failures, null, 2)); }

  const ids = todo.map((p) => state.products[p.handle]).filter(Boolean);
  await publishAll(ids, online.id);
  log(`published ${ids.length} products to ${online.name}; other publications left untouched: ${others.map((o) => o.name).join(', ')}`);
  if (failures.length) throw new Error(`${failures.length} products failed`);
}

/* ---------------- collections ---------------- */
const SORT = { manual: 'MANUAL', 'best-selling': 'BEST_SELLING', 'alpha-asc': 'ALPHA_ASC', 'alpha-desc': 'ALPHA_DESC', 'created-desc': 'CREATED_DESC', created: 'CREATED', 'price-asc': 'PRICE_ASC', 'price-desc': 'PRICE_DESC' };
// Expected members of a smart collection, computed from its rules and the CSV (TYPE / TAG / TITLE / VENDOR equals or contains).
function members(c, products) {
  const val = (p, col) => ({ type: [p.productType], tag: p.tags, title: [p.title], vendor: [p.vendor] }[col] || []);
  const test = (p, r) => val(p, r.column).some((v) => (r.relation === 'contains' ? v.toLowerCase().includes(r.condition.toLowerCase()) : v.toLowerCase() === r.condition.toLowerCase()));
  return products.filter((p) => (c.disjunctive ? c.rules.some((r) => test(p, r)) : c.rules.every((r) => test(p, r))));
}
async function stepCollections() {
  const defs = JSON.parse(fs.readFileSync(path.join(IMPORT, 'collections.json'), 'utf8'));
  const { online } = await basics();
  const products = loadProducts();
  const productIds = { ...state.products };
  if (products.some((p) => !productIds[p.handle])) Object.entries(await existingProducts()).forEach(([h, p]) => { productIds[h] = p.id; });
  const ex = await gql(`{ ${defs.map((c, i) => `c${i}: collectionByHandle(handle: ${JSON.stringify(c.handle)}) { id }`).join(' ')} }`);
  state.collections = state.collections || {};
  const inputs = defs.map((c, i) => {
    const input = {
      title: c.title, handle: c.handle, descriptionHtml: c.body_html, sortOrder: SORT[c.sort_order] || 'MANUAL',
      seo: { title: c.seo_title, description: c.seo_description },
      ruleSet: { appliedDisjunctively: !!c.disjunctive, rules: c.rules.map((r) => ({ column: r.column.toUpperCase(), relation: r.relation.toUpperCase(), condition: r.condition })) }
    };
    return { c, existingId: ex[`c${i}`] && ex[`c${i}`].id, input };
  });
  for (const group of chunk(inputs, 6)) {
    const q = `mutation(${group.map((_, i) => `$in${i}: CollectionInput!`).join(', ')}) { ${group.map((g, i) => `c${i}: ${g.existingId ? 'collectionUpdate' : 'collectionCreate'}(input: $in${i}) { collection { id handle } userErrors { field message } }`).join(' ')} }`;
    const d = await gql(q, Object.fromEntries(group.map((g, i) => [`in${i}`, g.existingId ? { id: g.existingId, ...g.input } : g.input])), { mutate: true });
    group.forEach((g, i) => { state.collections[g.c.handle] = check(d[`c${i}`], g.c.handle).collection.id; });
    save();
    log(group.map((g) => `${g.existingId ? 'updated' : 'created'} ${g.c.handle}`).join(', '));
  }
  await publishAll(defs.map((c) => state.collections[c.handle]), online.id);
  log(`published ${defs.length} collections to Online Store`);

  // Catalogue (CSV) order for manually sorted smart collections, once Shopify has computed membership.
  const manual = defs.filter((c) => (SORT[c.sort_order] || 'MANUAL') === 'MANUAL');
  let ready = [];
  for (let attempt = 0; attempt < 8; attempt++) {
    const d = await gql(`{ ${manual.map((c, i) => `c${i}: collection(id: ${JSON.stringify(state.collections[c.handle])}) { productsCount { count } }`).join(' ')} }`);
    ready = manual.map((c, i) => ({ c, have: d[`c${i}`].productsCount.count, want: members(c, products) }));
    const pending = ready.filter((r) => r.have !== r.want.length);
    if (!pending.length) break;
    log(`waiting for membership: ${pending.map((r) => `${r.c.handle} ${r.have}/${r.want.length}`).join(', ')}`); await sleep(15000);
  }
  const reorder = ready.filter((r) => r.have === r.want.length && r.want.length > 1);
  ready.filter((r) => r.have !== r.want.length).forEach((r) => log(`WARNING ${r.c.handle}: Shopify has ${r.have} products, rules give ${r.want.length}; not reordered`));
  for (const group of chunk(reorder, 6)) {
    const q = `mutation(${group.map((_, i) => `$id${i}: ID!, $mv${i}: [MoveInput!]!`).join(', ')}) { ${group.map((_, i) => `r${i}: collectionReorderProducts(id: $id${i}, moves: $mv${i}) { job { id } userErrors { field message } }`).join(' ')} }`;
    const vars = Object.fromEntries(group.flatMap((r, i) => [[`id${i}`, state.collections[r.c.handle]], [`mv${i}`, r.want.map((p, k) => ({ id: productIds[p.handle], newPosition: String(k) }))]]));
    const d = await gql(q, vars, { mutate: true });
    group.forEach((r, i) => check(d[`r${i}`], `reorder ${r.c.handle}`));
    log(`catalogue order set: ${group.map((r) => `${r.c.handle} (${r.want.length})`).join(', ')}`);
  }
}

/* ---------------- pages ---------------- */
async function stepPages() {
  const defs = JSON.parse(fs.readFileSync(path.join(IMPORT, 'pages.json'), 'utf8'));
  const d0 = await gql('{ themes(first: 5, roles: [MAIN]) { nodes { id name } } pages(first: 100) { nodes { id handle title templateSuffix } } }');
  const main = d0.themes.nodes[0];
  if (!main || main.name !== THEME_NAME) throw new Error(`publish the "${THEME_NAME}" theme first (MAIN is ${main && main.name}) so page template suffixes resolve`);
  const jobs = defs.map((p) => {
    const metafields = [
      { namespace: 'global', key: 'title_tag', type: 'single_line_text_field', value: p.seo_title },
      { namespace: 'global', key: 'description_tag', type: 'single_line_text_field', value: p.seo_description }
    ];
    if (p.noindex) metafields.push({ namespace: 'seo', key: 'hidden', type: 'number_integer', value: '1' });
    return { p, ex: d0.pages.nodes.find((x) => x.handle === p.handle), page: { title: p.title, handle: p.handle, body: p.body_html, isPublished: true, templateSuffix: p.template_suffix || '', metafields } };
  });
  const q = `mutation(${jobs.map((j, i) => (j.ex ? `$id${i}: ID!, $pg${i}: PageUpdateInput!` : `$pg${i}: PageCreateInput!`)).join(', ')}) { ${jobs.map((j, i) => (j.ex ? `p${i}: pageUpdate(id: $id${i}, page: $pg${i})` : `p${i}: pageCreate(page: $pg${i})`) + ' { page { id handle templateSuffix } userErrors { field message code } }').join(' ')} }`;
  const d = await gql(q, Object.fromEntries(jobs.flatMap((j, i) => [...(j.ex ? [[`id${i}`, j.ex.id]] : []), [`pg${i}`, j.page]])), { mutate: true });
  state.pages = state.pages || {};
  jobs.forEach((j, i) => {
    state.pages[j.p.handle] = check(d[`p${i}`], `page ${j.p.handle}`).page.id;
    log(`${j.ex ? 'updated' : 'created'} page ${j.p.handle} (template ${j.p.template_suffix ? `page.${j.p.template_suffix}` : 'page'})`);
  });
  save();
}

/* ---------------- menus ---------------- */
async function stepMenus() {
  const nav = JSON.parse(fs.readFileSync(path.join(IMPORT, 'navigation.json'), 'utf8'));
  const urls = Object.values(nav).flat().map((l) => l.url);
  const colHandles = [...new Set(urls.map((u) => (u.match(/^\/collections\/([^/]+)$/) || [])[1]).filter(Boolean))];
  const d0 = await gql(`{ menus(first: 20) { nodes { id handle title } } pages(first: 100) { nodes { id handle } } ${colHandles.map((h, i) => `c${i}: collectionByHandle(handle: ${JSON.stringify(h)}) { id }`).join(' ')} }`);
  const resolve = (url) => {
    let m = url.match(/^\/collections\/([^/]+)$/);
    if (m) { const c = d0[`c${colHandles.indexOf(m[1])}`]; if (!c) throw new Error(`no collection ${m[1]}`); return { type: 'COLLECTION', resourceId: c.id }; }
    m = url.match(/^\/pages\/([^/]+)$/);
    if (m) { const p = d0.pages.nodes.find((x) => x.handle === m[1]); if (!p) throw new Error(`no page ${m[1]}`); return { type: 'PAGE', resourceId: p.id }; }
    if (url === '/search') return { type: 'SEARCH', url: '/search' };
    if (url === '/collections') return { type: 'COLLECTIONS', url: '/collections' };
    if (url === '/') return { type: 'FRONTPAGE', url: '/' };
    return { type: 'HTTP', url };
  };
  const jobs = Object.entries(nav).map(([handle, links]) => ({ handle, menu: d0.menus.nodes.find((x) => x.handle === handle), items: links.map((l) => ({ title: l.title, ...resolve(l.url) })) }));
  const q = `mutation(${jobs.map((j, i) => (j.menu ? `$id${i}: ID!, $t${i}: String!, $h${i}: String!, $it${i}: [MenuItemUpdateInput!]!` : `$t${i}: String!, $h${i}: String!, $it${i}: [MenuItemCreateInput!]!`)).join(', ')}) { ${jobs.map((j, i) => (j.menu ? `m${i}: menuUpdate(id: $id${i}, title: $t${i}, handle: $h${i}, items: $it${i})` : `m${i}: menuCreate(title: $t${i}, handle: $h${i}, items: $it${i})`) + ' { menu { id handle } userErrors { field message code } }').join(' ')} }`;
  const d = await gql(q, Object.fromEntries(jobs.flatMap((j, i) => [...(j.menu ? [[`id${i}`, j.menu.id]] : []), [`t${i}`, j.menu ? j.menu.title : j.handle], [`h${i}`, j.handle], [`it${i}`, j.items]])), { mutate: true });
  jobs.forEach((j, i) => { check(d[`m${i}`], `menu ${j.handle}`); log(`menu ${j.handle}: ${j.items.length} items`); });
}

/* ---------------- redirects ---------------- */
async function stepRedirects() {
  const wanted = [{ path: '/llms.txt', target: '/pages/llms' }];
  for (const w of wanted) {
    const ex = (await gql('query($q: String!) { urlRedirects(first: 5, query: $q) { nodes { id path target } } }', { q: `path:${w.path}` })).urlRedirects.nodes.find((r) => r.path === w.path);
    if (ex && ex.target === w.target) { log(`redirect ${w.path} → ${w.target} exists`); continue; }
    if (ex) {
      check((await gql('mutation($id: ID!, $r: UrlRedirectInput!) { urlRedirectUpdate(id: $id, urlRedirect: $r) { userErrors { field message } } }', { id: ex.id, r: w }, { mutate: true })).urlRedirectUpdate, 'urlRedirectUpdate');
    } else {
      check((await gql('mutation($r: UrlRedirectInput!) { urlRedirectCreate(urlRedirect: $r) { urlRedirect { id } userErrors { field message } } }', { r: w }, { mutate: true })).urlRedirectCreate, 'urlRedirectCreate');
    }
    log(`redirect ${w.path} → ${w.target} set`);
  }
}

/* ---------------- verify ---------------- */
async function stepVerify() {
  const products = loadProducts();
  const { online, others } = await basics();
  const pos = others[0];
  const nodes = await paginate(`query($after: String, $online: ID!, $pos: ID!) { products(first: 25, after: $after) { nodes { handle title status productType tags vendor totalInventory tracksInventory
      onOnline: publishedOnPublication(publicationId: $online) onPos: publishedOnPublication(publicationId: $pos)
      media(first: 3) { nodes { alt mediaContentType status } } metafield(namespace: "custom", key: "catalogue_page") { value }
      seo { title description } category { id }
      variants(first: 10) { nodes { sku price compareAtPrice inventoryPolicy availableForSale inventoryQuantity taxable selectedOptions { name value } inventoryItem { tracked } } } } pageInfo { hasNextPage endCursor } } }`,
  { online: online.id, pos: pos ? pos.id : online.id }, (d) => d.products);
  const byHandle = Object.fromEntries(nodes.map((n) => [n.handle, n]));
  const problems = [];
  let variants = 0; let images = 0; let purchasable = 0;
  for (const p of products) {
    const n = byHandle[p.handle];
    if (!n) { problems.push(`missing product ${p.handle}`); continue; }
    if (n.title !== p.title) problems.push(`${p.handle}: title`);
    if (n.status !== 'ACTIVE') problems.push(`${p.handle}: status ${n.status}`);
    if (!n.onOnline) problems.push(`${p.handle}: not on Online Store`);
    if (pos && n.onPos) problems.push(`${p.handle}: published on ${pos.name}`);
    if (JSON.stringify([...n.tags].sort()) !== JSON.stringify([...p.tags].sort())) problems.push(`${p.handle}: tags ${n.tags}`);
    if (n.productType !== p.productType) problems.push(`${p.handle}: type`);
    if (n.seo.title !== p.seo.title || n.seo.description !== p.seo.description) problems.push(`${p.handle}: seo`);
    if (n.category && n.category.id !== CATEGORY) problems.push(`${p.handle}: category`);
    if (p.catalogue_page && (!n.metafield || +n.metafield.value !== p.catalogue_page)) problems.push(`${p.handle}: catalogue_page`);
    const img = n.media.nodes.filter((m) => m.mediaContentType === 'IMAGE');
    images += img.length;
    if (p.image && (img.length !== 1 || img[0].alt !== p.image.alt)) problems.push(`${p.handle}: image count ${img.length} / alt`);
    if (n.variants.nodes.length !== p.variants.length) problems.push(`${p.handle}: variants ${n.variants.nodes.length}/${p.variants.length}`);
    variants += n.variants.nodes.length;
    p.variants.forEach((v) => {
      const nv = n.variants.nodes.find((x) => p.optionNames.every((name, i) => (x.selectedOptions.find((o) => o.name === name) || {}).value === v.values[i]));
      if (!nv) { problems.push(`${p.handle}: missing variant ${v.values.join('/')}`); return; }
      if ((nv.sku || '') !== v.sku) problems.push(`${p.handle} ${v.values.join('/')}: sku "${nv.sku}" ≠ "${v.sku}"`);
      if (+nv.price !== 0 || nv.inventoryPolicy !== 'DENY' || !nv.inventoryItem.tracked || nv.inventoryQuantity !== 0) problems.push(`${p.handle} ${v.values.join('/')}: price ${nv.price} policy ${nv.inventoryPolicy} tracked ${nv.inventoryItem.tracked} qty ${nv.inventoryQuantity}`);
      if (nv.availableForSale) purchasable++;
    });
  }
  const extra = nodes.filter((n) => !products.some((p) => p.handle === n.handle)).map((n) => n.handle);
  const counts = (await gql('{ productsCount { count } productVariantsCount { count } collectionsCount { count } pagesCount { count } menus(first: 20) { nodes { handle items { title type url } } } urlRedirects(first: 10, query: "path:/llms.txt") { nodes { path target } } themes(first: 20) { nodes { id name role } } }'));
  const collections = await paginate(`query($after: String, $online: ID!) { collections(first: 50, after: $after) { nodes { handle title sortOrder productsCount { count } onOnline: publishedOnPublication(publicationId: $online) ruleSet { appliedDisjunctively rules { column relation condition } } seo { title description } } pageInfo { hasNextPage endCursor } } }`, { online: online.id }, (d) => d.collections);
  const cdefs = JSON.parse(fs.readFileSync(path.join(IMPORT, 'collections.json'), 'utf8'));
  for (const c of cdefs) {
    const n = collections.find((x) => x.handle === c.handle);
    if (!n) { problems.push(`missing collection ${c.handle}`); continue; }
    if (!n.ruleSet) problems.push(`${c.handle}: not smart`);
    if (!n.onOnline) problems.push(`${c.handle}: not on Online Store`);
    if (n.productsCount.count !== c.products_count) problems.push(`${c.handle}: ${n.productsCount.count} products, expected ${c.products_count}`);
    if (n.seo.title !== c.seo_title) problems.push(`${c.handle}: seo title`);
  }
  const pages = await paginate('query($after: String) { pages(first: 50, after: $after) { nodes { handle title templateSuffix isPublished } pageInfo { hasNextPage endCursor } } }', {}, (d) => d.pages);
  const pdefs = JSON.parse(fs.readFileSync(path.join(IMPORT, 'pages.json'), 'utf8'));
  for (const p of pdefs) {
    const n = pages.find((x) => x.handle === p.handle);
    if (!n) problems.push(`missing page ${p.handle}`);
    else if ((n.templateSuffix || '') !== (p.template_suffix || '') || !n.isPublished) problems.push(`page ${p.handle}: template ${n.templateSuffix} published ${n.isPublished}`);
  }
  const nav = JSON.parse(fs.readFileSync(path.join(IMPORT, 'navigation.json'), 'utf8'));
  for (const [h, links] of Object.entries(nav)) {
    const m = counts.menus.nodes.find((x) => x.handle === h);
    if (!m || m.items.length !== links.length || m.items.some((it, i) => it.title !== links[i].title || !it.url.endsWith(links[i].url))) problems.push(`menu ${h} differs`);
  }
  if (!counts.urlRedirects.nodes.some((r) => r.path === '/llms.txt' && r.target === '/pages/llms')) problems.push('redirect /llms.txt missing');
  const summary = {
    store: STORE,
    themes: counts.themes.nodes.map((t) => `${t.name} ${t.role} ${t.id}`),
    products: counts.productsCount.count, variants: counts.productVariantsCount.count, csvVariants: products.reduce((n, p) => n + p.variants.length, 0),
    productImages: images, purchasableVariants: purchasable, extraProducts: extra,
    collections: `${cdefs.filter((c) => collections.some((x) => x.handle === c.handle)).length} of ${cdefs.length} (store total ${counts.collectionsCount.count})`,
    pages: pages.map((p) => `${p.handle}${p.templateSuffix ? ` [page.${p.templateSuffix}]` : ''}`),
    menus: counts.menus.nodes.map((m) => `${m.handle}: ${m.items.length} items`),
    redirects: counts.urlRedirects.nodes.map((r) => `${r.path} → ${r.target}`),
    problems
  };
  state.verify = { at: new Date().toISOString(), ...summary }; save();
  console.log(JSON.stringify(summary, null, 2));
  if (problems.length) process.exitCode = 1;
}

const steps = { theme: stepTheme, definitions: stepDefinitions, products: stepProducts, collections: stepCollections, pages: stepPages, menus: stepMenus, redirects: stepRedirects, verify: stepVerify };
(async () => {
  const step = process.argv[2];
  if (!steps[step]) { console.error(`usage: node tools/shopify/sync.js <${Object.keys(steps).join('|')}>`); process.exit(2); }
  log(`${step} → ${STORE}`);
  await steps[step]();
  log('done');
  process.exit(process.exitCode || 0);
})().catch((e) => { console.error(e.message || e); process.exit(1); });
