# Catalogue data verification report

Source: `Elrapha orthomed Catalogue -compressed.pdf` (54 pages). Every product page (3–53) was rendered, OCR'd and then read visually; codes were transcribed character by character from zoomed page images.

- Catalogue records: **232** (pages 3–53)
- Shopify products after merging exact repeats: **229**
- Variants: **587**
- Collections: **18** (8 systems, 10 anatomy)

## Products per system

| System | Products |
|---|---|
| Intramedullary Interlocking Nails | 32 |
| Interlocking Bolts & Nail Caps | 13 |
| Femoral Neck System | 5 |
| Locked Plating System | 95 |
| Non-Locked Plating System | 58 |
| Locked Screws | 13 |
| Non-Locked Screws | 13 |

## Data limits the storefront copy respects

These counts come from `import/shopify-products.csv`. The FAQ, homepage, catalogue index and AI summary page are worded to fit them.

- **Anatomy tags:** 190 of 229 products carry a `bone-…` tag. The other 39 have none: 13 interlocking bolts and nail caps, 13 locked screws and 13 non‑locked screws. They are listed by system, not by bone.
- **Variants without a catalogue number:** 30 variants across 16 products have no printed code. These are the 12 nail products listed below plus 4 plates with single missing sides or materials.
- **Material suffixes:** 282 codes end in `SS` and 274 in `TT`. One code, `S23.SPPT` (Spoon Plate, titanium), has neither suffix. 9 variant rows carry a suffix that does not match their printed material column:
  - `S23.STFNS8SS` on two titanium rows;
  - `DMHLPRTT` and `OT-LPTT` on stainless steel rows;
  - `S23.LCDCPNSS`, `S23.DCPNSS`, `S23.LCDCPSS` and `S23.ABP3.5SS` on titanium rows;
  - `S23.SPPT` on a titanium row.

  All of these are reproduced exactly as printed. **Never infer the material from the code alone.**
- **Duplicated codes:** 39 codes are printed on more than one variant or product (see below). A code alone does not always identify a single variant.
- **Brand and part numbers:**
  - The vendor field is `Elrapha Orthomed Supplies`, the distributor.
  - The catalogue does not name a manufacturer or brand, so structured data outputs no `brand`.
  - The printed codes are catalogue numbers. They are not confirmed manufacturer part numbers, so the CSV leaves the MPN column empty and the structured data outputs no `mpn`.
- **Prices:** none are printed in the catalogue, so every product imports as quote‑only.

## Merged repeats (same title, same codes, same system → one product)

- **Dorsal Distal Radius T-Oblique Locked Plate** – p24_01 (p.22, RADIUS BONE), p25_06 (p.23, RADIUS BONE)
- **Low Contact Dynamic Compression Plate (LC-DCP) Broad** – p43_01 (p.41, FEMUR BONE), p44_01 (p.42, TIBIA BONE)
- **Cortical Screw 3.5mm (20 TPI) (Non Self Tapping) (Self Tapping)** – p51_01 (p.49, NON-LOCKED SCREW), p52_06 (p.50, NON-LOCKED SCREW)

## Titles qualified with their system (same printed title in two systems)

- GAM Nail Bolt → **GAM Nail Bolt – Interlocking Bolts & Nail Caps** (p15_01)
- GAM Nail Bolt → **GAM Nail Bolt – Femoral Neck System** (p16_01)
- Acetabular Surface Plate → **Acetabular Surface Plate – Locked Plating System** (p26_05)
- Acetabular Surface Plate → **Acetabular Surface Plate – Non-Locked Plating System** (p47_01)

## Catalogue numbers printed for more than one variant/product (kept as printed – please confirm)

- `DHSLOPTT`: dhs-locked-plate-long-barrel-and-short-barrel [Titanium / Long Barrel]; dhs-locked-plate-long-barrel-and-short-barrel [Titanium / Short Barrel]
- `DHSPLSS`: dhs-locked-plate-long-barrel-and-short-barrel [Stainless Steel / Long Barrel]; dhs-locked-plate-long-barrel-and-short-barrel [Stainless Steel / Short Barrel]
- `OT-LPTT`: t-locked-plate-foot-plate [Stainless Steel]; t-locked-plate-foot-plate [Titanium]
- `S23.6.5CCS16TSS`: cancellous-screw-6-5mm-16mm-32mm-full-thread [Stainless Steel]; cannulated-cancellous-screw-6-5mm [Stainless Steel]
- `S23.6.5CCS16TTT`: cancellous-screw-6-5mm-16mm-32mm-full-thread [Titanium]; cannulated-cancellous-screw-6-5mm [Titanium]
- `S23.ABP3.5SS`: angled-blade-plate-any-size-d-c-hole [Stainless Steel]; 3-5mm-angle-blade [Stainless Steel]; 3-5mm-angle-blade [Titanium]
- `S23.ASPSS`: acetabular-surface-plate-locked-plating-system [Stainless Steel]; acetabular-surface-plate-non-locked-plating-system [Stainless Steel]
- `S23.ASPTT`: acetabular-surface-plate-locked-plating-system [Titanium]; acetabular-surface-plate-non-locked-plating-system [Titanium]
- `S23.CLPSS`: cloverleaf-locked-plate [Stainless Steel]; curved-locked-plate-foot-plate [Stainless Steel]; calcaneum-locked-plate [Stainless Steel]; cloverleaf-plate [Stainless Steel]
- `S23.CLPTT`: cloverleaf-locked-plate [Titanium]; curved-locked-plate-foot-plate [Titanium]; calcaneum-locked-plate [Titanium]; cloverleaf-plate [Titanium]
- `S23.CPSS`: condylar-plate-95-degree-with-blade [Stainless Steel]; calcaneum-plate [Stainless Steel]
- `S23.CPTT`: condylar-plate-95-degree-with-blade [Titanium]; calcaneum-plate [Titanium]
- `S23.DCPNSS`: dynamic-compression-plate-dcp-narrow [Stainless Steel]; dynamic-compression-plate-dcp-narrow [Titanium]
- `S23.DDRSLPSS`: dorsal-distal-radius-straight-locked-plate [Stainless Steel]; volar-juxta-articular-standard-locked-plate [Stainless Steel]
- `S23.DDRSLPTT`: dorsal-distal-radius-straight-locked-plate [Titanium]; volar-juxta-articular-standard-locked-plate [Titanium]
- `S23.DTALPLSS`: distal-tibia-anatomical-locked-plate-left-and-right [Stainless Steel / Left]; antero-lateral-distal-tibia-locked-plate [Stainless Steel / Left]
- `S23.DTALPLTT`: distal-tibia-anatomical-locked-plate-left-and-right [Titanium / Left]; antero-lateral-distal-tibia-locked-plate [Titanium / Left]
- `S23.DTALPRSS`: distal-tibia-anatomical-locked-plate-left-and-right [Stainless Steel / Right]; antero-lateral-distal-tibia-locked-plate [Stainless Steel / Right]
- `S23.DTALPRTT`: distal-tibia-anatomical-locked-plate-left-and-right [Titanium / Right]; antero-lateral-distal-tibia-locked-plate [Titanium / Right]
- `S23.FLDPLSS`: fibula-lateral-distal-locked-plate-left-and-right [Stainless Steel / Left]; fibula-lateral-distal-plate-left-and-right [Stainless Steel / Left]
- `S23.FLDPLTT`: fibula-lateral-distal-locked-plate-left-and-right [Titanium / Left]; fibula-lateral-distal-plate-left-and-right [Titanium / Left]
- `S23.FLDPRTT`: fibula-lateral-distal-locked-plate-left-and-right [Titanium / Right]; fibula-lateral-distal-plate-left-and-right [Titanium / Right]
- `S23.GNBSS`: gam-nail-bolt-interlocking-bolts-and-nail-caps [Stainless Steel]; gam-nail-bolt-femoral-neck-system [Stainless Steel]
- `S23.GNBTT`: gam-nail-bolt-interlocking-bolts-and-nail-caps [Titanium]; gam-nail-bolt-femoral-neck-system [Titanium]
- `S23.L-LPSS`: l-locked-plate-foot-plate-left-and-right [Stainless Steel / Left]; l-locked-plate-foot-plate-left-and-right [Stainless Steel / Right]
- `S23.L-LPTT`: l-locked-plate-foot-plate-left-and-right [Titanium / Left]; l-locked-plate-foot-plate-left-and-right [Titanium / Right]
- `S23.LBC7SS`: locking-bolt-7-0mm-cannulated [Stainless Steel]; locking-bolt-7-0mm-solid [Stainless Steel]
- `S23.LBC7TT`: locking-bolt-7-0mm-cannulated [Titanium]; locking-bolt-7-0mm-solid [Titanium]
- `S23.LCDCPNSS`: low-contact-dynamic-compression-plate-lc-dcp-narrow [Stainless Steel]; low-contact-dynamic-compression-plate-lc-dcp-narrow [Titanium]
- `S23.LCDCPSS`: low-contact-dynamic-compression-plate-lc-dcp-small [Stainless Steel]; low-contact-dynamic-compression-plate-lc-dcp-small [Titanium]
- `S23.OTPRFPSS`: oblique-t-locked-plate-foot-plate-left-and-right [Stainless Steel / Left]; oblique-t-locked-plate-foot-plate-left-and-right [Stainless Steel / Right]
- `S23.OTPRFPTT`: oblique-t-locked-plate-foot-plate-left-and-right [Titanium / Left]; oblique-t-locked-plate-foot-plate-left-and-right [Titanium / Right]
- `S23.RNSLC9SS`: reconstruction-nail-cannulated-solid-left-and-right [Stainless Steel / Left]; reconstruction-nail-cannulated-solid-left-and-right [Stainless Steel / Right]
- `S23.RNSLC9TT`: reconstruction-nail-cannulated-solid-left-and-right [Titanium / Left]; reconstruction-nail-cannulated-solid-left-and-right [Titanium / Right]
- `S23.RPSDCHSS`: reconstruction-plate-4-5mm-dc-hole-and-round-hole [Stainless Steel]; reconstruction-plate-3-5mm-dc-hole-and-round-hole [Stainless Steel]
- `S23.RPSDCHTT`: reconstruction-plate-4-5mm-dc-hole-and-round-hole [Titanium]; reconstruction-plate-3-5mm-dc-hole-and-round-hole [Titanium]
- `S23.SSTNS8SS`: sstn-nail-short-and-long [Stainless Steel / Short]; sstn-nail-short-and-long [Stainless Steel / Long]
- `S23.SSTNS8TT`: sstn-nail-short-and-long [Titanium / Short]; sstn-nail-short-and-long [Titanium / Long]
- `S23.STFNS8SS`: stfn-nail-short-and-long [Stainless Steel / Short]; stfn-nail-short-and-long [Stainless Steel / Long]; stfn-nail-short-and-long [Titanium / Short]; stfn-nail-short-and-long [Titanium / Long]

## Variants without a printed catalogue number

- Anatomical Proximal Humerus Locked Plate (Left & Right): Stainless Steel / Right
- Volar Extra Articular Standard Locked Plate (Left & Right): Stainless Steel / Right, Titanium / Left
- Distal Lateral Fibula Multiple Locked Plate (Left & Right): Stainless Steel / Right, Titanium / Right
- Anatomical Proximal Medial Plate (Left & Right): Stainless Steel / Left, Titanium / Left

Products with no printed catalogue number at all (key-specification nail pages 3–8): Humerus Nail Helical Blade (Long), Humerus Nail Helical Blade (Short), New GAM Nail (PFNA) (Short), New GAM Nail (PFNA) (Long), GAM Nail, Universal Femur Nail, New Antigrade Femur Nail (Long), New Antigrade Femur Nail (Short), Supracondylar Nail, Universal Tibia Nail, Xpert Tibia Nail, Humerus Multiple Locking Nail

## Printed anomalies and notes (verbatim from verification)

- **p03_01** Humerus Nail Helical Blade (Long): Printed page number shows '01.'. Bolt sub-labels reference 6.7mm, 7.5mm & 9.5mm nails although Nail Dia lists 7.0mm, 8.0mm, 9.0mm, 10.0mm (as printed). Bolt sub-label prints lowercase 'for' ('3.4mm (for 6.7mm Nail)'). Spec table identical to p03_02 (Short).
- **p03_02** Humerus Nail Helical Blade (Short): Printed page number shows '01.'. Bolt sub-labels reference 6.7mm, 7.5mm & 9.5mm nails although Nail Dia lists 7.0mm, 8.0mm, 9.0mm, 10.0mm (as printed). Bolt sub-label prints lowercase 'for' ('3.4mm (for 6.7mm Nail)'). Spec table (incl. Nail Length 190-325mm) is identical to the LONG version p03_01, which looks inconsistent for a SHORT nail; transcribed as printed.
- **p04_01** New GAM Nail (PFNA) (Short): Printed page number shows '02.'. Degree printed with a stray space before the comma ('125° , 130° & 135°'); spacing normalised.
- **p04_02** New GAM Nail (PFNA) (Long): Printed page number shows '02.'. Nail Length printed as '20.0cm to 44.0cm (Diff. 2.0mm)' - increment unit 'mm' looks like a typo for 'cm'; kept as printed.
- **p05_01** GAM Nail: Printed page number shows '03.'. Row labels printed in caps as 'PROXIMAL BOLT DIA 6.4MM', 'PROXIMAL BOLT DIA 10.7MM', 'DISTAL BOLT DIA 5.0MM'. Locking Bolt lists 6.3mm & 10.5mm while bolt-row labels say 6.4MM and 10.7MM (inconsistent as printed). 'Diff 1.0mm' printed without a period.
- **p05_02** Universal Femur Nail: Printed page number shows '03.'. Nail Dia printed as '8.0mm, 9.0mm, 10.mm' / '11.0mm, 12.0mm' - '10.mm' is a printed typo (likely 10.0mm) and there is no comma before 11.0mm; kept as printed.
- **p06_01** New Antigrade Femur Nail (Long): Printed page number shows '04.'. 'ANTIGRADE' as printed (commonly spelled 'Antegrade'). Bolt-row labels printed in caps ('PROXIMAL BOLT DIA 6.3MM', 'PROXIMAL & DISTAL BOLT DIA 5.0MM').
- **p06_02** New Antigrade Femur Nail (Short): Printed page number shows '04.'. 'ANTIGRADE' as printed (commonly spelled 'Antegrade'). Nail Length mixes '180.0mm, 200.0mm' with '240mm' (no decimal) as printed.
- **p07_01** Supracondylar Nail: Printed page number shows '05.'. Image shows LONG and SHORT versions (labelled on the image), but the title does not say SHORT & LONG, so length_options left empty.
- **p07_02** Universal Tibia Nail: Printed page number shows '05.'. Table has two rows both labelled 'PROXIMAL SCREW' (5.0mm and 5.0mm & 4.0mm); the second is likely meant to be 'DISTAL SCREW' - kept as printed.
- **p08_01** Xpert Tibia Nail: Printed page number shows '06.'. Bolt-row labels printed in caps ('PROXIMAL BOLT DIA 4.0MM', 'DISTAL BOLT DIA 5.0MM'). Nail Length increment 'Diff. 1.5cm' as printed.
- **p08_02** Humerus Multiple Locking Nail: Printed page number shows '06.'. Bolt-row labels printed in caps ('PROXIMAL BOLT DIA 4.0MM', 'DISTAL BOLT DIA 3.7MM'). Proximal bolt value printed on two lines; joined with a space.
- **p09_01** Proximal Humerus Nail: Title printed on two lines 'PROXIMAL' / 'HUMERUS NAIL' (draft OCR only captured 'HUMERUS NAIL').
- **p09_02** Elastic Nail (Flexible Nail): No Locking Bolt row (only 3 spec rows). Suitable For printed on two lines: 'Humerus, Tibia, Femur Fracture' / 'Use Pediatric Patient'. Right-hand code cell is labelled 'Cat No. SS :-' instead of 'Cat No. TIT :-' although its code S23.FNTT ends in TT (titanium).
- **p09_03** Compression Humerus Nail (Cannulated / Solid): SS code printed 'S23.CHNSSS' (all letters S, verified at 8x) while the TIT code is 'S23.CHN5TT' with digit 5; SS code is likely a typo for S23.CHN5SS - kept as printed. Nail Length printed on three lines; joined with spaces.
- **p09_04** Humerus Nail (Cannulated / Solid): Codes verified at 8x: SS 'S23.HN5SSS', TIT 'S23.HN5STT' (digit 5 after HN, then S).
- **p09_05** Humerus Locked Nail (Reamed / Unreamed): Locking Bolt starts with 6.0mm here vs 5.0mm on sibling humerus nails (as printed).
- **p10_01** Radius Ulna Nail: Codes contain a decimal point: S23.RUN1.5SS / S23.RUN1.5TT (verified at 6x).
- **p10_02** Proximal Femur Nail: Codes contain '&': S23.PFNL&LSS / S23.PFNL&LTT. Nail Diameter printed '8.0mm, 9.0mm & 10.0mm & 11.0mm, 12.0mm ,13.0mm' (mixed '&' separators and misplaced comma; spacing normalised). Suitable For mentions a long nail for shaft fracture but the title has no SHORT/LONG option.
- **p10_03** SSTN Nail (Short & Long): Nail Diameter printed with misplaced comma '12.0mm ,13.0mm' (spacing normalised). Nail Length printed on two lines 'Short - 24cm' / 'Long - 30cm To 44cm'. Single code pair covers both lengths. Crop shows both short and long nails.
- **p10_04** STFN Nail (Short & Long): TIT code printed 'S23.STFNS8SS' - identical to the SS code and ends in SS (likely typo for S23.STFNS8TT); kept as printed. Nail Diameter misplaced comma '12.0mm ,13.0mm' (spacing normalised). Nail Length printed on two lines.
- **p10_05** Easy Universal Femur Nail (Cannulated / Solid) (Left & Right): Codes are L/R pairs (EUFNLC8 = left, EUFNRC8 = right). Printed with irregular spacing: '6.0mm ,5.0mm', '12.0mm ,13.0mm', '30.0 cm To 44.0cm' (spacing normalised).
- **p11_01** New Antigrade Femur Nail (Left & Right) (Cannulated / Solid): Codes are an L/R pair (NAFNURL9 / NAFNURR9). 'ANTIGRADE' as printed (commonly 'Antegrade'). Locking Bolt 7.0mm & 5.0mm differs from the nail-page version (p06: 5.0mm & 6.3mm) - as printed.
- **p11_02** Reconstruction Nail (Cannulated / Solid) (Left & Right): Title says LEFT & RIGHT but only a single code per material is printed (no separate R code). 'intertrochanteric' printed lowercase. Nail Diameter printed with misplaced comma '12.0mm ,13.0mm' (spacing normalised). Right-hand code cell is labelled 'Cat No. SS :-' instead of 'Cat No. TIT :-' although its code S23.RNSLC9TT ends in TT (titanium).
- **p11_03** Universal Femur Nail (Cannulated / Solid): Same product name as p05_02 'Universal Femur Nail' (nail page) but with different specs (e.g. Nail Dia 8.0-12.0mm and length 26-40cm on p05) - possibly a different variant.
- **p11_04** K-Nail: Row labelled 'LOCKING BOLT' lists 6.0mm-13.0mm, which look like nail diameters (K-nail has no locking bolts and there is no Nail Diameter row) - kept as printed. Value printed '8.0mm,9.0mm' without space (normalised). Only 3 spec rows.
- **p12_02** Supracondylar Nail (DIMSC Nail): Nail Diameter value prints '12.0MM' in upper case (others 'mm'); transcribed as printed.
- **p12_03** DIMSC Locked Nail: Printed codes 'STFNSS' / 'STFNTT' lack the 'S23.' prefix used everywhere else and look like STFN (subtrochanteric femoral nail) codes rather than DIMSC; Suitable For is 'Subtrochanteric Fracture'. Title/code/spec mismatch possible in source; transcribed as printed. Printed spacing irregular ('12.0mm ,13.0mm', '35.0cm(Diff.5.0cm)'), normalised.
- **p12_04** Xpert Tibia Nail (Cannulated / Solid): Nail Length printed as '26.0 cm To 40.0cm ( Diff. 2.0cm )'; spacing normalised.
- **p12_05** Universal Tibia Nail (Cannulated / Solid): Nail Length printed as '26.0 cm To 40.0cm ( Diff. 2.0cm )'; spacing normalised.
- **p13_01** Interlocking Nail Cap: Length value prints '5.0m' (apparent typo for 5.0mm; image captions read '5.0MM'); transcribed as printed. Group header reads 'NON-LOCKED SCREW' for a nail cap; 'Size' row value is 'Nail & Bone Fixation' (a use description rather than a size).
- **p14_01** Locking Bolt - 5.0mm: Badge number printed '05' continues the numbering from p13 (whose last card, LOCKING BOLT - 4.0MM, is also badged '05'), so badge '05' appears twice in the catalogue; transcribed as printed.
- **p14_04** Locking Bolt - 7.0mm (Cannulated): Same catalogue codes (S23.LBC7SS / S23.LBC7TT) are printed for p14_05 LOCKING BOLT - 7.0MM ( SOLID ), which has a different length range; codes are not unique between the cannulated and solid 7.0mm bolts.
- **p14_05** Locking Bolt - 7.0mm (Solid): Printed codes S23.LBC7SS / S23.LBC7TT are identical to p14_04 LOCKING BOLT - 7.0MM ( CANNULATED ) (the 'C' in LBC elsewhere denotes the cannulated/solid series); duplicate codes in source, transcribed as printed.
- **p15_01** GAM Nail Bolt: Same product title and codes (S23.GNBSS / S23.GNBTT) are printed again on p16 (card 01, group FEMUR BONE). Length values printed without decimals ('75mm To 120mm ( Diff. 5mm )'); transcribed as printed. Badge numbering restarts at 01 on this page.
- **p15_03** Nail Cap For GAM Nail: TIT code is printed 'S23.NCGNSTT' (with an extra 'S' before 'TT', unlike the SS code 'S23.NCGNSS' and the usual SS/TT pattern, which would give 'S23.NCGNTT'); transcribed exactly as printed. Group header reads 'INTERLOCKING BOLT' for a nail cap.
- **p16_01** GAM Nail Bolt: Same title and codes (S23.GNBSS / S23.GNBTT) as p15 card 01 GAM NAIL BOLT (group INTERLOCKING BOLT), but this card adds 'Suitable For: Neck Fracture', uses group FEMUR BONE and shows a different (coloured assembly) image. Length printed without decimals; transcribed as printed.
- **p16_02** Locking Screw (Femoral Neck System): Size printed '18.0.mm to 90.0 mm ( Diff. 2.0 mm)' - '18.0.mm' has an extra '.' (apparent typo for 18.0mm) and 'to' is lower case; transcribed as printed with spacing normalised. Material row says 'Titanium' although an SS catalogue code is also printed.
- **p16_03** Antirotational Screw (Femoral Neck System): Size printed '75.0.mm to 130.0 mm (Diff. 5.0 mm)' - '75.0.mm' has an extra '.' (apparent typo for 75.0mm) and 'to' is lower case; transcribed as printed with spacing normalised. Material row says 'Titanium' although an SS catalogue code is also printed. Code prefix 'HBL' does not obviously match the title (Antirotational Screw); transcribed as printed.
- **p16_04** Bolt (Femoral Neck System): Size printed '75.0.mm to 130.0 mm (Diff. 5.0 mm)' (same as card 03; extra '.' in '75.0.mm', lower-case 'to'); transcribed as printed with spacing normalised. Material row says 'Titanium' although an SS catalogue code is also printed.
- **p16_05** Femoral Neck Locked Plate (Femoral Neck System): Material row says 'Titanium' although an SS catalogue code is also printed.
- **p17_02** Clavicle Hook Locked Plate (Left & Right): Screw value prints '3.0' without unit; transcribed as printed.
- **p17_03** Clavicle Superior Anterior Distal Locked Plate (Left & Right): Screw value prints '3.0' without unit; transcribed as printed.
- **p18_03** Anatomical Proximal Humerus Locked Plate (Left & Right): Title says LEFT & RIGHT and TIT lists an L/R pair (S23.APHLPLTT/S23.APHLPRTT), but SS prints only the left code S23.APHLPLSS (no S23.APHLPRSS printed). SS cell prints only the left code "S23.APHLPLSS" (no right SS code), while the TIT cell prints the L/R pair "S23.APHLPLTT/S23.APHLPRTT".
- **p18_05** Cloverleaf Locked Plate: Codes S23.CLPSS / S23.CLPTT are also printed for p33_02 (Curved Locked Plate (Foot Plate)), p34_03 (Calcaneum Locked Plate) and p36_04 (Cloverleaf Plate) - same codes on multiple products as printed. 'Intra- Articular' printed with a space after the hyphen.
- **p19_03** Lateral Posterior Distal Humerus Locked Plate (Left & Right): Inconsistent L/R code stems transcribed as printed. Suitable For spacing printed as 'Intra - Articular ,' and 'Non - Union'. Left and right codes use different stems: left "S23.LPDHPLSS"/"S23.LPDHPLTT" (LPDH+PL) vs right "S23.LPDHLPRSS"/"S23.LPDHLPRTT" (LPDH+LP+R); printed this way in both SS and TIT cells.
- **p19_04** Distal Medial Humerus Locked Plate (Left & Right): SS cell's right code looks like a typo (TT suffix, no S23. prefix); transcribed as printed. SS right code printed as "DMHLPRTT" - lacks the "S23." prefix and ends in TT (titanium suffix); expected pattern would be S23.DMHLPRSS.
- **p19_05** Distal Humerus Extra Articular Locked Plate (Left & Right): Suitable For printed on two lines with no separating comma.
- **p20_01** 3.5mm Y Locked Plate: Page banner on this page is printed in title case ('Trauma Product Catalogue'), unlike the all-caps banner on neighbouring pages.
- **p20_02** Reconstruction Locked Plate 3.5mm (DC & Round Hole): Page banner on this page is printed in title case ('Trauma Product Catalogue'), unlike the all-caps banner on neighbouring pages.
- **p20_03** Reconstruction Locked Plate 4.5mm (DC & Round Hole): Page banner on this page is printed in title case ('Trauma Product Catalogue'), unlike the all-caps banner on neighbouring pages.
- **p20_04** Olecranon Anatomical Locked Plate: Title has no LEFT & RIGHT but codes are an L/R pair, so side_options set to Left/Right. Page banner on this page is printed in title case ('Trauma Product Catalogue'), unlike the all-caps banner on neighbouring pages. Right-hand (titanium) column label is printed 'Cat No. SS :-' instead of 'Cat No. TIT :-'; its codes end in TT (S23.OALPLTT / S23.OALPRTT).
- **p20_05** Olecranon Locked Plate: Title has no LEFT & RIGHT but codes are an L/R pair, so side_options set to Left/Right. Page banner on this page is printed in title case ('Trauma Product Catalogue'), unlike the all-caps banner on neighbouring pages.
- **p21_01** Proximal Radius Locked Plate: Title has no LEFT & RIGHT but codes are an L/R pair, so side_options set to Left/Right. Screw value printed on two lines with no separating comma.
- **p21_02** 1.3rd Tubular Locked Plate: Title printed as '1.3RD' while the codes use '1/3' (one-third tubular); transcribed as printed. SS/TIT code stems differ (TLPL vs TLP). SS code "S23.1/3TLPLSS" has an extra "L" before the suffix compared with the TIT code "S23.1/3TLPTT" (stem TLPL vs TLP).
- **p21_04** Dynamic Compression Locked Plate (DCP) Small: 'Cancelleous' is a printed misspelling of 'Cancellous'; transcribed as printed. Screw value printed on two lines with no separating comma. SS code S23.DCPLPSSS = stem DCPLPS (S = small) + SS suffix.
- **p21_05** Radius Head Neck Locked Plate: SS/TIT code stems differ (RHNLPL vs RHNLP). Suitable For text is identical to p22_01 (Radial Head Rim Locked Plate). SS code "S23.RHNLPLSS" has an extra "L" before the suffix compared with the TIT code "S23.RHNLPTT" (stem RHNLPL vs RHNLP).
- **p22_02** Distal Radius Locked Plate: Screw value printed on two lines with no comma between '3.5mm Cortical Screw' and '3.0mm Cortex Locked Screw (For TIT)'.
- **p22_03** Distal Radius Anatomical Locked Plate (Left & Right): Code pairs printed with irregular spacing: SS pair has no spaces around '/', TIT pair has a space before '/' only.
- **p22_04** T-Oblique Locked Plate (Left & Right): Screw value printed on two lines with no comma between '3.5mm Cortical Screw' and '3.0mm Cortex Locked Screw (For TIT)'.
- **p23_01** 2.4mm Variable Angle Plate: Screw value printed without a comma between the two screw types.
- **p23_02** Variable Angle Volar Articular Distal Radius Locked Plate: Screw value printed without a comma between the two screw types.
- **p23_04** Dorsal Distal Radius T-Locked Plate: Screw value printed without a comma between the two screw types.
- **p24_02** Dorsal Distal Radius Oblique L-Locked Plate: Title does not say LEFT & RIGHT, but the printed codes are an L/R pair (...PL.. / ...PR..), so side options Left/Right were set.
- **p24_03** Dorsal Distal Radius Right Angled L-Locked Plate: 'Right Angled' describes the plate geometry; title does not say LEFT & RIGHT, but printed codes are an L/R pair (...PL.. / ...PR..), so side options Left/Right were set.
- **p24_05** Volar Juxta Articular Standard Locked Plate: Printed codes S23.DDRSLPSS / S23.DDRSLPTT are identical to those of p23_05 'Dorsal Distal Radius Straight Locked Plate' (same specs too) - likely a catalogue copy/paste error; codes kept as printed.
- **p25_01** Volar Extra Articular Standard Locked Plate (Left & Right): Title says LEFT & RIGHT but only one code per material is printed: SS code has 'L' (S23.VEASLPLSS) and TIT code has 'R' (S23.VEASLPRTT) - looks like a catalogue inconsistency (expected L/R pairs for each material). Codes kept as printed.
- **p25_03** Wrist Anatomical Fusion Locked Plate: Screw value printed as '3.5mm , 2.7mm Cortex Locked Screw, 2.7mm, 3.5mm Cortical Screw' (stray space before first comma normalised).
- **p25_04** Wrist Straight Fusion Locked Plate: Screw value printed as '3.5mm , 2.7mm Cortex Locked Screw, 2.7mm, 3.5mm Cortical Screw' (stray space before first comma normalised).
- **p25_05** Wrist Curved Fusion Locked Plate: Screw value printed as '3.5mm , 2.7mm Cortex Locked Screw, 2.7mm, 3.5mm Cortical Screw' (stray space before first comma normalised).
- **p25_06** Dorsal Distal Radius T-Oblique Locked Plate: Duplicate of p24_01 (same name, codes S23.DDRTOLPSS / S23.DDRTOLPTT and same specs); product photo differs slightly.
- **p26_01** Pelvic Flex Locked Plate: Suitable For printed as 'Illum.' (likely typo for 'Ilium') with lower-case 'the'; kept as printed.
- **p26_02** Pelvic Curved Locked Plate: Suitable For printed as 'Illum.' (likely typo for 'Ilium') with lower-case 'the'; kept as printed.
- **p26_03** Pelvic Straight Locked Plate: Suitable For printed as 'Illum.' (likely typo for 'Ilium') with lower-case 'the'; kept as printed.
- **p26_05** Acetabular Surface Plate: 'Commination' printed (likely typo for 'Comminution'); kept as printed. Hole row lists sizes (Small, Medium & Large) rather than hole counts.
- **p27_01** Proximal Femur Locked Plate (Left & Right): Page banner on this page is printed in mixed case ('Trauma Product Catalogue') unlike the upper-case banner on neighbouring pages. Cards on this page have no printed index badge; title is printed above the product photo. Screw value printed without a comma between '5.0mm Cortex' and '4.5mm Cortical Screw'.
- **p27_02** DHS Locked Plate (Long Barrel & Short Barrel): Cards on this page have no printed index badge; title is printed above the product photo. Codes are printed without the usual 'S23.' prefix and the SS and TIT stems differ (SS 'DHSPLSS' vs TIT 'DHSLOPTT'); kept as printed. Title offers Long Barrel & Short Barrel (barrel length variants), recorded in length_options.
- **p27_03** Trochanteric Femur Locked Plate (Left & Right): Cards on this page have no printed index badge; title is printed above the product photo. Code pairs printed with no spaces around '/'. 'Associator' printed (likely typo for 'Associated'); kept as printed.
- **p27_04** Trochanteric Support Locked Plate: Cards on this page have no printed index badge; title is printed above the product photo. Screw value printed without commas between the three screw types.
- **p27_05** Femoral Condylar Buttress Locked Plate (Left & Right): Cards on this page have no printed index badge; title is printed above the product photo. Suitable For printed with lower-case 'fracture' after 'Supracondylar' and irregular hyphen spacing ('Intra- Articular', 'Extra - Articular'); kept as printed. Screw value has no comma before '4.5mm Cortical Screw'.
- **p28_01** Dynamical Compression Locked Plate (DCP) Broad: Card has no printed index badge. 
- **p28_02** Distal Femur Locked Plate (Left & Right): Card has no printed index badge. The closing ')' of the printed title is partly cut off by the card's right border in the layout.
- **p28_03** D.C.S Locked Plate 95°: Card has no printed index badge. Title printed as 'D.C.S' (dynamic condylar screw); kept as printed.
- **p28_04** Distal Femur Ostotomy Locked Plate: Card has no printed index badge. Title printed 'OSTOTOMY' (likely typo for 'OSTEOTOMY'); kept as printed in name_printed and name. Screw value printed without a comma between the two screw types; 'of' printed lower-case.
- **p28_05** Low Profile Proximal Lateral Tibia Locked Plate (Left & Right): Card has no printed index badge. 
- **p29_01** Lateral Tibia Head Buttress Locked Plate (Left & Right): Screw value has no comma between "4.5mm Cortical Screw" and "5.0mm Cortex Locked Screw" as printed.
- **p29_02** Proximal Medial Tibia Locked Plate (Left & Right): Screw value has no comma between "4.0mm Cortex Locked Screw" and "3.5mm Cortical Screw" as printed.
- **p29_03** Posterior Medial Proximal Tibia Locked Plate: SS and TIT codes are inconsistent as printed: SS "S23.PMPTLPLSS" has an extra "L" (…PTLPL…) compared with TIT "S23.PMPTLPTT" (…PTLP…). Verified at 3x zoom; kept as printed. Suitable For printed in sentence/lower case. No comma between "4.0mm Cancellous Screw" and "3.5mm Cortical Screw".
- **p29_04** T-Locked Plate: No comma between "5.0mm Cortex Locked Screw" and "4.5mm Cortical Screw" as printed.
- **p29_05** T-Buttress Locked Plate: Suitable For reads "Metaphyseal Fracture Of Proximal Femur" although the product is listed under TIBIA BONE - possibly a printed error (Tibia expected); kept as printed. No comma between "5.0mm Cortex Locked Screw" and "4.5mm Cortical Screw".
- **p30_01** L-Locked Plate (Left & Right): No comma between "5.0mm Cortex Locked Screw" and "4.5mm Cortical Screw" as printed.
- **p30_02** L-Buttress Locked Plate (Left & Right): "condylar" printed in lower case. No comma between "5.0mm Cortex Locked Screw" and "4.5mm Cortical Screw".
- **p30_03** Distal Tibia Anatomical Locked Plate (Left & Right): Same codes (S23.DTALPLSS / S23.DTALPRSS, S23.DTALPLTT / S23.DTALPRTT) are also printed for p30_05 Antero Lateral Distal Tibia Locked Plate - duplicated codes in the catalogue. Suitable For repeats "Distal Tibia Fracture" as printed.
- **p30_04** Distal Medial Tibia Locked Plate: Single code per material ending in "PL" (S23.DMTLPLSS / S23.DMTLPLTT), which by catalogue convention may denote a left-side plate; no right-side code printed and title has no LEFT & RIGHT. Suitable For printed with a stray space before the first comma ('Fracture , Simple'; spacing normalised) and repeats "Distal Tibia Fracture".
- **p30_05** Antero Lateral Distal Tibia Locked Plate: Codes are identical to p30_03 Distal Tibia Anatomical Locked Plate (S23.DTAL… = Distal Tibia Anatomical Locked) - likely a copy/paste error in the catalogue; kept as printed. Title does not say LEFT & RIGHT, but printed codes are an L/R pair (...PL.. / ...PR..), so side options Left/Right were set.
- **p31_01** Pilon Locked Plate: No comma between "3.0mm Cortex Locked Screw" and "3.5mm Cortical Screw" as printed.
- **p31_03** Tibia Ostotomy Locked Plate: Title printed as "OSTOTOMY" (likely typo for "Osteotomy"; Suitable For spells "Osteotomies") - kept as printed in both name_printed and name. No comma between "5.0mm Cancellous Screw" and "4.5mm Cortical Screw".
- **p31_04** Tibia Distal Low Band Locked Plate: No comma between "3.5mm Cortex Locked Screw" and "3.5mm Cortical Screw" as printed. Suitable For printed on three lines with "Intra - And".
- **p31_05** Proximal Tibia Osteotomy Locked Plate: No comma between "5.0mm Cortex Locked Screw" and "4.5mm Cortical Screw" as printed.
- **p32_01** Fibula Lateral Distal Locked Plate (Left & Right): Right-side codes are inconsistent as printed: SS right code is "S23.FLDPLPRSS" (contains both "PL" and "PR") while TIT right code is "S23.FLDPRTT". Likely a printed typo in the SS right code (expected S23.FLDPRSS by analogy) - kept as printed. Screw value has no comma between "3.0mm Cortex Locked Screw" and "3.5mm Cortical Screw" as printed.
- **p32_02** Distal Lateral Fibula Multiple Locked Plate (Left & Right): Title says LEFT & RIGHT but only a single code per material is printed (no separate L/R codes).
- **p32_03** Fibula Posterolateral Locked Plate (Left & Right): Screw value has no comma between "3.0mm Cortex Locked Screw" and "3.5mm Cortical Screw" as printed.
- **p33_02** Curved Locked Plate (Foot Plate): Codes S23.CLPSS / S23.CLPTT are also printed for "CALCANEUM LOCKED PLATE" (p34_03) and "CLOVERLEAF PLATE" (p36_04) - same catalogue codes on three different products as printed.
- **p33_03** L-Locked Plate (Foot Plate) (Left & Right): Title says LEFT & RIGHT but only a single code per material is printed (no separate L/R codes).
- **p33_04** Oblique T-Locked Plate (Foot Plate) (Left & Right): Title says LEFT & RIGHT but only a single code per material is printed (code contains "PR", possibly right-side only; no left code printed). Character after "S23." verified as letter O (not zero) by comparison with digit 0 in the same font. Suitable For printed as "Metatarsal Fracturelapidus Fusion" (missing space, lowercase l; likely means "Metatarsal Fracture Lapidus Fusion") - kept as printed.
- **p33_05** Rectangular Locked Plate (Foot Plate): Suitable For contains printed typos "Arthodesis" (Arthrodesis) and "Lisfanc" (Lisfranc) - kept as printed. Screw value has no comma between "5.0mm Cortex Locked Screw" and "2.7mm & 3.5mm Cortical Screw" (two printed lines).
- **p34_01** T-Locked Plate (Foot Plate): Both SS and TIT codes are printed identically as "OT-LPTT" (no S23. prefix; SS code ends in TT). Leading character verified as letter O (matches "O" in "Or", wider than digit 0). Likely a printed error - kept as printed. Suitable For printed with lowercase "lapidus". SS code printed as "OT-LPTT" - ends in TT (titanium suffix) and is identical to the TIT code; also lacks the "S23." prefix used elsewhere.
- **p34_02** X-Curve Plate (Foot Plate): Screw and Hole values appear swapped as printed: SCREW row reads "Small, Medium & large" and HOLE row reads "4.0mm & 3.0mm". Kept as printed. "OF" printed in capitals. Product photo shows three plates of different sizes.
- **p34_03** Calcaneum Locked Plate: Codes S23.CLPSS / S23.CLPTT are also printed for "CURVED LOCKED PLATE ( FOOT PLATE )" (p33_02) and "CLOVERLEAF PLATE" (p36_04) - same catalogue codes on three different products as printed.
- **p34_05** Calcaneus Standard Locked Plate (Foot Plate): Suitable For printed as "Calcaneam Fractures" (likely typo for Calcaneum/Calcaneal) - kept as printed.
- **p35_01** R Type Calcaneum Locked Plate: OCR did not capture the title; title read from the page image. Product photo shows a single plate although Hole lists Small, Medium, Large.
- **p35_03** D Type Calcaneum Locked Plate (Foot Plate): Screw value printed on two lines with no comma/separator between "4.0mm Cancellous Locked Screw" and "4.0mm Cortex Locked Screw".
- **p36_01** Clavicle RC Plate: Codes printed without the "S23." prefix used on most other products.
- **p36_04** Cloverleaf Plate: Codes S23.CLPSS / S23.CLPTT are also printed for "CURVED LOCKED PLATE ( FOOT PLATE )" (p33_02) and "CALCANEUM LOCKED PLATE" (p34_03) - same catalogue codes on three different products as printed.
- **p37_01** Spoon Plate: SS "S23.SPSS" and TIT "S23.SPPT" are inconsistent with each other as printed (possibly intended S23.SPSS / S23.SPTT); kept as printed. Screw value printed as "6.5m Cancellous Screw" (likely typo for 6.5mm) - kept as printed. TIT code printed as "S23.SPPT" - ends in single T (not TT) and its stem (SPP) differs from the SS code stem (SP).
- **p37_02** Low Contact Dynamic Compression Plate (LC-DCP) Narrow: TIT code ends in SS (identical to SS code) as printed; likely intended S23.LCDCPNTT. Kept as printed. TIT code printed as "S23.LCDCPNSS" - ends in SS and is identical to the SS code.
- **p37_03** Dynamic Compression Plate (DCP) Narrow: TIT code ends in SS (identical to SS code) as printed; likely intended S23.DCPNTT. Kept as printed. TIT code printed as "S23.DCPNSS" - ends in SS and is identical to the SS code.
- **p38_03** Distal Humerus Double Columns Medial Plate (DC Hole) (Round Hole): TIT right-side code printed as "S23.DHDCMPDCHETT" (letter E verified at high zoom); likely typo for S23.DHDCMPDCHRTT - kept as printed. Title does not say LEFT & RIGHT but codes are an L/R pair (…DCHL… / …DCHR…). Title lists both "( DC HOLE ) ( ROUND HOLE )" while the codes use "DCH" (DC hole) only; the round-hole variant codes ("RH") appear under the Lateral plate (p38_04). TIT right code printed as "S23.DHDCMPDCHETT" - "E" where the L/R pattern (cf. SS "S23.DHDCMPDCHRSS") implies "R".
- **p38_04** Distal Humerus Double Columns Lateral Plate (Round Hole) (DC Hole): Title does not say LEFT & RIGHT but codes are an L/R pair (…RHL… / …RHR…). Codes contain "DHDCMP" (apparently "Medial Plate") although the title says LATERAL PLATE, and use "RH" (round hole) only although the title lists both round hole and DC hole - possible mix-up with p38_03; kept as printed.
- **p38_05** Reconstruction Plate (4.5mm) (DC Hole & Round Hole): Title lists DC hole & round hole but a single code pair (containing "DCH") is printed. Codes S23.RPSDCHSS / S23.RPSDCHTT are identical to those printed for "RECONSTRUCTION PLATE ( 3.5MM )" (p39_01) - same codes for the 4.5mm and 3.5mm versions as printed.
- **p39_01** Reconstruction Plate (3.5mm) (DC Hole & Round Hole): Codes S23.RPSDCHSS / S23.RPSDCHTT are identical to those printed for "RECONSTRUCTION PLATE (4.5MM )" (p38_05) - same codes for the 3.5mm and 4.5mm versions as printed. Title lists DC hole & round hole but a single code pair is printed.
- **p39_04** Low Contact Dynamic Compression Plate (LC-DCP) Small: Both SS and TIT fields print the same code twice ("S23.LCDCPSS / S23.LCDCPSS"), with no L/R or other distinction and TIT ending in SS. Likely a printed error - kept as printed. TIT codes printed as "S23.LCDCPSS / S23.LCDCPSS" - end in SS and are identical to the SS codes.
- **p41_02** Trochanteric Stebilizing Plate: Title printed as "STEBILIZING" (likely typo for "Stabilizing") - kept as printed in both name_printed and name.
- **p41_03** Angled Blade Plate (Any Size) D.C. Hole: Code contains "3.5" although the title says "( ANY SIZE ) D.C. HOLE"; SS code S23.ABP3.5SS is also printed for "3.5MM ANGLE BLADE" (p42_03). Meanwhile the "DC hole" style code S23.ABPDCHSS/TT is printed under the COBRA PLATE (p41_04). Codes on p41_03/p41_04 may be mixed up in the catalogue - kept as printed.
- **p41_04** Cobra Plate: Codes "S23.ABPDCH.." look like Angled Blade Plate DC Hole codes rather than Cobra Plate codes (possible mix-up with p41_03) - kept as printed. Suitable For printed as "Arthodesis" (typo for Arthrodesis) - kept as printed.
- **p41_05** DHS Plate (L/B, D.C/H & R/H): Title lists D.C/H & R/H (DC hole & round hole) but a single code pair is printed.
- **p42_01** DHS Plate (S/B, D.C/H & R/H): Title lists D.C/H & R/H (DC hole & round hole) but a single code pair is printed.
- **p42_03** 3.5mm Angle Blade: TIT code ends in SS (identical to SS code) as printed; likely intended S23.ABP3.5TT. The same SS code S23.ABP3.5SS (and TIT S23.ABP3.5TT) is printed for "ANGLED BLADE PLATE ( ANY SIZE ) D.C. HOLE" (p41_03). "Petrochanteric" printed as-is (likely Pertrochanteric). TIT code printed as "S23.ABP3.5SS" - ends in SS and is identical to the SS code.
- **p42_04** DHS Plate 95° (R/H, D.C/H): Title lists R/H, D.C/H (round hole, DC hole) but a single code pair is printed.
- **p43_01** Low Contact Dynamic Compression Plate (LC-DCP) Broad: Same product name and catalogue codes (S23.LCDCPBSS / S23.LCDCPBTT) are printed again on p44_01 under the TIBIA BONE header (duplicate listing).
- **p43_05** Anatomical Proximal Medial Plate (Left & Right): Title offers LEFT & RIGHT but only a single code is printed per material (S23.APMTPRSS / S23.APMTPRTT, the 'R' suggesting Right only); no Left code printed. Group header printed 'TIBIA  BONE' (extra space normalised).
- **p44_01** Low Contact Dynamic Compression Plate (LC-DCP) Broad: Duplicate of p43_01 (identical name, codes S23.LCDCPBSS / S23.LCDCPBTT and specs), listed here under the TIBIA BONE header instead of FEMUR BONE.
- **p44_02** Anatomical Proximal Lateral Tibial Plate (Left & Right): Suitable For value redundantly begins with 'Suitable For' as printed.
- **p44_03** T-Plate (Left & Right): Title printed as 'T- PLATE' (space after hyphen). Suitable For text refers to foals (veterinary wording) as printed.
- **p44_04** T-Buttress Plate (Left & Right): Printed TIT code anomaly: second (Right) TIT code reads 'S23.TBPL' + a small half-height 'i'-like glyph + 'TT' (transcribed as S23.TBPLiTT); it repeats 'TBPL' (Left) instead of the expected Right code, by analogy with SS pair S23.TBPLSS / S23.TBPRSS likely intended S23.TBPRTT. The small glyph is not fully legible even at 10x zoom (could be a stray mark), hence medium confidence. confidence: medium
- **p44_05** Lateral Tibia Head Buttress Plate (Left & Right): 'MetaPhyseal' printed with capital P.
- **p45_01** L-Plate (Left & Right): Product photo is visually near-identical to p45_02 (L-Buttress Plate).
- **p45_02** L-Buttress Plate (Left & Right): Title printed as 'L- BUTTRESS PLATE' (space after hyphen). Product photo is visually near-identical to p45_01 (L-Plate).
- **p45_03** Pilon Plate: Photo shows an X/cross-shaped multi-hole plate.
- **p45_05** Eight Plate: No Hole row printed for this product. Suitable For text printed with irregular punctuation/case 'Hip, ankle ,elbow And Wrist Joints.' (kept as printed).
- **p46_02** Pelvic Flex Plate: Suitable For printed 'Illum' (likely typo of 'Ilium'; verified at pixel level: three full-height strokes, no i-dot) with a space before the full stop ('Illum .'); kept as printed.
- **p46_03** Pelvic Curved Plate: Suitable For printed 'Illum' (likely typo of 'Ilium'; verified at pixel level: three full-height strokes, no i-dot) with a space before the full stop ('Illum .'); kept as printed.
- **p46_04** Pelvic Straight Plate: Suitable For printed 'Illum' (likely typo of 'Ilium'; verified at pixel level: three full-height strokes, no i-dot) with a space before the full stop ('Illum .'); kept as printed.
- **p46_05** Pelvic J Plate: Title does not say LEFT & RIGHT but codes are an L/R pair (PCJPL / PCJPR), so side_options set to Left/Right. SS codes printed 'S23.PCJPLSS/ S23.PCJPRSS' (no space before slash; normalised to ' / '). Code stem 'PCJP' contains an extra 'C' relative to the title 'Pelvic J Plate'. 'iliac' printed lower case.
- **p47_01** Acetabular Surface Plate: Photo shows three sizes labelled LARGE, MEDIUM, SMALL (labels are in the card below the photo, not part of the title; crop excludes them). Single code per material for all sizes. 'Commination' printed (likely typo of 'Comminution'). Hole row lists sizes rather than hole counts.
- **p47_03** Calcaneum Plate: Photo shows three calcaneum plate variants together.
- **p47_04** Wave Plate: Suitable For printed on two lines with no separating comma ('Intra- Articular Calcaneal Fracture' / 'Dislocated Calcaneal Fracture'). Screw sizes printed with a space ('4.0 mm'). Hole row lists sizes rather than hole counts.
- **p48_01** Cancellous Locked Screw 3.0mm (Solid): Both codes printed with the LETTER 'O' after 'S23.3.' (S23.3.OCLSHDSS / S23.3.OCLSHDTT), verified at pixel level: glyph has the wide round counter of letter O (as in 'COLSHD'), not the narrow digit 0 (as in 'S23.CS2.0SS'). Likely a typo for S23.3.0CLSHD.. (3.0mm), kept as printed.
- **p48_02** Cortex Locked Screw 3.0mm (Solid): Code omits the '0' of 3.0 (S23.3.COLSHD..), unlike S23.3.5COLSHD.. for 3.5mm; kept as printed.
- **p48_03** Cortex Locked Screw 3.5mm (Solid): Inconsistency: title and codes say 3.5MM but the SIZE row is printed '3.0mm' (verified by zoom). Size and length rows are identical to p48_02 (3.0mm cortex locked screw) - possible copy error in the catalogue; kept as printed.
- **p48_05** Cortex Locked Screw 2.7mm (Solid): Title printed with a space '2.7 MM'.
- **p49_01** Mounting Block: Photo shows three mounting blocks of different sizes. Single code per material for all sizes.
- **p49_02** Cancellous Locked Screw 6.5mm (Cannulated And Solid): Photo shows three screw variants (two partially threaded, one fully threaded). 'Distal Fibula Fracture' as Suitable For for a 6.5mm cancellous screw printed as-is. Code contains '16T' (16mm thread) though title says cannulated and solid.
- **p49_04** Cortex Locked Plate 5.0mm (Solid): Title printed 'CORTEX LOCKED PLATE' although the item is a screw (LOCKED SCREW section, screw photo, length rows) - likely typo for 'CORTEX LOCKED SCREW'; kept as printed. Code uses 'COLSSD' whereas sibling codes use 'COLSHD'.
- **p49_05** Cortex Locked Screw 4.0mm (Solid): Star Drive length second range printed without a start value ('To 100.0mm ( Diff. 2.0mm )'); kept as printed.
- **p50_02** Cancellous Locked Screw 3.5mm (Solid): Hex Drive ranges printed as '12.0mm To 120.0mm (Diff. 2.0mm)' then '55.0mm To 75.0mm (Diff. 5.0mm)' - overlapping ranges, looks inconsistent (first range possibly meant to end lower); kept as printed.
- **p50_03** Spacer Locked Screw: Length/Size rows look swapped (Length lists diameters '3.0mm, 4.0mm, 5.0mm & 6.5mm', Size reads 'Standard'); code contains '6.5' though four sizes are listed. Kept as printed.
- **p50_05** Cortical Screw 2.7mm (Non Self Tapping) (Self Tapping): Title offers both non self tapping and self tapping, but only one code per material is printed (contains 'NST' = non self tapping).
- **p51_01** Cortical Screw 3.5mm (20 TPI) (Non Self Tapping) (Self Tapping): Value cell is merged across the LENGTH (HEX DRIVE) and LENGTH (STAR DRIVE) rows; the single printed value sits beside the Hex Drive row, Star Drive has no separate value (recorded as empty) - the value may apply to both. DUPLICATE: same product, codes and length values printed again on p52_06 (p52_06 has a single 'Length' row). Only one code per material although title offers non self tapping and self tapping (code contains 'NST').
- **p51_02** Cortical Screw 4.5mm (Non Self Tapping) (Self Tapping): LENGTH (STAR DRIVE) row is printed with an empty value cell. Code pattern 'CS4.5' differs from sibling 3.5mm code 'S23.3.5CSNST..'. Only one code per material although title offers non self tapping and self tapping.
- **p51_03** Cancellous Screw 4.0mm (Half Thread, Full Thread): Half Thread length printed starting at '4.0mm' (verified by zoom) - looks implausible (possibly intended 14.0mm/40.0mm); kept as printed. Only one code per material (contains 'HT' = half thread) for both half and full thread.
- **p51_04** Cancellous Screw 6.5mm (16mm, 32mm, Full Thread): Photo shows three variants (16mm thread, 32mm thread, full thread) but only one code per material (contains '16T'). Same codes also appear on p53_01 (product detail page for the 6.5mm cancellous screw).
- **p51_05** Malleolar Screw 4.5mm: Code label anomaly: right column reads 'Cat No. SS :- S23.MS4.5TT'. codes_tit_printed holds the right-column code as printed. Right-hand (titanium) column label is printed 'Cat No. SS :-' instead of 'Cat No. TIT :-'; the code itself ends in TT (S23.MS4.5TT).
- **p52_01** Dynamic Compression Screw (DHS Compression Screw): Row labelled 'LENGTH ( STAR DRIVE )' contains an indication text ('Intra Capsular And Inter Cervical Fracture Of Femur') rather than a length - likely a mislabelled 'Suitable For' row; kept as printed. Codes contain mixed-case 'DCsorDHS' (verified by zoom).
- **p52_02** Lag Screw: Row labelled 'LENGTH ( HEX DRIVE )' contains an indication text rather than a length - likely a mislabelled 'Suitable For' row; kept as printed.
- **p52_03** Cannulated Cancellous Screw 4.0mm: Photo shows two screws (full thread and partial thread).
- **p52_04** Washer: Product is a washer listed under the NON-LOCKED SCREW header. Row labelled 'LENGTH ( HEX DRIVE )' contains a description ('Washer Is Use To Avoid...', grammar as printed) rather than a length; kept as printed. Photo in catalogue labels five washer sizes.
- **p52_05** Cannulated Cancellous Screw 5.0mm: Code pattern 'S23.5CCSHT..' (with 'HT') differs from the 4.0mm cannulated screw 'S23.4CCS..' and matches the half-thread pattern of p51_03 'S23.4CCSHT..'; kept as printed.
- **p52_06** Cortical Screw 3.5mm (20 TPI) (Non Self Tapping) (Self Tapping): DUPLICATE of p51_01 (same title, codes S23.3.5CSNSTSS / S23.3.5CSNSTTT, size and length values). Here the length row is a single 'LENGTH' row instead of separate Hex/Star Drive rows.
- **p53_01** Cannulated Cancellous Screw 6.5mm: Only product on the page. Codes S23.6.5CCS16TSS / S23.6.5CCS16TTT are identical to p51_04 'CANCELLOUS SCREW 6.5MM ( 16MM, 32MM, FULL THREAD )' even though this title says CANNULATED; the '16T' code fragment suggests the 16mm-thread variant only. Possible duplicate/shared code - needs client confirmation before publishing as separate SKUs.
