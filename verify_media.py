import csv,json
from collections import Counter
from pathlib import Path
from PIL import Image
base=Path(__file__).resolve().parent
root=base/'private-media'
data=json.loads((root/'gallery.json').read_text(encoding='utf8'))
items={i['id']:i for i in data['images']}
with (base/'Classified/report.csv').open(encoding='utf-8-sig') as stream:
    rows={r['filename']:r for r in csv.DictReader(stream)}
assert len(items)==len(rows)
for k,i in items.items():
    assert not i['approved'] and rows[i['name']]['final_category']==i['category']
    for suffix,limit in [('',1680),('-sm',480)]:
        with Image.open(root/(k+suffix+'.webp')) as im:
            assert im.format=='WEBP' and max(im.size)<=limit and not im.getexif()
            im.verify()
seen=set()
for a in data['albums']:
    assert not a['published'] and a['category']!='Needs Review'
    for k in a['photos']:
        assert k not in seen and items[k]['category']==a['category']
        seen.add(k)
print('Verified',len(items),'pairs',len(seen),'album members',len(data['albums']),'drafts')
print(Counter(i['category'] for i in items.values()))
print(Counter(k for i in items.values() for k in ['exact','near','stamp'] if i.get(k)))
print('Multi-photo albums',sum(len(a['photos'])>1 for a in data['albums']))

