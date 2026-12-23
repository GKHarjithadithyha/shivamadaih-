"""Prepare private assets; never approve anything automatically."""
from classify import *
import hashlib,json,datetime
root=base/'private-media'
root.mkdir(exist_ok=True)
def process(pilot):
    folder=base/('Pilot' if pilot else 'Classified')
    with (folder/'report.csv').open(encoding='utf-8-sig') as f: rows=list(csv.DictReader(f))
    items=[]
    albums=[]
    for row in tqdm(rows,desc='WebP and similarity'):
        p=source/row['filename']
        digest=hashlib.sha256(p.read_bytes()).hexdigest()
        key=hashlib.sha256(p.name.encode()).hexdigest()[:24]
        with Image.open(p) as im:
            exif=im.getexif()
            stamp=exif.get_ifd(34665).get(36867) or exif.get(306)
            try: stamp=datetime.datetime.strptime(stamp,'%Y:%m:%d %H:%M:%S').isoformat()
            except (ValueError,TypeError): stamp=None
            im.thumbnail((1680,1680))
            pic=ImageOps.exif_transpose(im).convert('RGB')
        pic.save(root/(key+'.webp'),quality=84,exif=b'',icc_profile=None)
        pic.thumbnail((480,480))
        pic.save(root/(key+'-sm.webp'),quality=76,exif=b'',icc_profile=None)
        gray=np.asarray(pic.convert('L').resize((17,16)))
        dh=int.from_bytes(np.packbits(gray[:,1:]>gray[:,:-1]).tobytes(),'big')
        item=dict(id=key,name=p.name,category=row['final_category'],score=float(row['confidence']),stamp=stamp,sha=digest,hash=hex(dh),approved=False)
        best=257
        for prev in items:
            dist=(dh^int(prev['hash'],16)).bit_count()
            if digest==prev['sha']:
                item['exact']=prev['id']
                break
            if dist<best: best=dist; neighbor=prev
        if 'exact' not in item and best<=24: item['near']=neighbor['id']
        items.append(item)
    group(items,pilot)

def group(items,pilot=False):
    albums=[]
    colors={}
    for i in items:
        with Image.open(root/(i['id']+'-sm.webp')) as thumb:
            pixels=np.asarray(thumb.convert('RGB').resize((64,64))).reshape(-1,3)
        histogram=np.histogramdd(pixels,bins=6,range=[(0,256)]*3)[0]
        colors[i['id']]=np.sqrt(histogram.ravel()/len(pixels))
    for i in sorted(items,key=lambda v:v['stamp'] or ''):
        if i['category']=='Needs Review' or 'exact' in i: continue
        for a in reversed(albums):
            if a['category']!=i['category']: continue
            last=a['last']
            diff=(int(last['hash'],16)^int(i['hash'],16)).bit_count()
            timed=i['stamp'] and last['stamp'] and abs((datetime.datetime.fromisoformat(i['stamp'])-datetime.datetime.fromisoformat(last['stamp'])).total_seconds())<1800
            close=timed and abs((datetime.datetime.fromisoformat(i['stamp'])-datetime.datetime.fromisoformat(last['stamp'])).total_seconds())<600
            similarity=colors[i['id']]@colors[last['id']]
            if (timed and (diff<=98 or similarity>=(.62 if close else .78))) or (not (i['stamp'] and last['stamp']) and diff<=36):
                a['photos'].append(i['id']);a['last']=i;break
        else: albums.append(dict(id='album-'+i['id'],category=i['category'],photos=[i['id']],last=i,published=False))
    for a in albums: del a['last']
    target=root/('pilot.json' if pilot else 'gallery.json')
    temp=target.with_suffix('.tmp')
    temp.write_text(json.dumps(dict(images=items,albums=albums),indent=1),encoding='utf8')
    temp.replace(target)
    print(len(items),len(albums),Counter(k for i in items for k in ['near','exact','stamp'] if i.get(k)))
if __name__=='__main__' and '--regroup' in sys.argv:
    group(json.loads((root/'gallery.json').read_text(encoding='utf8'))['images'])
elif __name__=='__main__':
    main()
    process('--pilot' in sys.argv)
