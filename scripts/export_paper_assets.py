"""Export website assets from the audited paper without modifying its sources."""
from pathlib import Path
import hashlib,json,re,subprocess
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
}
APPENDIX_EXAMPLES={
 'generation':('S14','Image generation: counting shoes and checking a comparative constraint.'),
 'editing':('S15','Image editing: changing one chart segment while preserving the others.'),
 'captioning':('S16','Single-image captioning: accurate foreground, omitted setting.'),
 'vqa':('S17','Visual question answering: matching parts by their functional role.'),
 'retrieval':('S18','Retrieval: preserving the subject while changing its appearance.'),
}

def save_image(page,name,clip=None):
 width=2600
 region=clip if clip is not None else page.rect
 pix=page.get_pixmap(matrix=pymupdf.Matrix(width/region.width,width/region.width),clip=clip,alpha=False)
 im=Image.frombytes('RGB',(pix.width,pix.height),pix.samples)
 im.save(OUT/'assets/figures'/f'{name}.png',optimize=True)
 im.save(OUT/'assets/figures'/f'{name}.webp',lossless=True,method=6)
 return {'width':im.width,'height':im.height}

sources={}
for name,relative in FIGURES.items():
 source=PAPER/'figures'/relative;sources[str(source.relative_to(PAPER))]=hashlib.sha256(source.read_bytes()).hexdigest()
 with pymupdf.open(source) as pdf:
  save_image(pdf[0],name)
# Export the tables actually included in the compiled supplement. Never use the
# historical example_*.pdf gallery assets, which are absent from this PDF.
supplement=PAPER/'paper_supplement.pdf'
sources['paper_supplement.pdf']=hashlib.sha256(supplement.read_bytes()).hexdigest()
examples={}
with pymupdf.open(supplement) as pdf:
 for task,(table,title) in APPENDIX_EXAMPLES.items():
  matches=[(i,page) for i,page in enumerate(pdf) if page.search_for(f'Table {table}.')]
  if len(matches)!=1:raise ValueError(f'Expected exactly one compiled appendix Table {table}')
  index,page=matches[0]
  if title not in ' '.join(page.get_text().split()):
   raise ValueError(f'Compiled appendix Table {table} no longer matches the expected example')
  caption=page.search_for(f'Table {table}.')[0]
  # Exclude review headers, line-number margins and page footers; keep the full
  # caption, example, observations, scores and verification text unmodified.
  words=[w for w in page.get_text('words') if 54<=w[0]<558 and caption.y0-1<=w[1] and w[3]<725]
  clip=pymupdf.Rect(54,caption.y0-6,558,max(w[3] for w in words)+8)
  size=save_image(page,f'appendix-{task}',clip)
  examples[task]={**size,'table':table,'page':index+1,'title':title,
   'image':f'assets/figures/appendix-{task}.webp','full_image':f'assets/figures/appendix-{task}.png',
   'source_pdf':'paper_supplement.pdf','clip':list(clip)}
(OUT/'data/examples.json').write_text(json.dumps(examples,indent=2)+'\n')
main_pdf=PAPER/'main.pdf'
sources['main.pdf']=hashlib.sha256(main_pdf.read_bytes()).hexdigest()
with pymupdf.open(main_pdf) as pdf:
 tables=[page.get_text().splitlines() for page in pdf if 'Table 3. Dense critique and targeted verification' in page.get_text()]
 if len(tables)!=1:raise ValueError('Expected one published main result table in the compiled PDF')
 lines=tables[0]
categories={'Proprietary models':'Proprietary','General open-weight models':'Open-weight','Specialized judges':'Specialized'}
index=lines.index('Proprietary models')
rows=[]
while not lines[index].startswith('Table 3.'):
 if lines[index] in categories:
  category=categories[lines[index]];index+=1;continue
 name=lines[index];values=lines[index+1:index+13]
 if len(values)!=12 or not all(re.fullmatch(r'\d+\.\d|N/A',v) for v in values):
  raise ValueError(f'Cannot read printed result row for {name}')
 numbers=[None if v=='N/A' else round(float(v)/100,3) for v in values]
 row={'id':re.sub(r'[^a-z0-9]+','-',name.lower()).strip('-'),'name':name,'category':category,'scores':{}}
 for task,offset in [('generation',0),('editing',2),('captioning',4)]:
  row['scores'][task]={'dcscore':numbers[offset],'va':numbers[offset+1]}
 row['scores']['overall']={k:numbers[i] for k,i in [('pc_f1',6),('nc_f1',7),('cja',8),('dcscore',9),('va',10),('vja',11)]}
 rows.append(row)
 index+=13
assert len(rows)==22
(OUT/'data/results.json').write_text(json.dumps(rows,separators=(',',':'))+'\n')
(OUT/'data/provenance.json').write_text(json.dumps({'paper_commit':subprocess.check_output(['git','-C',str(PAPER),'rev-parse','HEAD']).decode().strip(),'source_sha256':sources,'judges':22,'results_source':'main.pdf, Table 3 (printed values only)','examples_source':'paper_supplement.pdf, Tables S14–S18'},indent=2)+'\n')
if not (OUT/'data/site.json').exists():
 (OUT/'data/site.json').write_text(json.dumps({'title':'DenseCritic','links':{'paper':None,'code':None,'data':None},'authors':['Chengyue Huang','Jefferson Hernandez','Mellon M. Zhang','Zsolt Kira','Kushal Kafle']},indent=2)+'\n')
(OUT/'.nojekyll').touch()
print(f'Exported {len(FIGURES)} main figures, {len(examples)} compiled appendix tables and {len(rows)} judges; paper sources unchanged.')
