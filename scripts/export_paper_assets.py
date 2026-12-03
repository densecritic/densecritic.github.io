"""Export website assets from the audited paper without modifying its sources."""
from pathlib import Path
import hashlib,json,re,shutil,subprocess
import pymupdf
from PIL import Image
ROOT=Path(__file__).resolve().parents[1]
PAPER=ROOT.parent/'overleaf_papers/densecritic'
OUT=ROOT/'dist'
FIGURES={
 'teaser': 'main_submission_style/teaser_v2.pdf',
 'annotation-pipeline': 'main_submission_style/annotation_pipeline_v3.pdf',
 'evaluation-pipeline': 'main_submission_style/evaluation_pipeline_v2.pdf',
 'task-correlation': 'main_submission_style/task_and_correlation.pdf',
 'diagnostics': 'main_submission_style/analysis_diagnostics.pdf',
 'effort': 'main_submission_style/analysis_effort.pdf',
 'domains': 'main_submission_style/analysis_domains.pdf',
 **{f'example-{t}':f'example_{t}.pdf' for t in ['generation','editing','captioning','vqa','retrieval']},
}
sources={}
for name,relative in FIGURES.items():
 source=PAPER/'figures'/relative;sources[str(source.relative_to(PAPER))]=hashlib.sha256(source.read_bytes()).hexdigest()
 with pymupdf.open(source) as pdf:
  page=pdf[0];width=2600;pix=page.get_pixmap(matrix=pymupdf.Matrix(width/page.rect.width,width/page.rect.width),alpha=False)
  im=Image.frombytes('RGB',(pix.width,pix.height),pix.samples)
  im.save(OUT/'assets/figures'/f'{name}.png',optimize=True)
  im.save(OUT/'assets/figures'/f'{name}.webp',lossless=True,method=6)
models=json.loads((PAPER/'figures/data/observed945/model_scores.json').read_text())
rows=[]
for slug,m in models.items():
 category='Specialized' if m['specialized'] else 'Proprietary' if m['name'].startswith(('GPT','Claude','Gemini')) else 'Open-weight'
 row={'id':slug,'name':m['name'],'category':category,'scores':{}}
 for task in ['overall','generation','editing','captioning']:
  c=m['overall'] if task=='overall' else m['tasks'][task]
  verification=m['verification']['accuracy'] if task=='overall' else m['verification']['tasks'][task]['accuracy']
  row['scores'][task]={k:c[k] for k in ['dcscore','pc_f1','nc_f1','cja']}
  row['scores'][task]['va']=verification
 rows.append(row)
assert len(rows)==22
(OUT/'data/results.json').write_text(json.dumps(rows,separators=(',',':'))+'\n')
source=PAPER/'figures/data/observed945/model_scores.json';sources[str(source.relative_to(PAPER))]=hashlib.sha256(source.read_bytes()).hexdigest()
(OUT/'data/provenance.json').write_text(json.dumps({'paper_commit':subprocess.check_output(['git','-C',str(PAPER),'rev-parse','HEAD']).decode().strip(),'source_sha256':sources,'judges':22,'pairs':231},indent=2)+'\n')
if not (OUT/'data/site.json').exists():
 (OUT/'data/site.json').write_text(json.dumps({'title':'DenseCritic','links':{'paper':None,'code':None,'data':None},'authors':['Chengyue Huang','Jefferson Hernandez','Mellon M. Zhang','Zsolt Kira','Kushal Kafle']},indent=2)+'\n')
(OUT/'.nojekyll').touch()
print(f'Exported {len(FIGURES)} figures and {len(rows)} judges; paper sources unchanged.')
