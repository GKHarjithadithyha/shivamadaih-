from pathlib import Path
import csv
from collections import Counter
from classify import source,base,still
counts=Counter()
with (base/'inventory.csv').open('w',encoding='utf-8-sig',newline='') as stream:
    w=csv.writer(stream)
    w.writerow(['filename','detected_format','action'])
    for p in sorted(source.iterdir()):
        if p.suffix.lower() not in {'.jpg','.jpeg','.png','.webp','.heic','.mov'}: continue
        with p.open('rb') as f: h=f.read(12)
        kind='QuickTime' if h[4:12]==b'ftypqt  ' else 'JPEG' if h.startswith(b'\xff\xd8') else 'HEIC' if h[4:12]==b'ftypheic' else p.suffix[1:]
        counts[kind]+=1
        w.writerow([p.name,kind,'Classify' if still(p) else 'Skip video'])
print(counts)
