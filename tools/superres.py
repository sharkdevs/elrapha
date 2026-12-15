"""Super-resolve product crops (EDSR x3). Resumable: skips outputs newer than their source crop."""
import cv2, os, sys, glob, time
W = r"E:\elraphaorthomed\elrapha-shopify-storefront\work"
os.makedirs(os.path.join(W, "sr"), exist_ok=True)
cv2.setNumThreads(6)
sr = cv2.dnn_superres.DnnSuperResImpl_create(); sr.readModel(os.path.join(W, "models", "EDSR_x3.pb")); sr.setModel("edsr", 3)
only = set(sys.argv[1:])
files = sorted((f for f in glob.glob(os.path.join(W, "crops", "p*.png")) if not f.endswith("_a.png")), key=lambda f: (lambda im: im.shape[0]*im.shape[1])(cv2.imread(f)))
for f in files:
    name = os.path.basename(f)[:-4]
    if only and name not in only: continue
    out = os.path.join(W, "sr", name + ".png")
    if os.path.exists(out) and os.path.getmtime(out) > os.path.getmtime(f): continue
    t = time.time()
    img = cv2.imread(f)
    if max(img.shape[:2]) >= 640 and not only: continue
    pad = cv2.copyMakeBorder(img, 4, 4, 4, 4, cv2.BORDER_CONSTANT, value=(255, 255, 255))
    up = sr.upsample(pad)[12:-12, 12:-12]
    cv2.imwrite(out, up)
    print(name, img.shape[:2], "->", up.shape[:2], round(time.time() - t, 1), "s", flush=True)

