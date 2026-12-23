from classify import *
import json
with Image.open(sys.argv[1]) as im:
    pic=im.convert('RGB')
tok=Tokenizer.from_file(str(base/'model/tokenizer.json'))
tok.enable_padding(pad_id=49407)
ids=np.array([t.ids for t in tok.encode_batch(['a photo of '+s+' in India' for group in prompts for s in group.split('|')])],dtype=np.int64)
features=unit(model('text').run(None,{'input_ids':ids})[0])
category,score,_=next(predict([pic],model('vision'),features))
gray=np.asarray(pic.convert('L').resize((17,16)))
print(json.dumps(dict(category=category,score=score,hash=hex(int.from_bytes(np.packbits(gray[:,1:]>gray[:,:-1]).tobytes(),'big')))))
