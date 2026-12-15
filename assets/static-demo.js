/*
  Static-demo adapter for the GitHub Pages preview of the Elrapha Orthomed Supplies theme.
  Not part of the Shopify theme: tools/static/export.js injects it before theme.js on every exported page.
  It replaces server-only Shopify features with client-side equivalents built from assets/static-data.json
  (rendered by the same theme code): predictive search, the search results page, collection filters,
  sorting and pagination, ?variant= links, and contact/quote forms (composed as an email in the visitor's
  own email app – nothing is sent to any server or third-party service). Cart and checkout are disabled.
*/
(() => {
  'use strict';
  const S = window.ElraphaStatic || {};
  const E = window.Elrapha || { routes: {}, strings: {}, contact: {} };
  const BASE = S.base || '';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const handleize = (s) => String(s ?? '').toLowerCase().replace(/['"]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  const SHOP = E.shop || 'Elrapha Orthomed Supplies';
  const nativeFetch = window.fetch.bind(window);
  document.documentElement.classList.add('is-static-demo');

  /* ---------------- Index ---------------- */
  let dataP = null;
  const loadData = () => dataP || (dataP = nativeFetch(S.data, { credentials: 'same-origin' })
    .then((r) => { if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.json(); })
    .then((d) => { d.byHandle = Object.fromEntries(d.products.map((p) => [p.handle, p])); return d; })
    .catch((e) => { dataP = null; throw e; }));
  const t = (d, key, vars = {}) => {
    let v = key.split('.').reduce((o, k) => (o ? o[k] : undefined), d.locale);
    if (v && typeof v === 'object') v = vars.count === 1 ? v.one : v.other;
    return String(v ?? key).replace(/\{\{\s*(\w+)\s*\}\}/g, (m, k) => String(vars[k] ?? ''));
  };

  // Same matching and ranking as the preview server's search (title +5, catalogue number +8 per term).
  const searchProducts = (d, q) => {
    const terms = String(q || '').toLowerCase().split(/\s+/).filter(Boolean);
    if (!terms.length) return [];
    if (!d.hay) d.hay = d.products.map((p) => {
      const h = [p.title, p.type, p.tags.join(' '), p.variants.map((v) => `${v.sku} ${v.title}`).join(' '), p.text].join(' ').toLowerCase();
      return { p, h, tokens: h.split(/[^a-z0-9.]+/), title: p.title.toLowerCase(), skus: p.variants.map((v) => String(v.sku || '').toLowerCase()) };
    });
    return d.hay.map((x) => {
      if (!terms.every((w) => x.h.includes(w) || x.tokens.some((k) => k.startsWith(w)))) return null;
      let s = 0; terms.forEach((w) => { if (x.title.includes(w)) s += 5; if (x.skus.some((k) => k.includes(w))) s += 8; });
      return { p: x.p, s };
    }).filter(Boolean).sort((a, b) => b.s - a.s).map((x) => x.p);
  };

  const FILTERS = [
    { label: 'Product type', param: 'filter.p.product_type', get: (p) => [p.type] },
    { label: 'Anatomy', param: 'filter.p.tag', get: (p) => p.tags.filter((x) => x.startsWith('bone-')) },
    { label: 'Material', param: 'filter.v.option.material', get: (p) => p.options.filter((o) => o.name === 'Material').flatMap((o) => o.values) },
    { label: 'Side', param: 'filter.v.option.side', get: (p) => p.options.filter((o) => o.name === 'Side').flatMap((o) => o.values) },
    { label: 'Availability', param: 'filter.v.availability', get: (p) => [p.available ? '1' : '0'], labels: { 1: 'In stock', 0: 'Out of stock' } }
  ];
  // Mirrors Shopify Search & Discovery list filters as emulated by the preview server.
  const applyFilters = (list, params, baseUrl) => {
    const active = (k) => params.getAll(k);
    let result = list;
    FILTERS.forEach((f) => { const a = active(f.param); if (a.length) result = result.filter((p) => f.get(p).some((v) => a.includes(v))); });
    const filters = FILTERS.map((f) => {
      const others = list.filter((p) => FILTERS.every((o) => o === f || !active(o.param).length || o.get(p).some((v) => active(o.param).includes(v))));
      const counts = {};
      others.forEach((p) => f.get(p).forEach((v) => { counts[v] = (counts[v] || 0) + 1; }));
      list.forEach((p) => f.get(p).forEach((v) => { if (!(v in counts)) counts[v] = 0; }));
      const values = Object.keys(counts).sort().map((v) => {
        const on = active(f.param).includes(v);
        const u = new URLSearchParams(params); u.delete(f.param); active(f.param).filter((x) => x !== v).forEach((x) => u.append(f.param, x));
        return { label: f.labels ? f.labels[v] : v, value: v, param: f.param, count: counts[v], active: on, urlToRemove: `${baseUrl}?${u}` };
      });
      return { label: f.label, param: f.param, values, activeValues: values.filter((v) => v.active) };
    }).filter((f) => f.values.length > 1 || f.activeValues.length);
    return { result, filters };
  };
  const sortList = (list, sort) => {
    const l = [...list];
    switch (sort) {
      case 'title-ascending': return l.sort((a, b) => a.title.localeCompare(b.title));
      case 'title-descending': return l.sort((a, b) => b.title.localeCompare(a.title));
      case 'price-ascending': return l.sort((a, b) => a.price - b.price);
      case 'price-descending': return l.sort((a, b) => b.price - a.price);
      default: return l;
    }
  };
  const visibleFilter = (d, f) => d.settings.show_price_filters || f.param !== 'filter.v.availability';
  const valueLabel = (d, f, v) => esc(f.param === 'filter.p.tag' ? (d.tags[v.label] || v.label) : v.label);

  const paginationHtml = (d, page, pages, urlFor) => {
    if (pages <= 1) return '';
    let h = `<nav class="pagination" aria-label="${esc(t(d, 'general.pagination'))}">`;
    if (page > 1) h += `<a href="${esc(urlFor(page - 1))}" rel="prev" aria-label="${esc(t(d, 'general.previous'))}">←</a>`;
    for (let i = 1; i <= pages; i++) h += i === page ? `<span class="current" aria-current="page">${i}</span>` : `<a href="${esc(urlFor(i))}">${i}</a>`;
    if (page < pages) h += `<a href="${esc(urlFor(page + 1))}" rel="next" aria-label="${esc(t(d, 'general.next'))}">→</a>`;
    return `${h}</nav>`;
  };
  const gridHtml = (items) => `<div class="grid grid--products">${items.map((p) => p.card).join('')}</div>`;
  const sortOptions = (d, list, selected) => list
    .filter((o) => d.settings.show_price_filters || !o.value.includes('price'))
    .map((o) => `<option value="${esc(o.value)}"${o.value === selected ? ' selected' : ''}>${esc(o.name)}</option>`).join('');
  const failNotice = (target, err) => {
    target.removeAttribute('aria-busy');
    const p = document.createElement('p');
    p.className = 'notice notice--warn static-fail'; p.setAttribute('role', 'alert');
    p.innerHTML = `Search and filters could not load (${esc(err.message)}). <a href="">Try again</a> or use the <a href="${BASE}/pages/catalogue-index">catalogue index</a>.`;
    target.prepend(p);
  };

  /* ---------------- fetch: predictive search, cart ---------------- */
  window.fetch = async (input, init) => {
    const url = new URL(typeof input === 'string' ? input : input.url, location.href);
    if (url.origin === location.origin && url.pathname === `${BASE}/search/suggest`) {
      const d = await loadData();
      if (init && init.signal && init.signal.aborted) throw new DOMException('Aborted', 'AbortError');
      const q = url.searchParams.get('q') || '';
      const limit = +(url.searchParams.get('resources[limit]') || 6);
      const prods = searchProducts(d, q).slice(0, limit);
      const cols = d.collections.filter((c) => !c.virtual && c.title.toLowerCase().includes(q.toLowerCase())).slice(0, 4);
      let h = '<div data-predictive-content>';
      if (prods.length) h += `<p class="predictive__group-title">${esc(t(d, 'search.products'))}</p>${prods.map((p) => p.predictive).join('')}`;
      if (cols.length) h += `<p class="predictive__group-title">${esc(t(d, 'search.collections'))}</p>${cols.map((c) => c.predictive).join('')}`;
      if (!prods.length && !cols.length) h += `<p class="predictive__empty">${esc(t(d, 'search.no_results', { terms: q }))}</p>`;
      return new Response(`<div id="shopify-section-predictive-search" class="shopify-section">${h}</div></div>`, { status: 200, headers: { 'Content-Type': 'text/html; charset=utf-8' } });
    }
    if (url.origin === location.origin && (url.pathname === `${BASE}/cart` || url.pathname.startsWith(`${BASE}/cart/`) || url.pathname.startsWith(`${BASE}/cart.`))) {
      return new Response(JSON.stringify({ status: 422, message: 'Cart Error', description: 'Ordering is not available on this preview site. Please request a quote.' }), { status: 422, headers: { 'Content-Type': 'application/json' } });
    }
    return nativeFetch(input, init);
  };

  const params = new URLSearchParams(location.search);
  const rel = decodeURI(location.pathname.slice(BASE.length)).replace(/\/index\.html$/, '').replace(/\.html$/, '').replace(/\/+$/, '') || '/';

  /* ---------------- Product: ?variant= ---------------- */
  // Shopify pre-selects the linked variant server-side; here the option radios are checked before theme.js starts.
  const productJson = $('[data-product-json]');
  if (productJson && params.get('variant')) {
    try {
      const v = JSON.parse(productJson.textContent).variants.find((x) => String(x.id) === params.get('variant'));
      const product = $('[data-product]');
      if (v && product) {
        v.options.forEach((val, i) => { const r = $$(`input[data-option-index="${i}"]`, product).find((x) => x.value === val); if (r) r.checked = true; });
        const img = $('.product__stage img', product);
        if (img && v.image) { img.removeAttribute('srcset'); img.src = v.image; }
      }
    } catch (e) { /* leave options unselected */ }
  }

  /* ---------------- Facet form behaviour for client-rendered results ---------------- */
  const bindFacets = (root) => {
    const form = $('[data-facets-form]', root); const sort = $('[data-sort]', root); const toggle = $('[data-facets-toggle]', root);
    const submit = () => {
      const p = new URLSearchParams(new FormData(form));
      if (sort && sort.value) p.set('sort_by', sort.value);
      for (const [k, v] of Array.from(p.entries())) if (v === '') p.delete(k);
      window.location.href = `${form.getAttribute('action')}?${p}`;
    };
    if (form) form.addEventListener('change', (e) => { if (e.target.matches('[data-facet-input]')) submit(); });
    if (sort && form) sort.addEventListener('change', submit);
    if (toggle && form) toggle.addEventListener('click', () => {
      const collapsed = form.dataset.collapsed === 'true';
      form.dataset.collapsed = collapsed ? 'false' : 'true'; toggle.setAttribute('aria-expanded', collapsed ? 'true' : 'false');
    });
  };

  /* ---------------- Search page ---------------- */
  const q = (params.get('q') || '').trim();
  if (rel === '/search' && q) {
    const h1 = $('.page-hero h1'); if (h1) h1.textContent = `Results for “${q}”`;
    const input = $('#SearchPageInput'); if (input) input.value = q;
    const anatomy = $('.anatomy');
    const browse = anatomy ? anatomy.closest('.section') : null;
    const holder = document.createElement('div');
    holder.className = 'page-width layout-facets'; holder.setAttribute('data-results-root', ''); holder.setAttribute('aria-busy', 'true');
    holder.innerHTML = '<p class="static-loading" role="status">Searching…</p>';
    if (browse) browse.replaceWith(holder); else ($('main') || document.body).appendChild(holder);
    loadData().then((d) => {
      const types = params.getAll('type').flatMap((x) => x.split(',')).filter(Boolean);
      const { result, filters } = applyFilters(searchProducts(d, q), params, `${BASE}/search`);
      const sortBy = params.get('sort_by') || 'relevance';
      const sorted = sortList(result, params.get('sort_by'));
      const per = d.perPage.search; const pages = Math.max(1, Math.ceil(sorted.length / per));
      const page = Math.max(1, +params.get('page') || 1);
      const hidden = `<input type="hidden" name="q" value="${esc(q)}">${(types.length ? types : ['article', 'page', 'product']).map((x) => `<input type="hidden" name="type" value="${esc(x)}">`).join('')}<input type="hidden" name="options[prefix]" value="last"><input type="hidden" name="options[unavailable_products]" value="show">`;
      const facets = filters.map((f, i) => (visibleFilter(d, f) ? `<details${i < 3 || f.activeValues.length ? ' open' : ''}><summary>${esc(f.label)}${f.activeValues.length ? ` (${f.activeValues.length})` : ''}</summary><div class="facets__body">${f.values.map((v) => `<label><input type="checkbox" name="${esc(v.param)}" value="${esc(v.value)}"${v.active ? ' checked' : ''}${v.count === 0 && !v.active ? ' disabled' : ''} data-facet-input><span>${valueLabel(d, f, v)}</span><span class="count">${v.count}</span></label>`).join('')}</div></details>` : '')).join('');
      const urlFor = (n) => { const u = new URLSearchParams(params); u.set('page', n); return `${BASE}/search?${u}`; };
      const body = sorted.length
        ? gridHtml(sorted.slice((page - 1) * per, page * per))
        : `<div class="empty-state"><h2>${esc(t(d, 'search.no_results', { terms: q }))}</h2><p>${esc(t(d, 'search.no_results_help'))}</p><p><a class="btn btn--grad" href="${esc(d.settings.quote_page_url)}">${esc(t(d, 'quote.request'))}</a></p></div>`;
      holder.innerHTML = `<aside aria-label="${esc(t(d, 'collections.filters'))}"><form class="facets" id="FacetsForm" data-collapsed="true" data-facets-form action="${BASE}/search" method="get">${hidden}${facets}</form></aside>
        <div data-results><div class="toolbar"><button type="button" class="btn btn--sm btn--ghost facets-toggle" aria-controls="FacetsForm" aria-expanded="false" data-facets-toggle>${d.icons.filter}${esc(t(d, 'collections.filters'))}</button><p class="toolbar__count" role="status">${esc(t(d, 'search.count', { count: sorted.length }))}</p><div><label class="visually-hidden" for="SortBy">${esc(t(d, 'collections.sort_by'))}</label><select id="SortBy" class="select" name="sort_by" form="FacetsForm" data-sort>${sortOptions(d, d.sorts.search, sortBy)}</select></div></div>${body}${paginationHtml(d, page, pages, urlFor)}</div>`;
      holder.removeAttribute('aria-busy');
      bindFacets(holder);
      document.title = document.title.replace(/^\s*Search/, `Search: ${result.length} results found for “${q}”`);
    }).catch((err) => failNotice(holder, err));
  }

  /* ---------------- Collections: filters, sort and pagination ---------------- */
  // Unfiltered pages (including /page/N) are pre-rendered; with filter or sort parameters the results are
  // recomputed here and patched into the server-rendered markup, so theme.js keeps its own event bindings.
  const cm = rel.match(/^\/collections\/([^/]+)(?:\/([^/]+))?(?:\/page\/(\d+))?$/);
  const hasQuery = [...params.keys()].some((k) => k.startsWith('filter.') || k === 'sort_by' || k === 'page');
  const root = $('[data-results-root]');
  if (cm && hasQuery && root) {
    root.setAttribute('aria-busy', 'true');
    loadData().then((d) => {
      const col = d.collections.find((c) => c.handle === cm[1]); if (!col) throw new Error('unknown collection');
      const tags = cm[2] ? cm[2].split('+') : null;
      let list = col.products.map((h) => d.byHandle[h]).filter(Boolean);
      if (tags) list = list.filter((p) => tags.every((x) => p.tags.map(handleize).includes(handleize(x))));
      const pathBase = `${BASE}/collections/${cm[1]}${cm[2] ? `/${cm[2]}` : ''}`;
      const { result, filters } = applyFilters(list, params, pathBase);
      const sortBy = params.get('sort_by') || col.default_sort_by;
      const sorted = sortList(result, params.get('sort_by') || col.default_sort_by);
      const per = d.perPage.collection; const pages = Math.max(1, Math.ceil(sorted.length / per));
      const page = Math.max(1, +params.get('page') || +cm[3] || 1);
      const urlFor = (n) => {
        const u = new URLSearchParams(params); u.delete('page');
        if (![...u.keys()].length) return `${pathBase}${n > 1 ? `/page/${n}` : ''}`;
        u.set('page', n); return `${pathBase}?${u}`;
      };

      const eyebrow = $('.collection-hero .eyebrow'); if (eyebrow) eyebrow.textContent = `${t(d, 'collections.range')} · ${t(d, 'collections.products_count', { count: result.length })}`;
      const form = $('[data-facets-form]', root);
      if (form) filters.forEach((f) => {
        let details = null;
        f.values.forEach((v) => {
          const inp = $$('input[data-facet-input]', form).find((x) => x.name === v.param && x.value === v.value); if (!inp) return;
          inp.checked = v.active; inp.disabled = v.count === 0 && !v.active;
          const c = inp.parentElement.querySelector('.count'); if (c) c.textContent = v.count;
          details = inp.closest('details');
        });
        if (details) {
          if (f.activeValues.length) details.open = true;
          const s = $('summary', details); if (s) s.textContent = `${f.label}${f.activeValues.length ? ` (${f.activeValues.length})` : ''}`;
        }
      });
      const results = $('[data-results]', root);
      const toolbar = $('.toolbar', results);
      const count = $('.toolbar__count', results); if (count) count.textContent = t(d, 'collections.showing', { count: result.length });
      const sel = $('[data-sort]', results); if (sel) sel.value = sortBy;
      $$('.active-filters, .grid--products, .empty-state, .pagination', results).forEach((x) => x.remove());
      const chips = filters.flatMap((f) => f.activeValues.map((v) => `<a class="chip" href="${esc(v.urlToRemove)}">${valueLabel(d, f, v)} ✕</a>`));
      let html = chips.length ? `<div class="active-filters">${chips.join('')}<a class="chip" href="${esc(`${BASE}/collections/${cm[1]}?sort_by=${encodeURIComponent(sortBy)}`)}">${esc(t(d, 'collections.clear_all'))}</a></div>` : '';
      html += sorted.length ? gridHtml(sorted.slice((page - 1) * per, page * per)) : `<div class="empty-state"><h2>${esc(t(d, 'collections.empty'))}</h2><p><a href="${esc(`${BASE}/collections/${cm[1]}`)}">${esc(t(d, 'collections.clear_all'))}</a></p></div>`;
      html += paginationHtml(d, page, pages, urlFor);
      if (toolbar) toolbar.insertAdjacentHTML('afterend', html); else results.insertAdjacentHTML('afterbegin', html);
      root.removeAttribute('aria-busy');
    }).catch((err) => failNotice(root, err));
  }

  /* ---------------- Forms: compose an email instead of posting ---------------- */
  const LABELS = { name: 'Name', email: 'Email', phone: 'Phone', body: 'Message' };
  const SKIP = ['form_type', 'utf8', 'contact[tags]', 'contact[Quote list]', 'return_to'];
  const formText = (form) => {
    const lines = [];
    for (const [k, v] of new FormData(form).entries()) {
      if (SKIP.includes(k) || typeof v !== 'string' || !v.trim()) continue;
      const m = k.match(/^contact\[(.+)\]$/); if (!m) continue;
      lines.push(`${LABELS[m[1]] || m[1]}: ${v.trim()}`);
    }
    return lines.join('\n');
  };
  const mailNote = (form, href, subject, body) => {
    let note = $('[data-static-mail-note]', form);
    if (!note) {
      note = document.createElement('div');
      note.className = 'form-status static-mail-note'; note.setAttribute('data-static-mail-note', ''); note.setAttribute('role', 'status'); note.tabIndex = -1;
      form.prepend(note);
    }
    const isQuote = form.hasAttribute('data-quote-form');
    const long = href.length > 1800;
    note.innerHTML = `<p><strong>Your email app should now open</strong> with this ${isQuote ? 'quote request' : 'message'} addressed to <a href="mailto:${esc(E.contact.email)}">${esc(E.contact.email)}</a>. Check it and press Send there – this preview site cannot send forms itself and nothing has been sent yet.</p>
      ${long ? '<p>This request is long. If your email app cuts it short, copy the text below into a new email or attach the CSV download.</p>' : ''}
      <p class="static-mail-note__actions"><a class="btn btn--sm" href="${esc(href)}" data-static-mailto>Open email again</a> <button type="button" class="btn btn--sm btn--ghost" data-static-copy>Copy request text</button>${isQuote && $('[data-quote-csv]') ? ' <button type="button" class="btn btn--sm btn--ghost" data-static-csv>Download CSV</button>' : ''}</p>`;
    $('[data-static-copy]', note).addEventListener('click', async (e) => {
      const b = e.currentTarget;
      try { await navigator.clipboard.writeText(`To: ${E.contact.email}\nSubject: ${subject}\n\n${body}`); b.textContent = 'Copied'; } catch (err) { b.textContent = 'Copy blocked – select the text in your email app'; }
    });
    const csv = $('[data-static-csv]', note); if (csv) csv.addEventListener('click', () => $('[data-quote-csv]').click());
    note.focus();
  };
  document.addEventListener('submit', (e) => {
    const form = e.target; if (!(form instanceof HTMLFormElement)) return;
    const action = new URL(form.getAttribute('action') || location.href, location.href).pathname;
    if (action === `${BASE}/contact`) {
      if (e.defaultPrevented) return;
      e.preventDefault();
      try { sessionStorage.removeItem('elrapha-quote-sent'); } catch (err) { /* ignore */ }
      const isQuote = form.hasAttribute('data-quote-form');
      const list = (($('[data-quote-field]', form) || {}).value || '').trim();
      const lines = list ? list.split('\n').length : 0;
      const subject = isQuote ? `Quotation request${lines ? ` – ${lines} item${lines > 1 ? 's' : ''}` : ''}` : 'Enquiry from website';
      const body = isQuote
        ? `Hello ${SHOP} team,\n\nPlease quote for the following:\n\n${list || '(see message)'}\n\n${formText(form)}`
        : `Hello ${SHOP} team,\n\n${formText(form)}`;
      const href = `mailto:${E.contact.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
      mailNote(form, href, subject, body);
      window.location.href = href;
    } else if (action === `${BASE}/cart` || action.startsWith(`${BASE}/cart/`)) {
      if (!e.defaultPrevented) e.preventDefault();
    }
  });

  /* ---------------- Labels that would otherwise promise a server send ---------------- */
  const relabel = (el, text) => { if (!el) return; const n = Array.from(el.childNodes).reverse().find((x) => x.nodeType === 3 && x.textContent.trim()); if (n) n.textContent = text; };
  relabel($('[data-quote-submit]'), 'Email quote request');
  relabel($('#ContactForm button[type="submit"]'), 'Email this message');
})();
