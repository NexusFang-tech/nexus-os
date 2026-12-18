/* Detection Lab: a pocket Sigma engine (the idea behind SIGNAL::WATCH) running over sample Windows events.
   Supports: selection maps, field|contains / |endswith / |startswith / exact, value lists, and
   conditions "selection" or "selection | count(Field) >= N". */
NF.register({
  id: 'lab', name: 'Detection Lab', blurb: 'Write a Sigma rule, run it on real-looking Windows logs', dock: true, w: 980, h: 600, x: 150, y: 50,
  icon: {bg: 'linear-gradient(160deg,#2a3f8f,#121c45)', svg: '<path d="M9 3h6"/><path d="M10 3v6L5 19a1.5 1.5 0 0 0 1.3 2h11.4a1.5 1.5 0 0 0 1.3-2L14 9V3"/><path d="M7.5 15h9"/>'},
  render(body) {
    const {esc} = NF;
    const T = m => `2026-12-17 02:${String(m).padStart(2, '0')}`;
    const EV = [
      {t: T(1), EventID: 4624, Computer: 'WS-114', User: 'jsmith', IpAddress: '10.0.4.12', LogonType: 3, msg: 'Successful network logon'},
      ...[3, 3, 4, 4, 4, 5].map((m, i) => ({t: T(m) + ':' + (10 + i * 7), EventID: 4625, Computer: 'DC-01', User: 'administrator', IpAddress: '185.220.101.7', LogonType: 3, msg: 'Failed logon: bad password'})),
      {t: T(9), EventID: 4688, Computer: 'WS-114', User: 'jsmith', ParentProcessName: 'C:\\Program Files\\Microsoft Office\\WINWORD.EXE', NewProcessName: 'C:\\Windows\\System32\\WindowsPowerShell\\v1.0\\powershell.exe', CommandLine: 'powershell.exe -nop -w hidden -enc SQBFAFgAIAAoAE4AZQB3AC0ATwBiAGoA', msg: 'Process created'},
      {t: T(12), EventID: 4720, Computer: 'DC-01', User: 'jsmith', TargetUserName: 'svc-backup2', msg: 'User account created'},
      {t: T(12) + ':40', EventID: 4732, Computer: 'DC-01', User: 'jsmith', TargetUserName: 'svc-backup2', TargetGroup: 'Administrators', msg: 'Member added to security-enabled local group'},
      {t: T(14), EventID: 4688, Computer: 'WS-201', User: 'apatel', ParentProcessName: 'C:\\Windows\\explorer.exe', NewProcessName: 'C:\\Windows\\System32\\notepad.exe', CommandLine: 'notepad.exe budget.txt', msg: 'Process created'},
      {t: T(17), EventID: 1102, Computer: 'DC-01', User: 'jsmith', msg: 'The audit log was cleared'},
    ];
    const RULES = [
      {name: 'Encoded PowerShell', y: `title: Encoded PowerShell command line
tags: [attack.execution, attack.t1059.001]
level: high
detection:
    selection:
        EventID: 4688
        NewProcessName|endswith: '\\powershell.exe'
        CommandLine|contains:
            - ' -enc '
            - ' -encodedcommand '
    condition: selection`},
      {name: 'Brute force', y: `title: Many failed logons from one IP
tags: [attack.credential_access, attack.t1110]
level: medium
detection:
    selection:
        EventID: 4625
    condition: selection | count(IpAddress) >= 5`},
      {name: 'Office spawns shell', y: `title: Office app launched a shell
tags: [attack.execution, attack.t1204.002]
level: high
detection:
    selection:
        EventID: 4688
        ParentProcessName|endswith:
            - '\\winword.exe'
            - '\\excel.exe'
        NewProcessName|endswith:
            - '\\powershell.exe'
            - '\\cmd.exe'
    condition: selection`},
      {name: 'New local admin', y: `title: Account added to Administrators
tags: [attack.persistence, attack.t1098]
level: high
detection:
    selection:
        EventID: 4732
        TargetGroup: Administrators
    condition: selection`},
      {name: 'Log cleared', y: `title: Security audit log cleared
tags: [attack.defense_evasion, attack.t1070.001]
level: critical
detection:
    selection:
        EventID: 1102
    condition: selection`},
    ];
    body.innerHTML = `<div class="lab">
      <div class="lab-rule">
        <div class="lab-tabs" role="tablist">${RULES.map((r, i) => `<button role="tab" data-r="${i}">${esc(r.name)}</button>`).join('')}</div>
        <textarea class="lab-y mono" spellcheck="false" aria-label="Sigma rule"></textarea>
        <div class="lab-acts"><button class="pri lab-run">Run rule</button><button class="lab-all">Run all 5</button><span class="lab-msg"></span></div>
        <div class="lab-alerts" aria-live="polite"></div>
      </div>
      <div class="lab-ev"><div class="lab-h"><b>Security log</b><span>DC-01, WS-114, WS-201 · 13 events · sample data</span></div><div class="lab-rows"></div></div>
    </div>`;
    const ta = body.querySelector('.lab-y'), rows = body.querySelector('.lab-rows'), al = body.querySelector('.lab-alerts'), msg = body.querySelector('.lab-msg');
    const short = s => String(s).split('\\').pop();
    function drawRows(hit = new Set()) {
      const order = [...hit].sort((a, b) => a - b);
      rows.innerHTML = EV.map((e, i) => `<div class="lab-row ${hit.has(i) ? 'hit' : ''}"${hit.has(i) ? ` style="animation-delay:${order.indexOf(i) * 70}ms"` : ''}><span class="mono">${esc(e.t.slice(11))}</span><span class="lab-id">${e.EventID}</span><span><b>${esc(e.msg)}</b><small>${esc([e.Computer, e.User, e.IpAddress, e.TargetUserName, e.TargetGroup, e.NewProcessName && short(e.NewProcessName), e.CommandLine && e.CommandLine.slice(0, 60)].filter(Boolean).join(' · '))}</small></span></div>`).join('');
    }
    function parse(y) {
      const r = {title: '', level: 'medium', tags: [], sel: {}, cond: 'selection'};
      let inSel = false, key = null;
      for (const raw of y.split('\n')) {
        if (!raw.trim() || raw.trim().startsWith('#')) continue;
        const ind = raw.search(/\S/), line = raw.trim();
        const unq = v => v.trim().replace(/^['"]|['"]$/g, '');
        if (ind === 0) { inSel = false; const [k, ...v] = line.split(':'); const val = v.join(':').trim();
          if (k === 'title') r.title = unq(val); if (k === 'level') r.level = unq(val);
          if (k === 'tags') r.tags = val.replace(/[\[\]]/g, '').split(',').map(s => s.trim()).filter(Boolean); continue }
        if (line.startsWith('selection:')) { inSel = true; continue }
        if (line.startsWith('condition:')) { inSel = false; r.cond = line.slice(10).trim(); continue }
        if (!inSel) continue;
        if (line.startsWith('- ')) { if (key) r.sel[key].push(unq(line.slice(2))); continue }
        const i = line.indexOf(':'); if (i < 0) throw new Error(`Can't read line: ${line}`);
        key = line.slice(0, i).trim(); const v = line.slice(i + 1).trim();
        r.sel[key] = v ? [unq(v)] : [];
      }
      if (!Object.keys(r.sel).length) throw new Error('No selection block found');
      return r;
    }
    function matchOne(ev, sel) {
      return Object.entries(sel).every(([k, vals]) => {
        const [f, mod] = k.split('|'); const got = ev[f]; if (got === undefined) return false;
        const g = String(got).toLowerCase();
        return vals.some(v => { v = v.toLowerCase().replace(/\\\\/g, '\\');
          return mod === 'contains' ? g.includes(v) : mod === 'endswith' ? g.endsWith(v) : mod === 'startswith' ? g.startsWith(v) : g === v });
      });
    }
    function evalRule(r) {
      let idx = EV.map((e, i) => matchOne(e, r.sel) ? i : -1).filter(i => i >= 0);
      const m = r.cond.match(/\|\s*count\((\w*)\)\s*(>=|>|==)\s*(\d+)/);
      let note = `${idx.length} matching event${idx.length === 1 ? '' : 's'}`;
      if (m) {
        const [, f, op, n] = m, groups = {};
        idx.forEach(i => { const k = f ? EV[i][f] : '*'; (groups[k] ||= []).push(i) });
        const pass = Object.entries(groups).filter(([, g]) => op === '>=' ? g.length >= +n : op === '>' ? g.length > +n : g.length === +n);
        idx = pass.flatMap(([, g]) => g);
        note = pass.length ? pass.map(([k, g]) => `${g.length} from ${f || 'all'}=${k}`).join(', ') : `threshold ${op} ${n} not reached`;
      }
      return {idx, note};
    }
    const tech = r => (r.tags.find(t => /attack\.t\d/i.test(t)) || '').replace(/attack\./i, '').toUpperCase();
    function alertCard(r, res) {
      const t = tech(r);
      return `<div class="lab-al ${res.idx.length ? 'fire' : ''}"><div><b>${esc(r.title || 'Untitled rule')}</b><small>${esc(res.note)}</small></div>
        <span class="lv lv-${esc(r.level)}">${esc(r.level)}</span>${t ? `<a href="https://attack.mitre.org/techniques/${esc(t.replace('.', '/'))}/" target="_blank" rel="noopener" class="mono">${esc(t)}</a>` : ''}</div>`;
    }
    function run() {
      try { const r = parse(ta.value), res = evalRule(r); drawRows(new Set(res.idx)); al.innerHTML = alertCard(r, res); msg.textContent = res.idx.length ? 'Alert fired' : 'No alert'; msg.className = 'lab-msg ' + (res.idx.length ? 'fire' : '') }
      catch (e) { msg.textContent = e.message; msg.className = 'lab-msg err' }
    }
    function runAll() {
      const hit = new Set(); let html = '', fired = 0;
      RULES.forEach(R => { const r = parse(R.y), res = evalRule(r); res.idx.forEach(i => hit.add(i)); if (res.idx.length) fired++; html += alertCard(r, res) });
      drawRows(hit); al.innerHTML = html; msg.textContent = `${fired} of ${RULES.length} rules fired: this host had a bad night`; msg.className = 'lab-msg fire';
    }
    function pick(i) { body.querySelectorAll('.lab-tabs button').forEach((b, n) => b.setAttribute('aria-selected', n === i)); ta.value = RULES[i].y; run() }
    body.querySelector('.lab-tabs').onclick = e => { const b = e.target.closest('[data-r]'); if (b) pick(+b.dataset.r) };
    body.querySelector('.lab-run').onclick = run; body.querySelector('.lab-all').onclick = runAll;
    ta.addEventListener('keydown', e => { if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') run(); if (e.key === 'Tab') { e.preventDefault(); document.execCommand('insertText', false, '    ') } });
    drawRows(); pick(0);
  }
});
