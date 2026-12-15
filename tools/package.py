"""Rebuild the three delivery archives in dist/.

  python tools/package.py

- dist/elrapha-orthomed-theme.zip   theme files at the zip root (upload in Shopify admin)
- dist/elrapha-import.zip           import/ data and photos, the image-mapping tool, README and docs
- dist/elrapha-storefront-source.zip theme, tools, preview server, preview CSVs, verified catalogue
                                     records, docs and evidence. Photos are not repeated here: extract
                                     it into the same folder as elrapha-import.zip for the local preview.

Runtime data (work/preview-runtime/, e.g. preview contact-form posts), node_modules and
intermediate renders/crops are never packaged.
"""
from __future__ import annotations

import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DIST = ROOT / "dist"

SKIP_DIRS = {"node_modules", "__pycache__", ".git", "preview-runtime"}
SKIP_FILES = {".DS_Store", "Thumbs.db"}


def files_under(rel: str) -> list[Path]:
    base = ROOT / rel
    if base.is_file():
        return [base]
    out = []
    for p in sorted(base.rglob("*")):
        if p.is_file() and p.name not in SKIP_FILES and not (set(p.relative_to(ROOT).parts) & SKIP_DIRS):
            out.append(p)
    return out


def write_zip(target: Path, entries: list[tuple[Path, str]]) -> None:
    target.parent.mkdir(parents=True, exist_ok=True)
    tmp = target.with_suffix(".tmp")
    seen = set()
    with zipfile.ZipFile(tmp, "w", zipfile.ZIP_DEFLATED, compresslevel=9) as z:
        for src, arc in entries:
            if arc in seen:
                continue
            seen.add(arc)
            z.write(src, arc)
    tmp.replace(target)
    print(f"{target.relative_to(ROOT)}: {len(seen)} files, {target.stat().st_size:,} bytes")


def rel(p: Path) -> str:
    return p.relative_to(ROOT).as_posix()


def main() -> None:
    theme = ROOT / "theme"
    write_zip(DIST / "elrapha-orthomed-theme.zip", [(p, p.relative_to(theme).as_posix()) for p in files_under("theme")])

    shared_docs = files_under("README.md") + files_under("docs")
    import_files = files_under("import") + shared_docs + files_under("tools/map_images.py")
    write_zip(DIST / "elrapha-import.zip", [(p, rel(p)) for p in import_files])

    source = (
        files_under("README.md")
        + files_under("brand")
        + files_under("docs")
        + files_under("evidence")
        + files_under("theme")
        + [p for p in files_under("tools") if p.suffix in {".py", ".js", ".json", ".css"}]
        + files_under("work/verified")
        + files_under("work/products_built.json")
        + files_under("work/preview-products.csv")
        + files_under("work/preview-only-price-demo.csv")
    )
    bad = [rel(p) for p in source if "contact-submissions" in p.name or p.suffix == ".jsonl"]
    if bad:
        raise SystemExit(f"refusing to package runtime data: {bad}")
    write_zip(DIST / "elrapha-storefront-source.zip", [(p, rel(p)) for p in source])


if __name__ == "__main__":
    main()
