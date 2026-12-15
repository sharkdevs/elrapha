"""Generate theme/assets/og-default.jpg (1200x630 social share image) from the logo, catalogue crops and OFL fonts."""
import os
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageChops, ImageFilter

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
W = os.path.join(ROOT, "work")
OUT = os.path.join(ROOT, "theme", "assets", "og-default.jpg")
S = (1200, 630)

def grad(size, c1, c2):
    w, h = size
    a = np.linspace(0, 1, w)[None, :, None] * 0.6 + np.linspace(0, 1, h)[:, None, None] * 0.4
    arr = (np.array(c1)[None, None, :] * (1 - a) + np.array(c2)[None, None, :] * a).astype(np.uint8)
    return Image.fromarray(arr, "RGB")

bg = grad(S, (251, 250, 255), (226, 236, 251))
# soft brand glows
glow = Image.new("RGB", S, (0, 0, 0)); d = ImageDraw.Draw(glow)
d.ellipse((760, -260, 1400, 380), fill=(58, 141, 201)); d.ellipse((-200, 420, 420, 900), fill=(197, 24, 122))
glow = glow.filter(ImageFilter.GaussianBlur(120))
bg = Image.blend(bg, ImageChops.screen(bg, glow), 0.18)

# product collage on the right (white-background crops multiplied onto the pale panel)
panel = Image.new("RGB", (470, 520), (236, 242, 252))
pd = ImageDraw.Draw(panel)
mask = Image.new("L", panel.size, 0); ImageDraw.Draw(mask).rounded_rectangle((0, 0, 469, 519), 36, fill=255)

def place(rid, box, rot=0):
    src = os.path.join(W, "sr", rid + ".png")
    if not os.path.exists(src): src = os.path.join(W, "crops", rid + ".png")
    im = Image.open(src).convert("RGB")
    if rot: im = im.rotate(rot, resample=Image.BICUBIC, expand=True, fillcolor=(255, 255, 255))
    a = np.asarray(im.convert("L")); ys, xs = np.where(a < 245)
    im = im.crop((xs.min(), ys.min(), xs.max() + 1, ys.max() + 1))
    x0, y0, x1, y1 = box; sc = min((x1 - x0) / im.width, (y1 - y0) / im.height)
    im = im.resize((int(im.width * sc), int(im.height * sc)), Image.LANCZOS)
    region = panel.crop((x0, y0, x0 + im.width, y0 + im.height))
    panel.paste(ImageChops.multiply(region, im), (x0 + ((x1 - x0) - im.width) // 2 - ((x1 - x0) - im.width) // 2, y0))

place("p22_03", (28, 40, 442, 240))
place("p10_02", (24, 262, 300, 482), 0)
place("p48_03", (345, 255, 430, 492))
bg.paste(panel, (700, 55), mask)

# logo
logo = Image.open(os.path.join(ROOT, "brand", "elrapha-logo-transparent.png")).convert("RGBA")
lw = 250; logo = logo.resize((lw, int(logo.height * lw / logo.width)), Image.LANCZOS)
bg.paste(logo, (64, 52), logo)

F = os.path.join(W, "fonts")
h1 = ImageFont.truetype(os.path.join(F, "outfit-800.ttf"), 52)
h2 = ImageFont.truetype(os.path.join(F, "atkinson-500.ttf"), 25)
sm = ImageFont.truetype(os.path.join(F, "atkinson-700.ttf"), 21)
d = ImageDraw.Draw(bg)
y = 52 + logo.height + 34
for line in ("Orthopaedic trauma", "implants & instruments"):
    d.text((64, y), line, font=h1, fill=(37, 17, 81)); y += 60
y += 14
for line in ("Interlocking nails · Locked & non-locked plates", "Femoral neck system · Screws & bolts"):
    d.text((66, y), line, font=h2, fill=(78, 47, 133)); y += 34
y += 22
pill = "Supporting Mobility, Enhancing Care"
tw = d.textlength(pill, font=sm)
d.rounded_rectangle((64, y, 64 + tw + 36, y + 42), 21, fill=(37, 17, 81))
d.text((82, y + 9), pill, font=sm, fill=(255, 255, 255))
d.text((64, 580), "www.elraphaorthomed.com", font=sm, fill=(53, 105, 176))
bg.save(OUT, "JPEG", quality=88, optimize=True, progressive=True)
print(OUT, os.path.getsize(OUT))

