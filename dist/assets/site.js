/* Dependency-free enhancements; figures and research text remain standard HTML. */
(() => {
  const tabs = [...document.querySelectorAll('[data-example]')];
  let examples = {};
  function selectExample(tab) {
    tabs.forEach(t => { t.setAttribute('aria-selected', String(t === tab)); t.tabIndex = t === tab ? 0 : -1; });
    const task = tab.dataset.example;
    const source = examples[task];
    const image = document.getElementById('example-image');
    image.src = source?.image || `assets/figures/appendix-${task}.webp`;
    if (source) {
      image.alt = `Appendix Table ${source.table}. ${source.title} Original human annotations, judge critique, scores, and verification.`;
      image.width = source.width;
      image.height = source.height;
      document.getElementById('example-caption').textContent = `Appendix, Table ${source.table} · Supplement page ${source.page}. ${source.title}`;
    }
    document.getElementById('example-link').href = source?.full_image || `assets/figures/appendix-${task}.png`;
    document.getElementById('example-panel').setAttribute('aria-labelledby', tab.id);
  }
  tabs.forEach((tab, index) => {
    tab.addEventListener('click', () => selectExample(tab));
    tab.addEventListener('keydown', event => {
      let next;
      if (event.key === 'ArrowRight') next = (index + 1) % tabs.length;
      if (event.key === 'ArrowLeft') next = (index + tabs.length - 1) % tabs.length;
      if (event.key === 'Home') next = 0;
      if (event.key === 'End') next = tabs.length - 1;
      if (next !== undefined) { event.preventDefault(); tabs[next].focus(); selectExample(tabs[next]); }
    });
  });
  fetch('data/examples.json').then(r => { if (!r.ok) throw new Error('Example metadata unavailable'); return r.json(); }).then(data => {
    examples = data;
    selectExample(tabs.find(tab => tab.getAttribute('aria-selected') === 'true'));
  }).catch(() => {});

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
    body.rows[0].cells[0].textContent = 'Results could not be loaded. Please refresh the page or download the JSON below.';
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
