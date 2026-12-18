/* NEXUS//OS v2 — core: boot, lock, window manager, dock, palette, settings.
   Apps live in js/apps/*.js and call NF.register({...}). Content lives in data/site.json. */
window.NF = (() => {
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const TZ = 'America/New_York';
  const apps = {}, order = [];
  const wins = {};            // id -> {el, body, app}
  let z = 10, data = null, cascade = 0;

  /* ---------- settings ---------- */
  const DEF = {accent:'red', wall:'ridges', crt:'off', motion:'on', boot:'on'};
  let S = {...DEF};
  try { S = {...DEF, ...JSON.parse(localStorage.getItem('nf-settings') || '{}')} } catch (e) {}
  function applySettings() {
    const r = document.documentElement;
    r.dataset.accent = S.accent; r.dataset.wall = S.wall; r.dataset.crt = S.crt; r.dataset.motion = S.motion;
  }
  function set(k, v) { S[k] = v; applySettings(); try { localStorage.setItem('nf-settings', JSON.stringify(S)) } catch (e) {} }

  /* ---------- helpers ---------- */
  const mobile = () => matchMedia('(max-width:760px)').matches;
  function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('on'); clearTimeout(t._t); t._t = setTimeout(() => t.classList.remove('on'), 2400) }
  function icon(id, cls = 'ico') { const a = apps[id]; return `<span class="${cls}" style="background:${a.icon.bg}"><svg viewBox="0 0 24 24" fill="none" stroke="${a.icon.fg || '#fff'}" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${a.icon.svg}</svg></span>` }
  const fmtTime = (o = {}) => new Intl.DateTimeFormat(undefined, {timeZone: TZ, hour: 'numeric', minute: '2-digit', ...o}).format(new Date());

  /* ---------- fingerprint (same generator as Dossier) ---------- */
  function rng(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 } }
  function print(svg, seed, uid, stroke = '#14202c') {
    const R = rng(seed), cx = 150 + (R() - .5) * 30, cy = 170 + (R() - .5) * 30, type = R();
    const p = [R() * 6, R() * 6, R() * 6, R() * 6], dx = (R() - .5) * 1.4, dy = (R() - .5) * 1 + .4, lean = (R() - .5) * .4;
    let o = `<defs><clipPath id="t${uid}"><path d="M150 14C238 14 276 96 276 200C276 300 222 350 150 350C78 350 24 300 24 200C24 96 62 14 150 14Z"/></clipPath></defs><g clip-path="url(#t${uid})" fill="none" style="stroke:${stroke}" stroke-width="2.3" stroke-linecap="round">`;
    for (let i = 1; i <= 44; i++) {
      const r = i * 5.1, ox = cx + dx * i, oy = cy + dy * i, pts = [];
      for (let a = 0; a <= 96; a++) {
        const t = a / 96 * Math.PI * 2;
        const w = 1 + .07 * Math.sin(2 * t + p[0]) + .045 * Math.sin(3 * t + p[1] + i * .05) + .025 * Math.sin(7 * t + p[2] + i * .11);
        let rx = r * w, ry = r * 1.28 * w;
        if (type < .45) ry -= Math.max(0, Math.sin(t)) * Math.min(1, i / 14) * r * .32;
        const x = rx * Math.cos(t), y = ry * Math.sin(t);
        pts.push((ox + x + lean * y).toFixed(1) + ' ' + (oy + y).toFixed(1));
      }
      const dash = []; for (let k = 0; k < 4; k++) dash.push((18 + R() * 150) | 0, (3 + R() * 7) | 0);
      o += `<path d="M${pts.join('L')}Z" stroke-dasharray="${dash.join(' ')}" stroke-dashoffset="${(R() * 200) | 0}"/>`;
    }
    svg.innerHTML = o + '</g>';
  }
  const MATT = 0x4E584653; // fixed seed: Matt's print

  /* ---------- motion helpers ---------- */
  const calm = () => S.motion === 'off' || matchMedia('(prefers-reduced-motion: reduce)').matches;
  function countUp(el, to, dur = 1000) {
    if (calm()) { el.textContent = to; return }
    const t0 = performance.now();
    const f = now => { const k = Math.min(1, (now - t0) / dur); el.textContent = Math.round(to * (1 - (1 - k) ** 3)); if (k < 1) requestAnimationFrame(f) };
    requestAnimationFrame(f);
  }
  const xHandle = () => String(data?.profile?.x || '').replace(/^https?:\/\/(www\.)?(x|twitter)\.com\//i, '').replace(/^@/, '').replace(/\/.*$/, '');
  function copyBtn(btn, text) {
    btn.addEventListener('click', async e => {
      e.stopPropagation();
      try { await navigator.clipboard.writeText(text) } catch (err) { toast(text); return }
      btn.classList.add('done'); setTimeout(() => btn.classList.remove('done'), 1600);
    });
  }

  /* ---------- registry ---------- */
  function register(app) { apps[app.id] = app; order.push(app.id) }

  /* ---------- windows ---------- */
  function open(id, arg) {
    const app = apps[id]; if (!app) return toast(`No app called "${id}"`);
    if (wins[id]) { const w = wins[id]; if (w.el.classList.contains('min')) restore(id); focus(id); if (arg !== undefined && w.api?.arg) w.api.arg(arg); return w }
    const el = document.createElement('section');
    el.className = 'win'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', app.name);
    const W = Math.min(app.w || 760, innerWidth - 40), H = Math.min(app.h || 520, innerHeight - 150);
    const x = app.x ?? Math.max(16, Math.min(innerWidth - W - 16, 120 + cascade * 34)), y = app.y ?? Math.max(10, 24 + cascade * 30);
    cascade = (cascade + 1) % 6;
    Object.assign(el.style, {left: x + 'px', top: y + 'px', width: W + 'px', height: H + 'px'});
    el.innerHTML = `<div class="tb"><button class="back" aria-label="Back to home">‹ Home</button><div class="ctl"><button class="c" aria-label="Close"></button><button class="m" aria-label="Minimize"></button><button class="x" aria-label="Maximize"></button></div><div class="ttl">${esc(app.name)}</div></div><div class="wb"></div><div class="rz" aria-hidden="true"></div>`;
    $('#wins').appendChild(el);
    const w = wins[id] = {el, body: $('.wb', el), app};
    $('.c', el).onclick = $('.back', el).onclick = () => close(id);
    $('.m', el).onclick = () => minimize(id);
    $('.x', el).onclick = () => el.classList.toggle('max');
    $('.tb', el).ondblclick = e => { if (!e.target.closest('button')) el.classList.toggle('max') };
    el.addEventListener('pointerdown', () => focus(id));
    drag(el, $('.tb', el)); resize(el, $('.rz', el));
    w.api = app.render(w.body, w, arg, NF) || {};
    focus(id); syncDock();
    if (location.hash !== '#' + id) history.replaceState(null, '', '#' + id);
    return w;
  }
  function genieTarget(id, el) {
    const b = $(`#dock [data-app="${id}"]`), r = el.getBoundingClientRect();
    const t = b && b.offsetParent ? b.getBoundingClientRect() : {left: innerWidth / 2 - 24, top: innerHeight - 60, width: 48, height: 48};
    return {dx: t.left + t.width / 2 - (r.left + r.width / 2), dy: t.top + t.height / 2 - (r.top + r.height / 2), s: Math.max(.04, t.width / r.width)};
  }
  function minimize(id) {
    const w = wins[id]; if (!w) return; const el = w.el;
    if (calm() || mobile()) { el.classList.add('min'); syncDock(); return }
    const {dx, dy, s} = genieTarget(id, el);
    el.animate([{transform: 'none', opacity: 1, clipPath: 'inset(0 0 0 0 round 12px)'}, {transform: `translate(${dx}px,${dy}px) scale(${s},${s * .6})`, opacity: .2, clipPath: 'inset(0 18% 0 18% round 40px)'}], {duration: 380, easing: 'cubic-bezier(.5,0,.75,0)'})
      .onfinish = () => { el.classList.add('min'); syncDock() };
  }
  function restore(id) {
    const el = wins[id].el; el.classList.remove('min'); syncDock();
    if (calm() || mobile()) return;
    const {dx, dy, s} = genieTarget(id, el);
    el.animate([{transform: `translate(${dx}px,${dy}px) scale(${s},${s * .6})`, opacity: .2, clipPath: 'inset(0 18% 0 18% round 40px)'}, {transform: 'none', opacity: 1, clipPath: 'inset(0 0 0 0 round 12px)'}], {duration: 360, easing: 'cubic-bezier(.2,.9,.3,1)'});
  }
  function close(id) {
    const w = wins[id]; if (!w) return;
    delete wins[id]; w.api?.destroy?.(); syncDock();
    if (calm()) w.el.remove();
    else w.el.animate([{opacity: 1, transform: 'none'}, {opacity: 0, transform: mobile() ? 'translateY(24px)' : 'scale(.94)'}], {duration: 160, easing: 'ease-in'}).onfinish = () => w.el.remove();
    const top = Object.keys(wins).sort((a, b) => wins[b].el.style.zIndex - wins[a].el.style.zIndex)[0];
    if (top) focus(top); else { $('#barapp').textContent = 'Desktop'; history.replaceState(null, '', location.pathname + location.search) }
  }
  function focus(id) {
    const w = wins[id]; if (!w) return;
    Object.values(wins).forEach(x => x.el.classList.remove('focus'));
    w.el.classList.add('focus'); w.el.style.zIndex = ++z; $('#barapp').textContent = w.app.name;
  }
  function drag(el, handle) {
    handle.addEventListener('pointerdown', e => {
      if (e.target.closest('button') || mobile() || el.classList.contains('max')) return;
      const sx = e.clientX - el.offsetLeft, sy = e.clientY - el.offsetTop;
      handle.setPointerCapture(e.pointerId);
      const mv = ev => { el.style.left = Math.max(-el.offsetWidth + 120, Math.min(innerWidth - 120, ev.clientX - sx)) + 'px'; el.style.top = Math.max(0, Math.min(innerHeight - 120, ev.clientY - sy)) + 'px' };
      const up = () => { handle.removeEventListener('pointermove', mv); handle.removeEventListener('pointerup', up) };
      handle.addEventListener('pointermove', mv); handle.addEventListener('pointerup', up);
    });
  }
  function resize(el, h) {
    h.addEventListener('pointerdown', e => {
      e.stopPropagation(); const sw = el.offsetWidth, sh = el.offsetHeight, sx = e.clientX, sy = e.clientY;
      h.setPointerCapture(e.pointerId);
      const mv = ev => { el.style.width = Math.max(360, sw + ev.clientX - sx) + 'px'; el.style.height = Math.max(240, sh + ev.clientY - sy) + 'px' };
      const up = () => { h.removeEventListener('pointermove', mv); h.removeEventListener('pointerup', up) };
      h.addEventListener('pointermove', mv); h.addEventListener('pointerup', up);
    });
  }

  /* ---------- shell: icons, dock, widgets, home ---------- */
  function magnify() {
    const dock = $('#dock');
    dock.addEventListener('pointermove', e => {
      if (calm() || e.pointerType !== 'mouse') return;
      $$('#dock button').forEach(b => { const r = b.getBoundingClientRect(), d = Math.abs(e.clientX - (r.left + r.width / 2)); b.style.setProperty('--s', (1 + .45 * Math.max(0, 1 - d / 140)).toFixed(3)) });
    });
    dock.addEventListener('pointerleave', () => $$('#dock button').forEach(b => b.style.setProperty('--s', 1)));
  }
  function syncDock() { $$('#dock button[data-app]').forEach(b => b.classList.toggle('run', !!wins[b.dataset.app])) }
  function shell() {
    const desk = order.filter(id => apps[id].desk !== false);
    $('#icons').innerHTML = desk.map(id => `<button class="dicon" data-open="${id}">${icon(id)}<span>${esc(apps[id].name)}</span></button>`).join('');
    const dock = order.filter(id => apps[id].dock);
    $('#dock').innerHTML = dock.map(id => `<button data-app="${id}" data-open="${id}" data-tip="${esc(apps[id].name)}" aria-label="${esc(apps[id].name)}">${icon(id)}</button>`).join('') +
      `<span class="sep"></span><button data-open="settings" data-app="settings" data-tip="Settings" aria-label="Settings">${icon('settings')}</button>`;
    const P = data.projects, live = P.filter(p => p.status === 'Live' || p.status === 'In production').length;
    const nowW = `<div class="wdg now"><h4>Right now</h4><p><b>Building</b>${esc(data.now.building)}</p><p><b>Writing</b>${esc(data.now.writing)}</p><p style="margin:0"><b>Studying</b>${esc(data.now.studying)}</p></div>`;
    const statW = `<div class="wdg"><h4>Shipped</h4><div class="stats"><div><b data-count="${P.length}">0</b><span>tools</span></div><div><b data-count="${live}">0</b><span>live</span></div><div><b data-count="${new Set(P.map(p => p.category)).size}">0</b><span>areas</span></div></div></div>`;
    const latest = P[0];
    const shipW = `<button class="wdg" data-open="projects" data-arg="${latest.id}" style="text-align:left;width:100%"><h4>Latest release</h4><div style="font-weight:700;font-size:18px">${esc(latest.name)}</div><div style="color:var(--mute);font-size:14px">${esc(latest.tagline)}</div></button>`;
    $('#widgets').innerHTML = shipW + statW + nowW;
    const homeApps = order.filter(id => apps[id].home !== false && !apps[id].dock);
    const mdock = ['projects', 'terminal', 'lab', 'about'];
    $('#home').innerHTML = `<div class="sb"><span id="mclock"></span><span>NEXUS//OS</span></div>
      <div class="hw"><div class="wdg wide" style="display:flex;align-items:center;gap:14px"><svg id="homeprint" viewBox="0 0 300 360" style="width:54px;height:64px;background:var(--paper);border-radius:12px;padding:4px;flex:none" aria-hidden="true"></svg><div><div style="font-weight:700;font-size:18px">${esc(data.profile.name)}</div><div style="color:var(--mute);font-size:14px">${esc(data.profile.role)}</div></div></div>${statW}${shipW.replace('width:100%', 'width:100%;height:100%')}<div class="wide">${nowW}</div></div>
      <div class="grid">${order.filter(id => !mdock.includes(id)).map(id => `<button class="dicon" data-open="${id}">${icon(id)}<span>${esc(apps[id].name)}</span></button>`).join('')}</div>
      <div style="height:22px"></div>
      <div class="mdock">${mdock.map(id => `<button class="dicon" data-open="${id}" aria-label="${esc(apps[id].name)}">${icon(id)}<span>${esc(apps[id].name)}</span></button>`).join('')}</div>`;
    print($('#homeprint'), MATT, 'h');
  }
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-open]'); if (!b) return;
    open(b.dataset.open, b.dataset.arg);
  });

  /* ---------- palette ---------- */
  let items = [], sel = 0;
  function palItems(q) {
    q = q.trim().toLowerCase();
    const all = [
      ...order.map(id => ({k: 'app', id, label: apps[id].name, sub: apps[id].blurb || 'App', run: () => open(id)})),
      ...data.projects.map(p => ({k: 'proj', id: 'projects', label: p.name, sub: p.tagline, run: () => open('projects', p.id)})),
      ...['red', 'cyan', 'phosphor', 'amber'].map(a => ({k: 'cmd', id: 'settings', label: `Accent: ${a}`, sub: 'Change the system accent color', run: () => { set('accent', a); toast(`Accent set to ${a}`) }})),
      {k: 'cmd', id: 'settings', label: 'Toggle CRT scanlines', sub: 'Retro monitor effect', run: () => { set('crt', S.crt === 'on' ? 'off' : 'on') }},
      {k: 'cmd', id: 'terminal', label: 'Lock screen', sub: 'Back to the fingerprint scanner', run: () => lock()},
    ];
    return q ? all.filter(i => (i.label + ' ' + i.sub).toLowerCase().includes(q)) : all.slice(0, 10);
  }
  function palRender() {
    items = palItems($('#palq').value); sel = Math.min(sel, Math.max(0, items.length - 1));
    $('#pall').innerHTML = items.map((i, n) => `<li class="${n === sel ? 'sel' : ''}" data-n="${n}">${icon(i.id)}<div>${esc(i.label)}<small>${esc(i.sub)}</small></div></li>`).join('') || '<li>No matches</li>';
  }
  function pal(on) { $('#pal').classList.toggle('on', on); if (on) { $('#palq').value = ''; sel = 0; palRender(); $('#palq').focus() } }
  function palRun(n) { const i = items[n]; if (!i) return; pal(false); i.run() }

  /* ---------- boot + lock ---------- */
  async function boot() {
    const L = $('#bootlog'), cores = navigator.hardwareConcurrency || 4;
    const lines = [
      'NEXUS//OS v2.0  ·  build 2026.12',
      `CPU: ${cores} threads detected ............ <b>OK</b>`,
      'Memory check ........................... <b>OK</b>',
      'Mounting /projects ..................... <b>OK</b>',
      'Loading detection rules (Sigma) ........ <b>OK</b>',
      'Starting sign-in telemetry ............. <b>OK</b>',
      'Telemetry to third parties ............. <i>NONE</i>',
      'Biometric gate armed.',
    ];
    let skip = false; const sk = () => skip = true;
    addEventListener('keydown', sk, {once: true}); $('#boot').addEventListener('pointerdown', sk, {once: true});
    for (const l of lines) { if (skip) break; const d = document.createElement('div'); d.className = 'ln'; d.innerHTML = l; L.appendChild(d); await wait(150) }
    if (!skip) await wait(250);
    $('#boot').remove();
  }
  function lockClock() { $('#lclock').textContent = fmtTime(); $('#ldate').textContent = new Intl.DateTimeFormat(undefined, {timeZone: TZ, weekday: 'long', month: 'long', day: 'numeric'}).format(new Date()) + ' · Raleigh' }
  function lock() { Object.keys(wins).forEach(close); const l = $('#lock'); l.classList.remove('gone'); l.style.display = ''; $('#scan').className = ''; $('#lstatus').textContent = '' }
  function unlock() {
    return new Promise(res => {
      const s = $('#scan');
      const go = async () => {
        if (s.classList.contains('scanning')) return;
        s.classList.add('scanning'); $('#lstatus').textContent = 'Scanning…';
        await wait(S.motion === 'off' ? 100 : 1100);
        s.classList.add('ok'); $('#lstatus').textContent = 'Match: Matt Keith · access granted';
        await wait(450); $('#lock').classList.add('gone');
        setTimeout(() => $('#lock').style.display = 'none', 460);
        document.removeEventListener('keydown', key); res();
      };
      const key = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go() } };
      s.onclick = go; document.addEventListener('keydown', key);
    });
  }

  /* ---------- clock ---------- */
  function tick() { const t = fmtTime(); $('#clock').textContent = new Intl.DateTimeFormat(undefined, {timeZone: TZ, weekday: 'short'}).format(new Date()) + ' ' + t + ' ET'; const m = $('#mclock'); if (m) m.textContent = t; if ($('#lock').style.display !== 'none') lockClock() }

  /* ---------- start ---------- */
  async function start() {
    applySettings();
    print($('#scanprint'), MATT, 's'); print($('#scanlit'), MATT, 'l', 'var(--ac)'); print($('#wallprint'), MATT, 'w', '#1d3246');
    lockClock();
    try { data = await (await fetch('data/site.json', {cache: 'no-cache'})).json() }
    catch (e) { document.body.innerHTML = '<p style="padding:24px;font-family:system-ui">NEXUS//OS needs to be served over http(s) to load its data. Run <code>python3 -m http.server</code> in this folder.</p>'; return }
    shell(); magnify(); tick(); setInterval(tick, 15000);
    addEventListener('keydown', e => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); pal(!$('#pal').classList.contains('on')) }
      else if (e.key === '`' && !e.target.closest('input,textarea')) { e.preventDefault(); open('terminal') }
      else if (e.key === 'Escape') { if ($('#pal').classList.contains('on')) pal(false) }
    });
    $('#palbtn').onclick = () => pal(true); $('#logo').onclick = () => pal(true);
    $('#pal').addEventListener('click', e => { if (e.target.id === 'pal') pal(false); const li = e.target.closest('li[data-n]'); if (li) palRun(+li.dataset.n) });
    $('#palq').addEventListener('input', () => { sel = 0; palRender() });
    $('#palq').addEventListener('keydown', e => {
      if (e.key === 'ArrowDown') { sel = Math.min(items.length - 1, sel + 1); palRender(); e.preventDefault() }
      else if (e.key === 'ArrowUp') { sel = Math.max(0, sel - 1); palRender(); e.preventDefault() }
      else if (e.key === 'Enter') palRun(sel);
    });
    const deep = location.hash.slice(1), seen = sessionStorage.getItem('nf-in');
    if (deep && apps[deep] || seen) { $('#boot').remove(); $('#lock').style.display = 'none' }
    else { if (S.boot === 'on') await boot(); else $('#boot').remove(); await unlock() }
    try { sessionStorage.setItem('nf-in', '1') } catch (e) {}
    $$('[data-count]').forEach((el, i) => setTimeout(() => countUp(el, +el.dataset.count), 150 + i * 90));
    if (deep && apps[deep]) open(deep);
    else if (!mobile()) open('readme')
  }

  return {calm, countUp, xHandle, copyBtn, start, register, open, close, focus, toast, icon, esc, print, set, get S() { return S }, get data() { return data }, get apps() { return apps }, mobile, lock, MATT, wait};
})();
