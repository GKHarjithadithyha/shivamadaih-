import tempfile, shutil, csv, runpy, classify
from pathlib import Path
from unittest.mock import patch
with tempfile.TemporaryDirectory(dir='.') as d:
    root=Path(d).resolve()
    out=root/'Classified'
    shutil.copytree('Pilot',out)
    def report():
        with (out/'report.csv').open(encoding='utf-8-sig') as f: return list(csv.DictReader(f))
    before=report()
    classify.base=root
    with patch('tkinter.Tk'), patch('tkinter.Label'), patch('tkinter.Button'), patch('tkinter.Frame'),patch('PIL.ImageTk.PhotoImage'):
        import tkinter
        tkinter.Tk.return_value.winfo_screenheight.return_value=900
        app=runpy.run_path('review.py')
        name=app['order'][0]['filename']
        app['correct']('Work')
        assert (out/'Work'/name).is_file()
        assert next(r for r in report() if r['filename']==name)['final_category']=='Work'
        app['show'](-1)
        app['correct']('Needs Review')
        assert report()==before
        print('Correction and reversal verified on temporary pilot copies')
