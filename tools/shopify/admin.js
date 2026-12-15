/*
  Minimal Admin GraphQL client over `shopify store execute` (stored store auth from `shopify store auth`).
  No tokens are read or printed: every call goes through the Shopify CLI. The CLI keeps running for a while
  after printing its result (analytics/upgrade checks), so the child is stopped once the JSON result is complete.
*/
'use strict';
const { spawn } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const STORE = process.env.SHOPIFY_STORE || 'elraphaorthomedsupplies.myshopify.com';
const CLI = process.env.SHOPIFY_CLI_RUN || path.join(path.dirname(process.execPath), 'node_modules', '@shopify', 'cli', 'bin', 'run.js');
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'elrapha-gql-'));
let seq = 0;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function runCli(query, variables, mutate, timeoutMs) {
  const n = ++seq;
  const qf = path.join(TMP, `q${n}.graphql`); const vf = path.join(TMP, `v${n}.json`);
  fs.writeFileSync(qf, query); fs.writeFileSync(vf, JSON.stringify(variables || {}));
  const args = [CLI, 'store', 'execute', '--store', STORE, '--query-file', qf, '--variable-file', vf, '--json', '--no-input'];
  if (mutate) args.push('--allow-mutations');
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, args, { env: { ...process.env, SHOPIFY_CLI_NO_ANALYTICS: '1' }, windowsHide: true });
    let out = ''; let err = ''; let done = false;
    const finish = (fn, v) => { if (done) return; done = true; clearTimeout(timer); try { child.kill(); } catch (e) { /* gone */ } fs.rmSync(qf, { force: true }); fs.rmSync(vf, { force: true }); fn(v); };
    const tryParse = () => {
      const lines = out.split(/\r?\n/); const i = lines.findIndex((l) => l === '{');
      if (i < 0) return null;
      try { return JSON.parse(lines.slice(i).join('\n')); } catch (e) { return null; }
    };
    const timer = setTimeout(() => finish(reject, new Error(`CLI timeout after ${timeoutMs} ms\n${out.slice(-2000)}\n${err.slice(-2000)}`)), timeoutMs);
    child.stdout.on('data', (d) => { out += d; const r = tryParse(); if (r) finish(resolve, r); });
    child.stderr.on('data', (d) => { err += d; });
    child.on('exit', (code) => {
      const r = tryParse();
      if (r) finish(resolve, r);
      else finish(reject, new Error(`CLI exited ${code}\n${(out + err).split(/\r?\n/).filter((l) => l && !/"type":"progress"/.test(l)).join('\n').slice(-4000)}`));
    });
  });
}

// Runs a query/mutation; retries transient failures and waits when the cost bucket runs low.
async function gql(query, variables, { mutate = false, timeoutMs = 180000, retries = 3 } = {}) {
  for (let attempt = 0; ; attempt++) {
    try {
      const res = await runCli(query, variables, mutate, timeoutMs);
      if (res.errors && res.errors.length) throw new Error(`GraphQL errors: ${JSON.stringify(res.errors)}`);
      const t = res.extensions && res.extensions.cost && res.extensions.cost.throttleStatus;
      if (t && t.currentlyAvailable < 400) await sleep(Math.ceil((600 - t.currentlyAvailable) / t.restoreRate) * 1000);
      return res.data;
    } catch (e) {
      const transient = /THROTTLED|timeout|ECONNRESET|ETIMEDOUT|502|503|504|Internal error/i.test(e.message);
      if (!transient || attempt >= retries) throw e;
      await sleep(3000 * (attempt + 1));
    }
  }
}

// Throws when a mutation payload reports userErrors.
function check(payload, label) {
  const errs = (payload && payload.userErrors) || [];
  if (errs.length) throw new Error(`${label}: ${JSON.stringify(errs)}`);
  return payload;
}

// Upload local files through staged uploads; returns [{ ...file, resourceUrl }] in input order.
async function stagedUpload(files, resource) {
  const out = [];
  for (let i = 0; i < files.length; i += 40) {
    const batch = files.slice(i, i + 40);
    const input = batch.map((f) => ({ filename: path.basename(f.path), mimeType: f.mimeType, resource, httpMethod: 'POST', fileSize: String(fs.statSync(f.path).size) }));
    const d = await gql('mutation($input:[StagedUploadInput!]!){ stagedUploadsCreate(input:$input){ stagedTargets{ url resourceUrl parameters{ name value } } userErrors{ field message } } }', { input }, { mutate: true });
    const targets = check(d.stagedUploadsCreate, 'stagedUploadsCreate').stagedTargets;
    const done = await Promise.all(batch.map(async (f, k) => {
      const tgt = targets[k];
      for (let attempt = 0; ; attempt++) {
        const form = new FormData();
        tgt.parameters.forEach((p) => form.append(p.name, p.value));
        form.append('file', new Blob([fs.readFileSync(f.path)], { type: f.mimeType }), path.basename(f.path));
        const r = await fetch(tgt.url, { method: 'POST', body: form });
        if (r.ok) break;
        if (attempt >= 3) throw new Error(`upload ${f.path}: HTTP ${r.status} ${(await r.text()).slice(0, 300)}`);
        await sleep(1500 * (attempt + 1));
      }
      return { ...f, resourceUrl: tgt.resourceUrl };
    }));
    out.push(...done);
  }
  return out;
}

// RFC 4180 CSV → array of objects keyed by header.
function parseCsv(text) {
  const rows = []; let row = []; let field = ''; let q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"') { if (text[i + 1] === '"') { field += '"'; i++; } else q = false; } else field += c; continue; }
    if (c === '"') q = true;
    else if (c === ',') { row.push(field); field = ''; }
    else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; row.push(field); rows.push(row); row = []; field = ''; }
    else field += c;
  }
  if (field || row.length) { row.push(field); rows.push(row); }
  const head = rows.shift().map((h) => h.replace(/^\uFEFF/, ''));
  return rows.filter((r) => r.length > 1 || r[0]).map((r) => Object.fromEntries(head.map((h, i) => [h, r[i] ?? ''])));
}

module.exports = { gql, check, stagedUpload, parseCsv, sleep, STORE };
