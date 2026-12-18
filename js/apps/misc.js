/* Smaller apps: README, About, Dossier, Contact, Settings */
NF.register({
  id: 'readme', name: 'README.md', blurb: 'Start here', desk: true, w: 400, h: 470, home: true,
  get x() { return Math.max(130, Math.round((innerWidth - 400) / 2) - 120) }, get y() { return Math.max(20, Math.round((innerHeight - 560) / 2)) },
  icon: {bg: 'linear-gradient(160deg,#f3f1ea,#cfcabb)', fg: '#14202c', svg: '<path d="M7 3h7l5 5v13H7z"/><path d="M14 3v5h5"/><path d="M10 13h6M10 17h6"/>'},
  render(body) {
    const D = NF.data, {esc} = NF;
    body.innerHTML = `<div class="rm">
      <h2>Hey, I'm Matt.</h2>
      <p>I came up through an MSP help desk, I'm now the go-to IT person at a statewide nonprofit, and I'm moving into security engineering. I build free, open-source security tools and share how they're made.</p>
      <p><b>Things to try</b></p>
      <ul>
        <li><button class="lnk" data-open="lab">Detection Lab</button>: run Sigma rules against a compromised host's logs</li>
        <li><button class="lnk" data-open="radar">Sign-in Radar</button>: watch an account takeover get caught</li>
        <li><button class="lnk" data-open="dossier">Dossier</button>: see what your browser leaks about you</li>
        <li><button class="lnk" data-open="terminal">Terminal</button>: type <code>help</code>, or press <kbd>\`</kbd> anywhere</li>
        <li>Press <kbd>Ctrl K</kbd> to search everything</li>
      </ul>
      <p class="rm-now"><b>Now:</b> ${esc(D.now.building)}</p>
    </div>`;
  }
});

NF.register({
  id: 'about', name: 'About Matt', blurb: 'Background, skills, contact', dock: true, w: 760, h: 580, x: 260, y: 40,
  icon: {bg: 'linear-gradient(160deg,#f3f1ea,#bdb6a3)', fg: '#14202c', svg: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>'},
  render(body) {
    const D = NF.data, {esc} = NF, p = D.profile;
    const path = [
      ['Help desk, MSP', 'Tickets, outages and "it was working yesterday" across many client networks.'],
      ['Wake Tech, 2025', 'AAS in Cybersecurity and a Certificate in Penetration Testing. Python certification.'],
      ['Technology Services Manager', 'Primary IT resource for about 80 people at a statewide nonprofit association, in a hybrid Active Directory and Entra ID environment.'],
      ['Now: security engineering', 'Building detection and privacy tools in public. Studying for CompTIA Security+.'],
    ];
    const skills = [['Detection engineering', ['Sigma', 'MITRE ATT&CK', 'Windows event logs']], ['Identity & cloud', ['Entra ID', 'Microsoft 365', 'Hybrid AD']], ['Offensive', ['Pen testing methodology', 'Recon']], ['Code', ['Go', 'Python', 'JavaScript', 'PowerShell']], ['AI security', ['Prompt injection research']]];
    body.innerHTML = `<div class="ab">
      <header class="ab-hd"><svg class="ab-fp" viewBox="0 0 300 360" aria-hidden="true"></svg><div><h2>${esc(p.name)}</h2><p>${esc(p.role)} · ${esc(p.location)}</p>
        <div class="ab-links"><a href="${esc(p.github)}" target="_blank" rel="noopener">GitHub</a>${NF.xHandle() ? `<a href="https://x.com/${esc(NF.xHandle())}" target="_blank" rel="noopener">X @${esc(NF.xHandle())}</a>` : ''}${p.email ? `<a href="mailto:${esc(p.email)}">${esc(p.email)}</a>` : ''}</div></div></header>
      <h3>How I got here</h3>
      <ol class="ab-path">${path.map(([a, b]) => `<li><b>${esc(a)}</b><span>${esc(b)}</span></li>`).join('')}</ol>
      <h3>What I work with</h3>
      <div class="ab-sk">${skills.map(([a, l]) => `<div><b>${esc(a)}</b><div>${l.map(s => `<span>${esc(s)}</span>`).join('')}</div></div>`).join('')}</div>
      <h3>What I believe</h3>
      <p>Security tools should be usable by the people who need them most: small orgs with no security team, families, and the help desk tech doing it all. If something I build helps you, star it or tell me.</p>
    </div>`;
    NF.print(body.querySelector('.ab-fp'), NF.MATT, 'ab');
  }
});

NF.register({
  id: 'dossier', name: 'Dossier', blurb: 'What your browser leaks to every site', w: 1000, h: 640, x: 130, y: 30,
  icon: {bg: '#f3f1ea', fg: '#14202c', svg: '<path d="M12 4c-4 0-7 3-7 7v3"/><path d="M12 7.5c-2 0-3.5 1.5-3.5 3.5v5"/><path d="M12 11v8"/><path d="M12 4c4 0 7 3 7 7v4"/><path d="M15.5 11v6"/>'},
  render(body) {
    const url = 'https://nexusfang-tech.github.io/dossier/';
    if (/github\.io$/.test(location.hostname)) { body.innerHTML = `<iframe class="ifr" src="/dossier/" title="Dossier"></iframe>`; return }
    body.innerHTML = `<div class="rm" style="text-align:center;padding-top:40px"><h2>Dossier</h2><p>Dossier runs inside NEXUS//OS once the site is on GitHub Pages. For now, open it in its own tab.</p><a class="btn pri" href="${url}" target="_blank" rel="noopener">Open Dossier</a></div>`;
  }
});

NF.register({
  id: 'settings', name: 'Settings', blurb: 'Accent color, wallpaper, effects', desk: false, home: true, w: 520, h: 470,
  icon: {bg: 'linear-gradient(160deg,#5b6b7c,#2b3846)', svg: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>'},
  render(body) {
    const S = NF.S;
    const opt = (k, vals) => `<div class="st-row" role="radiogroup" aria-label="${k}">${vals.map(([v, l, sw]) => `<button role="radio" aria-checked="${S[k] === v}" data-k="${k}" data-v="${v}">${sw ? `<i style="background:${sw}"></i>` : ''}${l}</button>`).join('')}</div>`;
    body.innerHTML = `<div class="st">
      <h3>Accent</h3>${opt('accent', [['red', 'Signal red', '#ff4f3f'], ['cyan', 'Netrunner', '#3fd0ff'], ['phosphor', 'Phosphor', '#4dff94'], ['amber', 'Amber CRT', '#ffb23f']])}
      <h3>Wallpaper</h3>${opt('wall', [['ridges', 'Fingerprint'], ['grid', 'Grid'], ['plain', 'Plain']])}
      <h3>Effects</h3>${opt('crt', [['off', 'CRT off'], ['on', 'CRT scanlines']])}${opt('motion', [['on', 'Motion on'], ['off', 'Reduce motion']])}
      <h3>Startup</h3>${opt('boot', [['on', 'Show boot screen'], ['off', 'Skip boot']])}
      <p class="st-note">Saved in this browser only.</p></div>`;
    const slide = (row, now) => { let ind = row.querySelector('.st-ind'); if (!ind) { ind = document.createElement('i'); ind.className = 'st-ind'; row.prepend(ind) }
      const b = row.querySelector('[aria-checked=true]'); if (!b) return; if (now) ind.style.transition = 'none';
      Object.assign(ind.style, {left: b.offsetLeft + 'px', top: b.offsetTop + 'px', width: b.offsetWidth + 'px', height: b.offsetHeight + 'px'});
      if (now) requestAnimationFrame(() => ind.style.transition = '') };
    body.onclick = e => { const b = e.target.closest('[data-k]'); if (!b) return; NF.set(b.dataset.k, b.dataset.v); body.querySelectorAll(`[data-k="${b.dataset.k}"]`).forEach(x => x.setAttribute('aria-checked', x === b)); slide(b.closest('.st-row')) };
    requestAnimationFrame(() => body.querySelectorAll('.st-row').forEach(r => slide(r, true)));
    const ro = new ResizeObserver(() => body.querySelectorAll('.st-row').forEach(r => slide(r, true))); ro.observe(body);
    return {destroy() { ro.disconnect() }};
  }
});
