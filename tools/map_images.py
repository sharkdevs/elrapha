"""Add product image URLs to the Shopify product CSV.

Usage:
  python tools/map_images.py --base "https://cdn.shopify.com/s/files/1/XXXX/XXXX/files/"
      -> import/shopify-products-with-images.csv   (upload import/product-images/* to Shopify Files first)
  python tools/map_images.py --base /files/ --out work/preview-products.csv   (local preview)

Images are matched to products by file name (<handle>.jpg, <handle>-2.jpg …) using
import/product-images-manifest.csv. Rows for extra images are appended after a product's variant rows,
as required by Shopify's CSV format.
"""
import argparse, csv, os, sys
from collections import defaultdict

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ap = argparse.ArgumentParser()
ap.add_argument("--base", required=True, help="URL prefix the image file names are appended to")
ap.add_argument("--csv", default=os.path.join(ROOT, "import", "shopify-products.csv"))
ap.add_argument("--manifest", default=os.path.join(ROOT, "import", "product-images-manifest.csv"))
ap.add_argument("--out", default=os.path.join(ROOT, "import", "shopify-products-with-images.csv"))
a = ap.parse_args()
base = a.base if a.base.endswith("/") else a.base + "/"

images = defaultdict(list)
with open(a.manifest, encoding="utf-8") as f:
    for m in csv.DictReader(f):
        if not os.path.exists(os.path.join(ROOT, "import", "product-images", m["filename"])):
            sys.exit(f"Missing image file: {m['filename']}")
        images[m["handle"]].append(m)
for h in images: images[h].sort(key=lambda m: int(m["position"]))

with open(a.csv, encoding="utf-8") as f:
    r = csv.DictReader(f); header = r.fieldnames; rows = list(r)

out, by_handle = [], defaultdict(list)
for row in rows: by_handle[row["URL handle"]].append(row)
missing = []
for handle, prow in by_handle.items():
    imgs = images.get(handle, [])
    if not imgs: missing.append(handle)
    for i, row in enumerate(prow):
        if i == 0 and imgs:
            row["Product image URL"] = base + imgs[0]["filename"]; row["Image position"] = "1"; row["Image alt text"] = imgs[0]["alt"]
        out.append(row)
    for m in imgs[1:]:
        extra = {h: "" for h in header}
        extra.update({"URL handle": handle, "Product image URL": base + m["filename"], "Image position": m["position"], "Image alt text": m["alt"]})
        out.append(extra)

os.makedirs(os.path.dirname(a.out), exist_ok=True)
with open(a.out, "w", newline="", encoding="utf-8") as f:
    w = csv.DictWriter(f, fieldnames=header); w.writeheader(); w.writerows(out)
print(f"{a.out}: {len(by_handle)} products, {sum(len(v) for v in images.values())} images, {len(missing)} without image")
if missing: print("No image:", ", ".join(missing))
