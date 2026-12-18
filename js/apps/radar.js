/* Sign-in Radar: replays one user's Entra ID sign-ins and runs behavioral detections
   (the idea behind ENTRA::WATCH): impossible travel, MFA fatigue, legacy auth, new country. */
NF.register({
  id: 'radar', name: 'Sign-in Radar', blurb: 'Watch an account takeover get caught in replay', dock: true, w: 980, h: 600, x: 190, y: 70,
  icon: {bg: 'linear-gradient(160deg,#0f6b5a,#073a31)', svg: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><path d="M12 12l6-6"/><circle cx="12" cy="12" r="1" fill="currentColor"/>'},
  render(body) {
    const {esc} = NF;
    const P = {RDU: ['Raleigh, US', 35.78, -78.64, 'US'], LOS: ['Lagos, NG', 6.52, 3.38, 'NG'], FRA: ['Frankfurt, DE', 50.11, 8.68, 'DE']};
    const S = [
      ['08:02', 'RDU', 'success', 'Outlook', 'MFA passed'],
      ['08:41', 'RDU', 'success', 'Teams', 'Token refresh'],
      ['09:15', 'LOS', 'mfa-pending', 'Office 365', 'Correct password, MFA push sent'],
      ['09:16', 'LOS', 'mfa-denied', 'Office 365', 'MFA push denied'],
      ['09:17', 'LOS', 'mfa-denied', 'Office 365', 'MFA push denied'],
      ['09:18', 'LOS', 'mfa-denied', 'Office 365', 'MFA push denied'],
      ['09:19', 'LOS', 'mfa-denied', 'Office 365', 'MFA push denied'],
      ['09:20', 'LOS', 'mfa-denied', 'Office 365', 'MFA push denied'],
      ['09:22', 'LOS', 'success', 'Office 365', 'MFA push approved'],
      ['09:26', 'LOS', 'success', 'IMAP4', 'Legacy protocol, no MFA'],
      ['09:31', 'FRA', 'success', 'Exchange Online', 'Anonymous VPN exit'],
    ].map(([t, c, r, app, d]) => ({t, c, r, app, d}));
    const mins = t => { const [h, m] = t.split(':'); return +h * 60 + +m };
    const km = (a, b) => { const R = 6371, r = x => x * Math.PI / 180, dl = r(b[1] - a[1]), dn = r(b[2] - a[2]); const h = Math.sin(dl / 2) ** 2 + Math.cos(r(a[1])) * Math.cos(r(b[1])) * Math.sin(dn / 2) ** 2; return 2 * R * Math.asin(Math.sqrt(h)) };
    body.innerHTML = `<div class="rd">
      <div class="rd-map"><svg class="rd-svg" viewBox="0 0 720 360" aria-label="Map of sign-in locations"></svg>
        <div class="rd-ctl"><button class="pri rd-play">Replay sign-ins</button><button class="rd-step">Step</button><button class="rd-reset">Reset</button><span class="rd-user mono">jsmith@contoso.org · sample data</span></div></div>
      <div class="rd-side"><div class="rd-dets" aria-live="polite"></div><ol class="rd-log"></ol></div>
    </div>`;
    const svg = body.querySelector('.rd-svg'), log = body.querySelector('.rd-log'), dets = body.querySelector('.rd-dets');
    const X = lon => (lon + 110) / 150 * 720, Y = lat => (70 - lat) / 75 * 360;
    let n = 0, timer = null, arcsShown = 0, pingAt = null; const fired = new Map();
    const DET = {
      travel: ['Impossible travel', 'T1078.004', 'critical'],
      fatigue: ['MFA fatigue attack', 'T1621', 'high'],
      legacy: ['Legacy auth used (bypasses MFA)', 'T1078.004', 'high'],
      country: ['First sign-in from a new country', 'T1078.004', 'medium'],
    };
    function grid() {
      let g = '';
      for (let lon = -105; lon <= 40; lon += 15) g += `<line x1="${X(lon)}" y1="0" x2="${X(lon)}" y2="360"/><text x="${X(lon) + 3}" y="354">${Math.abs(lon)}°${lon < 0 ? 'W' : lon ? 'E' : ''}</text>`;
      for (let lat = 0; lat <= 60; lat += 15) g += `<line x1="0" y1="${Y(lat)}" x2="720" y2="${Y(lat)}"/><text x="4" y="${Y(lat) - 4}">${lat}°N</text>`;
      return `<g class="rd-grid">${g}</g><g class="rd-arcs"></g><g class="rd-pts"></g>`;
    }
    function check(i) {
      const e = S[i], out = [];
      const seenCountries = new Set(S.slice(0, i).filter(x => x.r === 'success').map(x => P[x.c][3]));
      const prev = [...S.slice(0, i)].reverse().find(x => x.c !== e.c);
      if (prev) { const d = km(P[prev.c], P[e.c]), h = Math.max(1, mins(e.t) - mins(prev.t)) / 60, v = d / h;
        if (v > 1000) out.push(['travel', `${P[prev.c][0]} → ${P[e.c][0]}: ${Math.round(d).toLocaleString()} km in ${Math.round(h * 60)} min (${Math.round(v).toLocaleString()} km/h)`]) }
      const denies = S.slice(0, i + 1).filter(x => x.r === 'mfa-denied' && mins(e.t) - mins(x.t) <= 10).length;
      if (e.r === 'mfa-denied' && denies >= 5) out.push(['fatigue', `${denies} denied MFA pushes in 10 min from ${P[e.c][0]}`]);
      if (e.r === 'success' && e.app === 'IMAP4') out.push(['legacy', 'IMAP4 sign-in succeeded: no MFA possible']);
      if (e.r === 'success' && i > 0 && !seenCountries.has(P[e.c][3]) && seenCountries.size) out.push(['country', `First successful sign-in from ${P[e.c][0]}`]);
      if (e.r === 'success' && e.d === 'MFA push approved' && fired.has('fatigue')) out.push(['fatigue', 'User approved a push after repeated denials: likely compromised']);
      return out;
    }
    function draw() {
      const arcs = svg.querySelector('.rd-arcs'), pts = svg.querySelector('.rd-pts');
      let a = '', p = '', last = null; const shown = S.slice(0, n), used = new Set();
      shown.forEach((e, i) => {
        if (last && last.c !== e.c) { const A = P[last.c], B = P[e.c], x1 = X(A[2]), y1 = Y(A[1]), x2 = X(B[2]), y2 = Y(B[1]); const bad = check(i).some(d => d[0] === 'travel');
          const k = (a.match(/<path/g) || []).length, fresh = k >= arcsShown;
          a += `<path d="M${x1} ${y1} Q${(x1 + x2) / 2} ${Math.min(y1, y2) - 60} ${x2} ${y2}" class="${bad ? 'bad' : ''}${fresh ? ' draw' : ''}"${fresh ? ' pathLength="1"' : ''}/>` }
        last = e; used.add(e.c);
      });
      used.forEach(c => { const L = P[c], bad = shown.some(e => e.c === c && e.r !== 'success') || c !== 'RDU';
        p += `<g class="${bad ? 'bad' : 'ok'}"><circle cx="${X(L[2])}" cy="${Y(L[1])}" r="5"/><circle class="pulse" cx="${X(L[2])}" cy="${Y(L[1])}" r="5"/><text x="${X(L[2]) + 9}" y="${Y(L[1]) + 4}">${esc(L[0])}</text></g>` });
      arcs.innerHTML = a; arcsShown = (a.match(/<path/g) || []).length;
      if (pingAt) { const L = P[pingAt]; p += `<circle class="rd-ping" cx="${X(L[2])}" cy="${Y(L[1])}" r="5"/>`; pingAt = null }
      pts.innerHTML = p;
      log.innerHTML = shown.map(e => `<li class="${e.r}"><span class="mono">${e.t}</span><b>${esc(P[e.c][0])}</b><small>${esc(e.app)} · ${esc(e.d)}</small></li>`).join('') || '<li class="idle">Press Replay to stream this morning\'s sign-ins.</li>';
      log.scrollTop = log.scrollHeight;
      dets.innerHTML = fired.size ? [...fired.entries()].map(([k, msgs]) => { const [name, tech, lv] = DET[k];
        return `<div class="lab-al fire"><div><b>${esc(name)}</b><small>${esc(msgs.at(-1))}</small></div><span class="lv lv-${lv}">${lv}</span><a class="mono" href="https://attack.mitre.org/techniques/${tech.replace('.', '/')}/" target="_blank" rel="noopener">${tech}</a></div>` }).join('') +
        (n === S.length ? `<p class="rd-sum">Verdict: account takeover. Next steps an analyst would take: revoke sessions, reset the password, block legacy auth, require number-matching MFA.</p>` : '')
        : '<p class="rd-sum">Detections appear here as they fire.</p>';
    }
    function step() { if (n >= S.length) return stop(); const hits = check(n); if (hits.length) pingAt = S[n].c; hits.forEach(([k, m]) => { if (!fired.has(k)) fired.set(k, []); fired.get(k).push(m) }); n++; draw(); if (n >= S.length) stop() }
    function stop() { clearInterval(timer); timer = null; body.querySelector('.rd-play').textContent = n >= S.length ? 'Replay again' : 'Replay sign-ins' }
    function reset() { stop(); n = 0; arcsShown = 0; fired.clear(); draw() }
    body.querySelector('.rd-play').onclick = () => { if (timer) return stop(); if (n >= S.length) reset(); body.querySelector('.rd-play').textContent = 'Pause'; step(); timer = setInterval(step, 900) };
    body.querySelector('.rd-step').onclick = () => { stop(); step() };
    body.querySelector('.rd-reset').onclick = reset;
    svg.innerHTML = grid(); draw();
    return {destroy() { clearInterval(timer) }};
  }
});
