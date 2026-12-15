import cv2, numpy as np, json, os, re, sys
ROOT = r"E:\elraphaorthomed\elrapha-shopify-storefront\work"
OCR = json.load(open(os.path.join(ROOT,"ocr","ocr_all.json"),encoding="utf-8"))
os.makedirs(os.path.join(ROOT,"crops"),exist_ok=True); os.makedirs(os.path.join(ROOT,"dbg"),exist_ok=True)
CAT = re.compile(r"(C[ao]t\s*N[o0]|Cat\.?No|TIT\s*[:;]|SS\s*[:;]-)", re.I)
def items(p):
    out=[]
    for it in OCR[str(p)]:
        xs=[a[0] for a in it["box"]]; ys=[a[1] for a in it["box"]]
        out.append(dict(x0=min(xs),y0=min(ys),x1=max(xs),y1=max(ys),t=it["text"],c=it["conf"]))
    return out
def product_mask(img, region, excl):
    x0,y0,x1,y1 = region
    sub = img[y0:y1, x0:x1]
    hsv = cv2.cvtColor(sub, cv2.COLOR_BGR2HSV); gray = cv2.cvtColor(sub, cv2.COLOR_BGR2GRAY)
    H,S,V = hsv[...,0].astype(int),hsv[...,1].astype(int),hsv[...,2].astype(int)
    blue = (H>=90)&(H<=150)&(S>18)
    m = ((gray<226)|((S>70)&(V<235))) & ~blue
    m = m.astype(np.uint8)*255
    for (a,b,c,d) in excl:
        a,b,c,d = max(a-x0-5,0),max(b-y0-5,0),max(c-x0+5,0),max(d-y0+5,0)
        m[b:d, a:c] = 0
    m = cv2.morphologyEx(m, cv2.MORPH_CLOSE, np.ones((5,5),np.uint8))
    n,lab,st,_ = cv2.connectedComponentsWithStats(m, 8)
    keep = np.zeros_like(m)
    dist = cv2.distanceTransform(m, cv2.DIST_L2, 3)
    for i in range(1,n):
        x,y,w,h,a = st[i]
        if a>=120 and max(w,h)>=18:
            comp = lab==i
            if dist[comp].max() < 2.3: continue
            if a/(w*h) < 0.02 and max(w,h) > 120: continue
            if (w <= 10 and h >= 30) or (h <= 10 and w >= 30): continue
            hh, ss = H[comp].mean(), S[comp].mean()
            if hh < 19 and ss > 110 and min(w,h) <= 14: continue
            if x+w <= 125 and y+h <= 115: continue
            ys_,xs_ = np.where(comp)
            edge = ((xs_-x<7)|(x+w-1-xs_<7)|(ys_-y<7)|(y+h-1-ys_<7)).mean()
            if edge > 0.92 and max(w,h) > 60 and a/(w*h) < 0.25: continue
            keep[comp]=255
    return keep
def footer_y(img):
    h = img.shape[0]
    hsv = cv2.cvtColor(img, cv2.COLOR_BGR2HSV)
    for y in range(h-200, h):
        row = hsv[y, 30:330]
        if ((row[:,0]>=100)&(row[:,0]<=140)&(row[:,1]>80)&(row[:,2]<120)).mean() > 0.7: return y
    return h-60
def save_crop(img, region, keep, name):
    x0,y0,x1,y1 = region
    ys,xs = np.where(keep>0)
    if len(xs)==0: return None
    bx0,bx1,by0,by1 = xs.min(),xs.max(),ys.min(),ys.max()
    # filled silhouette
    cnts,_ = cv2.findContours(keep, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
    fill = np.zeros_like(keep); cv2.drawContours(fill, cnts, -1, 255, -1)
    fill = cv2.dilate(fill, np.ones((9,9),np.uint8))
    sub = img[y0:y1, x0:x1].copy()
    white = np.full_like(sub, 255)
    alpha = cv2.GaussianBlur(fill,(3,3),0).astype(np.float32)/255.0
    comp = (sub*alpha[...,None] + white*(1-alpha[...,None])).astype(np.uint8)
    pad=6
    cx0,cy0 = max(bx0-pad,0),max(by0-pad,0); cx1,cy1 = min(bx1+pad,sub.shape[1]),min(by1+pad,sub.shape[0])
    crop = comp[cy0:cy1, cx0:cx1]
    a = (alpha[cy0:cy1, cx0:cx1]*255).astype(np.uint8)
    cp, ap = os.path.join(ROOT,"crops",name+".png"), os.path.join(ROOT,"crops",name+"_a.png")
    old = cv2.imread(cp) if os.path.exists(cp) else None
    if old is None or old.shape != crop.shape or (old != crop).any():  # keep mtime (and SR cache) when unchanged
        cv2.imwrite(cp, crop); cv2.imwrite(ap, a)
    return [int(x0+cx0),int(y0+cy0),int(x0+cx1),int(y0+cy1)]
products=[]
SPECIAL = {(16,1): (170,8,402,272)}
def card_pages(pages):
    for p in pages:
        img = cv2.imread(os.path.join(ROOT,"pages",f"p{p:02d}.png")); h,w = img.shape[:2]
        its = items(p)
        cats = [i for i in its if CAT.search(i["t"]) and i["y0"]>150]
        # group cat lines by row (y within 20)
        rows=[]
        for c in sorted(cats,key=lambda i:i["y0"]):
            if rows and abs(c["y0"]-rows[-1][0]["y0"])<22: rows[-1].append(c)
            else: rows.append([c])
        tleft = min(min(i["x0"] for i in r) for r in rows) - 18
        tops=[]
        for r in rows:
            cy = min(i["y0"] for i in r)
            hdr = [i for i in its if i["x0"]>tleft and i["y1"]<cy+2 and i["y0"]>cy-60 and not CAT.search(i["t"])]
            top = min([i["y0"] for i in hdr]+[cy]) - 14
            tops.append((top, r, hdr))
        for k,(top,r,hdr) in enumerate(tops):
            bot = tops[k+1][0]-6 if k+1<len(tops) else footer_y(img)-4
            table = [i for i in its if i["x0"]>=tleft-5 and top-4<=i["y0"]<bot]
            left = [i for i in its if i["x1"]<tleft+5 and top-4<=i["y0"]<bot]
            region = (22, max(top,140), int(tleft)-8, int(bot))
            excl = []
            keep = product_mask(img, region, excl)
            if (p,k+1) in SPECIAL:
                ax0,ay0,ax1,ay1 = SPECIAL[(p,k+1)]
                sub = img[region[1]:region[3], region[0]:region[2]]
                hsv2 = cv2.cvtColor(sub, cv2.COLOR_BGR2HSV); g2 = cv2.cvtColor(sub, cv2.COLOR_BGR2GRAY)
                mm = ((g2<225)|(hsv2[...,1]>45)).astype(np.uint8)*255
                keep = np.zeros_like(mm); keep[ay0:ay1, ax0:ax1] = mm[ay0:ay1, ax0:ax1]
                for (a,b,c,d) in [(i["x0"],i["y0"],i["x1"],i["y1"]) for i in its if i["x1"]>region[0] and i["x0"]<region[2] and i["y1"]>region[1] and i["y0"]<region[3]]:
                    keep[max(b-region[1]-4,0):max(d-region[1]+4,0), max(a-region[0]-4,0):max(c-region[0]+4,0)] = 0
                keep = cv2.morphologyEx(keep, cv2.MORPH_CLOSE, np.ones((3,3),np.uint8))
            # remove badge region (index numbers) - top-left 70x60
            name = f"p{p:02d}_{k+1:02d}"
            bbox = save_crop(img, region, keep, name)
            products.append(dict(id=name, page=p, idx=k+1, layout="card", region=region, bbox=bbox,
                left=[i["t"] for i in sorted(left,key=lambda i:(i["y0"]//10,i["x0"]))],
                table=[f'{i["x0"]},{i["y0"]}: {i["t"]}' for i in sorted(table,key=lambda i:(i["y0"]//14,i["x0"]))]))
        print(p, "rows", len(tops))
NAIL_RECTS = {
 (3,1):(110,130,270,820),(3,2):(720,920,890,1380),
 (4,1):(130,140,340,790),(4,2):(730,840,866,1390),
 (5,1):(118,150,420,790),(5,2):(770,850,950,1400),
 (6,1):(130,160,300,810),(6,2):(740,860,900,1420),
 (7,1):(70,130,340,820),(7,2):(740,850,860,1420),
 (8,1):(140,120,270,800),(8,2):(700,870,920,1370)}
def nail_pages():
    for p in range(3,9):
        img = cv2.imread(os.path.join(ROOT,"pages",f"p{p:02d}.png")); h,w = img.shape[:2]
        its = items(p)
        fy = footer_y(img)
        for k in (1,2):
            x0,y0,x1,y1 = NAIL_RECTS[(p,k)]
            y1 = min(y1, fy-2)
            region=(x0,y0,x1,y1)
            sub = img[y0:y1, x0:x1]
            hsv = cv2.cvtColor(sub, cv2.COLOR_BGR2HSV); gray = cv2.cvtColor(sub, cv2.COLOR_BGR2GRAY)
            H,S = hsv[...,0].astype(int), hsv[...,1].astype(int)
            blue = (H>=90)&(H<=150)&(S>18)
            m = ((gray<175)&(S<70)&~blue).astype(np.uint8)*255
            m = cv2.morphologyEx(m, cv2.MORPH_CLOSE, np.ones((3,3),np.uint8))
            n,lab,st,_ = cv2.connectedComponentsWithStats(m, 8)
            keep=np.zeros_like(m)
            big = max(st[i][4] for i in range(1,n))
            for i in range(1,n):
                if st[i][4] >= max(400, 0.03*big): keep[lab==i]=255
            name=f"p{p:02d}_{k:02d}"
            bbox = save_crop(img, region, keep, name)
            ys = (y0-40, y1) if k==1 else (y0-60, y1)
            text = [f'{i["x0"]},{i["y0"]}: {i["t"]}' for i in sorted([i for i in its if ys[0]<=i["y0"]<ys[1]],key=lambda i:(i["y0"]//14,i["x0"]))]
            products.append(dict(id=name,page=p,idx=k,layout="nail",region=region,bbox=bbox,left=[],table=text))
        print(p,"nail")

nail_pages()
card_pages(range(9,54))
json.dump(products, open(os.path.join(ROOT,"draft_cards.json"),"w",encoding="utf-8"), indent=1, ensure_ascii=False)
print("total", len(products))






