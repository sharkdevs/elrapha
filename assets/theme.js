/* Elrapha Orthomed storefront – progressive enhancement. No dependencies. */
(() => {
  'use strict';
  const E = window.Elrapha || { routes: {}, strings: {}, contact: {} };
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const KEY = 'elrapha-quote-v1';

  /* ---------------- Quote store ---------------- */
  // Writes are verified by reading back; when storage is blocked or full nothing is reported as saved.
  const storageOK = (() => {
    try { const k = '__elrapha_test'; localStorage.setItem(k, '1'); const ok = localStorage.getItem(k) === '1'; localStorage.removeItem(k); return ok; } catch (e) { return false; }
  })();
  const Quote = {
    available: storageOK,
    read() {
      try { const v = JSON.parse(localStorage.getItem(KEY) || '[]'); return Array.isArray(v) ? v : []; } catch (e) { return []; }
    },
    write(items) {
      let ok = false;
      try { const s = JSON.stringify(items); localStorage.setItem(KEY, s); ok = localStorage.getItem(KEY) === s; } catch (e) { ok = false; }
      if (!ok) return false;
      Quote.sync();
      document.dispatchEvent(new CustomEvent('quote:change', { detail: items }));
      return true;
    },
    key(i) { return [i.variantId, (i.size || '').trim().toLowerCase(), (i.notes || '').trim().toLowerCase()].join('|'); },
    add(item) {
      const items = Quote.read();
      item.qty = Math.max(1, parseInt(item.qty, 10) || 1);
      const k = Quote.key(item);
      const found = items.find((x) => Quote.key(x) === k);
      if (found) found.qty = (parseInt(found.qty, 10) || 0) + item.qty; else items.push(item);
      return Quote.write(items);
    },
    update(index, patch) { const items = Quote.read(); if (!items[index]) return false; Object.assign(items[index], patch); return Quote.write(items); },
    remove(index) { const items = Quote.read(); items.splice(index, 1); return Quote.write(items); },
    clear() { return Quote.write([]); },
    count() { return Quote.read().reduce((n, i) => n + (parseInt(i.qty, 10) || 0), 0); },
    sync() {
      const lines = Quote.read().length;
      $$('[data-quote-count]').forEach((el) => { el.textContent = lines; el.dataset.count = lines; });
      renderDrawer();
    }
  };
  window.ElraphaQuote = Quote;
  // An item needs a choice when its product lists several variants and none has been picked.
  const needsOption = (i) => Array.isArray(i.variants) && i.variants.length > 1 && !i.variantId;

  const toast = (msg, link, isError) => {
    $$('.toast').forEach((t) => t.remove());
    const t = document.createElement('div');
    t.className = `toast${isError ? ' toast--error' : ''}`; t.setAttribute('role', isError ? 'alert' : 'status');
    t.innerHTML = `<span>${esc(msg)}</span>${link ? `<a href="${esc(link.href)}">${esc(link.label)}</a>` : ''}`;
    document.body.appendChild(t);
    setTimeout(() => t.remove(), isError ? 12000 : 4200);
  };
  const itemText = (i) => [i.title, i.variantTitle && i.variantTitle !== 'Default Title' ? `Option: ${i.variantTitle}` : '', i.sku ? `Cat. No.: ${i.sku}` : '', i.size ? `Size: ${i.size}` : '', `Qty: ${i.qty || 1}`, i.notes ? `Notes: ${i.notes}` : ''].filter(Boolean).join(' | ');
  // Actionable fallback when the browser refuses to store the list: email the item or go to the contact page.
  const storageFallback = (item) => {
    if (E.contact && E.contact.email) {
      const body = `Hello ${E.shop || ''} team,\n\nPlease quote for:\n${itemText(item || {})}\n${item && item.url ? location.origin + item.url : ''}`;
      return { href: `mailto:${E.contact.email}?subject=${encodeURIComponent(`Quotation request – ${(item && item.title) || ''}`)}&body=${encodeURIComponent(body)}`, label: E.strings.storageEmail };
    }
    return { href: E.contactUrl || '/pages/contact', label: E.strings.storageContact };
  };
  const reportAdd = (ok, item) => {
    if (ok) toast(E.strings.added, { href: E.routes.quote, label: E.strings.view });
    else toast(E.strings.storageFailed, storageFallback(item), true);
    return ok;
  };

  /* ---------------- Drawers ---------------- */
  let lastFocus = null;
  const openDrawer = (id) => {
    const d = document.getElementById(id); if (!d) return;
    lastFocus = document.activeElement;
    d.hidden = false; document.body.style.overflow = 'hidden';
    $$(`[aria-controls="${id}"]`).forEach((b) => b.setAttribute('aria-expanded', 'true'));
    const f = d.querySelector('a[href], button, input, select, textarea'); if (f) f.focus();
  };
  const closeDrawer = (d) => {
    d.hidden = true; document.body.style.overflow = '';
    $$(`[aria-controls="${d.id}"]`).forEach((b) => b.setAttribute('aria-expanded', 'false'));
    if (lastFocus) lastFocus.focus();
  };
  document.addEventListener('click', (e) => {
    const opener = e.target.closest('[data-drawer-open]');
    if (opener) {
      if (opener.dataset.drawerOpen === 'QuoteDrawer' && !Quote.read().length) return; // empty list → follow link to quote page
      e.preventDefault(); openDrawer(opener.dataset.drawerOpen); return;
    }
    const closer = e.target.closest('[data-drawer-close]');
    if (closer) { const d = closer.closest('[data-drawer]'); if (d) closeDrawer(d); }
  });
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    $$('[data-drawer]').forEach((d) => { if (!d.hidden) closeDrawer(d); });
    $$('[data-mega]').forEach((m) => hideMega(m));
  });
  // Trap focus inside an open drawer
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Tab') return;
    const d = $$('[data-drawer]').find((x) => !x.hidden); if (!d) return;
    const f = $$('a[href], button:not([disabled]), input, select, textarea', d).filter((x) => x.offsetParent !== null);
    if (!f.length) return;
    if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); }
    else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
  });

  function renderDrawer() {
    const box = $('[data-quote-drawer-items]'); if (!box) return;
    const items = Quote.read();
    if (!items.length) { box.innerHTML = `<p class="predictive__empty">${esc(E.strings.empty)}</p>`; return; }
    box.innerHTML = items.map((i, idx) => `
      <div class="quote-item">
        <span class="tile">${i.image ? `<img src="${esc(i.image)}" alt="" loading="lazy" width="72" height="72">` : ''}</span>
        <div>
          <h3><a href="${esc(i.url)}">${esc(i.title)}</a></h3>
          ${i.variantTitle && i.variantTitle !== 'Default Title' ? `<small>${esc(i.variantTitle)}</small>` : ''}
          ${needsOption(i) ? `<small class="needs-option">${esc(E.strings.lineNeedsOption)}</small>` : ''}
          ${i.sku ? `<small><code>${esc(i.sku)}</code></small>` : ''}
          ${i.size ? `<small>${esc(i.size)}</small>` : ''}
          <button type="button" class="remove" data-q-remove="${idx}">Remove</button>
        </div>
        <div class="qty"><button type="button" data-q-step="-1" data-q-idx="${idx}" aria-label="Decrease">−</button><input type="number" min="1" value="${esc(i.qty)}" data-q-qty="${idx}" aria-label="Quantity for ${esc(i.title)}"><button type="button" data-q-step="1" data-q-idx="${idx}" aria-label="Increase">+</button></div>
      </div>`).join('');
  }
  const editFailed = () => toast(E.strings.storageFailed, storageFallback(null), true);
  document.addEventListener('click', (e) => {
    const rm = e.target.closest('[data-q-remove]'); if (rm) { if (!Quote.remove(+rm.dataset.qRemove)) editFailed(); return; }
    const st = e.target.closest('[data-q-step]');
    if (st) { const idx = +st.dataset.qIdx; const it = Quote.read()[idx]; if (it && !Quote.update(idx, { qty: Math.max(1, (parseInt(it.qty, 10) || 1) + (+st.dataset.qStep)) })) editFailed(); }
  });
  document.addEventListener('change', (e) => {
    let ok = true;
    const q = e.target.closest('[data-q-qty]'); if (q) ok = Quote.update(+q.dataset.qQty, { qty: Math.max(1, parseInt(q.value, 10) || 1) });
    const s = e.target.closest('[data-q-size]'); if (s) ok = Quote.update(+s.dataset.qSize, { size: s.value });
    const n = e.target.closest('[data-q-notes]'); if (n) ok = Quote.update(+n.dataset.qNotes, { notes: n.value });
    const v = e.target.closest('[data-q-variant]');
    if (v) {
      const idx = +v.dataset.qVariant; const it = Quote.read()[idx]; const opt = v.selectedOptions[0];
      if (it && opt && opt.value) ok = Quote.update(idx, { variantId: +opt.value, variantTitle: opt.dataset.title, sku: opt.dataset.sku, buy: opt.dataset.buy === 'true' });
    }
    if (!ok) editFailed();
  });

  /* ---------------- Add to quote from cards and the catalogue index ---------------- */
  const parsePayload = (el) => { try { return JSON.parse(el.getAttribute('data-quote-product')); } catch (e) { return null; } };
  let catalogue = null;
  const payloadFor = (el) => {
    if (el.hasAttribute('data-quote-product')) return parsePayload(el);
    if (catalogue === null) { const c = $('[data-quote-catalogue]'); try { catalogue = c ? JSON.parse(c.textContent) : {}; } catch (e) { catalogue = {}; } }
    return catalogue[el.getAttribute('data-quote-handle')] || null;
  };
  const quoteItem = (p, v, qty, size, notes) => ({ handle: p.handle, title: p.title, url: p.url, image: p.image, type: p.type, variantId: v.id, variantTitle: v.title, sku: v.sku, buy: !!v.buy, variants: p.variants, qty, size: size || '', notes: notes || '' });

  // Option chooser: every option with more than one printed value must be picked explicitly.
  const chooser = $('[data-chooser]');
  let chooserProduct = null; let chooserOpener = null;
  const chooserState = () => {
    const p = chooserProduct; const names = p.options || [];
    const chosen = names.map((n, i) => { const vals = [...new Set(p.variants.map((v) => v.options[i]))]; if (vals.length === 1) return vals[0]; const r = $(`input[name="chooser-opt-${i}"]:checked`, chooser); return r ? r.value : null; });
    const missing = names.filter((n, i) => chosen[i] === null);
    const variant = missing.length ? null : p.variants.find((v) => v.options.every((o, i) => o === chosen[i])) || null;
    return { chosen, missing, variant };
  };
  const chooserUpdate = () => {
    const { missing, variant } = chooserState(); const code = $('[data-chooser-code]', chooser);
    $('[data-chooser-error]', chooser).hidden = true;
    if (missing.length) code.textContent = '';
    else if (!variant) code.textContent = E.strings.comboMissing;
    else code.innerHTML = variant.sku ? `${esc(E.strings.catNo)} <strong>${esc(variant.sku)}</strong>` : esc(E.strings.noCode);
  };
  const openChooser = (p, opener) => {
    if (!chooser || typeof chooser.showModal !== 'function') { window.location.href = p.url; return; }
    chooserProduct = p; chooserOpener = opener;
    $('[data-chooser-title]', chooser).textContent = p.title;
    $('[data-chooser-type]', chooser).textContent = p.type || '';
    $('[data-chooser-image]', chooser).innerHTML = p.image ? `<img src="${esc(p.image)}" alt="" width="72" height="72">` : '';
    $('[data-chooser-link]', chooser).href = p.url;
    $('[data-chooser-size]', chooser).value = ''; $('[data-chooser-qty]', chooser).value = 1;
    $('[data-chooser-options]', chooser).innerHTML = (p.options || []).map((name, i) => {
      const vals = [...new Set(p.variants.map((v) => v.options[i]))];
      if (vals.length === 1) return `<p class="chooser__fixed"><span>${esc(name)}</span> ${esc(vals[0])}</p>`;
      return `<fieldset class="option-group"><legend>${esc(name)}</legend><div class="pills">${vals.map((val, k) => `<input type="radio" id="chooser-${i}-${k}" name="chooser-opt-${i}" value="${esc(val)}"><label for="chooser-${i}-${k}">${esc(val)}</label>`).join('')}</div></fieldset>`;
    }).join('');
    chooserUpdate();
    chooser.showModal();
    const first = $('input[type="radio"]', chooser) || $('[data-chooser-qty]', chooser); if (first) first.focus();
  };
  if (chooser) {
    chooser.addEventListener('change', (e) => { if (e.target.name && e.target.name.startsWith('chooser-opt-')) chooserUpdate(); });
    chooser.addEventListener('click', (e) => { if (e.target === chooser || e.target.closest('[data-chooser-close]')) chooser.close(); });
    chooser.addEventListener('close', () => { if (chooserOpener) chooserOpener.focus(); });
    $('[data-chooser-form]', chooser).addEventListener('submit', (e) => {
      e.preventDefault();
      const p = chooserProduct; if (!p) return;
      const { missing, variant } = chooserState(); const err = $('[data-chooser-error]', chooser);
      if (missing.length) {
        err.textContent = E.strings.chooseFirst.replace('[options]', missing.join(' and ').toLowerCase()); err.hidden = false;
        const idx = (p.options || []).indexOf(missing[0]); const r = $(`input[name="chooser-opt-${idx}"]`, chooser); if (r) r.focus();
        return;
      }
      if (!variant) { err.textContent = E.strings.comboMissing; err.hidden = false; return; }
      const item = quoteItem(p, variant, parseInt($('[data-chooser-qty]', chooser).value, 10) || 1, $('[data-chooser-size]', chooser).value.trim());
      if (!Quote.add(item)) { err.innerHTML = `${esc(E.strings.storageFailed)} <a href="${esc(storageFallback(item).href)}">${esc(storageFallback(item).label)}</a>`; err.hidden = false; return; }
      chooser.close();
      reportAdd(true, item);
    });
  }
  document.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-quote-add]'); if (!btn) return;
    e.preventDefault();
    const p = payloadFor(btn); if (!p || !p.variants || !p.variants.length) return;
    if (p.variants.length > 1) { openChooser(p, btn); return; }
    const item = quoteItem(p, p.variants[0], 1);
    reportAdd(Quote.add(item), item);
  });

  /* ---------------- Mega menu ---------------- */
  const hideMega = (m) => { m.hidden = true; const t = document.querySelector(`[aria-controls="${m.id}"]`); if (t) t.setAttribute('aria-expanded', 'false'); };
  $$('[data-mega-trigger]').forEach((t) => {
    const m = document.getElementById(t.getAttribute('aria-controls')); if (!m) return;
    const li = t.parentElement; let timer;
    const show = () => { clearTimeout(timer); $$('[data-mega]').forEach((x) => x !== m && hideMega(x)); m.hidden = false; t.setAttribute('aria-expanded', 'true'); };
    const hide = () => { timer = setTimeout(() => hideMega(m), 160); };
    li.addEventListener('mouseenter', show); li.addEventListener('mouseleave', hide);
    li.addEventListener('focusin', show);
    li.addEventListener('focusout', (e) => { if (!li.contains(e.relatedTarget)) hideMega(m); });
  });

  /* ---------------- Predictive search ---------------- */
  const narrow = window.matchMedia('(max-width: 760px)');
  const applyPlaceholder = () => $$('[data-placeholder-short]').forEach((i) => {
    if (!i.dataset.placeholderLong) i.dataset.placeholderLong = i.placeholder;
    i.placeholder = narrow.matches ? i.dataset.placeholderShort : i.dataset.placeholderLong;
  });
  applyPlaceholder();
  if (narrow.addEventListener) narrow.addEventListener('change', applyPlaceholder);
  $$('[data-predictive-search]').forEach((wrap) => {
    const input = $('[data-predictive-input]', wrap); const box = $('[data-predictive-results]', wrap);
    if (!input || !box || !E.routes.predictive) return;
    let ctrl; let t; let active = -1;
    const close = () => { box.hidden = true; input.setAttribute('aria-expanded', 'false'); active = -1; };
    const options = () => $$('[role="option"]', box);
    const setActive = (i) => {
      const o = options(); if (!o.length) return;
      active = (i + o.length) % o.length;
      o.forEach((x, k) => x.setAttribute('aria-selected', k === active ? 'true' : 'false'));
      input.setAttribute('aria-activedescendant', o[active].id); o[active].scrollIntoView({ block: 'nearest' });
    };
    const run = async () => {
      const q = input.value.trim();
      if (q.length < 2) { close(); return; }
      if (ctrl) ctrl.abort(); ctrl = new AbortController();
      const url = `${E.routes.predictive}?q=${encodeURIComponent(q)}&resources[type]=product,collection&resources[limit]=6&resources[options][unavailable_products]=show&resources[options][fields]=title,product_type,variants.sku,variants.title,tag,body&section_id=predictive-search`;
      try {
        const res = await fetch(url, { signal: ctrl.signal });
        if (!res.ok) throw new Error(res.status);
        const html = await res.text();
        const doc = new DOMParser().parseFromString(html, 'text/html');
        const content = doc.querySelector('[data-predictive-content]');
        box.innerHTML = content ? content.innerHTML : `<p class="predictive__empty">${esc(E.strings.noResults)}</p>`;
        const all = document.createElement('a');
        all.className = 'predictive__all'; all.href = `${E.routes.search}?q=${encodeURIComponent(q)}&options%5Bunavailable_products%5D=show&options%5Bprefix%5D=last`;
        all.textContent = `${E.strings.viewAll} →`; box.appendChild(all);
        $$('[role="option"]', box).forEach((o, i) => { o.id = `${box.id}-opt-${i}`; });
        box.hidden = false; input.setAttribute('aria-expanded', 'true'); active = -1;
      } catch (err) { if (err.name !== 'AbortError') close(); }
    };
    input.addEventListener('input', () => { clearTimeout(t); t = setTimeout(run, 180); });
    input.addEventListener('focus', () => { if (box.innerHTML.trim() && input.value.trim().length > 1) { box.hidden = false; input.setAttribute('aria-expanded', 'true'); } });
    input.addEventListener('keydown', (e) => {
      if (box.hidden) return;
      if (e.key === 'ArrowDown') { e.preventDefault(); setActive(active + 1); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); setActive(active - 1); }
      else if (e.key === 'Enter' && active > -1) { e.preventDefault(); options()[active].click(); }
      else if (e.key === 'Escape') close();
    });
    document.addEventListener('click', (e) => { if (!wrap.contains(e.target)) close(); });
  });

  /* ---------------- Product page ---------------- */
  const product = $('[data-product]');
  if (product) {
    const jsonEl = $('[data-product-json]');
    const data = jsonEl ? JSON.parse(jsonEl.textContent) : { variants: [] };
    const form = $('[data-product-form]', product);
    const idInput = $('[data-variant-id]', product);
    if (idInput) idInput.disabled = false;
    const qty = $('[data-qty]', product);
    const radios = $$('input[data-option-index]', product);
    const priceEl = $('[data-price]', product);
    const cartBtn = $('[data-cart-submit]', product);
    const optError = $('[data-option-error]', product);
    const optionNames = $$('fieldset[data-option-name]', product).map((f) => f.dataset.optionName);
    // Selected only when every option is chosen (single-value options are pre-checked server-side).
    let current = null;

    const chosenValues = () => { const chosen = []; radios.forEach((r) => { if (r.checked) chosen[+r.dataset.optionIndex] = r.value; }); return chosen; };
    const missingOptions = () => { const c = chosenValues(); return optionNames.filter((n, i) => c[i] === undefined); };
    const showOptError = (msg) => { if (optError) { optError.textContent = msg; optError.hidden = !msg; } };
    const resolveVariant = () => {
      if (!radios.length) return data.variants[0] || null;
      const chosen = chosenValues();
      if (missingOptions().length) return null;
      return data.variants.find((x) => x.options.every((o, i) => o === chosen[i])) || null;
    };

    const selectVariant = (fromUser) => {
      const chosen = chosenValues();
      chosen.forEach((val, i) => { const out = $(`[data-option-label="${i}"]`, product); if (out && val !== undefined) out.textContent = val; });
      const v = resolveVariant();
      current = v;
      if (idInput) idInput.value = v ? v.id : '';
      $$('[data-variant-code]', product).forEach((c) => { if (v && c.dataset.variantCode === String(v.id)) c.setAttribute('aria-current', 'true'); else c.removeAttribute('aria-current'); });
      if (priceEl && v) priceEl.textContent = v.price_formatted;
      if (cartBtn) cartBtn.disabled = !v || !(v.available && v.price > 0) || data.quoteOnly;
      if (fromUser) showOptError(!missingOptions().length && !v ? E.strings.comboMissing : '');
      if (!fromUser || !radios.length) return;
      if (v && v.image) { const img = $('.product__stage img', product); if (img) { img.removeAttribute('srcset'); img.src = v.image; } }
      const url = new URL(window.location.href);
      if (v) url.searchParams.set('variant', v.id); else url.searchParams.delete('variant');
      history.replaceState({}, '', url);
    };
    radios.forEach((r) => r.addEventListener('change', () => selectVariant(true)));
    selectVariant(false);
    // Returns the chosen variant, or explains what is missing and moves focus to it.
    const requireVariant = () => {
      if (current) return current;
      const missing = missingOptions();
      if (missing.length) {
        showOptError(E.strings.chooseFirst.replace('[options]', missing.join(' and ').toLowerCase()));
        const idx = optionNames.indexOf(missing[0]); const r = radios.find((x) => +x.dataset.optionIndex === idx); if (r) r.focus();
      } else showOptError(E.strings.comboMissing);
      return null;
    };

    // Size configurator generated from the specification table ("2 Hole To 16 Hole", "10.0mm To 120.0mm (Diff. 5.0mm)")
    const sizeWrap = $('[data-size-fields]', product);
    const freeSize = $('[data-size-free]', product);
    const specRows = $$('[data-spec-source] tr', document);
    const fmt = (n) => (Number.isInteger(n) ? String(n) : n.toFixed(1));
    const buildRange = (txt) => {
      const hole = txt.match(/(\d+)\s*Hole[s]?\s*To\s*(\d+)\s*Hole/i);
      if (hole) { const a = +hole[1]; const b = +hole[2]; if (b > a && b - a < 60) return { unit: ' hole', values: Array.from({ length: b - a + 1 }, (_, i) => a + i) }; }
      const out = [];
      const re = /(\d+(?:\.\d+)?)\s*mm\s*To\s*(\d+(?:\.\d+)?)\s*mm\s*\(\s*Diff\.?\s*(\d+(?:\.\d+)?)\s*mm\s*\)/gi;
      let m;
      while ((m = re.exec(txt))) {
        const a = +m[1]; const b = +m[2]; const d = +m[3];
        if (d > 0 && b > a && (b - a) / d <= 120) for (let x = a; x <= b + 1e-6; x += d) { const r = Math.round(x * 10) / 10; if (!out.includes(r)) out.push(r); }
      }
      if (out.length) return { unit: 'mm', values: out };
      return null;
    };
    if (sizeWrap && freeSize && specRows.length) {
      const selects = [];
      specRows.forEach((tr) => {
        const th = tr.querySelector('th'); const td = tr.querySelector('td'); if (!th || !td) return;
        const label = th.textContent.trim();
        if (!/hole|length|size/i.test(label)) return;
        const r = buildRange(td.textContent); if (!r) return;
        const id = `cfg-${selects.length}`;
        const f = document.createElement('div'); f.className = 'field';
        f.innerHTML = `<label for="${id}">${esc(label)}</label><select id="${id}" data-cfg="${esc(label)}"><option value="">Select…</option>${r.values.map((v) => `<option>${fmt(v)}${r.unit}</option>`).join('')}</select>`;
        sizeWrap.insertBefore(f, sizeWrap.firstChild);
        selects.push(f.querySelector('select'));
      });
      if (selects.length) {
        const freeField = freeSize.closest('.field');
        freeField.querySelector('label').textContent = 'Other size / specification';
        freeSize.placeholder = 'Optional';
        const compose = () => selects.filter((s) => s.value).map((s) => `${s.dataset.cfg}: ${s.value}`).concat(freeSize.value ? [freeSize.value] : []).join('; ');
        selects.forEach((s) => s.addEventListener('change', () => { freeSize.dataset.composed = compose(); }));
        freeSize.addEventListener('input', () => { freeSize.dataset.composed = compose(); });
        product.composeSize = compose;
      }
    }
    const sizeValue = () => (product.composeSize ? product.composeSize() : (freeSize ? freeSize.value.trim() : ''));

    $$('[data-qty-step]', product).forEach((b) => b.addEventListener('click', () => { qty.value = Math.max(1, (parseInt(qty.value, 10) || 1) + (+b.dataset.qtyStep)); }));

    const addToQuote = () => {
      const p = parsePayload(product); if (!p) return;
      const chosen = requireVariant(); if (!chosen) return;
      const v = p.variants.find((x) => String(x.id) === String(chosen.id)); if (!v) return;
      const notes = $('[data-notes]', product);
      const item = quoteItem(p, v, parseInt(qty.value, 10) || 1, sizeValue(), notes ? notes.value.trim() : '');
      reportAdd(Quote.add(item), item);
    };
    $$('[data-quote-add-form]').forEach((b) => b.addEventListener('click', addToQuote));

    if (form) form.addEventListener('submit', (e) => {
      if (!current) { e.preventDefault(); requireVariant(); return; }
      if (data.quoteOnly || !(current.available && current.price > 0)) { e.preventDefault(); addToQuote(); return; }
      if (freeSize && product.composeSize) freeSize.value = product.composeSize();
    });

    // Copy catalogue number
    $$('[data-copy]', product).forEach((b) => b.addEventListener('click', async () => {
      try { await navigator.clipboard.writeText(b.dataset.copy); b.textContent = 'Copied'; setTimeout(() => { b.textContent = 'Copy'; }, 1400); } catch (e) { /* clipboard blocked */ }
    }));

    // Zoom
    const dlg = $('[data-zoom]', product);
    const opener = $('[data-zoom-open]', product);
    if (dlg && opener && typeof dlg.showModal === 'function') opener.addEventListener('click', () => {
      const stage = $('.product__stage img', product); const zi = $('[data-zoom-img]', dlg);
      if (stage && zi) zi.src = stage.currentSrc || stage.src;
      dlg.showModal();
    });
    dlg && dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });
    $$('[data-media-thumb]', product).forEach((b) => b.addEventListener('click', () => { const img = $('.product__stage img', product); if (img) { img.removeAttribute('srcset'); img.src = b.dataset.src; } }));

    // Sticky bar on mobile once the main CTA scrolls away
    const bar = $('[data-sticky-bar]');
    const cta = $('.buy', product);
    if (bar && cta && 'IntersectionObserver' in window) new IntersectionObserver(([en]) => bar.classList.toggle('is-visible', !en.isIntersecting && en.boundingClientRect.top < 0)).observe(cta);
  }

  /* ---------------- Facets / sort ---------------- */
  const facetsForm = $('[data-facets-form]');
  const submitFacets = () => {
    const f = facetsForm; if (!f) return;
    const params = new URLSearchParams(new FormData(f));
    const sort = $('[data-sort]'); if (sort && sort.value) params.set('sort_by', sort.value);
    for (const [k, v] of Array.from(params.entries())) if (v === '') params.delete(k);
    window.location.href = `${f.getAttribute('action')}?${params.toString()}`;
  };
  if (facetsForm) facetsForm.addEventListener('change', (e) => { if (e.target.matches('[data-facet-input]')) submitFacets(); });
  const sortSel = $('[data-sort]');
  if (sortSel) sortSel.addEventListener('change', () => {
    if (facetsForm) { submitFacets(); return; }
    const url = new URL(window.location.href); url.searchParams.set('sort_by', sortSel.value); window.location.href = url.toString();
  });
  const ft = $('[data-facets-toggle]');
  if (ft && facetsForm) ft.addEventListener('click', () => {
    const collapsed = facetsForm.dataset.collapsed === 'true';
    facetsForm.dataset.collapsed = collapsed ? 'false' : 'true'; ft.setAttribute('aria-expanded', collapsed ? 'true' : 'false');
  });

  /* ---------------- Catalogue index filter ---------------- */
  const idxInput = $('[data-index-filter]');
  if (idxInput) {
    const rows = $$('[data-index-table] tbody tr'); const out = $('[data-index-count]');
    const apply = () => {
      const q = idxInput.value.trim().toLowerCase().replace(/\s+/g, ' ');
      let n = 0;
      rows.forEach((r) => { const hit = !q || r.textContent.toLowerCase().replace(/\s+/g, ' ').includes(q); r.hidden = !hit; if (hit) n += 1; });
      if (out) out.textContent = `${n} of ${rows.length} products`;
    };
    idxInput.addEventListener('input', apply); apply();
  }

  /* ---------------- Quote page ---------------- */
  const qp = $('[data-quote-page]');
  const quoteText = (items) => items.map((i, n) => {
    const parts = [`${n + 1}. ${i.title}`];
    if (needsOption(i)) parts.push('Option: not chosen');
    else if (i.variantTitle && i.variantTitle !== 'Default Title') parts.push(`Option: ${i.variantTitle}`);
    if (i.sku) parts.push(`Cat. No.: ${i.sku}`);
    if (i.size) parts.push(`Size: ${i.size}`);
    parts.push(`Qty: ${i.qty}`);
    if (i.notes) parts.push(`Notes: ${i.notes}`);
    return parts.join(' | ');
  }).join('\n');
  const csvCell = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;

  function renderQuotePage() {
    if (!qp) return;
    const items = Quote.read();
    const body = $('[data-quote-rows]', qp); const empty = $('[data-quote-empty]', qp); const table = $('[data-quote-table]', qp);
    const sum = $('[data-quote-summary]', qp); const field = $('[data-quote-field]');
    empty.hidden = items.length > 0; table.hidden = items.length === 0;
    const units = items.reduce((n, i) => n + (parseInt(i.qty, 10) || 0), 0);
    sum.textContent = items.length ? `${items.length} line${items.length > 1 ? 's' : ''} · ${units} unit${units === 1 ? '' : 's'}` : E.strings.empty;
    body.innerHTML = items.map((i, idx) => {
      const variants = Array.isArray(i.variants) ? i.variants : [];
      const missing = needsOption(i);
      const vSel = variants.length > 1
        ? `<label class="visually-hidden" for="qv-${idx}">Option</label><select id="qv-${idx}" data-q-variant="${idx}"${missing ? ' aria-invalid="true" required' : ''}>${missing ? `<option value="" selected disabled>${esc(E.strings.lineNeedsOption)}…</option>` : ''}${variants.map((v) => `<option value="${esc(v.id)}" data-title="${esc(v.title)}" data-sku="${esc(v.sku)}" data-buy="${v.buy ? 'true' : 'false'}"${String(v.id) === String(i.variantId) ? ' selected' : ''}>${esc(v.title)}${v.sku ? ` – ${esc(v.sku)}` : ''}</option>`).join('')}</select>${missing ? '' : `<small class="q-code">${i.sku ? `${esc(E.strings.catNo)} <code>${esc(i.sku)}</code>` : esc(E.strings.noCode)}</small>`}`
        : (i.sku ? `<small>Cat. No. <code>${esc(i.sku)}</code></small>` : '');
      return `<tr${missing ? ' class="needs-option-row"' : ''}>
        <td><span class="tile">${i.image ? `<img src="${esc(i.image)}" alt="" width="64" height="64" loading="lazy">` : ''}</span></td>
        <td data-label="Item"><a class="item-title" href="${esc(i.url)}">${esc(i.title)}</a>${vSel}
          <label class="visually-hidden" for="qn-${idx}">Notes</label><input id="qn-${idx}" type="text" value="${esc(i.notes)}" placeholder="Notes" data-q-notes="${idx}" style="margin-top:6px;"></td>
        <td data-label="Size / spec"><label class="visually-hidden" for="qs-${idx}">Size</label><input id="qs-${idx}" type="text" value="${esc(i.size)}" placeholder="e.g. 8 hole" data-q-size="${idx}"></td>
        <td data-label="Qty"><div class="qty"><button type="button" data-q-step="-1" data-q-idx="${idx}" aria-label="Decrease">−</button><input type="number" min="1" value="${esc(i.qty)}" data-q-qty="${idx}" aria-label="Quantity"><button type="button" data-q-step="1" data-q-idx="${idx}" aria-label="Increase">+</button></div></td>
        <td><button type="button" class="remove" data-q-remove="${idx}" aria-label="Remove ${esc(i.title)}">✕</button></td>
      </tr>`;
    }).join('');
    if (field) field.value = quoteText(items);
    const buyBox = $('[data-quote-buyable]', qp);
    if (buyBox) buyBox.hidden = !items.some((i) => i.buy && !needsOption(i));
    const pending = items.filter(needsOption).length;
    const warn = $('[data-quote-needs-option]', qp);
    if (warn) { warn.hidden = !pending; warn.textContent = pending ? E.strings.linesNeedOption : ''; }
    const submit = $('[data-quote-submit]'); if (submit) submit.disabled = (items.length === 0 && Quote.available) || pending > 0;
    const storeWarn = $('[data-quote-storage]'); if (storeWarn) storeWarn.hidden = Quote.available;
  }
  if (qp) {
    renderQuotePage();
    document.addEventListener('quote:change', () => {
      const a = document.activeElement; const id = a && a.id; renderQuotePage();
      if (id) { const el = document.getElementById(id); if (el) el.focus(); }
    });
    $('[data-quote-clear]', qp).addEventListener('click', () => { if (window.confirm('Clear all items from your quote list?')) Quote.clear(); });
    $('[data-quote-print]', qp).addEventListener('click', () => window.print());
    $('[data-quote-csv]', qp).addEventListener('click', () => {
      const rows = [['Line', 'Product', 'Option', 'Catalogue No.', 'Size / specification', 'Quantity', 'Notes', 'URL']]
        .concat(Quote.read().map((i, n) => [n + 1, i.title, i.variantTitle === 'Default Title' ? '' : i.variantTitle, i.sku, i.size, i.qty, i.notes, location.origin + i.url]));
      const blob = new Blob([`\ufeff${rows.map((r) => r.map(csvCell).join(',')).join('\r\n')}`], { type: 'text/csv;charset=utf-8' });
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `elrapha-quote-${new Date().toISOString().slice(0, 10)}.csv`; a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    });
    const form = $('[data-quote-form]');
    const buyerSummary = () => {
      if (!form) return '';
      const fd = new FormData(form); const lines = [];
      [['contact[name]', 'Name'], ['contact[Organisation]', 'Organisation'], ['contact[email]', 'Email'], ['contact[phone]', 'Phone'], ['contact[Role]', 'Role'], ['contact[Town / county]', 'Town / county'], ['contact[Required by]', 'Required by'], ['contact[body]', 'Message']]
        .forEach(([k, l]) => { const v = (fd.get(k) || '').toString().trim(); if (v) lines.push(`${l}: ${v}`); });
      return lines.join('\n');
    };
    const firstPending = () => {
      const idx = Quote.read().findIndex(needsOption);
      if (idx < 0) return false;
      const sel = document.getElementById(`qv-${idx}`); if (sel) sel.focus();
      toast(E.strings.linesNeedOption, null, true);
      return true;
    };
    const mailBtn = $('[data-quote-mailto]');
    if (mailBtn) mailBtn.addEventListener('click', () => {
      const items = Quote.read(); if (!items.length || firstPending()) return;
      const subject = `Quotation request – ${items.length} item${items.length > 1 ? 's' : ''}`;
      const bodyTxt = `Hello ${E.shop || ''} team,\n\nPlease quote for the following:\n\n${quoteText(items)}\n\n${buyerSummary()}`;
      window.location.href = `mailto:${E.contact.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(bodyTxt)}`;
    });
    const waBtn = $('[data-quote-whatsapp]');
    if (waBtn) waBtn.addEventListener('click', () => {
      const items = Quote.read(); if (!items.length || firstPending()) return;
      const num = String(E.contact.whatsapp || '').replace(/[^\d]/g, '');
      window.open(`https://wa.me/${num}?text=${encodeURIComponent(`Quotation request\n\n${quoteText(items)}\n\n${buyerSummary()}`)}`, '_blank', 'noopener');
    });
    if (form) form.addEventListener('submit', (e) => {
      const items = Quote.read();
      if (!items.length && Quote.available) { e.preventDefault(); return; }
      if (firstPending()) { e.preventDefault(); return; }
      const field = $('[data-quote-field]'); if (field) field.value = quoteText(items);
      try { sessionStorage.setItem('elrapha-quote-sent', '1'); } catch (err) { /* ignore */ }
    });
    if ($('[data-quote-sent]')) {
      try { if (sessionStorage.getItem('elrapha-quote-sent')) { sessionStorage.removeItem('elrapha-quote-sent'); Quote.clear(); } } catch (err) { /* ignore */ }
      $('[data-quote-sent]').focus();
    }
    const toCart = $('[data-quote-to-cart]');
    if (toCart) toCart.addEventListener('click', async () => {
      const all = Quote.read(); const buy = all.filter((i) => i.buy && !needsOption(i));
      if (!buy.length) return;
      toCart.disabled = true;
      try {
        const res = await fetch(`${E.routes.cartAdd}.js`, {
          method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          body: JSON.stringify({ items: buy.map((i) => ({ id: i.variantId, quantity: parseInt(i.qty, 10) || 1, properties: Object.fromEntries([['Size / specification', i.size], ['Notes', i.notes]].filter(([, v]) => v)) })) })
        });
        if (!res.ok) throw new Error((await res.json()).description || res.status);
        Quote.write(all.filter((i) => !(i.buy && !needsOption(i))));
        window.location.href = E.routes.cart;
      } catch (err) { toast(`Could not add to cart: ${err.message}`); toCart.disabled = false; }
    });
  }

  /* ---------------- Reveal on scroll ---------------- */
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver((entries) => entries.forEach((en) => { if (en.isIntersecting) { en.target.classList.add('is-in'); io.unobserve(en.target); } }), { rootMargin: '0px 0px -40px 0px' });
    $$('.reveal').forEach((el) => io.observe(el));
  } else { $$('.reveal').forEach((el) => el.classList.add('is-in')); }

  Quote.sync();
  window.addEventListener('storage', (e) => { if (e.key === KEY) { Quote.sync(); if (qp) renderQuotePage(); } });
})();
