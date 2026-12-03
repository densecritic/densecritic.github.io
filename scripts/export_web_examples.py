"""Reflow only the text and images printed in the compiled appendix examples."""
import io
import re
from PIL import Image


def clean(text):
    text = text.replace('-\n', '')
    text = re.sub(r'\s+', ' ', text).strip()
    for joined, compound in [('visualgrounding', 'visual-grounding'),
                             ('forceapplying', 'force-applying'),
                             ('neonlit', 'neon-lit')]:
        text = text.replace(joined, compound)
    return text


def export_example(pdf, page, task, output, title):
    text = page.get_text()
    input_text = text.split('Input: ', 1)[1]
    delimiter = {'generation': '\nHuman annotations', 'editing': '\nInput image:',
                 'captioning': '\nOutput:', 'vqa': '\nImage 1',
                 'retrieval': '\nReference 1'}[task]
    prompt = clean(input_text.split(delimiter, 1)[0])
    candidate = ''
    if task in ('captioning', 'vqa'):
        candidate = clean(text.split('\nOutput: ', 1)[1].split(
            '\nImage:' if task == 'captioning' else '\nCritique', 1)[0])
    judge = clean(text.split('Judge: ', 1)[1].split('\n', 1)[0]).rstrip('.')
    metric_text = text.split('DCScore\n', 1)[1].split('Verification', 1)[0]
    percentages = re.findall(r'\d+\.\d+%', metric_text)
    if len(percentages) != 6:
        raise ValueError(f'Expected six printed example scores for {task}')
    scores = dict(zip(['pc_f1', 'nc_f1', 'cja', 'dcscore', 'va', 'vja'], percentages))
    metrics_y = page.search_for('PC-F1')[0].y0
    verification_y = next(r.y1 for r in page.search_for('Verification') if r.y0 > metrics_y)
    boxes = [d['rect'] for d in page.get_drawings()
             if d.get('fill') and .95 < d['fill'][0] < .97
             and d['rect'].width > 100 and d['rect'].height > 15]
    observations = {'human': [], 'judge': []}
    for box in sorted((b for b in boxes if b.y1 < metrics_y), key=lambda b: (b.x0, b.y0)):
        lines = page.get_text(clip=box).strip().splitlines()
        kind = lines.pop(0)
        labels = []
        while lines and (lines[0] == 'Missed' or lines[0].startswith('CJA:')):
            labels.append(lines.pop(0))
        observations['human' if box.x0 < 300 else 'judge'].append({
            'kind': 'right' if kind.startswith('right') else 'wrong',
            'label': clean(kind), 'badges': labels, 'text': clean('\n'.join(lines))})
    if not observations['human'] or not observations['judge']:
        raise ValueError(f'Missing printed critique observations for {task}')
    checks = []
    previous_end = verification_y
    for box in sorted((b for b in boxes if b.x0 > 300 and b.y0 > verification_y), key=lambda b: b.y0):
        model = clean(page.get_text(clip=box))
        question = clean(page.get_text(clip=(58, previous_end, 554, box.y0 - .5)))
        human_box = next((b for b in boxes if b.x0 < 300 and abs(b.y0 - box.y0) < 3), None)
        human = clean(page.get_text(clip=human_box if human_box else (58, box.y0 - 2, 296, box.y1)))
        if 'Reason.' not in human or 'Reason.' not in model:
            raise ValueError(f'Missing printed verification reasons for {task}')
        checks.append({'question': question,
                       'human_label': re.search(r'GT: (right|wrong)', human)[1],
                       'human_reason': human.split('Reason.', 1)[1].strip(),
                       'judge_label': re.search(r'Model: (right|wrong)', model)[1],
                       'judge_reason': model.split('Reason.', 1)[1].strip(),
                       'va': re.search(r'VA: ([✓×—])', model)[1],
                       'vja': re.search(r'VJA: ([✓×—])', model)[1]})
        previous_end = max(box.y1, human_box.y1 if human_box else box.y1) + .5
    labels = {'generation': ['Generated image'], 'editing': ['Original', 'Edited'],
              'captioning': ['Image'], 'vqa': ['Image 1', 'Image 2'],
              'retrieval': ['Reference 1', 'Reference 2', 'Rank 1', 'Rank 3', 'Rank 5']}[task]
    images = []
    for index, item in enumerate(page.get_images()):
        raw = pdf.extract_image(item[0])
        image = Image.open(io.BytesIO(raw['image'])).convert('RGB')
        name = f'worked-{task}-{index + 1}.webp'
        image.save(output / name, lossless=True, method=6)
        images.append({'src': f'assets/figures/{name}', 'label': labels[index],
                       'width': image.width, 'height': image.height})
    if len(images) != len(labels):
        raise ValueError(f'Unexpected number of printed images for {task}')
    image_note = clean('Ranks: ' + text.split('Ranks: ', 1)[1].split('\nCritique', 1)[0]) if task == 'retrieval' else ''
    return {'title': title.split(': ', 1)[1].rstrip('.'), 'judge': judge,
            'prompt': prompt, 'output': candidate, 'images': images,
            'image_note': image_note,
            'observations': observations, 'verification': checks, 'scores': scores}
