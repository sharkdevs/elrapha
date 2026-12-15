# Elrapha Orthomed Supplies – Shopify launch guide

This package contains:

- A complete Online Store 2.0 theme.
- Import data built from the 54‑page *Elrapha Orthomed Supplies Trauma Product Catalogue*: 229 products, 587 variants and 18 collections.

Status (15 Dec 2026): the theme and catalogue are installed on the development store **elraphaorthomedsupplies.myshopify.com** through the Admin API (see *Part B0*). The store is password‑protected and cannot take orders on its development plan. The owner actions listed in Part B0 are still open.

There are three parts:

- **Part A, storefront delivery** – done. The theme, the data and a local preview. No store access is needed.
- **Part B0, automated setup with the Admin API** – done on the development store; re‑runnable on any store.
- **Part B, Shopify admin setup by hand** – the manual equivalent of Part B0, plus the settings only the owner can change.

---

## Part A – Storefront delivery (done)

| Item | File |
|---|---|
| Uploadable theme (Online Store 2.0, Liquid, JSON templates, editable sections) | `dist/elrapha-orthomed-theme.zip` |
| Import bundle: everything in the `import/` folder, the mapping tool, the docs | `dist/elrapha-import.zip` |
| Full source: theme, tools, preview server, preview CSV, docs and evidence. Photos are not included; they are in the import zip | `dist/elrapha-storefront-source.zip` |
| Product import CSV (current Shopify template; 587 rows; image columns empty until mapped) | `import/shopify-products.csv` |
| 229 product photos, 1200×1200 on white, named `<handle>.jpg` | `import/product-images/` |
| Photo → product mapping (handle, file name, alt text, catalogue source) | `import/product-images-manifest.csv` |
| Smart collection definitions, page bodies and menus | `import/collections.json`, `import/pages.json`, `import/pages/*.html`, `import/navigation.json` |
| Catalogue verification report: data limits, duplicate codes, anomalies to confirm | `docs/DATA_REPORT.md` |
| Test results and screenshots | `evidence/TEST_RESULTS.md`, `evidence/screenshots/` |

### Built into the theme

- **Header:** predictive search by name or catalogue number, a mega menu, a mobile drawer and a quote counter.
- **Homepage hero:** a *Browse catalogue* primary action and a *Request a quote* secondary action, with product artwork shown in the first mobile screen.
- **Homepage sections**, all editable in the theme editor:
  - buyer shortcuts and category spreads;
  - shop by bone and featured ranges;
  - procurement steps, about and trust;
  - FAQ and contact.
- **Collection and search pages:**
  - filters, with bone chips and quick *Quote* buttons;
  - quote‑only (unavailable) products are included in search results;
  - price and stock filters and price sorting are hidden while the store is quote‑only (*Theme settings › Selling & quotes › Show price and stock filters*, off by default).
- **Product pages:**
  - Nothing is preselected. Material, side and version must be chosen explicitly, unless an option has only one value or the link includes `?variant=`.
  - A size/spec helper, copyable catalogue numbers, the spec table and related items.
  - Print, Call and Add to quote buttons.
- **Catalogue index page:** all 229 products with their printed catalogue numbers and a filter box. Every row has a *Quote* button. For multi‑variant products it opens a chooser that requires each option to be chosen before the item is added.
- **Multi‑item quote list**, saved in the visitor's browser:
  - Holds quantities, size/spec and notes.
  - Print and CSV download.
  - Send through the native Shopify contact form, through "Send with my email app", or by phone.
  - Lines that still need an option block sending until the option is chosen.
  - If the browser blocks storage, the visitor is told the item was **not** saved and is offered an email link or the contact page instead.
  - The form asks buyers not to include patient information.
- **FAQ, About and Contact pages**, plus an AI/plain‑text summary page (`page.llms`).
- **SEO and AI discovery:**
  - Server‑rendered content with internal links.
  - Canonical, Open Graph and Twitter tags.
  - JSON‑LD: Organization, WebSite with SearchAction, BreadcrumbList, CollectionPage with ItemList, ProductGroup/Product (SKU, material, side) and FAQPage.
  - No `brand` or `mpn` is output, because the catalogue confirms neither.
  - No custom `robots.txt`, so Shopify's default robots.txt applies.
- **Safe selling rules:**
  - A product is buyable only if it is priced above 0, in stock (or set to continue selling) and not tagged `quote-only`.
  - The cart never shows checkout while an unpriced line is present.
  - Offers appear in structured data only for buyable, priced items.

---

## Part B0 – Automated setup with the Admin API (done on the development store)

`tools/shopify/sync.js` performs steps 3–9 and 11 of Part B through the Admin GraphQL API. It runs through `shopify store execute`, using the credentials stored by `shopify store auth`, so no theme CLI login is needed and no token is printed. Every step is idempotent: products, collections and pages are upserted by handle, and existing variant and media IDs are reused, so re‑running never creates duplicates.

```
shopify store auth --store <store>.myshopify.com        # once; scopes: products, inventory, files, online store pages/navigation, publications, themes, content, read_locations
node tools/shopify/sync.js theme --publish               # staged upload of dist/elrapha-orthomed-theme.zip → themeCreate "Elrapha Orthomed", MD5 check of every file, explicit contact settings, publish
node tools/shopify/sync.js definitions                   # metafield definitions custom.catalogue_page, custom.summary (products), custom.guide (collections)
node tools/shopify/sync.js products                      # productSet ×229: options, SKUs as printed, description, SEO, tags, category, catalogue page, photo + alt; price 0, tracked, 0 available, DENY; Online Store only
node tools/shopify/sync.js collections                   # 18 smart collections (rules, description, SEO), published, catalogue order
node tools/shopify/sync.js pages                         # 6 pages with template suffixes (the theme must already be MAIN)
node tools/shopify/sync.js menus                         # main-menu and footer
node tools/shopify/sync.js redirects                     # /llms.txt → /pages/llms
node tools/shopify/sync.js verify                        # counts, SKUs, prices, policies, stock, publications, templates, menus, redirect
```

Set `SHOPIFY_STORE` to target another store. Progress IDs are kept in `work/shopify/state.json`, which is not packaged.

**Result on elraphaorthomedsupplies.myshopify.com:**

- Theme *Elrapha Orthomed* is MAIN. All 89 files were verified against `theme/`. Horizon is kept unpublished for rollback.
- 229 products, 587 variants and 229 photos. No variant is available for sale; Point of Sale is untouched.
- 18 smart collections, 6 pages with their templates, both menus and the `/llms.txt` redirect.
- `verify` reported no problems.

**Owner actions still open (they need the store owner's login):**

1. *Settings › Notifications › Sender email* → `elraphaorthomed@gmail.com`, so quote and contact forms reach Elrapha (step 2).
2. *Settings › General › Store name* → `Elrapha Orthomed Supplies`. The theme prints the store name in page titles, logo alt text, structured data and the footer.
3. Install *Search & Discovery* and set up its filters (step 10).
4. Run the pre‑opening checks with the storefront password (step 13).
5. Choose a paid plan, or transfer the store to the client. Then connect `www.elraphaorthomed.com` and open the store (step 14).

**Shopify parser note:** Shopify's Liquid parser ends an output tag `{{ … }}` at the first `}`, even inside a quoted string. Theme Check and the local LiquidJS preview both accept such code. The theme therefore builds strings like `?q={search_term_string}` inside `{% liquid %}`. When `sync.js theme` checks file checksums after upload, it catches any file that Shopify has replaced with an error comment.

---

## Part B – Shopify admin setup by hand

On a store set up with Part B0, only steps 1, 2, 10 and 12–15 remain.

Follow these steps **in this order**. The store stays hidden behind a password (or on a development store) until step 14.

### 1. Keep the store closed while setting up

- Use a development store, **or** turn on *Online Store › Preferences › Password protection* and keep it on until step 14.

### 2. Store details and where quote emails go

- *Settings › General*:
  - Store name: `Elrapha Orthomed Supplies`.
  - Phone: `0119 277 429`.
  - Store contact email (shown to customers): `elraphaorthomed@gmail.com`.
  - Currency: KES, or as the business decides.
  - Add a street address only if the client supplies one. The catalogue prints none.
- **Settings › Notifications › Sender email:** set this to the inbox that must receive quote requests, e.g. `elraphaorthomed@gmail.com`.
  - Shopify delivers contact‑form submissions to the **Sender email**, not to the store contact email ([Shopify Help: add a contact page](https://help.shopify.com/en/manual/online-store/themes/customizing-themes/common-customizations/add-contact-page)).
  - The quote page and the contact page both use the native contact form.
  - If the sender address is on the client's own domain, follow Shopify's prompt to authenticate the domain.

### 3. Upload the photos and map them into the CSV

1. Go to *Content › Files › Upload files* and upload all 229 JPGs from `import/product-images/`.
2. Copy the URL of any uploaded file and remove the file name. The result looks like `https://cdn.shopify.com/s/files/1/XXXX/XXXX/XXXX/files/`.
3. From the project root (Python 3), run:
   ```
   python tools/map_images.py --base "https://cdn.shopify.com/s/files/1/XXXX/XXXX/XXXX/files/" --out import/shopify-products-with-images.csv
   ```
   This fills *Product image URL*, *Image position* and *Image alt text* on each product's first row, from `import/product-images-manifest.csv`.

### 4. Import the products

1. Go to *Products › Import* and choose `import/shopify-products-with-images.csv`.
2. Every product imports as **quote‑only**:
   - price 0.00;
   - inventory tracked, quantity 0;
   - *Continue selling when out of stock* = **deny**;
   - tag `quote‑only`.

   The theme never offers checkout for these products.
3. The vendor is set to the distributor, *Elrapha Orthomed Supplies*. No brand or manufacturer part number is set.

### 5. Create the collections

1. Go to *Products › Collections › Create collection* and choose **Smart** (automated).
2. Create one collection for each entry in `import/collections.json`, copying its handle, title, description, conditions, match type and SEO fields.

### 6. Create the pages (body and SEO only for now)

1. Go to *Online Store › Pages*. For each entry in `import/pages.json`, paste the body from `import/pages/<handle>.html`.
2. Keep the handle exactly as given and add the SEO title and description.
3. **Leave the theme template on *Default page* for now.** The template dropdown only lists templates from the **currently published** theme, so the `contact`, `quote`, `catalogue-index`, `faq` and `llms` templates only appear after step 8.

### 7. Set up navigation

1. Edit the `main-menu` and `footer` menus in *Online Store › Navigation* to match `import/navigation.json`.
2. The mobile drawer uses the `footer` menu. The desktop mega menu is configured in the Header section's category blocks.

### 8. Upload and publish the theme (store still password‑protected)

1. Go to *Online Store › Themes › Add theme › Upload zip file* and choose `dist/elrapha-orthomed-theme.zip`.
2. Preview it, then **Publish**. Visitors still see only the password page.
3. In *Customize › Theme settings*, check:
   - the logo, favicon and social image;
   - the business details;
   - *Selling & quotes*: keep *Show price and stock filters* **off**.
4. Add the WhatsApp number and social links only if the client confirms them. Empty fields stay hidden.

### 9. Assign the page templates (now that the theme is live)

Go to *Online Store › Pages*, open each page and set *Theme template*:

| Page handle | Template |
|---|---|
| `about-us` | Default page |
| `contact` | `contact` |
| `quote` | `quote` |
| `catalogue-index` | `catalogue-index` |
| `faq` | `faq` |
| `llms` | `llms` |

The theme adds `noindex` to the quote page automatically.

### 10. Search & Discovery app (free, by Shopify)

- **Filters:** add *Product type*, *Tag* (rename the label to "Anatomy"), *Material*, *Side* and *Version*.
  - **Do not add Price or Availability filters** while every product is quote‑only.
  - Add them only if you later sell priced items online.
- **Search settings:** do **not** set out‑of‑stock products to "Hide". Every product has zero stock, so hiding them would empty search.
  - The theme explicitly requests unavailable products on search and predictive search (`unavailable_products=show`).

### 11. robots.txt, llms page and AI crawlers

- **robots.txt:** the theme ships **no** `robots.txt.liquid`, so Shopify's default robots.txt applies.
  - That default already lets search engines crawl products, collections and pages.
  - Do not add rules that opt into AI training; training is not needed for search or AI‑assistant visibility.
- **AI summary page:** `/pages/llms` is a crawlable HTML page with a plain‑text summary inside `<pre>`. Shopify lists published pages in `sitemap.xml`. You can also add it to the `footer` menu, e.g. as "Store summary".
- **Optional URL redirect:** *Online Store › Navigation › URL redirects*: `/llms.txt` → `/pages/llms`.
  - Shopify only applies redirects to paths that would otherwise 404, and the target is served as HTML, not `text/plain`.
  - `llms.txt` is an informal convention. Crawlers and assistants may never request it or follow the redirect.
  - Treat it as a convenience, not a ranking factor. The useful content is the server‑rendered pages themselves.

### 12. Payments, shipping, taxes and policies

- Set these up as the business requires: a payment provider, shipping zones/rates or local delivery, taxes, and refund/privacy/terms/shipping policies.
- The theme makes no delivery, stock or price promises.

### 13. Pre‑opening checks (password still on)

1. **Quote email delivery:**
   1. On the storefront (enter the store password), add two items with quantities on `/pages/quote` and send the request with test details (no patient data).
   2. Confirm the email arrives at the **Sender email** inbox, and check the spam folder too.
   3. Repeat with the form on `/pages/contact`.
2. **Stock at every location:**
   1. Open *Products › Inventory* and select **each location** in turn.
   2. Every variant must show tracked inventory with **0 available**, and every variant must have *Continue selling when out of stock* **off**.
   3. A spreadsheet check is quicker: *Products › Export* (all products) shows the selling policy per variant; *Products › Inventory › Export* shows quantities per location.
   4. Fix any location or variant that differs before opening.
3. **No free orders:**
   1. Open a few product pages (nail, plate, screw). Each should show "Price on quotation", no price and no *Add to cart*.
   2. Open `/cart`: no checkout button should appear for quote‑only items.
4. **Search:** search for a catalogue number (e.g. `S23.DRALP`) and a name (e.g. `locking bolt`). Quote‑only products must appear.
5. **Pages:** confirm the FAQ, catalogue index, contact, quote and llms pages use their templates (step 9).
6. **Shipping/delivery:** only if any product is priced, place a test order with a test payment gateway and confirm delivery rates and taxes.

### 14. Open the store

- Turn off password protection only after step 13 passes.

### 15. After launch

- Verify the domain in Google Search Console.
- Submit `https://<domain>/sitemap.xml`.
- Test a product URL with the Rich Results Test.

### Optional metafields

In *Settings › Custom data › Products*:

- `custom.catalogue_page` (integer) overrides the catalogue page shown.
- `custom.summary` (multi‑line text) overrides the product summary.

Neither is required.

### Turning on online selling for one product later

Only do this when the client confirms the price and stock:

1. Set a price (> 0) on **every** variant and the real stock at the fulfilling location.
2. **Remove the `quote-only` tag.**
3. Make sure shipping and payments are set up (step 12).

The product page then shows the price, *Add to cart* and Shopify checkout.

- Products priced at 0, out of stock with *deny*, or tagged `quote-only` stay quote‑only.
- To switch online selling off store‑wide, untick *Theme settings › Selling & quotes › Enable native checkout for priced items*.
- Turn on *Show price and stock filters* and add the Price/Availability filters only once enough products are priced.

---

## Open items that need the client

- **Prices:** none are printed in the catalogue, so every product is quote‑only.
- **Street address and WhatsApp number:** not in the catalogue, so both are left empty.
- **Catalogue numbers to confirm:**
  - 39 codes are printed on more than one variant or product.
  - 30 variants have no printed code.
  - 9 variant rows carry a suffix that does not match their printed material.
  - All of these are reproduced as printed; see `docs/DATA_REPORT.md`.
- **Photos** come from the catalogue PDF, upscaled to 1200 px. Original manufacturer photos would look sharper.
- **Domain:** the catalogue prints `www.elraphaorthomed.com`. Connect it in *Settings › Domains*.

---

## Local preview (no Shopify account needed)

The preview renders the real theme files with LiquidJS and the real product CSV.

### From the project folder

```
cd tools/preview
npm install            # first time only
node server.js 9292    # open http://localhost:9292
```

### From the delivered archives (portable)

1. Create an empty folder, e.g. `elrapha-preview`.
2. Extract **both** `elrapha-storefront-source.zip` and `elrapha-import.zip` into that **same** folder. Both use the same root‑relative paths. The import zip adds the `import/` folder, including `import/product-images/`, which the preview needs for photos and collections. If asked about files present in both, overwrite; they are identical.
3. Check that the folder now contains `theme/`, `tools/`, `work/preview-products.csv` and `import/product-images/`.
4. Start the preview:
   ```
   cd elrapha-preview/tools/preview
   npm install
   node server.js 9292
   ```
   Open http://localhost:9292.

### Preview limitations

The preview is an approximation, not Shopify. Check the final result on the password‑protected store (Part B, step 13).

- **Cart and checkout:** simulated. `/checkout` shows a local stub page that only reports whether the cart would be refused or handed to Shopify checkout. It does not test payments, taxes, shipping rates, discounts, markets or Shopify's inventory reservations.
- **Contact and quote form posts:** written to `work/preview-runtime/contact-submissions.jsonl` on your machine; no email is sent. This runtime folder is excluded from the delivered archives. Set `PREVIEW_SUBMISSIONS` to log somewhere else.
- **Search & Discovery:** predictive search and filters are emulated from the CSV.
- **robots.txt:** emulates Shopify's default output.

### Offline price demo (never import)

`work/preview-only-price-demo.csv` is a copy of the preview CSV with **one invented price** (KSh 1,500, stock 10, on *Locking Bolt 5.0mm*). It exists only to demonstrate the priced‑checkout path locally.

- It is **not** a real price.
- It must **never** be imported into Shopify.

To use it (PowerShell):

```
cd tools/preview
$env:PREVIEW_CSV = "..\..\work\preview-only-price-demo.csv"; node server.js 9393
```

### Rebuilding the data

After editing `work/verified/pNN.json`, run:

```
python tools/build_data.py
python tools/map_images.py --base /files/ --out work/preview-products.csv
```

Restart the preview after rebuilding.
