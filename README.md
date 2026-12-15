# Elrapha Orthomed Supplies – Shopify storefront project

A standalone Shopify Online Store 2.0 theme and catalogue import for Elrapha Orthomed Supplies, built from the supplied catalogue PDF and logo. The originals in the parent folder are unchanged.

- **Launch steps and admin setup:** [`docs/LAUNCH.md`](docs/LAUNCH.md)
- **Catalogue verification report:** [`docs/DATA_REPORT.md`](docs/DATA_REPORT.md)
- **Evidence (screenshots, test logs):** `evidence/`

## Layout

| Path | Contents |
|---|---|
| `theme/` | Theme source: `layout`, `templates` (JSON + `page.llms.liquid`), `sections`, `snippets`, `assets`, `config`, `locales` |
| `dist/` | `elrapha-orthomed-theme.zip` (upload to Shopify), `elrapha-import.zip` (CSV, photos, collections, pages, menus, mapping tool, docs) and `elrapha-storefront-source.zip` (full source without photos; extract it together with the import zip for the portable preview) |
| `import/` | `shopify-products.csv`, `product-images/` (229 JPG), `product-images-manifest.csv`, `collections.json`, `pages.json`, `pages/*.html`, `navigation.json` |
| `brand/` | Logo derivatives built from the supplied logo (`elrapha-logo-transparent.png`, `elrapha-mark-512.png`) |
| `tools/` | Python and Node tools, described below |
| `work/` | Intermediate data: page renders, OCR, crops, super‑resolved crops, `verified/pNN.json` (verified catalogue records), `preview-products.csv` (preview copy of the import CSV), `preview-only-price-demo.csv` (one invented price for the offline checkout demo – **never import**) |
| `docs/` | Launch guide, data report, font licences (`docs/licenses`) |

## Tools

| Tool | Purpose |
|---|---|
| `tools/extract_cards.py` | Renders the PDF pages and cuts a clean product crop from every catalogue card |
| `tools/superres.py` | Optional EDSR ×3 upscaling of small crops (resumable) |
| `tools/build_data.py` | `work/verified/*.json` → CSV, product photos, collections, pages, navigation, `docs/DATA_REPORT.md` |
| `tools/map_images.py --base <files URL>` | Adds photo URLs to the CSV for import |
| `tools/make_og.py` | Generates the default social share image |
| `tools/preview/server.js` | Local Shopify‑like renderer for the theme (`node server.js 9292`). Form posts are logged locally to `work/preview-runtime/` (never packaged); checkout is a stub |
| `tools/shopify/sync.js <step>` | Idempotent Admin API setup of a store through `shopify store execute` (stored `shopify store auth`, no theme login): `theme [--publish]`, `definitions`, `products`, `collections`, `pages`, `menus`, `redirects`, `verify`. Upserts by handle, so re‑runs never duplicate. See `docs/LAUNCH.md` |
| `tools/static/export.js` | Static, noindex demo of the theme for a host without Shopify (GitHub Pages), with `static-demo.js` replacing search, filters and the quote form; `serve.js` and `crawl.js` check it locally or live |
| `tools/package.py` | Rebuilds the three archives in `dist/` |

Requirements: Python 3.12 with PyMuPDF, Pillow, OpenCV (with the contrib modules, for the optional super‑resolution) and NumPy; Node 18+; Shopify CLI (for `shopify theme check`, and `shopify store auth` / `store execute` for `tools/shopify/sync.js`).

## Repository, public demo and Shopify GitHub integration

- **Version control:** the `master` branch of [sharkdevs/elrapha](https://github.com/sharkdevs/elrapha) holds this folder's source (see `.gitignore`). `dist/`, `site/`, `node_modules/`, preview-runtime submissions, `work/shopify/` store state and the bulky intermediates in `work/` are not committed; rebuild them with the tools above.
- **Public demo:** <https://sharkdevs.github.io/elrapha/> is served from the orphan `gh-pages` branch, built with `node tools/static/export.js` (it writes `site/`; add an empty `.nojekyll`). Every page is `noindex` with no canonical, so it does not compete with the future store domain. It has no cart or checkout, search and filters run in the browser from a prebuilt index, and quote requests open the visitor's own email app addressed to elraphaorthomed@gmail.com (with CSV download and print). Nothing is sent to any server.
- **Shopify GitHub integration (later):** Shopify only connects branches whose root is a theme (`layout/`, `sections/`, …) and commits admin edits back to that branch. Publish the `theme/` folder as its own branch and connect that branch in **Online Store › Themes › Add theme › Connect from GitHub**:

  ```sh
  git subtree split --prefix=theme -b shopify-theme
  git push origin shopify-theme
  # later, bring Shopify's admin commits back into theme/:
  git subtree pull --prefix=theme origin shopify-theme
  ```

## Data rules

- Only information printed in the catalogue is used: names, catalogue numbers, materials, sides, sizes, indications and company details. There are no invented prices, stock levels, reviews or delivery promises.
- Every product imports as quote‑only (price 0, stock 0, DENY, tag `quote-only`). The theme never offers checkout for these products.
- Catalogue numbers are reproduced as printed. Some are duplicated, missing or carry a material suffix that differs from the printed material; see `docs/DATA_REPORT.md`. No brand or manufacturer part number is claimed.
- Fonts: Outfit and Atkinson Hyperlegible Next/Mono, under the SIL Open Font License 1.1 (see `docs/licenses`). No third‑party design assets are used.
