"""Kareleri tek sayfada birleştir: python birlestir.py CIKTI SUTUN dosya..."""
import sys, os
from PIL import Image, ImageDraw
out, cols, *F = sys.argv[1:]; cols = int(cols); I = [Image.open(f).convert("RGB") for f in F]; w, h = I[0].size
S = Image.new("RGB", (cols * w, -(-len(I) // cols) * h))
for i, (f, im) in enumerate(zip(F, I)): x, y = i % cols * w, i // cols * h; S.paste(im.resize((w, h)), (x, y)); ImageDraw.Draw(S).text((x + 6, y + 4), os.path.basename(f)[:-4], fill=(255, 0, 0))
S.save(out, quality=88)
