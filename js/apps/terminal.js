/* Terminal: a small shell over the site's data, with history and tab completion */
NF.register({
  id: 'terminal', name: 'Terminal', blurb: 'A working shell. Try "help"', dock: true, w: 720, h: 440, x: 220, y: 120,
  icon: {bg: '#0d1117', fg: '#5fd39c', svg: '<path d="M5 8l4 4-4 4"/><path d="M12 17h7"/>'},
  render(body) {
    const {esc} = NF, D = NF.data;
    body.innerHTML = `<div class="tm" tabindex="-1"><div class="tm-out" aria-live="polite"></div><label class="tm-in"><span class="tm-ps">matt@nexus:~$</span><input spellcheck="false" autocomplete="off" autocapitalize="off" aria-label="Terminal input"></label></div>`;
    const out = body.querySelector('.tm-out'), inp = body.querySelector('input'), tm = body.querySelector('.tm');
    const hist = []; let hi = 0, busy = false;
    let typed = false;
    const say = (h, cls = '') => { const d = document.createElement('div'); d.className = 'tm-l ' + cls; d.innerHTML = h; out.appendChild(d); tm.scrollTop = tm.scrollHeight };
    const slug = s => s.toLowerCase().replace(/[^a-z0-9]/g, '');
    const targets = () => [...Object.keys(NF.apps), ...D.projects.map(p => slug(p.name))];
    const files = {
      'about.txt': () => `${esc(D.profile.name)} · ${esc(D.profile.role)} · ${esc(D.profile.location)}\nEx-MSP help desk tech. AAS in Cybersecurity + Penetration Testing certificate (Wake Tech, 2025).\nI build free, open-source security tools for normal people and the IT folks who protect them.`,
      'now.md': () => `# now (updated ${esc(D.now.updated)})\n- building: ${esc(D.now.building)}\n- writing:  ${esc(D.now.writing)}\n- studying: ${esc(D.now.studying)}`,
      'skills.txt': () => SKILLS.map(([a, b]) => `${a.padEnd(18)} ${b}`).join('\n'),
      'contact.txt': () => `github  ${esc(D.profile.github)}` + (NF.xHandle() ? `\nx       https://x.com/${esc(NF.xHandle())}` : '') + (D.profile.email ? `\nemail   ${esc(D.profile.email)}` : ''),
    };
    const SKILLS = [['Detection', 'Sigma, MITRE ATT&CK, Windows event logs'], ['Cloud identity', 'Entra ID, Microsoft 365, hybrid Active Directory'], ['Offense', 'Penetration testing methodology, recon'], ['Languages', 'Go, Python, JavaScript, PowerShell'], ['Ops', '80-user hybrid environment, MSP help desk'], ['AI security', 'Prompt injection research']];
    const C = {
      help: () => say(`<b>commands</b>\n  whoami · ls · cat &lt;file&gt; · open &lt;app|project&gt; · projects · skills · now\n  neofetch · history · clear · date · theme &lt;red|cyan|phosphor|amber&gt; · crt on|off\n  lock · contact · sudo hire-me\n<span class="tm-d">tip: Tab completes, ↑ ↓ walk history, \` opens a terminal from anywhere</span>`),
      whoami: () => say(files['about.txt']()),
      ls: a => say(a[0] === 'projects' || a[0] === '/projects' ? D.projects.map(p => `<span class="tm-a">${esc(slug(p.name))}/</span>`).join('  ') : Object.keys(files).join('  ') + '  <span class="tm-a">projects/</span>'),
      cat: a => { const f = files[a[0]]; f ? say(f()) : say(`cat: ${esc(a[0] || '')}: No such file`, 'err') },
      open: a => { const t = (a[0] || '').toLowerCase(); if (NF.apps[t]) { NF.open(t); return say(`opening ${esc(t)}…`) } const p = D.projects.find(p => slug(p.name) === slug(t)); if (p) { NF.open('projects', p.id); return say(`opening ${esc(p.name)}…`) } say(`open: ${esc(t)}: not found. Try "ls projects".`, 'err') },
      projects: () => say(D.projects.map(p => `<span class="tm-a">${esc(p.name.padEnd(18))}</span>${esc(p.status.padEnd(18))}${esc(p.tagline)}`).join('\n')),
      skills: () => C.cat(['skills.txt']),
      now: () => C.cat(['now.md']),
      contact: () => C.cat(['contact.txt']),
      date: () => say(new Date().toLocaleString(undefined, {timeZone: 'America/New_York', dateStyle: 'full', timeStyle: 'short'}) + ' (Raleigh)'),
      history: () => say(hist.map((h, i) => `${String(i + 1).padStart(3)}  ${esc(h)}`).join('\n')),
      clear: () => { out.innerHTML = '' },
      theme: a => { if (!['red', 'cyan', 'phosphor', 'amber'].includes(a[0])) return say('usage: theme red|cyan|phosphor|amber', 'err'); NF.set('accent', a[0]); say(`accent → ${a[0]}`) },
      crt: a => { NF.set('crt', a[0] === 'on' ? 'on' : 'off'); say(`crt ${a[0] === 'on' ? 'on' : 'off'}`) },
      lock: () => NF.lock(),
      echo: a => say(esc(a.join(' '))),
      neofetch: () => say((typed = true, '') + `<span class="tm-a">   .-""""-.     </span>  <b>matt</b>@<b>nexus</b>
<span class="tm-a">  / .-""-. \\    </span>  ─────────────
<span class="tm-a"> / / .--. \\ \\   </span>  OS: NEXUS//OS v2.0 (browser)
<span class="tm-a">| | | () | | |  </span>  Host: ${esc(D.profile.location)}
<span class="tm-a">| | '.__.' | |  </span>  Role: ${esc(D.profile.role)}
<span class="tm-a"> \\ '.____.' /   </span>  Shipped: ${D.projects.length} tools
<span class="tm-a">  '.______.'    </span>  Shell: nfsh · Theme: ${esc(NF.S.accent)}
                  Uptime: ${Math.round(performance.now() / 60000)} min`, NF.calm() ? '' : 'type'),
      sudo: a => { const w = body.closest('.win'); if (w && !NF.calm()) { w.classList.remove('glitch'); void w.offsetWidth; w.classList.add('glitch') }
        a.join(' ') === 'hire-me' ? (say('[sudo] password for recruiter: ********\nAccess granted. Opening contact card…', 'ok type'), setTimeout(() => NF.open('about'), 450)) : say(`sudo: ${esc(a.join(' '))}: permission denied (nice try)`, 'err') },
      rm: () => say('rm: this is a portfolio, not a target. Nothing was harmed.', 'err'),
      exit: () => NF.close('terminal'),
    };
    async function run(line) {
      say(`<span class="tm-ps">matt@nexus:~$</span> ${esc(line)}`);
      const [cmd, ...args] = line.trim().split(/\s+/); if (!cmd) return;
      hist.push(line); hi = hist.length;
      if (C[cmd]) await C[cmd](args); else say(`nfsh: command not found: ${esc(cmd)}. Type "help".`, 'err');
    }
    inp.addEventListener('keydown', e => {
      if (e.key === 'Enter') { const v = inp.value; inp.value = ''; if (!busy) run(v) }
      else if (e.key === 'ArrowUp') { hi = Math.max(0, hi - 1); inp.value = hist[hi] || ''; e.preventDefault() }
      else if (e.key === 'ArrowDown') { hi = Math.min(hist.length, hi + 1); inp.value = hist[hi] || ''; e.preventDefault() }
      else if (e.key === 'Tab') {
        e.preventDefault(); const parts = inp.value.split(' ');
        const pool = parts.length === 1 ? Object.keys(C) : parts[0] === 'cat' ? Object.keys(files) : parts[0] === 'open' ? targets() : [];
        const m = pool.filter(x => x.startsWith(parts.at(-1)));
        if (m.length === 1) { parts[parts.length - 1] = m[0]; inp.value = parts.join(' ') + ' ' } else if (m.length) say(m.join('  '), 'tm-d');
      } else if (e.key === 'l' && e.ctrlKey) { e.preventDefault(); C.clear() }
    });
    tm.addEventListener('click', () => { if (!getSelection().toString()) inp.focus() });
    say(`NEXUS//OS nfsh · type <b>help</b> to start, or try <b>neofetch</b>`);
    setTimeout(() => inp.focus(), 50);
    return {run};
  }
});
