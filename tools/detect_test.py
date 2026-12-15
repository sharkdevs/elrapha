import cv2, numpy as np, json, os, sys
root = r"E:\elraphaorthomed\elrapha-shopify-storefront\work"
def boxes(p):
    img = cv2.imread(os.path.join(root,"pages",f"p{p:02d}.png"))
    h,w = img.shape[:2]
    hsv = cv2.cvtColor(img, cv2.COLOR_BGR2HSV)
    # card borders: bluish/navy lines; take non-white
    gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
    edges = (gray < 200).astype(np.uint8)*255
    cnts,hier = cv2.findContours(edges, cv2.RETR_LIST, cv2.CHAIN_APPROX_SIMPLE)
    out=[]
    for c in cnts:
        x,y,bw,bh = cv2.boundingRect(c)
        if bw>250 and 80<bh<700 and y>150 and y+bh<h-60:
            area = cv2.contourArea(c)
            out.append((x,y,bw,bh, area/(bw*bh)))
    return img,out
for p in [int(a) for a in sys.argv[1:]]:
    img,out = boxes(p)
    out = sorted(set((x,y,bw,bh) for x,y,bw,bh,_ in out), key=lambda b:(b[1],b[0]))
    print(p, len(out))
    for b in out: print("  ",b)
    dbg = img.copy()
    for (x,y,bw,bh) in out: cv2.rectangle(dbg,(x,y),(x+bw,y+bh),(0,0,255),2)
    cv2.imwrite(os.path.join(root,f"dbg_p{p:02d}.jpg"), cv2.resize(dbg,None,fx=0.5,fy=0.5))
