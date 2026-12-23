import csv, filecmp, sys
from collections import Counter
from classify import base, source, labels, read, still

out=base/'Classified'
report=out/'report.csv'
with report.open(encoding='utf-8-sig',newline='') as stream:
    rows=list(csv.DictReader(stream))

def path(r):
    return out/r['final_category']/r['filename']

def save():
    temp=report.with_suffix('.tmp')
    with temp.open('w',encoding='utf-8-sig',newline='') as stream:
        w=csv.DictWriter(stream,fieldnames=list(rows[0]))
        w.writeheader()
        w.writerows(rows)
    temp.replace(report)

if '--verify' in sys.argv:
    assert {p.name for p in source.iterdir() if still(p)}=={r['filename'] for r in rows}
    assert len(rows)==len(set(r['filename'] for r in rows))==sum(1 for k in labels for f in (out/k).iterdir() if f.is_file())
    for r in rows:
        assert filecmp.cmp(source/r['filename'],path(r),shallow=False),r
        if r['error']: print(r)
    print('Verified',len(rows),Counter(r['final_category'] for r in rows))
    sys.exit()

import tkinter as tk
from tkinter import messagebox
from PIL import ImageTk
root=tk.Tk()
root.title('Photo review')
order=sorted(rows,key=lambda r:(r['final_category']!='Needs Review',float(r['confidence'])))
index=0
caption=tk.Label(root,font=('Segoe UI',12))
caption.pack()
controls=tk.Frame(root)
controls.pack()
photo=tk.Label(root)
photo.pack(expand=True)
def show(step=0):
    global index
    index=(index+step)%len(order)
    r=order[index]
    caption.config(text=f"{index+1}/{len(rows)}    {r['filename']}    Folder: {r['final_category']}    CLIP: {r['top_match']} {float(r['confidence']):.0%}")
    try:
        im=read(path(r))
        im.thumbnail((850,max(200,root.winfo_screenheight()-200)))
        photo.img=ImageTk.PhotoImage(im)
        photo.config(image=photo.img,text='')
    except Exception as exc:
        photo.config(image='',text=str(exc))
def correct(label):
    r=order[index]
    old=path(r)
    previous=r['final_category']
    if previous!=label:
        dest=out/label/r['filename']
        try:
            if dest.exists(): raise FileExistsError(dest)
            old.rename(dest)
            r['final_category']=label
            try: save()
            except Exception:
                dest.rename(old)
                r['final_category']=previous
                raise
        except Exception as exc:
            messagebox.showerror('Close the CSV and check the output folders',str(exc))
            return
    show(1)
tk.Button(controls,text='Previous',command=lambda:show(-1)).pack(side='left')
for name in labels:
    tk.Button(controls,text=name,padx=10,command=lambda n=name:correct(n)).pack(side='left')
tk.Button(controls,text='Next',command=lambda:show(1)).pack(side='left')
root.bind('<Left>',lambda e:show(-1))
root.bind('<Right>',lambda e:show(1))
show()
root.mainloop()
