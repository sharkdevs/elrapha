from PIL import Image, ImageDraw
import os, glob, sys
ROOT = r"E:\elraphaorthomed\elrapha-shopify-storefront\work"
files = sorted(f for f in glob.glob(os.path.join(ROOT,"crops","p*.png")) if not f.endswith("_a.png"))
TW,TH,C = 220,150,8
per = C*6
os.makedirs(os.path.join(ROOT,"cropsheets"),exist_ok=True)
for s in range(0,len(files),per):
    grp = files[s:s+per]
    sheet = Image.new("RGB",(TW*C, TH*((len(grp)+C-1)//C)),(225,235,250))
    d = ImageDraw.Draw(sheet)
    for k,f in enumerate(grp):
        im = Image.open(f).convert("RGB"); im.thumbnail((TW-10,TH-22))
        x,y = (k%C)*TW,(k//C)*TH
        sheet.paste(im,(x+5,y+18)); d.text((x+4,y+3),os.path.basename(f)[:-4],fill=(200,0,0)); d.rectangle([x,y,x+TW-1,y+TH-1],outline=(150,150,200))
    sheet.save(os.path.join(ROOT,"cropsheets",f"cs_{s//per+1}.jpg"),quality=85)
print(len(files))
