/* Projects: a file-explorer view of everything in data/site.json */
NF.register({
  id: 'projects', name: 'Projects', blurb: 'Every tool I have built', dock: true, w: 860, h: 560, x: 110, y: 30,
  icon: {bg: 'linear-gradient(160deg,#ff6a5c,#c8281c)', svg: '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>'},
  render(body, win, arg) {
    const {esc} = NF, D = NF.data;
    let cat = 'All', q = '', cur = arg || null;
    body.innerHTML = `<div class="px">
      <nav class="px-side" aria-label="Categories"></nav>
      <div class="px-main">
        <div class="px-top"><input class="px-q" type="search" placeholder="Search projects" aria-label="Search projects"><span class="px-n"></span></div>
        <div class="px-list" role="list"></div>
      </div>
      <article class="px-detail" aria-live="polite"></article>
    </div>`;
    const side = body.querySelector('.px-side'), list = body.querySelector('.px-list'), det = body.querySelector('.px-detail'), root = body.querySelector('.px');
    const cats = ['All', ...D.categories.filter(c => D.projects.some(p => p.category === c))];
    const statusClass = s => /live|production/i.test(s) ? 'ok' : /development|progress|published/i.test(s) ? 'wip' : '';
    function drawSide() { side.innerHTML = cats.map(c => `<button class="${c === cat ? 'on' : ''}" data-c="${esc(c)}">${esc(c)}<span>${c === 'All' ? D.projects.length : D.projects.filter(p => p.category === c).length}</span></button>`).join('') }
    function drawList() {
      const P = D.projects.filter(p => (cat === 'All' || p.category === cat) && (!q || (p.name + p.tagline + p.stack.join(' ')).toLowerCase().includes(q)));
      body.querySelector('.px-n').textContent = `${P.length} item${P.length === 1 ? '' : 's'}`;
      list.innerHTML = P.map(p => `<button role="listitem" class="px-item ${p.id === cur ? 'on' : ''}" data-p="${p.id}">
        <b>${esc(p.name)}</b><span class="px-tag ${statusClass(p.status)}">${esc(p.status)}</span><small>${esc(p.tagline)}</small></button>`).join('') || '<p class="px-empty">Nothing matches that search.</p>';
    }
    function drawDetail() {
      const p = D.projects.find(x => x.id === cur);
      root.classList.toggle('has', !!p);
      if (!p) { det.innerHTML = `<div class="px-blank"><div>${NF.icon('projects')}</div><p>Pick a project to see what it does, how it's built and where to try it.</p></div>`; return }
      const repo = p.repo || `${D.profile.github}?tab=repositories&q=${encodeURIComponent(p.name.replace(/::/g, '').toLowerCase())}`;
      det.innerHTML = `<button class="px-back">‹ All projects</button>
        <div class="px-cat">${esc(p.category)}</div><h2>${esc(p.name)}</h2>
        <p class="px-line">${esc(p.tagline)}</p>
        <span class="px-tag ${statusClass(p.status)}">${esc(p.status)}</span>
        <p>${esc(p.description)}</p>
        <div class="px-stack">${p.stack.map(s => `<span>${esc(s)}</span>`).join('')}</div>
        <div class="px-acts">
          ${p.app ? `<button class="pri" data-open="${esc(p.app)}">${p.app === 'dossier' ? 'Run it here' : 'Try the demo'}</button>` : ''}
          ${p.live ? `<a href="${esc(p.live)}" target="_blank" rel="noopener">Open live site</a>` : ''}
          <a href="${esc(repo)}" target="_blank" rel="noopener">${p.repo ? 'View source' : 'Find on GitHub'}</a>
          <button class="cp" aria-label="Copy link"><span class="lb">Copy link</span><span class="ok"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12l5 5 9-10"/></svg>Copied</span></button>
        </div>`;
      NF.copyBtn(det.querySelector('.cp'), p.live || repo);
      det.querySelector('.px-back').onclick = () => { cur = null; drawList(); drawDetail() };
    }
    side.onclick = e => { const b = e.target.closest('[data-c]'); if (!b) return; cat = b.dataset.c; drawSide(); drawList() };
    list.onclick = e => { const b = e.target.closest('[data-p]'); if (!b) return; cur = b.dataset.p; drawList(); drawDetail() };
    body.querySelector('.px-q').oninput = e => { q = e.target.value.toLowerCase(); drawList() };
    drawSide(); drawList(); drawDetail();
    return {arg(id) { cur = id; cat = 'All'; drawSide(); drawList(); drawDetail() }};
  }
});
