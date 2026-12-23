import csv, shutil, sys
from pathlib import Path
from collections import Counter
import numpy as np
from PIL import Image, ImageOps, ImageDraw
from pillow_heif import register_heif_opener
import onnxruntime as ort
from tokenizers import Tokenizer
from tqdm import tqdm

register_heif_opener()
base=Path(__file__).resolve().parent
source=base/'images' if (base/'images').is_dir() else base
labels=['Work','Inauguration','Public Meeting','Needs Review']
prompts=[
'road construction and asphalt paving|officials inspecting a road or drainage works|workers building infrastructure at a construction site|excavator digging soil and rubble|officials inspecting a building or public facilities|people inspecting civil engineering works outdoors|inspection of a village street',
'ribbon cutting opening ceremony|lighting a ceremonial brass lamp|unveiling a commemorative stone plaque|Hindu pooja ritual with flowers and offerings|Indian foundation stone laying ceremony with a priest|inauguration of a building with garlands and ribbons|religious puja ceremony',
'public gathering with a seated audience|politician giving a speech into a microphone|public event on a stage with a banner|community meeting with local residents|people sitting in chairs at a meeting in a conference hall|political rally with a crowd of supporters|official interacting with members of the public',
'blurry indistinct photograph|selfie or posed portrait|screenshot or document|unrelated object close up|private family celebration|empty landscape|unrelated group photograph']
def unit(x):
    return x/np.linalg.norm(x,axis=-1,keepdims=True)
def model(name):
    opt=ort.SessionOptions()
    opt.intra_op_num_threads=4
    return ort.InferenceSession(str(base/f'model/{name}_model_quantized.onnx'),opt,providers=['CPUExecutionProvider'])
def read(path):
    with Image.open(path) as im:
        im.thumbnail((600,600))
        return ImageOps.exif_transpose(im).convert('RGB')
def predict(images,vision,features):
    pixels=np.stack([np.asarray(ImageOps.fit(i,(224,224),method=Image.Resampling.BICUBIC)) for i in images])
    x=(pixels/255-[.48145466,.4578275,.40821073])/[.26862954,.26130258,.27577711]
    emb=vision.run(None,{'pixel_values':x.transpose(0,3,1,2).astype('float32')})[0]
    sim=(unit(emb)@features.T).reshape(len(images),4,-1)
    weights=np.exp(100*sim).sum(2)
    for p in weights/weights.sum(1,keepdims=True):
        k=p.argmax()
        yield labels[k] if p[k]>=.60 else labels[3],round(float(p[k]),4),labels[k]
def still(f):
    if not f.is_file() or f.suffix.lower() not in {'.jpg','.jpeg','.png','.webp','.heic','.mov'}:
        return False
    with f.open('rb') as stream:
        header=stream.read(12)
    return header[4:12]!=b'ftypqt  ' and (f.suffix.lower()!='.mov' or header.startswith(b'\xff\xd8') or header[4:12]==b'ftypheic')

def main():
    pilot='--pilot' in sys.argv
    files=sorted(f for f in source.iterdir() if still(f))
    if pilot: files=[files[i] for i in np.linspace(0,len(files)-1,min(20,len(files)),dtype=int)]
    out=base/('Pilot' if pilot else 'Classified')
    for name in labels: (out/name).mkdir(parents=True,exist_ok=True)
    tok=Tokenizer.from_file(str(base/'model/tokenizer.json'))
    tok.enable_padding(pad_id=49407)
    ids=np.array([t.ids for t in tok.encode_batch(['a photo of '+s+' in India' for group in prompts for s in group.split('|')])],dtype=np.int64)
    features=unit(model('text').run(None,{'input_ids':ids})[0])
    vision=model('vision')
    counts=Counter()
    sheet=Image.new('RGB',(800,4*148),'white')
    with (out/'report.csv').open('w',newline='',encoding='utf-8-sig') as fp,tqdm(total=len(files),unit='photo') as bar:
        writer=csv.writer(fp)
        writer.writerow(['filename','predicted_category','confidence','top_match','final_category','error'])
        for start in range(0,len(files),8):
            batch=files[start:start+8]
            images={}
            errors={}
            for f in batch:
                try: images[f]=read(f)
                except Exception as e: errors[f]=str(e)
            results=dict(zip(images,predict(list(images.values()),vision,features))) if images else {}
            for j,f in enumerate(batch,start):
                label,score,top=results.get(f,(labels[3],0,''))
                existing=[name for name in labels if (out/name/f.name).exists()]
                if len(existing)>1: raise ValueError(f'Duplicate copies: {f}')
                final=existing[0] if existing else label
                if not existing: shutil.copy2(f,out/final/f.name)
                writer.writerow([f.name,label,score,top,final,errors.get(f,'')])
                counts[final]+=1
                if pilot and f in images:
                    x,y=j%5*160,j//5*148
                    images[f].thumbnail((158,125))
                    sheet.paste(images[f],(x,y))
                    ImageDraw.Draw(sheet).text((x,y+126),f'{label} {score:.2f}',fill='black')
                bar.update()
            fp.flush()
    if pilot: sheet.save(out/'preview.jpg',quality=90)
    print(counts)
if __name__=='__main__': main()
