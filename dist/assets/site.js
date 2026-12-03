/* Dependency-free enhancements; figures and research text remain standard HTML. */
(() => {
  const tabs = [...document.querySelectorAll('[data-example]')];
  const views = [...document.querySelectorAll('[data-example-view]')];
  let examples = {}, selectedTask = 'generation', selectedView = 'critique';
  function node(tag, className, text) {
    const element = document.createElement(tag);
    if (className) element.className = className;
    if (text !== undefined) element.textContent = text;
    return element;
  }
  function readableCopy(text, className = '') {
    if (text.length <= 260) return node('p', className, text);
    const details = node('details', 'feedback-more ' + className);
    const summary = node('summary');
    summary.append(node('span', 'feedback-preview', text.slice(0, 170).trim() + '…'), node('span', 'read-more', 'Read more'));
    details.append(summary, node('p', '', text));
    return details;
  }
  function observation(entry) {
    const card = node('div', 'observation observation-' + entry.kind);
    const heading = node('div', 'observation-heading');
    const suffix = entry.label.replace(/^(right|wrong)/, '').trim();
    heading.append(node('strong', '', (entry.kind === 'right' ? 'Strength' : 'Failure') + (suffix ? ' ' + suffix : '')));
    entry.badges.forEach(label => heading.append(node('span', 'observation-badge' + (label.includes('incorrect') || label === 'Missed' ? ' flagged' : ''), label)));
    card.append(heading, readableCopy(entry.text));
    return card;
  }
  function observationGroup(title, entries) {
    const column = node('div', 'observation-column');
    column.append(node('h4', '', title));
    entries.slice(0, 3).forEach(entry => column.append(observation(entry)));
    if (entries.length > 3) {
      const extra = node('details', 'extra-observations');
      extra.append(node('summary', '', `${entries.length - 3} more observation${entries.length > 4 ? 's' : ''}`));
      entries.slice(3).forEach(entry => extra.append(observation(entry))); column.append(extra);
    }
    return column;
  }
  function renderView() {
    const source = examples[selectedTask]; if (!source) return;
    views.forEach(view => { const active = view.dataset.exampleView === selectedView; view.setAttribute('aria-selected', String(active)); view.tabIndex = active ? 0 : -1; });
    const detail = document.getElementById('worked-detail'); detail.replaceChildren();
    detail.setAttribute('aria-labelledby', 'view-' + selectedView);
    if (selectedView === 'critique') {
      const comparison = node('div', 'observation-comparison');
      comparison.append(observationGroup('Human observations', source.observations.human), observationGroup('Judge critique', source.observations.judge));
      detail.append(comparison);
    } else {
      source.verification.forEach(check => {
        const card = node('article', 'verification-check'); card.append(node('h4', '', check.question));
        const comparison = node('div', 'verification-comparison');
        const human = node('div', 'reference-answer'); human.append(node('strong', '', 'Human reference: ' + check.human_label), readableCopy(check.human_reason));
        const judge = node('div', 'judge-answer'); judge.append(node('strong', '', 'Judge answer: ' + check.judge_label), readableCopy(check.judge_reason));
        const badges = node('div', 'verification-badges');
        ['va', 'vja'].forEach(metric => badges.append(node('span', 'verification-badge ' + (check[metric] === '×' ? 'flagged' : ''), metric.toUpperCase() + ': ' + check[metric])));
        judge.append(badges); comparison.append(human, judge); card.append(comparison); detail.append(card);
      });
    }
  }
  function selectExample(tab) {
    selectedTask = tab.dataset.example;
    tabs.forEach(t => { t.setAttribute('aria-selected', String(t === tab)); t.tabIndex = t === tab ? 0 : -1; });
    const source = examples[selectedTask]; if (!source) return;
    document.getElementById('example-title').textContent = source.title.charAt(0).toUpperCase() + source.title.slice(1);
    document.getElementById('example-judge').textContent = 'Judge: ' + source.judge;
    const media = document.getElementById('example-media'); media.replaceChildren();
    const images = node('div', 'worked-images worked-images-' + selectedTask);
    source.images.forEach(image => {
      const figure = node('figure'); const link = node('a', 'figure-link'); link.href = image.src; link.target = '_blank'; link.rel = 'noopener';
      const picture = node('img'); picture.src = image.src; picture.alt = image.label + ': ' + source.title; picture.width = image.width; picture.height = image.height;
      link.append(picture); figure.append(link, node('figcaption', '', image.label)); images.append(figure);
    });
    media.append(images);
    if (source.image_note) media.append(node('p', 'image-note', source.image_note));
    media.append(node('h4', '', 'Instruction'), readableCopy(source.prompt, 'example-prompt'));
    if (source.output) media.append(node('h4', 'output-heading', 'Candidate output'), readableCopy(source.output, 'candidate-output'));
    const metrics = document.getElementById('example-scores'); metrics.replaceChildren();
    [['dcscore', 'DCScore'], ['pc_f1', 'PC-F1'], ['nc_f1', 'NC-F1'], ['cja', 'CJA'], ['va', 'VA'], ['vja', 'VJA']].forEach(([key, label]) => {
      const metric = node('div', key === 'dcscore' ? 'primary-score' : ''); metric.append(node('span', '', label), node('strong', '', source.scores[key])); metrics.append(metric);
    });
    document.getElementById('example-panel').setAttribute('aria-labelledby', tab.id); renderView();
  }
  function keyboardTabs(elements, onSelect) {
    elements.forEach((tab, index) => {
      tab.addEventListener('click', () => onSelect(tab));
      tab.addEventListener('keydown', event => {
        let next;
        if (event.key === 'ArrowRight') next = (index + 1) % elements.length;
        if (event.key === 'ArrowLeft') next = (index + elements.length - 1) % elements.length;
        if (event.key === 'Home') next = 0;
        if (event.key === 'End') next = elements.length - 1;
        if (next !== undefined) { event.preventDefault(); elements[next].focus(); onSelect(elements[next]); }
      });
    });
  }
  keyboardTabs(tabs, selectExample);
  keyboardTabs(views, tab => { selectedView = tab.dataset.exampleView; renderView(); });
  fetch('data/examples.json?v=20261203-layout').then(r => { if (!r.ok) throw new Error('Example unavailable'); return r.json(); }).then(data => { examples = data; selectExample(tabs.find(tab => tab.dataset.example === selectedTask)); }).catch(() => { document.getElementById('worked-detail').textContent = 'The example could not be loaded. Please refresh the page.'; });

  let models = [], sortKey = 'dcscore', descending = true;
  const task = document.getElementById('task-filter');
  const category = document.getElementById('category-filter');
  const search = document.getElementById('judge-search');
  const body = document.getElementById('results-body');
  const status = document.getElementById('results-status');
  function renderResults() {
    const keys = task.value === 'overall' ? ['dcscore', 'pc_f1', 'nc_f1', 'cja', 'va', 'vja'] : ['dcscore', 'va'];
    if (sortKey !== 'name' && !keys.includes(sortKey)) { sortKey = 'dcscore'; descending = true; }
    const query = search.value.trim().toLowerCase();
    const visible = models.filter(m => (category.value === 'all' || m.category === category.value) && m.name.toLowerCase().includes(query));
    visible.sort((a, b) => {
      if (sortKey === 'name') return (descending ? -1 : 1) * a.name.localeCompare(b.name);
      const av = a.scores[task.value][sortKey], bv = b.scores[task.value][sortKey];
      if (av === null && bv === null) return a.name.localeCompare(b.name);
      if (av === null) return 1;
      if (bv === null) return -1;
      return (descending ? -1 : 1) * (av - bv) || a.name.localeCompare(b.name);
    });
    body.replaceChildren();
    visible.forEach(model => {
      const row = document.createElement('tr');
      const name = document.createElement('td');
      name.append(document.createTextNode(model.name));
      const family = document.createElement('span'); family.className = 'judge-family'; family.textContent = model.category; name.append(family); row.append(name);
      keys.forEach(key => {
        const cell = document.createElement('td');
        const value = model.scores[task.value][key];
        cell.textContent = value === null ? '—' : (100 * value).toFixed(1);
        if (key === 'dcscore') cell.className = 'highlight';
        row.append(cell);
      });
      body.append(row);
    });
    if (!visible.length) { const row = body.insertRow(); const cell = row.insertCell(); cell.colSpan = keys.length + 1; cell.textContent = 'No judges match your search.'; }
    document.querySelectorAll('#results-table th').forEach(th => {
      th.hidden = th.dataset.key !== 'name' && !keys.includes(th.dataset.key);
      const selected = th.dataset.key === sortKey;
      if (selected) th.setAttribute('aria-sort', descending ? 'descending' : 'ascending');
      else th.removeAttribute('aria-sort');
      th.querySelector('span').textContent = selected ? (descending ? '↓' : '↑') : '';
    });
    status.textContent = `${visible.length} of ${models.length} judges · ${task.options[task.selectedIndex].text} · sorted by ${sortKey === 'name' ? 'judge name' : document.querySelector(`[data-sort="${sortKey}"]`).childNodes[0].textContent.trim()}`;
  }
  [task, category].forEach(input => input.addEventListener('change', renderResults));
  search.addEventListener('input', renderResults);
  document.querySelectorAll('[data-sort]').forEach(button => button.addEventListener('click', () => {
    const key = button.dataset.sort;
    descending = key === sortKey ? !descending : key !== 'name'; sortKey = key; renderResults();
  }));
  fetch('data/results.json').then(response => { if (!response.ok) throw new Error('Results unavailable'); return response.json(); }).then(data => { models = data; renderResults(); }).catch(() => {
    body.rows[0].cells[0].textContent = 'Results could not be loaded. Please refresh the page.';
  });

  fetch('data/site.json').then(r => r.ok ? r.json() : null).then(config => {
    if (!config) return;
    for (const [key, url] of Object.entries(config.links)) {
      if (!url) continue;
      const link = document.querySelector(`[data-resource="${key}"]`);
      if (!link) continue;
      link.href = url; link.classList.remove('pending'); link.removeAttribute('aria-disabled'); link.removeAttribute('title'); link.querySelector('.soon')?.remove();
    }
  }).catch(() => {});
  document.getElementById('copy-citation').addEventListener('click', async () => {
    const code = document.getElementById('bibtex'); const output = document.getElementById('copy-status');
    try { await navigator.clipboard.writeText(code.textContent.trim()); output.textContent = 'Citation copied.'; }
    catch { const selection = window.getSelection(); const range = document.createRange(); range.selectNodeContents(code); selection.removeAllRanges(); selection.addRange(range); output.textContent = 'Citation selected. Use your browser’s Copy command.'; }
  });
})();
