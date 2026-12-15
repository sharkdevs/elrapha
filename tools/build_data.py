"""Build Shopify import data from the verified catalogue records.

Inputs : work/verified/pNN.json (visually verified records), work/draft_cards.json (order),
         work/crops/<id>.png (+ work/sr/<id>.png super-resolved versions when available).
Outputs: import/shopify-products.csv               – product CSV (no image URLs; importable as-is)
         import/product-images/<handle>[-n].jpg    – 1200x1200 product photos
         import/product-images-manifest.csv        – handle, position, filename, alt (used by map_images.py)
         import/collections.json / pages.json / navigation.json + import/pages/*.html
         docs/DATA_REPORT.md                       – verification report (anomalies, merges, duplicate SKUs)
Run:     python tools/build_data.py [--allow-missing] [--no-images]
"""
import csv, glob, html, json, os, re, sys, itertools
from collections import OrderedDict, defaultdict

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
W = os.path.join(ROOT, "work")
IMP = os.path.join(ROOT, "import")
DOCS = os.path.join(ROOT, "docs")
IMG_DIR = os.path.join(IMP, "product-images")
os.makedirs(IMG_DIR, exist_ok=True); os.makedirs(os.path.join(IMP, "pages"), exist_ok=True); os.makedirs(DOCS, exist_ok=True)

ALLOW_MISSING = "--allow-missing" in sys.argv
NO_IMAGES = "--no-images" in sys.argv
VENDOR = "Elrapha Orthomed Supplies"
CATEGORY = "Business & Industrial > Medical > Medical Supplies"
CATALOGUE = "Elrapha Orthomed Supplies Trauma Product Catalogue"

# ---------------------------------------------------------------- load
draft = json.load(open(os.path.join(W, "draft_cards.json"), encoding="utf-8"))
verified = {}
for f in sorted(glob.glob(os.path.join(W, "verified", "p*.json"))):
    for r in json.load(open(f, encoding="utf-8")):
        verified[r["id"]] = r
missing = [d["id"] for d in draft if d["id"] not in verified]
if missing and not ALLOW_MISSING:
    sys.exit(f"Missing verified records: {missing}")
records = [verified[d["id"]] for d in draft if d["id"] in verified]

# ---------------------------------------------------------------- classification
SYSTEMS = OrderedDict([
    ("nail", dict(type="Intramedullary Interlocking Nail", label="Intramedullary Interlocking Nails", handle="intramedullary-interlocking-nails", noun="intramedullary interlocking nail")),
    ("bolt", dict(type="Interlocking Bolt & Nail Cap", label="Interlocking Bolts & Nail Caps", handle="interlocking-bolts-nail-caps", noun="interlocking bolt / nail cap")),
    ("neck", dict(type="Femoral Neck System", label="Femoral Neck System", handle="femoral-neck-system", noun="femoral neck system component")),
    ("locked", dict(type="Locked Plate", label="Locked Plating System", handle="locked-plating-system", noun="locked plate")),
    ("nonlocked", dict(type="Non-Locked Plate", label="Non-Locked Plating System", handle="non-locked-plating-system", noun="non-locked plate")),
    ("lscrew", dict(type="Locked Screw", label="Locked Screws", handle="locked-screws", noun="locked screw")),
    ("nlscrew", dict(type="Non-Locked Screw", label="Non-Locked Screws", handle="non-locked-screws", noun="non-locked screw")),
])

def system_key(r):
    p = r["pdf_page"]; g = (r.get("group_header") or "").upper()
    if p <= 12: return "nail"
    if p <= 15: return "bolt"
    if p == 16: return "neck"
    if p <= 35: return "locked"
    if p <= 47: return "nonlocked"
    if "NON" in g: return "nlscrew"
    return "lscrew"

BONES = OrderedDict([
    ("clavicle", "Clavicle"), ("humerus", "Humerus"), ("radius-ulna", "Radius & Ulna"), ("wrist-carpal", "Wrist & Carpal"),
    ("pelvis-acetabulum", "Pelvis & Acetabulum"), ("femur", "Femur"), ("tibia", "Tibia"), ("fibula", "Fibula"),
    ("foot", "Foot (Tarsal & Metatarsal)"), ("calcaneum", "Calcaneum"),
])
HEADER_BONE = [("CLAVICLE", "clavicle"), ("HUMERUS", "humerus"), ("RADIUS", "radius-ulna"), ("ULNA", "radius-ulna"), ("CARPAL", "wrist-carpal"),
               ("PELVI", "pelvis-acetabulum"), ("FEMUR", "femur"), ("TIBIA", "tibia"), ("FIBULA", "fibula"), ("TARSAL", "foot"),
               ("METATARSAL", "foot"), ("CALCANE", "calcaneum")]

def bones_of(r):
    g = (r.get("group_header") or "").upper()
    if r["pdf_page"] <= 8:  # nail pages: anatomy is in the product name / indications
        g = (r["name"] + " " + " ".join(r.get("indications") or [])).upper()
        if "GAM" in g or "PFNA" in g or "SUPRACONDYLAR" in g: g += " FEMUR"
    out = []
    for key, b in HEADER_BONE:
        if key in g and b not in out: out.append(b)
    return out

def title_case_header(g):
    return " ".join(w.capitalize() if w not in ("/", "&") else w for w in (g or "").replace(",", ", ").split()).replace(" ,", ",")

# ---------------------------------------------------------------- helpers
def slug(s):
    s = s.lower().replace("&", " and ").replace("°", "-degree").replace("1/3rd", "one-third")
    s = re.sub(r"(\d)\.(\d)", r"\1-\2", s)
    s = re.sub(r"[^a-z0-9]+", "-", s).strip("-")
    return re.sub(r"-+", "-", s)

def clean(s):
    return re.sub(r"\s+", " ", (s or "").replace("\ufffd", "°")).strip()

def split_codes(s):  # "/" separates codes unless it is part of a size such as "1/3"
    if not s: return []
    parts = re.split(r"\s*/\s*(?=S23\.|[A-Z]{2,})", s.strip())
    return [p.strip() for p in parts if p.strip()]

def code_side(code):
    m = re.search(r"([LR])(SS|TT)$", code)
    return {"L": "Left", "R": "Right"}.get(m.group(1)) if m else None

def materials_from_text(t):
    t = (t or "").upper(); out = []
    if "STAINLESS" in t or "S.S" in t or re.search(r"\bSS\b", t): out.append("Stainless Steel")
    if "TITANIUM" in t: out.append("Titanium")
    return out

def spec(r, *labels):
    for s in r["specs"]:
        if s["label"].lower() in [l.lower() for l in labels]: return clean(s["value"])
    return ""

def esc(s): return html.escape(clean(s), quote=False)

# ---------------------------------------------------------------- products (merge true duplicates)
products = OrderedDict()   # key -> product dict
for r in records:
    sk = system_key(r)
    name = clean(r["name"]).replace("�", "°")
    key = (sk, name.lower(), clean(r.get("codes_ss_printed")), clean(r.get("codes_tit_printed")))
    if key in products:
        p = products[key]
        p["sources"].append(r)
        for b in bones_of(r):
            if b not in p["bones"]: p["bones"].append(b)
        continue
    products[key] = dict(system=sk, name=name, sources=[r], bones=bones_of(r))
products = list(products.values())

# title collisions across systems -> qualify with system label
by_title = defaultdict(list)
for p in products: by_title[p["name"].lower()].append(p)
for t, group in by_title.items():
    if len(group) > 1:
        for p in group:
            p["title"] = f'{p["name"]} – {SYSTEMS[p["system"]]["label"]}'
for p in products:
    p.setdefault("title", p["name"])
    p["handle"] = slug(p["title"])
seen = defaultdict(int)
for p in products:
    seen[p["handle"]] += 1
    if seen[p["handle"]] > 1: p["handle"] += f'-{seen[p["handle"]]}'

# ---------------------------------------------------------------- variants
def build_variants(p):
    r = p["sources"][0]
    ss, tt = split_codes(r.get("codes_ss_printed")), split_codes(r.get("codes_tit_printed"))
    sides = r.get("side_options") or []
    versions = r.get("length_options") or []
    mats = []
    if ss or tt:
        if ss: mats.append(("Stainless Steel", ss))
        if tt: mats.append(("Titanium", tt))
    else:
        for m in materials_from_text(spec(r, "Material")): mats.append((m, []))
    options = []
    if mats: options.append(("Material", [m for m, _ in mats]))
    if sides: options.append(("Side", sides))
    if versions: options.append(("Version", versions))
    variants = []
    mat_list = mats or [(None, [])]
    for (m, codes) in mat_list:
        for side in (sides or [None]):
            for ver in (versions or [None]):
                sku = ""
                if codes:
                    if side and len(codes) >= 2:
                        sku = codes[0] if side == "Left" else codes[1]
                    elif side and len(codes) == 1:
                        cs = code_side(codes[0])
                        sku = codes[0] if (cs is None or cs == side) else ""
                    else:
                        sku = codes[0] if len(set(codes)) == 1 or len(codes) == 1 else " / ".join(codes)
                vals = [v for v in (m, side, ver) if v]
                variants.append(dict(values=vals, sku=sku))
    return options, variants

for p in products:
    p["options"], p["variants"] = build_variants(p)

# ---------------------------------------------------------------- related catalogue items (screws / bolts)
DIA = r"(\d+(?:\.\d+)?)\s*mm"
def screw_key(text):
    t = text.lower(); m = re.search(DIA, t)
    if not m: return None
    d = float(m.group(1))
    if "locking bolt" in t or (" bolt" in t and "helical" not in t): kind = "bolt"
    elif "cortex locked" in t or "cortical locked" in t: kind = "cortex-locked"
    elif "cancellous locked" in t: kind = "cancellous-locked"
    elif "cannulated cancellous" in t: kind = "cannulated-cancellous"
    elif "cortical screw" in t or "cortex screw" in t: kind = "cortical"
    elif "cancellous screw" in t: kind = "cancellous"
    elif "malleolar" in t: kind = "malleolar"
    else: return None
    return (kind, d)

screw_index = defaultdict(list)
for p in products:
    if p["system"] in ("lscrew", "nlscrew", "bolt"):
        k = screw_key(p["name"])
        if k: screw_index[k].append(p)

def related_for(p):
    r = p["sources"][0]; out = []
    texts = []
    v = spec(r, "Screw")
    if v: texts += [t for t in re.split(r",|\band\b", v) if t.strip()]
    lb = spec(r, "Locking Bolt")
    if lb and p["system"] in ("nail",):
        for d in re.findall(r"(\d+(?:\.\d+)?)\s*(?:mm)?", lb.split("Helical")[0]):
            texts.append(f"{d}mm locking bolt")
    for t in texts:
        k = screw_key(t)
        for q in screw_index.get(k, []):
            if q is not p and q not in out: out.append(q)
    return out

for p in products:
    p["related"] = related_for(p)

# ---------------------------------------------------------------- descriptions
def lead_for(p):
    r = p["sources"][0]; sysd = SYSTEMS[p["system"]]
    groups = []
    for s in p["sources"]:
        g = s.get("group_header")
        if g and g != "KEY SPECIFICATIONS" and title_case_header(g) not in groups: groups.append(title_case_header(g))
    txt = f'{p["title"]} is listed under {sysd["label"]} in the {CATALOGUE}'
    if groups: txt += f' ({", ".join(groups)})'
    txt += "."
    suit = spec(r, "Suitable For")
    if suit: txt += f" Catalogue indication: {suit.rstrip('.')}."
    elif r.get("indications"): txt += f' Suitable for: {", ".join(i.rstrip(".") for i in r["indications"])}.'
    mats = [v for o, vals in p["options"] if o == "Material" for v in vals]
    bits = []
    if mats: bits.append(" and ".join(m.lower() for m in mats))
    sides = [v for o, vals in p["options"] if o == "Side" for v in vals]
    if sides: bits.append("left and right versions")
    vers = [v for o, vals in p["options"] if o == "Version" for v in vals]
    if vers: bits.append(" and ".join(v.lower() for v in vers) + " versions")
    if bits: txt += " Listed in " + ", ".join(bits) + "."
    hole = spec(r, "Hole")
    if hole: txt += f" Hole options: {hole}."
    return txt

def description_html(p):
    r = p["sources"][0]
    rows = []
    for v in p["variants"]:
        if v["sku"]:
            rows.append((f'Cat. No. ({" / ".join(v["values"])})' if v["values"] else "Cat. No.", v["sku"]))
    # de-duplicate identical label/value rows (e.g. Version variants share a code)
    seen_rows, cat_rows = set(), []
    for lab, val in rows:
        lab2 = re.sub(r" / (Short|Long)\)", ")", lab)
        if (lab2, val) in seen_rows: continue
        seen_rows.add((lab2, val)); cat_rows.append((lab2, val))
    out = [f'<p class="lead">{esc(lead_for(p))}</p>', '<table class="spec-table"><tbody>']
    for lab, val in cat_rows:
        out.append(f'<tr><th scope="row">{esc(lab)}</th><td><code>{esc(val)}</code></td></tr>')
    out.append(f'<tr><th scope="row">System</th><td>{esc(SYSTEMS[p["system"]]["label"])}</td></tr>')
    if p["bones"]:
        out.append(f'<tr><th scope="row">Anatomy</th><td>{esc(", ".join(BONES[b] for b in p["bones"]))}</td></tr>')
    for s in r["specs"]:
        out.append(f'<tr><th scope="row">{esc(s["label"])}</th><td>{esc(s["value"])}</td></tr>')
    out.append("</tbody></table>")
    if r.get("indications"):
        out.append("<h3>Suitable for</h3><ul>" + "".join(f"<li>{esc(i)}</li>" for i in r["indications"]) + "</ul>")
    if p["related"]:
        out.append('<h3>Related catalogue items</h3><ul class="related-items">' + "".join(
            f'<li><a href="/products/{q["handle"]}">{esc(q["title"])}</a></li>' for q in p["related"]) + "</ul>")
    pages = sorted({int(s["printed_page"]) for s in p["sources"] if str(s.get("printed_page", "")).isdigit()})
    first = pages[0] if pages else ""
    pg_txt = ", ".join(str(x) for x in pages)
    out.append(f'<p class="catalogue-ref" data-catalogue-page="{first}">Source: {CATALOGUE}, page {pg_txt}.</p>')
    out.append('<p class="disclaimer">For use by qualified healthcare professionals. Sizes, availability and pricing are confirmed on quotation.</p>')
    return "\n".join(out)

def seo_desc(p):
    r = p["sources"][0]
    sku = next((v["sku"] for v in p["variants"] if v["sku"]), "")
    s = f'{p["title"]}'
    if sku: s += f" (Cat. No. {sku})"
    s += f' – {SYSTEMS[p["system"]]["label"].lower()}'
    suit = spec(r, "Suitable For")
    if suit: s += f" for {suit[0].lower() + suit[1:]}"
    s += ". Request a quote from Elrapha Orthomed Supplies, Kenya."
    if len(s) > 160:
        s = s[:157].rsplit(" ", 1)[0].rstrip(",;:–-") + "…"
    return s

def seo_title(p):
    # the theme appends " | <shop name>" to every title, so the brand is not repeated here
    sku = next((v["sku"] for v in p["variants"] if v["sku"]), "")
    t = f'{p["title"]} | Cat. No. {sku}' if sku else p["title"]
    return t if len(t) <= 62 else p["title"]

# ---------------------------------------------------------------- images
def build_images():
    import numpy as np, cv2
    from PIL import Image, ImageFilter
    manifest = []
    for p in products:
        for n, src in enumerate(p["sources"][:1]):  # repeats show the same photo; one image per product
            rid = src["id"]
            fn = f'{p["handle"]}.jpg'
            sr = os.path.join(W, "sr", rid + ".png"); crop = os.path.join(W, "crops", rid + ".png")
            use_sr = os.path.exists(sr) and os.path.getmtime(sr) > os.path.getmtime(crop)
            img = cv2.imread(sr if use_sr else crop)
            if rid != "p16_01":  # remove saturated blue decoration remnants (metal is unsaturated)
                hsv = cv2.cvtColor(img, cv2.COLOR_BGR2HSV)
                blue = (hsv[..., 0] >= 95) & (hsv[..., 0] <= 135) & (hsv[..., 1] > 70) & (hsv[..., 2] > 40)
                lavender = (hsv[..., 0] >= 100) & (hsv[..., 0] <= 160) & (hsv[..., 1] > 14) & (hsv[..., 2] > 175)  # faint card-border remnants
                img[blue | lavender] = 255
            im = Image.fromarray(cv2.cvtColor(img, cv2.COLOR_BGR2RGB))
            if src["pdf_page"] <= 8:  # vertical nails -> diagonal, matching the card-page photography
                im = im.rotate(52, resample=Image.BICUBIC, expand=True, fillcolor=(255, 255, 255))
            # trim white
            a = np.asarray(im.convert("L")); ys, xs = np.where(a < 245)
            if len(xs): im = im.crop((max(xs.min() - 4, 0), max(ys.min() - 4, 0), min(xs.max() + 5, im.width), min(ys.max() + 5, im.height)))
            S, box = 1200, 1010
            scale = min(box / im.width, box / im.height)
            nw, nh = max(1, round(im.width * scale)), max(1, round(im.height * scale))
            im = im.resize((nw, nh), Image.LANCZOS)
            if not use_sr or scale > 1.2:
                im = im.filter(ImageFilter.UnsharpMask(radius=1.6, percent=60, threshold=2))
            canvas = Image.new("RGB", (S, S), (255, 255, 255))
            canvas.paste(im, ((S - nw) // 2, (S - nh) // 2))
            canvas.save(os.path.join(IMG_DIR, fn), "JPEG", quality=86, optimize=True, progressive=True)
            alt = f'{p["title"]} – {SYSTEMS[p["system"]]["noun"]} ({VENDOR} catalogue photo)'
            manifest.append(dict(handle=p["handle"], position=n + 1, filename=fn, alt=alt, source=rid, super_resolved=use_sr))
    with open(os.path.join(IMP, "product-images-manifest.csv"), "w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, fieldnames=list(manifest[0].keys())); w.writeheader(); w.writerows(manifest)
    return manifest

# ---------------------------------------------------------------- CSV
HEADER = "Title,URL handle,Description,Vendor,Product category,Type,Tags,Published on online store,Status,SKU,Variant Barcodes,Option1 name,Option1 value,Option1 Linked To,Option2 name,Option2 value,Option2 Linked To,Option3 name,Option3 value,Option3 Linked To,Price,Compare-at price,Cost per item,Charge tax,Tax code,Unit price total measure,Unit price total measure unit,Unit price base measure,Unit price base measure unit,Inventory tracker,Inventory quantity,Continue selling when out of stock,Weight value (grams),Weight unit for display,Requires shipping,Fulfillment service,Product image URL,Image position,Image alt text,Variant image URL,Gift card,SEO title,SEO description,Google Shopping / Google product category,Google Shopping / Gender,Google Shopping / Age group,Google Shopping / Manufacturer part number (MPN),Google Shopping / Ad group name,Google Shopping / Ads labels,Google Shopping / Condition,Google Shopping / Custom product,Google Shopping / Custom label 0,Google Shopping / Custom label 1,Google Shopping / Custom label 2,Google Shopping / Custom label 3,Google Shopping / Custom label 4".split(",")

def csv_rows():
    rows = []
    for p in products:
        tags = [f"bone-{b}" for b in p["bones"]] + ["quote-only"]
        opts = p["options"]
        for i, v in enumerate(p["variants"]):
            row = {h: "" for h in HEADER}
            row["URL handle"] = p["handle"]
            if i == 0:
                row.update({"Title": p["title"], "Description": description_html(p), "Vendor": VENDOR, "Product category": CATEGORY,
                            "Type": SYSTEMS[p["system"]]["type"], "Tags": ", ".join(tags), "Published on online store": "TRUE",
                            "Status": "Active", "Gift card": "FALSE", "SEO title": seo_title(p), "SEO description": seo_desc(p)})
            if opts:
                for k, (oname, _) in enumerate(opts):
                    if i == 0: row[f"Option{k + 1} name"] = oname
                    row[f"Option{k + 1} value"] = v["values"][k]
            else:
                if i == 0: row["Option1 name"] = "Title"
                row["Option1 value"] = "Default Title"
            row.update({"SKU": v["sku"], "Price": "0.00", "Charge tax": "TRUE", "Inventory tracker": "shopify", "Inventory quantity": "0",
                        "Continue selling when out of stock": "DENY", "Requires shipping": "TRUE", "Fulfillment service": "manual"})
            rows.append(row)
    return rows

def write_csv(path, rows):
    with open(path, "w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, fieldnames=HEADER, quoting=csv.QUOTE_MINIMAL); w.writeheader(); w.writerows(rows)

# ---------------------------------------------------------------- collections
def count(pred): return sum(1 for p in products if pred(p))
def bones_in(sk): return [BONES[b] for b in BONES if any(b in p["bones"] for p in products if p["system"] == sk)]

def coll_body(paras): return "".join(f"<p>{x}</p>" for x in paras)

collections = []
SYS_TEXT = {
    "nail": ["Intramedullary interlocking nails from the Elrapha Orthomed Supplies trauma catalogue, for the humerus, radius and ulna, femur and tibia – including helical-blade humerus nails, GAM / PFNA proximal femur nails, antegrade, retrograde and supracondylar femur nails, reconstruction nails, K-nails, elastic nails and tibia nails.",
             "Each product page lists the printed catalogue numbers (stainless steel and titanium where printed), nail diameters, nail lengths, locking bolt sizes and the catalogue indications."],
    "bolt": ["Interlocking (locking) bolts and nail caps listed with the intramedullary nail range: locking bolts from 3.0mm to 7.0mm (cannulated and solid where printed), GAM nail bolts, helical blade locking bolts and nail caps.",
             "Use the catalogue number and the printed length ranges to build your quotation."],
    "neck": ["Femoral neck system components listed in the Elrapha Orthomed Supplies catalogue: bolts, locking and antirotational screws and the femoral neck locked plate."],
    "locked": ["Anatomical and straight locked plates for the clavicle, humerus, radius and ulna, carpal bones, pelvis and acetabulum, femur, tibia, fibula, tarsal and metatarsal bones and the calcaneum.",
               "Each plate is offered in stainless steel and titanium. Left / right versions, catalogue numbers, the screws listed for the plate and hole options are shown where the catalogue prints them."],
    "nonlocked": ["Conventional (non-locked) plates for the clavicle, humerus, radius and ulna, femur, tibia, fibula, pelvis and acetabulum and the calcaneum – including DCP, LC-DCP, reconstruction, tubular, T, L, buttress, condylar, DHS and angled blade plates.",
                  "Each product page lists the printed catalogue numbers, compatible screw sizes and hole options."],
    "lscrew": ["Locked screws listed in the catalogue: cortex and cancellous locked screws from 2.7mm to 6.5mm with hex-drive and star-drive length ranges, spacer locked screws and the mounting block."],
    "nlscrew": ["Non-locked screws listed in the catalogue: cortical screws (2.0mm to 4.5mm), cancellous screws (4.0mm and 6.5mm), cannulated cancellous screws, malleolar screws, dynamic compression (DHS) screws, lag screws and washers."],
}
for sk, sd in SYSTEMS.items():
    n = count(lambda p: p["system"] == sk)
    collections.append(dict(handle=sd["handle"], title=sd["label"], kind="system",
        body_html=coll_body(SYS_TEXT[sk]), rules=[dict(column="type", relation="equals", condition=sd["type"])], disjunctive=False, sort_order="manual",
        seo_title=f'{sd["label"]} | Orthopaedic Implants Kenya',
        seo_description=(f'{n} {sd["label"].lower()} from the Elrapha Orthomed Supplies trauma catalogue with catalogue numbers, sizes and specifications. Request a quote.')[:160],
        products_count=n))
n_scr = count(lambda p: p["system"] in ("lscrew", "nlscrew", "bolt"))
collections.append(dict(handle="orthopaedic-screws", title="Screws, Bolts & Nail Caps", kind="system",
    body_html=coll_body(["All screws, interlocking bolts, nail caps and washers from the Elrapha Orthomed Supplies trauma catalogue in one place – locked and non-locked screws, cannulated and solid locking bolts and accessories.",
                         "Search by diameter (e.g. 3.5mm) or catalogue number to find the exact item and add quantities to your quotation."]),
    rules=[dict(column="type", relation="equals", condition=t) for t in ("Locked Screw", "Non-Locked Screw", "Interlocking Bolt & Nail Cap")], disjunctive=True, sort_order="manual",
    seo_title="Orthopaedic Screws, Locking Bolts & Nail Caps",
    seo_description=f"{n_scr} orthopaedic screws, interlocking bolts and nail caps with catalogue numbers and length ranges. Request a quote from Elrapha Orthomed Supplies.",
    products_count=n_scr))
for b, label in BONES.items():
    n = count(lambda p: b in p["bones"])
    if not n: continue
    systems = [SYSTEMS[sk]["label"].lower() for sk in SYSTEMS if any(b in p["bones"] and p["system"] == sk for p in products)]
    collections.append(dict(handle=f"{b}-implants", title=f"{label} Implants", kind="anatomy",
        body_html=coll_body([f"Orthopaedic trauma implants listed for the {label.lower()} in the Elrapha Orthomed Supplies catalogue: {', '.join(systems)}.",
                             "Compare the implants listed, check the printed catalogue numbers and request one quotation for everything you need."]),
        rules=[dict(column="tag", relation="equals", condition=f"bone-{b}")], disjunctive=False, sort_order="manual",
        seo_title=f"{label} Implants – Plates, Nails & Screws",
        seo_description=f"{n} {label.lower()} implants from the Elrapha Orthomed Supplies trauma catalogue with catalogue numbers and specifications. Request a quote."[:160],
        products_count=n))
# manual product order = catalogue order
order = [p["handle"] for p in products]
for c in collections: c["product_order"] = "catalogue (CSV) order"

# ---------------------------------------------------------------- pages
ABOUT = """<p>Elrapha Orthomed Supplies is committed to providing high-quality orthopaedic implants and medical devices that meet international standards of safety, reliability, and performance. We partner with healthcare professionals and institutions to deliver innovative trauma and orthopaedic solutions that improve patient outcomes while remaining affordable and accessible.</p>
<p>Our extensive product portfolio is designed to support surgeons, hospitals, and healthcare providers with dependable implants and instruments for trauma and reconstructive procedures. Through exceptional customer service, timely distribution, and a commitment to excellence, we continue to strengthen healthcare delivery across Kenya and the East African region.</p>
<h2>Our vision</h2>
<p>To be the leading provider of quality Orthopaedic solutions in East Africa.</p>
<h2>Our mission</h2>
<p>To import and distribute safe, affordable, and world class medical devices to all hospitals across Kenya.</p>
<h2>Our values</h2>
<ul><li>Integrity</li><li>Quality</li><li>Customer Care</li><li>Innovation</li></ul>
<h2>Our purpose</h2>
<p>Improving mobility and quality of life for patients.</p>
<h2>Our commitment</h2>
<ul>
<li><strong>Quality assured</strong> – products manufactured to international standards.</li>
<li><strong>Trusted partner</strong> – reliable supply and support you can trust.</li>
<li><strong>Timely delivery</strong> – efficient logistics for on-time delivery.</li>
<li><strong>Expert support</strong> – dedicated team offering technical assistance.</li>
<li><strong>Focus on care</strong> – solutions that improve patient outcomes.</li>
</ul>
<h2>What we supply</h2>
<p>Our trauma product catalogue covers {n_products} products: {sys_counts}. Browse by system or by bone, search by catalogue number and send one quotation request for everything you need.</p>
<p><em>Supporting Mobility, Enhancing Care. Precision. Innovation. Quality.</em></p>"""

sys_counts = ", ".join(f'<a href="/collections/{SYSTEMS[sk]["handle"]}">{SYSTEMS[sk]["label"].lower()}</a> ({count(lambda p, sk=sk: p["system"] == sk)})' for sk in SYSTEMS)
about_html = ABOUT.replace("{n_products}", str(len(products))).replace("{sys_counts}", sys_counts)

pages = [
    dict(handle="about-us", title="About Elrapha Orthomed Supplies", template_suffix="", body_html=about_html,
         seo_title="About Elrapha Orthomed Supplies | Orthopaedic Implants Kenya",
         seo_description="Elrapha Orthomed Supplies imports and distributes orthopaedic trauma implants – nails, plates and screws – to hospitals across Kenya and East Africa."),
    dict(handle="contact", title="Contact us", template_suffix="contact",
         body_html="<p>Call, email or send a message – our team will respond to product, catalogue and quotation enquiries.</p>",
         seo_title="Contact Elrapha Orthomed Supplies | Phone 0119 277 429",
         seo_description="Contact Elrapha Orthomed Supplies: phone 0119 277 429, email elraphaorthomed@gmail.com. Orthopaedic trauma implants for hospitals in Kenya."),
    dict(handle="quote", title="Request a quotation", template_suffix="quote",
         body_html="<p>Build one list of implants with quantities, side, material and size notes, then send it to Elrapha Orthomed Supplies in one step. Your list is saved in this browser.</p>",
         seo_title="Request a Quotation | Elrapha Orthomed Supplies", seo_description="Send one quotation request for orthopaedic implants with quantities, sizes and catalogue numbers to Elrapha Orthomed Supplies.", noindex=True),
    dict(handle="catalogue-index", title="Catalogue index", template_suffix="catalogue-index",
         body_html=f"<p>Every product in the Elrapha Orthomed Supplies trauma catalogue on one page – {len(products)} products with their catalogue numbers, system, anatomy and catalogue page. Filter the table, then add items straight to your quotation list.</p>",
         seo_title="Trauma Implant Catalogue Index – Printed Catalogue Numbers",
         seo_description=f"All {len(products)} orthopaedic trauma implants with their printed catalogue numbers, system, anatomy and catalogue page. Filter the list and add items to a quotation request."),
    dict(handle="faq", title="Frequently asked questions", template_suffix="faq",
         body_html="<p>Answers to common questions about our catalogue, catalogue numbers and quotations.</p>",
         seo_title="FAQ – Ordering Orthopaedic Implants | Elrapha Orthomed Supplies",
         seo_description="How to read Elrapha catalogue numbers, request a quotation, choose stainless steel or titanium and contact Elrapha Orthomed Supplies."),
    dict(handle="llms", title="Elrapha Orthomed Supplies – summary for AI assistants", template_suffix="llms",
         body_html="<p>Plain-text summary of this store for AI assistants and crawlers.</p>",
         seo_title="Elrapha Orthomed Supplies – plain-text summary", seo_description="Plain-text summary of Elrapha Orthomed Supplies and its orthopaedic trauma implant catalogue."),
]
for pg in pages:
    with open(os.path.join(IMP, "pages", pg["handle"] + ".html"), "w", encoding="utf-8") as f: f.write(pg["body_html"])

navigation = {
    "footer": [dict(title="About us", url="/pages/about-us"), dict(title="Catalogue index", url="/pages/catalogue-index"),
               dict(title="Request a quotation", url="/pages/quote"), dict(title="FAQ", url="/pages/faq"),
               dict(title="Contact", url="/pages/contact"), dict(title="Search", url="/search")],
    "main-menu": [dict(title=c["title"], url=f'/collections/{c["handle"]}') for c in collections if c["kind"] == "system" and c["handle"] != "orthopaedic-screws"]
                 + [dict(title="Catalogue index", url="/pages/catalogue-index"), dict(title="About", url="/pages/about-us"), dict(title="Contact", url="/pages/contact")],
}

# ---------------------------------------------------------------- report
def report():
    L = ["# Catalogue data verification report", "",
         f"Source: `Elrapha orthomed Catalogue -compressed.pdf` (54 pages). Every product page (3–53) was rendered, OCR'd and then read visually; codes were transcribed character by character from zoomed page images.", "",
         f"- Catalogue records: **{len(records)}** (pages 3–53)", f"- Shopify products after merging exact repeats: **{len(products)}**",
         f"- Variants: **{sum(len(p['variants']) for p in products)}**", f"- Collections: **{len(collections)}** ({sum(1 for c in collections if c['kind']=='system')} systems, {sum(1 for c in collections if c['kind']=='anatomy')} anatomy)", ""]
    L += ["## Products per system", "", "| System | Products |", "|---|---|"]
    for sk, sd in SYSTEMS.items(): L.append(f"| {sd['label']} | {count(lambda p, sk=sk: p['system']==sk)} |")
    L += ["", "## Merged repeats (same title, same codes, same system → one product)", ""]
    for p in products:
        if len(p["sources"]) > 1:
            L.append(f"- **{p['title']}** – " + ", ".join(f"{s['id']} (p.{s['printed_page']}, {s.get('group_header')})" for s in p["sources"]))
    L += ["", "## Titles qualified with their system (same printed title in two systems)", ""]
    for p in products:
        if p["title"] != p["name"]: L.append(f"- {p['name']} → **{p['title']}** ({p['sources'][0]['id']})")
    skus = defaultdict(list)
    for p in products:
        for v in p["variants"]:
            if v["sku"]: skus[v["sku"]].append(f"{p['handle']} [{' / '.join(v['values'])}]")
    L += ["", "## Catalogue numbers printed for more than one variant/product (kept as printed – please confirm)", ""]
    for s, lst in sorted(skus.items()):
        if len(lst) > 1: L.append(f"- `{s}`: " + "; ".join(lst))
    L += ["", "## Variants without a printed catalogue number", ""]
    for p in products:
        miss = [" / ".join(v["values"]) for v in p["variants"] if not v["sku"]]
        if miss and any(v["sku"] for v in p["variants"]): L.append(f"- {p['title']}: {', '.join(miss)}")
    nocode = [p["title"] for p in products if not any(v["sku"] for v in p["variants"])]
    L += ["", f"Products with no printed catalogue number at all (key-specification nail pages 3–8): {', '.join(nocode)}", ""]
    L += ["## Printed anomalies and notes (verbatim from verification)", ""]
    for r in records:
        bits = [x for x in (r.get("notes"), r.get("code_label_anomaly")) if x]
        if r.get("confidence") != "high": bits.append(f"confidence: {r.get('confidence')}")
        if bits: L.append(f"- **{r['id']}** {r['name']}: " + " ".join(bits))
    if missing: L += ["", f"**Unverified records (build ran with --allow-missing): {', '.join(missing)}**"]
    open(os.path.join(DOCS, "DATA_REPORT.md"), "w", encoding="utf-8").write("\n".join(L) + "\n")

# ---------------------------------------------------------------- write
rows = csv_rows()
write_csv(os.path.join(IMP, "shopify-products.csv"), rows)
json.dump(collections, open(os.path.join(IMP, "collections.json"), "w", encoding="utf-8"), indent=1, ensure_ascii=False)
json.dump(pages, open(os.path.join(IMP, "pages.json"), "w", encoding="utf-8"), indent=1, ensure_ascii=False)
json.dump(navigation, open(os.path.join(IMP, "navigation.json"), "w", encoding="utf-8"), indent=1, ensure_ascii=False)
json.dump([dict(handle=p["handle"], title=p["title"], system=p["system"], bones=p["bones"], sources=[s["id"] for s in p["sources"]],
                variants=p["variants"], options=p["options"], related=[q["handle"] for q in p["related"]]) for p in products],
          open(os.path.join(W, "products_built.json"), "w", encoding="utf-8"), indent=1, ensure_ascii=False)
report()
if not NO_IMAGES:
    man = build_images()
    print("images", len(man), "super-resolved", sum(1 for m in man if m["super_resolved"]))
print("records", len(records), "products", len(products), "variants", sum(len(p["variants"]) for p in products), "rows", len(rows), "collections", len(collections), "missing", len(missing))
