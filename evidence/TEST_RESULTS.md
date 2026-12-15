# Verification evidence (pre‑delivery revision)

All checks ran against the real theme files and the real product CSV, rendered by the local preview (`tools/preview/server.js`, LiquidJS) at `http://localhost:9292`.

- **Browser:** Chromium via Playwright at **1440×900** (desktop) and **390×844** (mobile).
- **No Shopify admin or live‑store action was taken.**

Screenshots are in `screenshots/` and are numbered as referenced below.

## Static checks

| Check | Result |
|---|---|
| `shopify theme check --path theme --output text` | **75 files inspected with no offenses found.** Run after the final Liquid edits. |
| `node --check theme/assets/theme.js` and `node --check tools/preview/server.js` | Pass |

## Homepage hero

| Check | Result |
|---|---|
| Hero search box removed | Done. The header keeps the predictive search. |
| Hero actions | Primary **Browse catalogue** → `/collections`; secondary **Request a quote** → `/pages/quote`. |
| Product artwork in the first 390×844 viewport | Art spans y = 530–787 px and is fully visible (`01`). Before the revision it started below about 970 px (`00`). |
| Mobile search placeholder | "Name or catalogue no." at 16 px: 159 px of text in 227 px of available width, not clipped. |
| Desktop hero | Art, the product card and the stats fit in the first 900 px (`02`). |
| Clipping and ellipses in system cards and shortcuts | No `…`, no text overflow; the six category cards have full short descriptions (`03`, `05`, `06`). |
| Horizontal overflow at 390 px | None on home, collection, product, catalogue index, quote, FAQ, search, collections or contact. |
| Console errors | None on any tested page. |

## Procurement and quote flow

| # | Check | Result |
|---|---|---|
| 1 | Catalogue index | 229 rows, each with a **Quote** button (229 buttons) (`07`). |
| 2 | Index Quote on a multi‑variant product (Distal Radius Anatomical, Material × Side) | Chooser dialog opens with **nothing preselected**, and the code line is empty until both options are chosen (`08`, `12`). |
| 3 | Add with no choice | Error "Choose material and side before adding this item."; nothing stored. |
| 4 | Choose Titanium + Right, quantity 3, then add | Code shows `S23.DRALPRTT`; stored `variantTitle "Titanium / Right"`, `sku S23.DRALPRTT`, `qty 3`; toast confirms (`09`). |
| 5 | Index table header | No longer overlaps rows. It sticks to the viewport on wide screens (`10`), and scrolls inside the table container below 1200 px. |
| 6 | Product page with no `?variant=` | No radio checked; legends read "Material: Choose / Side: Choose"; variant id empty; *Add to cart* disabled. |
| 7 | Add to quote on the product page with no choice | Error shown, focus moves to the first missing option, nothing stored (`13`). |
| 8 | Product page: only Material chosen | Still no variant. Choosing Side then selects `S23.DRALPLSS` and sets `?variant=1189`. |
| 9 | Product page with `?variant=1192` | Titanium + Right preselected, code `S23.DRALPRTT`. |
| 10 | Collection card Quote with browser storage blocked (`setItem` throws) | **"Not added"** error with an *Email this item* link. No success toast; counter stays 0 (`15`). |
| 11 | Quote page with storage blocked | Notice explains the problem; the form can still be sent with a typed message (`16`). |
| 12 | Quote line without a chosen option (older saved list) | "Choose an option…" select (`aria-invalid`), row highlighted, warning shown, **Send disabled** (`17`). Choosing an option re‑enables Send and stores the variant and code. |
| 13 | Quote line display | The chosen catalogue number appears in full under the option select (`18`, `19`). |
| 14 | Send quote (native contact form) | Posted. The emulated success message shows (`20`). The local log records `contact[Quote list] = "1. Proximal Humerus Locked Plate \| Option: Titanium \| Cat. No.: S23.PHLPTT \| Qty: 2"`. Test data is written to `work/preview-runtime/` and is not packaged. |
| 15 | Forced `POST /cart/add.js` for a quote‑only variant | **422** "already sold out", so no free order is possible. |
| 16 | **Offline demo only:** `work/preview-only-price-demo.csv`, invented KSh 1,500 | *Add to cart* is disabled until the material is chosen. The cart then shows *Check out*, which in the preview is a stub (`26`, `27`). |

## Search and filters

| Check | Result |
|---|---|
| Predictive search request | Includes `resources[options][unavailable_products]=show`. "S23.LB5" suggests *Locking Bolt – 5.0mm* (`21`). |
| Search "locking bolt" (all products quote‑only, stock 0) | 24 result cards on the first page (`22`). Every search form carries `options[unavailable_products]=show`. |
| Price and stock filters while quote‑only | Hidden: no price inputs or availability filter. Price sorts removed from search and collection sort menus. |
| Collection filters | Anatomy, Material and Side (`23`, `24`). Search also has Product type. |

## Accuracy, SEO and structured data

- **JSON‑LD on product pages:**
  - ProductGroup / Product with SKU, material and side, and `isVariantOf`.
  - **No `brand`, no `mpn`.**
  - No Offer for quote‑only items.
  - Descriptions have spaces between table cells and decoded `&`.
- **FAQ and AI summary wording now states:**
  - Most catalogue numbers end in SS/TT.
  - Some codes are duplicated, some suffixes differ from the printed material, and some options have no printed code.
  - Codes are catalogue numbers, not confirmed manufacturer part numbers.
  - Screws, bolts and nail caps are listed by system rather than by bone.
- **Supporting counts** are in `docs/DATA_REPORT.md`: 39 products without bone tags, 30 variants without a code, and 9 suffix/material mismatches.
- **`/robots.txt`:** no theme override. The preview prints an approximation of Shopify's default (`User-agent: *` with the standard disallows and sitemap). There are no named‑bot or training rules.
- **`/pages/llms`:** served as `text/html` with a canonical link, a meta description and the summary in `<pre>`.
- **Product summary under the title:** the complete first paragraph, not a word‑truncated excerpt.
- **Canonical, Open Graph and Twitter tags** are present.
- **Search, cart and quote pages** are `noindex`.
