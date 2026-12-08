/* Finance projekty: sdílený skript všech stránek. Moduly, jejichž prvek na stránce není, tiše skončí. */
const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
const FINE = matchMedia('(pointer: fine)').matches;
// shortcut: chybějící prvek vrátí prázdný div, moduly jiných stránek tak nic nedělají; při větším webu rozdělit app.js po stránkách
const $ = s => document.querySelector(s) || document.createElement('div');
const $$ = s => [...document.querySelectorAll(s)];
const has = s => !!document.querySelector(s);
const CZ = (v, d = 0) => Number(v).toLocaleString('cs-CZ', {minimumFractionDigits: d, maximumFractionDigits: d});
const minus = (v, s) => (v < 0 ? '−' : '') + s;
const kc = (v, d = 0) => minus(v, CZ(Math.abs(v), d)) + ' Kč';
const pct = (v, d = 1) => minus(v, CZ(Math.abs(v), d)) + ' %';
const mil = v => minus(v, CZ(Math.abs(v) / 1e6, 2)) + ' mil.';
const czDate = s => { const [y, m, d] = s.split('-'); return `${+d}. ${+m}. ${y}`; };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const NAMES = {SPY: 'Americké akcie', VGK: 'Evropské akcie', CEZ: 'ČEZ', KOMB: 'Komerční banka', AGG: 'Dluhopisy USA', GLD: 'Zlato'};
const ACOL = {SPY: '#2f5bff', VGK: '#7a5cff', CEZ: '#00b86b', KOMB: '#ff5a4e', AGG: '#8aa0b8', GLD: '#e8b400'};

/* ================= sdílené efekty ================= */

/* čísla v textu z dat modelů: data-k="risk.res.max_drawdown" data-f="pct100" */
const FMT = {kc: v => kc(v), kcneg: v => kc(-v), pct100: v => pct(v * 100), pct2: v => pct(v * 100, 2), x: v => v + '×', n: v => CZ(v), d2: v => CZ(v, 2), pp2: v => minus(v, CZ(Math.abs(v), 2)) + ' p. b.', pp: v => CZ(v * 100, 0) + ' %'};
if (typeof D !== 'undefined') $$('[data-k]').forEach(el => { const v = el.dataset.k.split('/').reduce((o, k) => o?.[k], D); if (v != null) el.textContent = FMT[el.dataset.f || 'n'](v); });

/* kawai: blur-in / flip-in po písmenkách (aria-label drží celý text) */
$$('.split').forEach(el => {
  el.setAttribute('aria-label', el.textContent.replace(/\s+/g, ' ').trim());
  let i = 0;
  const wrap = node => [...node.childNodes].forEach(ch => {
    if (ch.nodeType !== 3) return wrap(ch);
    const frag = document.createDocumentFragment();
    ch.textContent.split(/(\s+)/).forEach(part => {
      if (!part) return;
      if (/^\s+$/.test(part)) { frag.append(' '); return; }
      const w = document.createElement('span'); w.className = 'w'; w.setAttribute('aria-hidden', 'true');
      [...part].forEach(c => { const s = document.createElement('span'); s.className = 'c'; s.style.setProperty('--i', i++); s.textContent = c; w.append(s); });
      frag.append(w);
    });
    ch.replaceWith(frag);
  });
  wrap(el);
});

/* kawai: typewriter s měnícími se slovy (data-words odděleno |) */
(function typer() {
  const el = document.getElementById('typed'); if (!el) return;
  const words = el.dataset.words.split('|');
  if (RM) { el.textContent = words[0]; return; }
  let w = 0, n = 0, del = false;
  (function tick() {
    n += del ? -1 : 1; el.textContent = words[w].slice(0, n);
    let wait = del ? 35 : 75;
    if (!del && n === words[w].length) { del = true; wait = 1700; }
    else if (del && n === 0) { del = false; w = (w + 1) % words.length; wait = 300; }
    setTimeout(tick, wait);
  })();
})();

/* kawai: shuffle / binary decode čísel */
function shuffle(el) {
  const final = el.dataset.final ?? (el.dataset.final = el.textContent);
  if (RM) return;
  const G = el.dataset.shuffle === 'bin' ? '01' : '0123456789#%&*+';
  const t0 = performance.now(), dur = 1100;
  const tick = now => {
    const p = Math.min(1, (now - t0) / dur), keep = Math.floor(p * final.length);
    el.textContent = [...final].map((c, k) => k < keep || /[\s.,−%Kč×]/.test(c) ? c : G[Math.random() * G.length | 0]).join('');
    if (p < 1) requestAnimationFrame(tick); else el.textContent = final;
  };
  requestAnimationFrame(tick);
}
/* kawai: slot drop pro velký výsledek hračky */
function slot(el, txt) {
  if (el.getAttribute('aria-label') === txt) return;
  el.setAttribute('aria-label', txt);
  el.innerHTML = [...txt].map((c, i) => `<span class="slot" style="--i:${i}" aria-hidden="true">${c === ' ' ? '&nbsp;' : esc(c)}</span>`).join('');
}

/* objevení při scrollu */
const io = new IntersectionObserver(es => es.forEach(e => {
  if (!e.isIntersecting) return;
  const t = e.target;
  t.classList.add('in', 'go');
  t.querySelectorAll('[data-shuffle]').forEach(shuffle);
  if (t.matches('[data-shuffle]')) shuffle(t);
  io.unobserve(t);
}), {threshold: .15});
function observe(root = document) { root.querySelectorAll('.reveal,.split,[data-shuffle]').forEach(el => io.observe(el)); }
observe();
$$('[data-auto]').forEach(el => el.classList.add('go'));

/* progress čtení + parallax blobů */
const blobs = $$('.blob'), onScroll = [];
let ticking = false;
addEventListener('scroll', () => {
  if (ticking) return; ticking = true;
  requestAnimationFrame(() => {
    const max = document.documentElement.scrollHeight - innerHeight;
    $('#progress').style.transform = `scaleX(${max > 0 ? scrollY / max : 0})`;
    if (!RM) blobs.forEach(b => { const r = b.parentElement.getBoundingClientRect(); b.style.transform = `translateY(${r.top * +b.dataset.speed}px)`; });
    onScroll.forEach(f => f());
    ticking = false;
  });
}, {passive: true});

/* záře za kurzorem, magnetická tlačítka, 3D tilt + spotlight */
if (FINE && !RM) {
  const glow = $('#glow');
  addEventListener('pointermove', e => { glow.style.transform = `translate(${e.clientX}px,${e.clientY}px)`; }, {passive: true});
  $$('.mag').forEach(b => {
    b.addEventListener('pointermove', e => { const r = b.getBoundingClientRect(); b.style.transform = `translate(${(e.clientX - r.left - r.width / 2) * .25}px,${(e.clientY - r.top - r.height / 2) * .35}px)`; });
    b.addEventListener('pointerleave', () => { b.style.transform = ''; });
  });
  $$('.tilt').forEach(c => {
    c.addEventListener('pointermove', e => {
      const r = c.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
      c.style.setProperty('--x', x + 'px'); c.style.setProperty('--y', y + 'px');
      c.style.transform = `rotateX(${(y / r.height - .5) * -9}deg) rotateY(${(x / r.width - .5) * 11}deg) translateY(-4px)`;
    });
    c.addEventListener('pointerleave', () => { c.style.transform = ''; });
  });
}

/* částice: jiskry po kliknutí (originkit click effects), konfety, ohňostroj */
const FX = [], COLS = ['#2f5bff', '#00b86b', '#ffd23f', '#ff5a4e', '#c9b8ff'];
let fxRun = false;
function fxLoop() {
  const c = $('#fx'); if (!c.getContext) return;
  const ctx = c.getContext('2d');
  if (c.width !== innerWidth || c.height !== innerHeight) { c.width = innerWidth; c.height = innerHeight; }
  ctx.clearRect(0, 0, c.width, c.height);
  for (let i = FX.length - 1; i >= 0; i--) {
    const p = FX[i];
    p.vy += p.g; p.vx *= p.drag; p.vy *= p.drag; p.x += p.vx; p.y += p.vy; p.life -= p.decay; p.r += p.vr;
    if (p.life <= 0 || p.y > c.height + 30) { FX.splice(i, 1); continue; }
    ctx.globalAlpha = Math.min(1, p.life); ctx.fillStyle = p.c;
    if (p.kind === 'conf') { ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.r); ctx.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2); ctx.restore(); }
    else if (p.kind === 'coin') { ctx.beginPath(); ctx.ellipse(p.x, p.y, p.s * Math.abs(Math.cos(p.r)) + .5, p.s, 0, 0, 7); ctx.fill(); }
    else { ctx.beginPath(); ctx.arc(p.x, p.y, p.s * p.life, 0, 7); ctx.fill(); }
  }
  ctx.globalAlpha = 1;
  if (FX.length) requestAnimationFrame(fxLoop); else fxRun = false;
}
function emit(list) { if (RM) return; FX.push(...list); if (FX.length > 900) FX.splice(0, FX.length - 900); if (!fxRun) { fxRun = true; requestAnimationFrame(fxLoop); } }
const part = o => ({vx: 0, vy: 0, g: 0, drag: 1, life: 1, decay: .02, r: 0, vr: 0, s: 3, kind: 'dot', c: COLS[Math.random() * 5 | 0], ...o});
function confetti(x = innerWidth / 2, y = innerHeight / 2) {
  emit(Array.from({length: 140}, (_, i) => part({x, y, kind: i % 4 ? 'conf' : 'coin', vx: (Math.random() - .5) * 16, vy: -Math.random() * 16 - 4, g: .45, drag: .99, decay: .006, r: Math.random() * 6.3, vr: (Math.random() - .5) * .4, s: 6 + Math.random() * 6, c: i % 4 ? COLS[i % 5] : '#ffd23f'})));
}
function burst(x, y, n = 12, speed = 4.5) {
  emit(Array.from({length: n}, (_, i) => { const a = i / n * 6.283 + Math.random() * .3, v = speed * (.6 + Math.random() * .6); return part({x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, drag: .92, decay: .035, s: 2.6, c: COLS[i % 5]}); }));
}
addEventListener('pointerdown', e => { if (e.pointerType !== 'touch' || e.isPrimary) burst(e.clientX, e.clientY); }, {passive: true});
$$('.hero .btn.primary').forEach(b => b.addEventListener('click', e => confetti(e.clientX, e.clientY)));

/* vlna po kliknutí na tlačítko (21st water ripple) */
document.addEventListener('pointerdown', e => {
  const b = e.target.closest('.btn'); if (!b || RM) return;
  const r = b.getBoundingClientRect(), d = Math.max(r.width, r.height), s = document.createElement('span');
  s.className = 'rip'; s.style.cssText = `width:${d}px;height:${d}px;left:${e.clientX - r.left - d / 2}px;top:${e.clientY - r.top - d / 2}px`;
  b.append(s); setTimeout(() => s.remove(), 700);
});

/* sdílení s ohňostrojem */
$('#share').addEventListener('click', async e => {
  confetti(e.clientX, e.clientY);
  const url = location.href.split('#')[0];
  try {
    if (navigator.share) { await navigator.share({title: document.title, url}); $('#shared').textContent = '🎉 Díky za sdílení!'; }
    else { await navigator.clipboard.writeText(url); $('#shared').textContent = '✓ Odkaz zkopírován, pošli ho dál!'; }
  } catch { $('#shared').textContent = url; }
});

/* kopírovací tlačítka (data-copy = id prvku s textem) */
$$('[data-copy]').forEach(b => b.addEventListener('click', async e => {
  const txt = document.getElementById(b.dataset.copy).textContent.trim(), old = b.textContent;
  try { await navigator.clipboard.writeText(txt); b.textContent = '✓ Zkopírováno'; burst(e.clientX, e.clientY, 18, 6); }
  catch { b.textContent = 'Označ text a zkopíruj ručně'; }
  setTimeout(() => { b.textContent = old; }, 1800);
}));

/* tmavý / světlý režim s animací */
(function theme() {
  const b = $('#theme'), root = document.documentElement;
  const set = t => { root.dataset.theme = t; b.textContent = t === 'dark' ? '☀️' : '🌙'; b.setAttribute('aria-label', t === 'dark' ? 'Přepnout na světlý režim' : 'Přepnout na tmavý režim'); };
  let t = 'light'; try { t = localStorage.getItem('theme') || 'light'; } catch {}
  set(t);
  b.addEventListener('click', e => {
    t = root.dataset.theme === 'dark' ? 'light' : 'dark'; set(t);
    try { localStorage.setItem('theme', t); } catch {}
    burst(e.clientX, e.clientY, 20, 6);
  });
})();

/* menu ☰ */
(function menu() {
  const b = document.querySelector('.menu-btn'), nav = document.getElementById('nav'); if (!b) return;
  b.addEventListener('click', () => { const o = nav.classList.toggle('open'); b.setAttribute('aria-expanded', o); b.textContent = o ? '✕' : '☰'; });
  addEventListener('keydown', e => { if (e.key === 'Escape' && nav.classList.contains('open')) b.click(); });
})();

/* šipky ← → mezi stránkami (ne v polích formuláře) */
addEventListener('keydown', e => {
  if (e.altKey || e.metaKey || e.ctrlKey || e.target.closest('input,textarea,select,[contenteditable]')) return;
  const a = document.querySelector(e.key === 'ArrowRight' ? '[data-key=next]' : e.key === 'ArrowLeft' ? '[data-key=prev]' : null);
  if (a) location.href = a.href;
});
/* přerušený přechod mezi stránkami není chyba */
const quiet = vt => vt && [vt.ready, vt.finished, vt.updateCallbackDone].forEach(p => p && p.catch(() => {}));
addEventListener('pageswap', e => quiet(e.viewTransition));
addEventListener('pagereveal', e => quiet(e.viewTransition));

/* intro: číslo naběhne na „1 000 000 Kč“ (jen 1× za relaci, jde přeskočit) */
(function intro() {
  const el = document.getElementById('intro');
  if (!el || !document.documentElement.classList.contains('intro')) { el && el.remove(); return; }
  const n = document.getElementById('introN'), t0 = performance.now(), dur = 1100;
  let done = false;
  const finish = () => {
    if (done) return; done = true;
    try { sessionStorage.setItem('introSeen', '1'); } catch {}
    n.textContent = '1 000 000';
    el.classList.add('out');
    setTimeout(() => { el.remove(); document.documentElement.classList.remove('intro'); }, 700);
  };
  (function tick(now) { if (done) return; const p = Math.min(1, (now - t0) / dur); n.textContent = CZ(Math.round((1 - (1 - p) ** 3) * 1e6)); p < 1 ? requestAnimationFrame(tick) : finish(); })(t0);
  el.addEventListener('click', finish);
  addEventListener('keydown', finish, {once: true});
})();

/* marquee reaguje na rychlost scrollu (21st scroll velocity) */
(function velocity() {
  const tracks = $$('.marquee .track'); if (!tracks.length || RM) return;
  const st = tracks.map((t, i) => ({t, x: 0, dir: i % 2 ? 1 : -1}));
  let lastY = scrollY, v = 0, vis = true;
  new IntersectionObserver(([e]) => { vis = e.isIntersecting; }).observe(tracks[0].closest('.mqwrap'));
  tracks.forEach(t => { t.style.animation = 'none'; });
  (function f() {
    if (vis) {
      const dy = scrollY - lastY; lastY = scrollY;
      v += (clamp(dy, -60, 60) - v) * .1;
      for (const o of st) {
        const half = o.t.scrollWidth / 2;
        o.x += o.dir * (1.1 + Math.abs(v) * .5);
        if (o.x < -half) o.x += half; if (o.x > 0) o.x -= half;
        o.t.style.transform = `translateX(${o.x}px) skewX(${v * -.35}deg)`;
      }
    }
    requestAnimationFrame(f);
  })();
})();
$$('.marquee .track').forEach(t => { t.innerHTML += t.innerHTML; });

/* patička: wordmark se rozsvítí pod myší */
$$('.wordmark').forEach(w => w.parentElement.addEventListener('pointermove', e => {
  const r = w.getBoundingClientRect(); w.style.setProperty('--x', e.clientX - r.left + 'px'); w.style.setProperty('--y', e.clientY - r.top + 'px');
}));

/* jezdce: vyplněná dráha */
function rangeFill(inp) { inp.style.setProperty('--p', (inp.value - inp.min) / (inp.max - inp.min) * 100 + '%'); }
$$('input[type=range]').forEach(i => { rangeFill(i); i.addEventListener('input', () => rangeFill(i)); });

/* tooltip */
function tipEl() { let t = document.getElementById('tip'); if (!t) { t = document.createElement('div'); t.id = 'tip'; t.className = 'tip'; t.setAttribute('role', 'status'); document.body.append(t); } return t; }
function showTip(html, e) { const t = tipEl(); t.innerHTML = html; t.style.display = 'block'; t.style.left = Math.min(e.clientX + 14, innerWidth - t.offsetWidth - 8) + 'px'; t.style.top = (e.clientY + 16 + t.offsetHeight > innerHeight ? e.clientY - t.offsetHeight - 12 : e.clientY + 16) + 'px'; }
function hideTip() { tipEl().style.display = 'none'; }

/* canvas s ohledem na DPR, běží jen když je vidět */
function loop(canvas, draw) {
  const ctx = canvas.getContext('2d');
  let w = 0, h = 0, vis = false, raf = 0;
  const fit = () => { const d = Math.min(devicePixelRatio || 1, 2); w = canvas.clientWidth; h = canvas.clientHeight; canvas.width = w * d; canvas.height = h * d; ctx.setTransform(d, 0, 0, d, 0, 0); if (RM || !vis) draw(ctx, w, h, 0); };
  const frame = t => { draw(ctx, w, h, t); if (vis && !RM) raf = requestAnimationFrame(frame); };
  new ResizeObserver(fit).observe(canvas);
  new IntersectionObserver(([e]) => { vis = e.isIntersecting; cancelAnimationFrame(raf); if (vis && !RM) raf = requestAnimationFrame(frame); }).observe(canvas);
  return {redraw: () => draw(ctx, w, h, performance.now()), size: () => [w, h]};
}

/* SVG spojnicový graf: jedna osa Y, legenda v HTML, tooltip s křížovou linkou */
function lineChart(el, o) {
  const draw = () => {
    const W = el.clientWidth, H = el.clientHeight; if (!W || !H) return;
    const L = o.left ?? 64, R = 14, T = 12, B = 28, n = o.labels.length;
    const vals = o.series.flatMap(s => s.v).filter(v => v != null);
    let lo = o.lo ?? Math.min(...vals), hi = Math.max(...vals); const pad = (hi - lo) * .06 || 1; if (o.lo == null) lo -= pad; hi += pad;
    const X = i => L + (W - L - R) * i / Math.max(1, n - 1), Y = v => T + (H - T - B) * (1 - (v - lo) / (hi - lo));
    const step = (() => { const s0 = (hi - lo) / 4, p = 10 ** Math.floor(Math.log10(s0)); return [1, 2, 2.5, 5, 10].map(k => k * p).find(s => s >= s0); })();
    let s = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(o.label)}">`;
    for (let t = Math.ceil(lo / step) * step; t <= hi; t += step) s += `<line x1="${L}" x2="${W - R}" y1="${Y(t)}" y2="${Y(t)}" stroke="${Math.abs(t) < 1e-9 ? 'rgba(127,127,127,.6)' : 'rgba(127,127,127,.2)'}"/><text x="${L - 8}" y="${Y(t) + 4}" text-anchor="end" font-size="11" fill="currentColor" opacity=".6" font-family="JetBrains Mono,monospace">${o.yfmt(t)}</text>`;
    (o.xticks || []).forEach(i => { s += `<text x="${X(i)}" y="${H - 8}" text-anchor="middle" font-size="11" fill="currentColor" opacity=".6" font-family="JetBrains Mono,monospace">${o.xlab(i)}</text>`; });
    for (const sr of o.series) {
      const p = sr.v.map((v, i) => [X(i), Y(v)]);
      const d = p.map((q, i) => (i ? 'L' : 'M') + q[0].toFixed(1) + ',' + q[1].toFixed(1)).join('');
      if (sr.area) s += `<path d="${d}L${p.at(-1)[0]},${Y(Math.max(lo, 0))}L${p[0][0]},${Y(Math.max(lo, 0))}Z" fill="${sr.c}" opacity=".14"/>`;
      s += `<path d="${d}" fill="none" stroke="${sr.c}" stroke-width="${sr.w || 2.5}" stroke-linejoin="round"${sr.dash ? ' stroke-dasharray="6 5"' : ''}/><circle cx="${p.at(-1)[0]}" cy="${p.at(-1)[1]}" r="5" fill="${sr.c}" stroke="var(--bg)" stroke-width="2"/>`;
    }
    s += `<line class="xh" y1="${T}" y2="${H - B}" x1="-9" x2="-9" stroke="currentColor" stroke-dasharray="3 3" opacity=".5"/><rect x="${L}" y="${T}" width="${W - L - R}" height="${H - T - B}" fill="transparent"/></svg>`;
    el.innerHTML = s;
    const svg = el.firstChild, xh = svg.querySelector('.xh');
    svg.onpointermove = e => { const r = svg.getBoundingClientRect(), i = clamp(Math.round((e.clientX - r.left - L) / ((W - L - R) / Math.max(1, n - 1))), 0, n - 1); xh.setAttribute('x1', X(i)); xh.setAttribute('x2', X(i)); showTip(`<b>${o.tipHead(i)}</b><br>` + o.series.map(sr => `<i style="background:${sr.c}"></i>${sr.name}: ${o.tipFmt(sr.v[i])}`).join('<br>'), e); };
    svg.onpointerleave = () => { xh.setAttribute('x1', -9); xh.setAttribute('x2', -9); hideTip(); };
  };
  new ResizeObserver(draw).observe(el);
  return draw;
}

/* ================= fin-agent: pixelový robot + terminál s agentem ================= */
const ROBOT_MAP = ['.......BB.......', '.......BB.......', '.......SS.......', '...HHHHHHHHHH...', '..HHHHHHHHHHHh..', '.KHVVVVVVVVVVhK.', '.KHVVVVVVVVVVhK.', '.KHVVVVVVVVVVhK.', '..HVVVVVVVVVVh..', '..HHHHHHHHHHHh..',
  '..HHHMmMmMmHHh..', '...HHHHHHHHhh...', '......NNNN......', '...TTTTTTTTTt...', '..TTTTTTTTTTTt..', '..TTCCCCTTGTTt..', '..TTCCCCTTrTTt..', '..TTTTTTTTTTTt..', '...TTTTTTTTTt...', '....LL....LL....', '...FFF....FFF...'];
const ROBOT_COL = {B: '#ff4d6d', S: '#9aa3ad', H: '#f5a524', h: '#c97f12', K: '#9aa3ad', V: '#17191d', M: '#3a2608', m: '#8a5d16', N: '#9aa3ad', T: '#f5a524', t: '#c97f12', C: '#57f0ff', G: '#3ddc84', r: '#ff4d6d', L: '#9aa3ad', F: '#5d636b', A: '#c97f12'};
function robotSVG() {
  const px = (x, y, c) => `<rect x="${x}" y="${y}" width="1.02" height="1.02" fill="${c}"/>`;
  let body = '', bulb = '';
  ROBOT_MAP.forEach((row, y) => [...row].forEach((ch, x) => { if (ch === '.') return; if (ch === 'B') bulb += px(x, y, ROBOT_COL.B); else body += px(x, y, ROBOT_COL[ch]); }));
  const arm = pts => pts.map(([x, y], i) => px(x, y, i === pts.length - 1 ? '#5d636b' : ROBOT_COL.A)).join('');
  const eyesO = [[4, 6], [5, 6], [4, 7], [5, 7], [10, 6], [11, 6], [10, 7], [11, 7]].map(([x, y]) => px(x, y, '#57f0ff')).join('') + px(4, 6, '#c9fbff') + px(10, 6, '#c9fbff');
  const eyesC = [[4, 7], [5, 7], [10, 7], [11, 7]].map(([x, y]) => px(x, y, '#57f0ff')).join('');
  return `<svg class="robot" viewBox="-0.5 -0.5 17 22" shape-rendering="crispEdges" role="img" aria-label="Pixelový robot, klikni a zamává"><g><g class="bulb">${bulb}</g>${body}` +
    `<g class="arm-r">${arm([[14, 14], [15, 15], [15, 16], [15, 17]])}</g><g class="arm-l">${arm([[1, 14], [0, 15], [0, 16], [0, 17]])}</g>` +
    `<g class="arm-w" style="display:none">${arm([[14, 14], [15, 13], [15, 12], [15, 11]])}</g>` +
    `<g class="eyes"><g class="eo">${eyesO}</g><g class="ec" style="display:none">${eyesC}</g></g></g></svg>`;
}
function wakeRobots() {
  const bots = $$('svg.robot');
  bots.forEach(svg => {
    const q = s => svg.querySelector(s), eo = q('.eo'), ec = q('.ec'), aw = q('.arm-w'), ar = q('.arm-r');
    const blink = () => { eo.style.display = 'none'; ec.style.display = ''; setTimeout(() => { eo.style.display = ''; ec.style.display = 'none'; }, 140); setTimeout(blink, 2600 + Math.random() * 3200); };
    if (!RM) setTimeout(blink, 1200 + Math.random() * 2000);
    svg.wave = () => { if (svg.waving) return; svg.waving = 1; let n = 0; const f = () => { const up = n % 2 === 0; aw.style.display = up ? '' : 'none'; ar.style.display = up ? 'none' : ''; if (++n < 6) setTimeout(f, 220); else svg.waving = 0; }; f(); };
    svg.addEventListener('click', () => svg.wave());
  });
  if (FINE) addEventListener('pointermove', e => { for (const svg of bots) { const r = svg.getBoundingClientRect(); if (!r.width) continue;
    const dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height * .33), d = Math.hypot(dx, dy) || 1;
    svg.querySelector('.eyes').setAttribute('transform', `translate(${clamp(Math.round(dx / d * 1.4), -1, 1)} ${clamp(Math.round(dy / d * 1.2), -1, 1)})`); } }, {passive: true});
}
function agentRun(el, cfg) {
  const act = cfg.activity.map(([t, s]) => `<div class="row"><span>${t}</span><span>${s}</span></div>`).join('');
  el.innerHTML = `<div class="welcome"><span class="lbl">finance-agent v3.0</span><div class="l"><b>Vítej zpět!</b>${robotSVG()}<small>${cfg.meta}<br>${cfg.path}</small></div>` +
    `<div class="r"><h4>Nedávná aktivita</h4><div>${act}<div class="dim">… /resume pro víc</div></div><h4>${cfg.newsTitle}</h4><div>${cfg.news.map(s => `<div>${s}</div>`).join('')}</div></div></div>` +
    `<div class="tline"><span class="p">&gt;</span> <span class="typed"></span><span class="cursor"></span></div><div class="steps-t"></div><button type="button" class="replay">↻ Přehrát znovu</button>`;
  const typed = el.querySelector('.typed'), steps = el.querySelector('.steps-t'), cur = el.querySelector('.cursor');
  let run = 0;
  const play = () => {
    const id = ++run; typed.textContent = ''; steps.innerHTML = ''; cur.style.display = '';
    let i = 0;
    const type = () => { if (id !== run) return; i = Math.min(cfg.prompt.length, i + (RM ? cfg.prompt.length : 2)); typed.textContent = cfg.prompt.slice(0, i); if (i < cfg.prompt.length) setTimeout(type, 18); else { cur.style.display = 'none'; setTimeout(() => next(0), 400); } };
    const next = k => {
      if (id !== run || k >= cfg.steps.length) return;
      const s = cfg.steps[k], d = document.createElement('div'); d.className = 'step';
      d.innerHTML = `<div>${s.t}${s.bar ? `<div class="pbar"><span class="tr"><i></i></span><em>${s.bar[0]}</em><span style="color:#8e94a8">${s.bar[1]}</span></div>` : ''}${s.sub ? `<span class="sub">└ ${s.sub}</span>` : ''}</div>`;
      steps.append(d); requestAnimationFrame(() => { d.classList.add('on'); const b = d.querySelector('.tr i'); if (b) setTimeout(() => { b.style.width = '100%'; }, 60); });
      setTimeout(() => { d.classList.add('done'); next(k + 1); }, RM ? 0 : (s.bar ? 1200 : 700));
    };
    type();
  };
  el.querySelector('.replay').addEventListener('click', play);
  const vio = new IntersectionObserver(([e]) => { if (e.isIntersecting) { play(); vio.disconnect(); } }, {threshold: .35}); vio.observe(el);
}

/* ================= finanční výpočty (přepis Python modelů) ================= */
const Z99 = 2.3263478740408408;
function quantile(sorted, q) { const pos = (sorted.length - 1) * q, lo = Math.floor(pos), f = pos - lo; return sorted[lo] + (sorted[Math.min(lo + 1, sorted.length - 1)] - sorted[lo]) * f; } // = numpy linear
const R0 = typeof D !== 'undefined' ? D.risk : null;
let MU = [], COV = [];
if (R0) {
  const n = R0.ret.length, k = R0.tk.length;
  MU = Array.from({length: k}, (_, j) => R0.ret.reduce((a, r) => a + r[j], 0) / n);
  COV = Array.from({length: k}, (_, a) => Array.from({length: k}, (_, b) => R0.ret.reduce((s, r) => s + (r[a] - MU[a]) * (r[b] - MU[b]), 0) / (n - 1)));
}
/* riziko portfolia s vahami w (součet 1), hodnota V */
function portRisk(w, V = 1e6) {
  const pnl = R0.ret.map(r => r.reduce((s, x, j) => s + x * w[j], 0) * V).sort((a, b) => a - b);
  const q = quantile(pnl, .01), tail = pnl.filter(x => x <= q);
  const Sw = COV.map(row => row.reduce((s, x, j) => s + x * w[j], 0)), varp = w.reduce((s, x, j) => s + x * Sw[j], 0), sd = Math.sqrt(varp);
  const m = w.reduce((s, x, j) => s + x * MU[j], 0);
  return {hist: -q, es: -tail.reduce((a, b) => a + b, 0) / tail.length, param: (-m + Z99 * sd) * V, share: w.map((x, j) => x * Sw[j] / varp), vol: sd * Math.sqrt(252)};
}
/* šok: lokální změny aktiv + změna kurzu USD/CZK (platí pro dolarová aktiva) */
const USD = {SPY: 1, VGK: 1, AGG: 1, GLD: 1};
const shockPnl = (s, w, V = 1e6) => R0.tk.reduce((a, t, j) => a + w[j] * (USD[t] ? (1 + s[t]) * (1 + s.USDCZK) - 1 : s[t]), 0) * V;

/* byt: přepis nemovitosti/kalkulacka.py (simulate + etf_mirror) */
function annuity(P, rate, months) { if (P <= 0 || months <= 0) return 0; if (!rate) return P / months; const r = rate / 12; return P * r / (1 - (1 + r) ** -months); }
function amortize(P, rates, term) {
  let bal = P, pay = 0, last = null; const rows = [];
  rates.forEach((rate, y) => {
    if (rate !== last) { pay = annuity(bal, rate, Math.max(term * 12 - y * 12, 0)); last = rate; }
    let int = 0, rep = 0;
    for (let m = 0; m < 12; m++) { if (bal <= 1e-6) break; const i = bal * rate / 12, p = Math.min(pay - i, bal); int += i; rep += p; bal -= p; }
    rows.push([int, rep, bal]);
  });
  return rows;
}
function irr(cfs) {
  const f = r => cfs.reduce((s, c, t) => s + c / (1 + r) ** t, 0);
  let a = -.99, b = 1, fa = f(a), fb = f(b); if (fa * fb > 0) return NaN;
  for (let k = 0; k < 200; k++) { const m = (a + b) / 2, fm = f(m); if (fa * fm <= 0) { b = m; fb = fm; } else { a = m; fa = fm; } }
  return (a + b) / 2;
}
const npv = (r, cfs) => cfs.reduce((s, c, t) => s + c / (1 + r) ** t, 0);
function taxActual(rent, exp, rate) {
  let losses = []; return rent.map((inc, y) => {
    let base = inc - exp[y]; losses = losses.filter(l => y - l[0] <= 5);
    if (base < 0) { losses.push([y, -base]); return 0; }
    for (const l of losses) { const u = Math.min(l[1], base); l[1] -= u; base -= u; }
    return base * rate;
  });
}
function simulate(cfg, s = {}, leverage = true) {
  s = {rate_add: 0, rent_mult: 1, empty_months_y1: 0, exit_price_mult: 1, price_mult: 1, ...s};
  const H = cfg.horizon_years, m = cfg.mortgage, yrs = Array.from({length: H}, (_, i) => i + 1);
  const price = cfg.price * s.price_mult, fees = Object.values(cfg.fees).reduce((a, b) => a + b, 0);
  const total = price + fees + cfg.renovation + cfg.furnishing, loan = leverage ? price * m.ltv : 0, own = total - loan;
  const after = (m.rate_after_fixation ?? m.rate) + s.rate_add;
  const mort = amortize(loan, yrs.map(y => y <= m.fixation_years ? m.rate : after), m.term_years);
  const g = yrs.map(y => (1 + cfg.rent_growth) ** (y - 1)), inf = yrs.map(y => (1 + cfg.inflation) ** (y - 1));
  const rent = g.map(x => cfg.rent_month * s.rent_mult * 12 * x * (1 - cfg.vacancy)); rent[0] -= cfg.rent_month * s.rent_mult * s.empty_months_y1;
  const opex = rent.map((r, i) => (cfg.repair_fund_month * 12 + cfg.insurance_year + cfg.property_tax_year) * inf[i] + r * (cfg.management_pct + cfg.maintenance_pct));
  const noi = rent.map((r, i) => r - opex[i]), ds = mort.map(r => r[0] + r[1]);
  const entry = price * (1 - cfg.land_share) + fees + cfg.renovation;
  let left = entry; const depr = yrs.map((_, i) => { const d = Math.ceil(Math.min(entry * (i ? .034 : .014), Math.max(left, 0))); left -= d; return d; });
  const exp = yrs.map((_, i) => opex[i] + mort[i][0] + depr[i] + (i ? 0 : cfg.furnishing));
  const tA = taxActual(rent, exp, cfg.tax_rate), tF = rent.map(r => Math.max(r - Math.min(r * .3, 6e5), 0) * cfg.tax_rate);
  const sum = a => a.reduce((x, y) => x + y, 0), tax = sum(tA) <= sum(tF) ? tA : tF;
  const cf = noi.map((n, i) => n - ds[i] - tax[i]);
  const value = yrs.map(y => price * (1 + cfg.price_growth) ** y); value[H - 1] *= s.exit_price_mult;
  const bal = mort.map(r => r[2]), saleNet = value[H - 1] * (1 - cfg.selling_cost_pct);
  const saleTax = H >= 10 ? 0 : Math.max(saleNet - (price + fees + cfg.renovation - sum(depr)), 0) * cfg.tax_rate;
  const exitCash = saleNet - bal[H - 1] - saleTax, flows = [-own, ...cf]; flows[H] += exitCash;
  return {own, total, loan, rent, noi, ds, cf, tax, taxA: sum(tA), taxF: sum(tF), value, bal, equity: value.map((v, i) => v - bal[i]), flows, irr: irr(flows), npv: npv(cfg.discount_rate, flows),
    dscr: ds[0] > 0 ? noi[0] / ds[0] : Infinity, gross: cfg.rent_month * s.rent_mult * 12 / price, final: cf[H - 1] + exitCash};
}
function etfMirror(res, ret, drag, rate) {
  const r = ret - drag, H = res.cf.length, P = t => (1 + r) ** t, lots = [[0, res.own]], path = [];
  const sell = (amount, t) => { let gross = 0, young = 0; for (const l of lots) { if (amount <= 1e-9) break; const u = Math.min(l[1], amount / P(t)); l[1] -= u; amount -= u * P(t); gross += u * P(t); if (t - l[0] <= 3) young += u * (P(t) - P(l[0])); } const tx = gross > 1e5 ? young * rate : 0; return gross - tx; };
  for (let t = 1; t < H; t++) { const c = res.cf[t - 1]; if (c < 0) lots.push([t, -c / P(t)]); else { const sh = c - sell(c, t); if (sh > 0) sell(sh, t); } path.push(lots.reduce((a, l) => a + l[1], 0) * P(t)); }
  const fin = sell(lots.reduce((a, l) => a + l[1], 0) * P(H), H); path.push(fin);
  return {final: fin, path};
}

/* samokontrola přepisu proti výsledkům Python modelů */
if (typeof D !== 'undefined' && has('[data-check]')) {
  const r = portRisk(R0.w), RR = R0.res.var_es;
  console.assert(Math.abs(r.hist - RR.hist_99_1d.VaR) < 1 && Math.abs(r.es - RR.hist_99_1d.ES) < 1 && Math.abs(r.param - RR.param_99_1d.VaR) < 1, 'VaR v JS nesedí s modelem', r);
  const crash = Object.entries(R0.hyp)[0][1], st = R0.res.stress_tests.find(x => x.scenario.startsWith('Equity crash'));
  console.assert(Math.abs(shockPnl(crash, R0.w) - st.pnl_czk) < 1, 'stres v JS nesedí');
  const b = simulate(D.byt.cfg), BR = D.byt.res;
  console.assert(Math.abs(b.cf[0] / 12 - BR.monthly_cash_flow_y1) < 1 && Math.abs(b.irr - BR.irr_levered) < 1e-4 && Math.abs(etfMirror(b, .07, .002, .15).final - BR.etf.conservative.final_wealth) < 2, 'byt v JS nesedí s modelem', b);
}

/* ================= úvod ================= */

/* 21st shader: mesh gradient v hero, reaguje na myš */
(function mesh() {
  const c = document.getElementById('mesh'); if (!c) return;
  const gl = c.getContext('webgl', {antialias: false}); if (!gl) return;
  const fs = `precision mediump float;uniform vec2 r;uniform float t;uniform vec2 m;uniform float dk;
  vec3 blob(vec2 uv,vec2 p,vec3 col,float s){return col*exp(-dot(uv-p,uv-p)/s);}
  void main(){vec2 uv=gl_FragCoord.xy/r;uv.x*=r.x/r.y;float a=r.x/r.y;
    vec3 bg=mix(vec3(.984,.961,.902),vec3(.043,.063,.125),dk);
    vec3 c=bg;
    c+=blob(uv,vec2(a*.72+.12*sin(t*.21)+m.x*.15,.62+.10*cos(t*.17)+m.y*.15),vec3(-.55,-.35,.15),.09);
    c+=blob(uv,vec2(a*.30+.14*cos(t*.19)-m.x*.1,.30+.12*sin(t*.23)),vec3(-.6,-.05,-.3),.08);
    c+=blob(uv,vec2(a*.88+.08*sin(t*.31),.18+.06*cos(t*.27)-m.y*.1),vec3(.02,-.05,-.55),.05);
    c+=blob(uv,vec2(a*.12+.06*cos(t*.13),.85+.05*sin(t*.29)),vec3(-.15,-.25,.1),.06);
    float gr=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453);
    gl_FragColor=vec4(clamp(c,0.,1.)+gr*.025,1.);}`;
  const sh = (t, src) => { const s = gl.createShader(t); gl.shaderSource(s, src); gl.compileShader(s); return s; };
  const pr = gl.createProgram();
  gl.attachShader(pr, sh(gl.VERTEX_SHADER, 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}')); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, fs)); gl.linkProgram(pr);
  if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) return;
  gl.useProgram(pr); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(pr, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  const U = n => gl.getUniformLocation(pr, n), uR = U('r'), uT = U('t'), uM = U('m'), uD = U('dk');
  const mo = {x: 0, y: 0, tx: 0, ty: 0};
  addEventListener('pointermove', e => { mo.tx = e.clientX / innerWidth - .5; mo.ty = .5 - e.clientY / innerHeight; }, {passive: true});
  let vis = true, dk = 0;
  new IntersectionObserver(([e]) => { vis = e.isIntersecting; if (vis && !RM) requestAnimationFrame(f); }).observe(c);
  const fit = () => { c.width = c.clientWidth * .5; c.height = c.clientHeight * .5; gl.viewport(0, 0, c.width, c.height); };
  new ResizeObserver(() => { fit(); f(performance.now()); }).observe(c);
  function f(now) {
    mo.x += (mo.tx - mo.x) * .04; mo.y += (mo.ty - mo.y) * .04; dk += ((document.documentElement.dataset.theme === 'dark' ? 1 : 0) - dk) * .08;
    gl.uniform2f(uR, c.width, c.height); gl.uniform1f(uT, RM ? 6 : now / 1000); gl.uniform2f(uM, mo.x, mo.y); gl.uniform1f(uD, dk);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (vis && !RM) requestAnimationFrame(f);
  }
  fit(); requestAnimationFrame(f);
})();

/* originkit Coinburst Lattice: kostka z mincí, otáčí se, mince se vlní, jde tahat myší */
(function coins() {
  const c = document.getElementById('coins'); if (!c || !c.getContext) return;
  const N = 6, P = [];
  for (let x = 0; x < N; x++) for (let y = 0; y < N; y++) for (let z = 0; z < N; z++) if (x % (N - 1) === 0 || y % (N - 1) === 0 || z % (N - 1) === 0) P.push([x / (N - 1) - .5, y / (N - 1) - .5, z / (N - 1) - .5, (x + y + z) % 3]);
  const COL = [['#00b86b', '#7cf0b8'], ['#2f5bff', '#9fb6ff'], ['#ffd23f', '#fff1a8']];
  let rx = -.5, ry = .6, vx = 0, vy = .004, drag = null, boost = 0;
  c.addEventListener('pointerdown', e => { drag = {x: e.clientX, y: e.clientY, rx, ry}; c.setPointerCapture(e.pointerId); boost = 1; });
  c.addEventListener('pointermove', e => { if (!drag) return; ry = drag.ry + (e.clientX - drag.x) * .01; rx = drag.rx + (e.clientY - drag.y) * .01; });
  const end = () => { drag = null; }; c.addEventListener('pointerup', end); c.addEventListener('pointercancel', end);
  loop(c, (ctx, w, h, t) => {
    if (!drag && !RM) { ry += vy + boost * .02; rx += Math.sin(t * .0003) * .0015; }
    boost *= .96;
    ctx.clearRect(0, 0, w, h);
    const S = Math.min(w, h) * .46, cx = w / 2, cy = h / 2, cyy = Math.cos(ry), sy = Math.sin(ry), cxx = Math.cos(rx), sx = Math.sin(rx);
    const pts = P.map(([x, y, z, k]) => {
      const x1 = x * cyy - z * sy, z1 = x * sy + z * cyy, y1 = y * cxx - z1 * sx, z2 = y * sx + z1 * cxx, f = 2.6 / (2.6 + z2);
      const flip = RM ? 1 : Math.cos(t * .002 - (x + y) * 3 + boost * 6);
      return [cx + x1 * S * f, cy + y1 * S * f, z2, f, k, flip];
    }).sort((a, b) => b[2] - a[2]);
    for (const [px, py, z, f, k, flip] of pts) {
      const r = S * .085 * f, rw = Math.max(1.2, r * Math.abs(flip)), [c1, c2] = COL[k], a = .55 + (.5 - z) * .5;
      ctx.globalAlpha = clamp(a, .35, 1);
      ctx.fillStyle = c1; ctx.beginPath(); ctx.ellipse(px, py, rw, r, 0, 0, 7); ctx.fill();
      ctx.fillStyle = c2; ctx.beginPath(); ctx.ellipse(px - rw * .18, py - r * .18, rw * .55, r * .55, 0, 0, 7); ctx.fill();
      if (k === 2 && rw > r * .5) { ctx.fillStyle = '#7a5b00'; ctx.font = `700 ${r * .9}px \'General Sans\'`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('Kč', px, py + r * .05); }
    }
    ctx.globalAlpha = 1;
  });
})();

/* ================= 1 · riziko portfolia ================= */

/* originkit Data Pixel Arc → histogram denních zisků a ztrát z pixelů, ztráty za VaR korálově */
(function pixels() {
  const c = document.getElementById('pix'); if (!c || !R0) return;
  const pnl = R0.ret.map(r => r.reduce((s, x, j) => s + x * R0.w[j], 0) * 1e6), VaR = R0.res.var_es.hist_99_1d.VaR;
  const lo = -45000, hi = 35000, bins = 64, bw = (hi - lo) / bins, cnt = new Array(bins).fill(0);
  pnl.forEach(v => { const i = Math.floor((clamp(v, lo, hi - 1) - lo) / bw); cnt[i]++; });
  const mx = Math.max(...cnt);
  let hov = -1, t0 = 0;
  const g = loop(c, (ctx, w, h, t) => {
    if (!t0) t0 = t || 1;
    ctx.clearRect(0, 0, w, h);
    const cw = w / bins, ph = 9, rows = Math.floor((h - 34) / ph), grow = RM ? 1 : clamp((t - t0) / 1600, 0, 1);
    for (let i = 0; i < bins; i++) {
      const x0 = lo + i * bw, loss = x0 + bw <= -VaR, n = Math.ceil(cnt[i] / mx * rows * grow), wave = RM ? 0 : Math.sin(t * .004 - i * .25) * .5 + .5;
      for (let k = 0; k < n; k++) {
        ctx.fillStyle = loss ? `rgba(255,90,78,${.55 + .45 * (k / rows)})` : i === hov ? '#ffd23f' : `rgba(${x0 < 0 ? '47,91,255' : '0,184,107'},${.35 + .55 * (k / Math.max(1, n)) * (.6 + .4 * wave)})`;
        ctx.fillRect(i * cw + 1, h - 26 - (k + 1) * ph + 1, cw - 2, ph - 2);
      }
    }
    const vx = (-VaR - lo) / (hi - lo) * w;
    ctx.strokeStyle = '#ff5a4e'; ctx.setLineDash([5, 4]); ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(vx, 8); ctx.lineTo(vx, h - 26); ctx.stroke(); ctx.setLineDash([]);
    ctx.fillStyle = '#ff7a70'; ctx.font = '600 12px JetBrains Mono'; ctx.textAlign = 'left'; ctx.fillText(`VaR 99 % = −${CZ(VaR)} Kč`, vx + 8, 22);
    ctx.fillStyle = '#9aa3bf'; ctx.textAlign = 'center';
    [-40000, -20000, 0, 20000].forEach(v => ctx.fillText((v ? (v > 0 ? '+' : '−') + CZ(Math.abs(v) / 1000) + ' tis.' : '0'), (v - lo) / (hi - lo) * w, h - 8));
  });
  c.addEventListener('pointermove', e => { const r = c.getBoundingClientRect(), i = clamp(Math.floor((e.clientX - r.left) / r.width * bins), 0, bins - 1); hov = i; const a = lo + i * bw; showTip(`<b>${kc(a)} až ${kc(a + bw)}</b><br>${cnt[i]} dní z ${pnl.length}`, e); if (RM) g.redraw(); });
  c.addEventListener('pointerleave', () => { hov = -1; hideTip(); if (RM) g.redraw(); });
})();

/* hračka: postav si vlastní portfolio → VaR, ES, podíl na riziku živě */
(function builder() {
  const box = document.getElementById('builder'); if (!box || !R0) return;
  const tk = R0.tk, PRE = {model: R0.w, akcie: [.5, .3, .1, .1, 0, 0], opatrny: [.15, .05, .05, .05, .6, .1], zlato: [.2, .1, .05, .05, .1, .5]};
  box.innerHTML = tk.map((t, j) => `<div class="ctl"><label for="w${j}"><i style="display:inline-block;width:10px;height:10px;border-radius:3px;background:${ACOL[t]};margin-right:6px"></i>${NAMES[t]}</label><output id="o${j}"></output><input id="w${j}" type="range" min="0" max="100" step="5" value="${R0.w[j] * 100}" aria-label="Váha: ${NAMES[t]}"></div>`).join('');
  const ins = tk.map((_, j) => document.getElementById('w' + j));
  ins.forEach(i => { rangeFill(i); i.addEventListener('input', () => { rangeFill(i); $$('#preW button').forEach(b => b.setAttribute('aria-pressed', 'false')); upd(); }); });
  $$('#preW button').forEach(b => b.addEventListener('click', () => { PRE[b.dataset.p].forEach((v, j) => { ins[j].value = v * 100; rangeFill(ins[j]); }); $$('#preW button').forEach(x => x.setAttribute('aria-pressed', x === b)); upd(); }));
  let t = 0;
  function upd() {
    const raw = ins.map(i => +i.value), s = raw.reduce((a, b) => a + b, 0) || 1, w = raw.map(x => x / s);
    ins.forEach((_, j) => { $('#o' + j).textContent = CZ(w[j] * 100, 0) + ' %'; });
    clearTimeout(t); t = setTimeout(() => {
      const r = portRisk(w);
      slot($('#vOut'), kc(-r.hist));
      $('#vEs').textContent = kc(-r.es); $('#vNorm').textContent = kc(-r.param); $('#vVol').textContent = pct(r.vol * 100);
      $('#vGap').textContent = `Normální model by ukázal o ${CZ(Math.abs(1 - r.param / r.hist) * 100, 0)} % ${r.param < r.hist ? 'menší' : 'větší'} ztrátu.`;
      $('#meter').innerHTML = r.share.map((x, j) => `<i style="width:${Math.max(0, x) * 100}%;background:${ACOL[tk[j]]}" title="${NAMES[tk[j]]}: ${CZ(x * 100, 1)} %"></i>`).join('');
      const top = r.share.indexOf(Math.max(...r.share));
      $('#meterL').textContent = `Nejvíc rizika nese ${NAMES[tk[top]]}: ${CZ(r.share[top] * 100, 0)} % rizika při ${CZ(w[top] * 100, 0)} % peněz.`;
    }, RM ? 0 : 90);
  }
  upd();
})();

/* hodnota portfolia a propad */
(function valueChart() {
  const el = document.getElementById('valChart'); if (!el || !R0) return;
  const V = R0.val, yrs = []; V.d.forEach((d, i) => { if (i && d.slice(0, 4) !== V.d[i - 1].slice(0, 4)) yrs.push(i); });
  lineChart(el, {label: 'Hodnota portfolia 2020–2026', labels: V.d, series: [{v: V.v.map(x => x / 1e6), c: '#2f5bff', name: 'Hodnota', area: 1}], lo: .9,
    yfmt: t => CZ(t, 1) + ' mil.', xticks: yrs, xlab: i => V.d[i].slice(0, 4), tipHead: i => czDate(V.d[i]), tipFmt: v => CZ(v, 3) + ' mil. Kč'});
  lineChart(document.getElementById('ddChart'), {label: 'Propad od maxima', labels: V.d, series: [{v: V.dd, c: '#ff5a4e', name: 'Propad', area: 1}],
    yfmt: t => CZ(t, 0) + ' %', xticks: yrs, xlab: i => V.d[i].slice(0, 4), tipHead: i => czDate(V.d[i]), tipFmt: v => pct(v)});
})();

/* originkit Star Burst Graph → korelační hvězda: čím tlustší čára, tím víc se aktiva hýbou spolu */
(function burstGraph() {
  const c = document.getElementById('burst'); if (!c || !R0) return;
  let hov = -1;
  const g = loop(c, (ctx, w, h, t) => {
    ctx.clearRect(0, 0, w, h);
    const n = R0.tk.length, R = Math.min(w, h) * .36, cx = w / 2, cy = h / 2, rot = RM ? 0 : t * .00008;
    const pos = R0.tk.map((_, i) => [cx + Math.cos(i / n * 6.283 + rot - 1.57) * R, cy + Math.sin(i / n * 6.283 + rot - 1.57) * R]);
    for (let a = 0; a < n; a++) for (let b = a + 1; b < n; b++) {
      const v = R0.corr[a][b], on = hov < 0 || hov === a || hov === b;
      ctx.strokeStyle = v >= 0 ? `rgba(47,91,255,${on ? .2 + v * .8 : .06})` : `rgba(255,90,78,${on ? .3 - v * 2 : .06})`;
      ctx.lineWidth = 1 + Math.abs(v) * 12; ctx.beginPath(); ctx.moveTo(...pos[a]);
      ctx.quadraticCurveTo(cx + (pos[a][0] + pos[b][0] - 2 * cx) * .15, cy + (pos[a][1] + pos[b][1] - 2 * cy) * .15, ...pos[b]); ctx.stroke();
    }
    R0.tk.forEach((tk, i) => {
      const [x, y] = pos[i], pul = RM ? 0 : (t / 1000 + i * .3) % 1;
      ctx.strokeStyle = ACOL[tk]; ctx.globalAlpha = 1 - pul; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, y, 14 + pul * 18, 0, 7); ctx.stroke(); ctx.globalAlpha = 1;
      ctx.fillStyle = ACOL[tk]; ctx.beginPath(); ctx.arc(x, y, i === hov ? 18 : 14, 0, 7); ctx.fill();
      ctx.fillStyle = getComputedStyle(c).color; ctx.font = "700 13px 'General Sans'"; ctx.textAlign = 'center';
      ctx.fillText(NAMES[tk], x, y + (y < cy ? -26 : 34));
    });
    g && (g.pos = pos);
  });
  c.addEventListener('pointermove', e => {
    const r = c.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top, pos = g.pos || [];
    hov = pos.findIndex(([a, b]) => Math.hypot(a - x, b - y) < 26);
    if (hov >= 0) { const tk = R0.tk[hov]; showTip(`<b>${NAMES[tk]}</b><br>` + R0.tk.map((o, j) => j === hov ? '' : `${NAMES[o]}: ${CZ(R0.corr[hov][j], 2)}`).filter(Boolean).join('<br>'), e); } else hideTip();
    if (RM) g.redraw();
  });
  c.addEventListener('pointerleave', () => { hov = -1; hideTip(); });
})();

/* ================= 2 · backtest a krize ================= */

/* scrollytelling: backtest se zvýrazňuje podle kapitoly */
(function story() {
  const c = document.getElementById('btc'); if (!c || !R0) return;
  const B = R0.bt, n = B.d.length, exc = []; B.r.forEach((r, i) => { if (r < -B.vh[i]) exc.push(i); });
  const idx = s => B.d.findIndex(d => d >= s);
  const CH = [{a: 0, b: n - 1, t: 'celé období'}, {a: idx('2022-01-03'), b: idx('2022-10-12'), t: 'inflace 2022'}, {a: idx('2025-04-02'), b: idx('2025-04-30'), t: 'celní šok 2025'}, {a: 0, b: n - 1, t: `${exc.length} překročení`, dots: 1}];
  let cur = 0, shown = 0, hov = -1;
  const lis = $$('.chapters li');
  const set = i => { cur = i; lis.forEach((l, k) => l.classList.toggle('active', k === i)); $('#chapL').textContent = `kapitola ${i + 1} ze ${lis.length}`; $('#chapT').textContent = CH[i].t; };
  const sio = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) set(lis.indexOf(e.target)); }), {rootMargin: '-45% 0px -45% 0px'});
  lis.forEach(l => sio.observe(l)); set(0);
  const g = loop(c, (ctx, w, h, t) => {
    shown += ((cur === 3 ? exc.length : 0) - shown) * (RM ? 1 : .08);
    ctx.clearRect(0, 0, w, h);
    const L = 44, Bm = 22, lo = -6, hi = 5, X = i => L + (w - L - 8) * i / (n - 1), Y = v => 8 + (h - 8 - Bm) * (1 - (v - lo) / (hi - lo));
    const ch = CH[cur];
    if (cur === 1 || cur === 2) { ctx.fillStyle = 'rgba(255,210,63,.16)'; ctx.fillRect(X(ch.a), 8, Math.max(6, X(ch.b) - X(ch.a)), h - 8 - Bm); }
    ctx.fillStyle = '#9aa3bf'; ctx.font = '11px JetBrains Mono'; ctx.textAlign = 'right';
    for (const v of [-5, 0, 5]) { ctx.strokeStyle = v ? 'rgba(255,255,255,.08)' : 'rgba(255,255,255,.25)'; ctx.beginPath(); ctx.moveTo(L, Y(v)); ctx.lineTo(w - 8, Y(v)); ctx.stroke(); ctx.fillText(v + ' %', L - 6, Y(v) + 4); }
    ctx.textAlign = 'center'; B.d.forEach((d, i) => { if (i && d.slice(0, 4) !== B.d[i - 1].slice(0, 4)) ctx.fillText(d.slice(0, 4), X(i), h - 6); });
    for (let i = 0; i < n; i++) { const inR = i >= ch.a && i <= ch.b; ctx.fillStyle = inR ? 'rgba(170,180,210,.75)' : 'rgba(170,180,210,.2)'; const y0 = Y(0), y1 = Y(B.r[i]); ctx.fillRect(X(i), Math.min(y0, y1), 1.2, Math.abs(y1 - y0)); }
    const ln = (arr, col, dash) => { ctx.strokeStyle = col; ctx.lineWidth = 2; ctx.setLineDash(dash ? [5, 4] : []); ctx.beginPath(); arr.forEach((v, i) => { const x = X(i), y = Y(-v); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }); ctx.stroke(); ctx.setLineDash([]); };
    ln(B.vh, '#ffd23f'); ln(B.vn, '#7aa2ff', 1);
    const k = cur === 3 ? Math.round(shown) : exc.filter(i => i >= ch.a && i <= ch.b).length;
    (cur === 3 ? exc.slice(0, k) : exc.filter(i => i >= ch.a && i <= ch.b)).forEach(i => { ctx.fillStyle = '#ff5a4e'; ctx.beginPath(); ctx.arc(X(i), Y(B.r[i]), i === hov ? 7 : 4.5, 0, 7); ctx.fill(); });
    $('#chapN').textContent = k + '×';
    g && (g.X = X);
  });
  c.addEventListener('pointermove', e => { const r = c.getBoundingClientRect(), x = e.clientX - r.left; if (!g.X) return; let i = clamp(Math.round((x - 44) / (r.width - 52) * (n - 1)), 0, n - 1); hov = exc.find(j => Math.abs(j - i) < 4) ?? -1; if (hov >= 0) i = hov;
    showTip(`<b>${czDate(B.d[i])}</b><br>výnos ${pct(B.r[i], 2)}<br><i style="background:#ffd23f"></i>VaR historický ${pct(-B.vh[i], 2)}<br><i style="background:#7aa2ff"></i>VaR normální ${pct(-B.vn[i], 2)}${hov >= 0 ? '<br><b style="color:#ff7a70">překročení</b>' : ''}`, e); });
  c.addEventListener('pointerleave', () => { hov = -1; hideTip(); });
})();

/* fin-agent: živý feed překročení VaR (běží jen když je vidět) */
(function feed() {
  const ul = document.getElementById('feed'); if (!ul || !R0) return;
  const B = R0.bt, ev = []; B.r.forEach((r, i) => { if (r < -B.vh[i]) ev.push({d: B.d[i], r, v: B.vh[i], norm: r < -B.vn[i]}); });
  let k = 0, vis = false, tm = 0;
  const push = () => {
    const e = ev[k++ % ev.length], li = document.createElement('li');
    li.innerHTML = `<span>${czDate(e.d)}</span><span class="pill loss">ZTRÁTA</span><span>${pct(e.r, 2)} vs. VaR ${pct(-e.v, 2)}${e.norm ? ' · i normální' : ''}</span><b class="gL">${kc(e.r * 1e4)}</b>`;
    ul.prepend(li); while (ul.children.length > 8) ul.lastChild.remove();
  };
  for (let i = 0; i < 5; i++) push();
  const tick = () => { if (vis && !RM) push(); tm = setTimeout(tick, 2200); };
  new IntersectionObserver(([e]) => { vis = e.isIntersecting; }).observe(ul);
  tick();
})();

/* hračka: namíchej vlastní krizi */
(function stress() {
  const box = document.getElementById('mixer'); if (!box || !R0) return;
  const keys = [...R0.tk, 'USDCZK'], lab = {...NAMES, USDCZK: 'Kurz USD/CZK'};
  box.innerHTML = keys.map(k => `<div class="ctl"><label for="s${k}">${lab[k]}</label><output id="so${k}"></output><input id="s${k}" type="range" min="-50" max="30" step="1" value="0" aria-label="Změna: ${lab[k]} v procentech"></div>`).join('');
  const ins = keys.map(k => document.getElementById('s' + k));
  const PRE = {...Object.fromEntries(Object.entries(R0.hyp)), 'Inflace 2022': null};
  const NAME = {'Equity crash (-30%), CZK weakens 5%': 'Krach akcií', 'Koruna strengthens 10% vs USD': 'Silná koruna', 'Rates +200 bp': 'Sazby +2 p. b.', 'Stagflation': 'Stagflace'};
  $('#preS').innerHTML = Object.keys(R0.hyp).map(k => `<button type="button" data-k="${esc(k)}" aria-pressed="false">${NAME[k] || k}</button>`).join('') + '<button type="button" data-k="" aria-pressed="false">Vynulovat</button>';
  $$('#preS button').forEach(b => b.addEventListener('click', () => { const s = R0.hyp[b.dataset.k] || {}; keys.forEach((k, j) => { ins[j].value = Math.round((s[k] || 0) * 100); rangeFill(ins[j]); }); $$('#preS button').forEach(x => x.setAttribute('aria-pressed', x === b && b.dataset.k ? 'true' : 'false')); upd(); }));
  ins.forEach(i => i.addEventListener('input', () => { $$('#preS button').forEach(x => x.setAttribute('aria-pressed', 'false')); upd(); }));
  let last = 0;
  function upd() {
    const s = Object.fromEntries(keys.map((k, j) => [k, +ins[j].value / 100]));
    keys.forEach((k, j) => { $('#so' + k).textContent = (ins[j].value > 0 ? '+' : '') + pct(+ins[j].value, 0); });
    const p = shockPnl(s, R0.w), big = $('#sOut');
    slot(big, (p > 0 ? '+' : '') + kc(p)); big.className = 'big ' + (p < 0 ? 'gL' : 'gR');
    if (p < -100000 && last >= -100000 && !RM) { big.classList.remove('shake'); void big.offsetWidth; big.classList.add('shake'); }
    last = p;
    const days = R0.res.var_es.hist_99_1d.VaR;
    $('#sPct').textContent = pct(p / 1e4); $('#sDays').textContent = p < 0 ? CZ(-p / days, 1) + '×' : '0×';
    const worst = Math.min(...R0.res.stress_tests.map(x => x.pnl_czk));
    $('#sWorst').textContent = p < worst ? 'horší než všechny' : 'v rozsahu';
  }
  upd();
})();

/* ================= 3 · investiční byt ================= */
(function flat() {
  const box = document.getElementById('flatToy'); if (!box || typeof D === 'undefined') return;
  const base = D.byt.cfg, el = id => document.getElementById(id);
  // jemné kroky, aby výchozí hodnoty z byt.yaml seděly přesně
  const C = [['price', 'Kupní cena', 4e6, 12e6, 1000, v => mil(v) + ' Kč'], ['rent', 'Nájem měsíčně', 12000, 40000, 5, v => kc(v)], ['rate', 'Úrok hypotéky', 2, 9, .01, v => pct(v, 2)],
    ['ltv', 'Hypotéka (LTV)', 0, 80, 5, v => pct(v, 0)], ['pg', 'Růst ceny bytu ročně', 0, 7, .5, v => pct(v, 1)]];
  const init = {price: base.price, rent: base.rent_month, rate: base.mortgage.rate * 100, ltv: base.mortgage.ltv * 100, pg: base.price_growth * 100};
  box.innerHTML = C.map(([k, l, a, b, s]) => `<div class="ctl"><label for="f${k}">${l}</label><output id="fo${k}"></output><input id="f${k}" type="range" min="${a}" max="${b}" step="${s}" value="${init[k]}"></div>`).join('');
  const stress = {nic: {}, sazba: {rate_add: .02}, najem: {rent_mult: .9}, prazdno: {empty_months_y1: 3}, cena: {exit_price_mult: .85}};
  let st = 'nic';
  $$('#flatSeg button').forEach(b => b.addEventListener('click', () => { st = b.dataset.s; $$('#flatSeg button').forEach(x => x.setAttribute('aria-pressed', x === b)); upd(); }));
  $$('#flatToy input').forEach(i => { rangeFill(i); i.addEventListener('input', () => { rangeFill(i); upd(); }); });
  const yrs = ['start', ...Array.from({length: base.horizon_years}, (_, i) => i + 1 + '. rok')];
  const eqO = {label: 'Vlastní kapitál: byt vs. ETF', labels: yrs, lo: 0, series: [{v: [0], c: '#000', name: ''}],
    yfmt: x => CZ(x, 0) + ' mil.', xticks: [0, 2, 4, 6, 8, 10], xlab: i => i ? i + '. r.' : 'start', tipHead: i => yrs[i], tipFmt: x => CZ(x, 2) + ' mil. Kč'};
  const drawEq = lineChart(el('eqChart'), eqO);
  let t = 0;
  function upd() {
    const v = Object.fromEntries(C.map(([k]) => [k, +el('f' + k).value]));
    C.forEach(([k, , , , , f]) => { el('fo' + k).textContent = f(v[k]); });
    clearTimeout(t); t = setTimeout(() => {
      const cfg = {...base, price: v.price, rent_month: v.rent, price_growth: v.pg / 100, mortgage: {...base.mortgage, rate: v.rate / 100, ltv: v.ltv / 100}};
      const r = simulate(cfg, stress[st]), e7 = etfMirror(r, .07, base.etf.tax_drag, base.tax_rate), eh = etfMirror(r, D.byt.sp500, base.etf.tax_drag, base.tax_rate);
      const m = r.cf[0] / 12, big = el('fOut'); flatCF = m;
      slot(big, (m > 0 ? '+' : '') + kc(m)); big.className = 'big ' + (m < 0 ? 'gL' : 'gR');
      el('fIrr').textContent = isNaN(r.irr) ? '—' : pct(r.irr * 100, 2); el('fIrr').className = r.irr < base.discount_rate ? 'gH' : 'gR';
      el('fDscr').textContent = isFinite(r.dscr) ? CZ(r.dscr, 2) : 'bez úvěru'; el('fDscr').className = r.dscr < 1 ? 'gL' : 'gR';
      el('fGross').textContent = pct(r.gross * 100, 2);
      el('fOwn').textContent = mil(r.own) + ' Kč';
      el('fWin').textContent = r.final >= e7.final ? `Byt vychází lépe než ETF se 7 % (${mil(r.final)} vs. ${mil(e7.final)} Kč).` : `ETF se 7 % ročně by dalo víc: ${mil(e7.final)} Kč místo ${mil(r.final)} Kč z bytu.`;
      const lev = simulate(cfg, stress[st], false);
      el('fLev').textContent = v.ltv === 0 ? 'Bez hypotéky, páka se nepočítá.' : (r.irr > lev.irr ? `Páka pomáhá: +${CZ((r.irr - lev.irr) * 100, 2)} p. b.` : `Páka škodí: ${CZ((r.irr - lev.irr) * 100, 2)} p. b. (úrok je vyšší než výnos bytu)`);
      eqO.series = [{v: [r.own, ...r.equity].map(x => x / 1e6), c: '#ff5a4e', name: 'Byt (hodnota − dluh)', w: 3}, {v: [r.own, ...e7.path].map(x => x / 1e6), c: '#00b86b', name: 'ETF 7 % ročně'}, {v: [r.own, ...eh.path].map(x => x / 1e6), c: '#2f5bff', name: `ETF ${pct(D.byt.sp500 * 100)} (2020–2026)`, dash: 1}];
      drawEq();
    }, RM ? 0 : 80);
  }
  upd();
})();

/* originkit Coinburst → déšť mincí v kalkulačce: záporné cash flow mince odnáší (korálové, nahoru), kladné přináší (zelené, dolů) */
let flatCF = -14503;
(function coinRain() {
  const c = document.getElementById('rain'); if (!c || !c.getContext) return;
  const P = [];
  loop(c, (ctx, w, h) => {
    const rate = clamp(Math.abs(flatCF) / 4000, .2, 6), up = flatCF < 0;
    if (!RM && Math.random() < rate / 6) P.push({x: Math.random() * w, y: up ? h + 10 : -10, v: (1.2 + Math.random() * 1.6) * (up ? -1 : 1), r: 5 + Math.random() * 5, a: Math.random() * 6.3, s: .05 + Math.random() * .08, up});
    ctx.clearRect(0, 0, w, h);
    for (let i = P.length - 1; i >= 0; i--) {
      const p = P[i]; p.y += p.v; p.a += p.s;
      if (p.y < -20 || p.y > h + 20) { P.splice(i, 1); continue; }
      ctx.globalAlpha = .22; ctx.fillStyle = p.up ? '#ff5a4e' : '#00b86b';
      ctx.beginPath(); ctx.ellipse(p.x, p.y, p.r * Math.abs(Math.cos(p.a)) + .6, p.r, 0, 0, 7); ctx.fill();
    }
    ctx.globalAlpha = 1;
  });
})();

/* heatmapa citlivosti IRR (z modelu) */
(function heat() {
  const el = document.getElementById('heat'); if (!el || typeof D === 'undefined') return;
  const S = D.byt.res.sensitivity_irr, rows = Object.keys(S), cols = Object.keys(S[rows[0]]), disc = D.byt.cfg.discount_rate;
  const lab = s => s.replace('price', 'cena').replace('rent', 'nájem').replace('-', '−').replace('%', ' %').replace('+0 %', '±0');
  const col = x => { const d = clamp((x - disc) / .025, -1, 1); return d >= 0 ? `color-mix(in oklab,#00b86b ${Math.round(d * 90)}%,#e9e4d6)` : `color-mix(in oklab,#ff5a4e ${Math.round(-d * 90)}%,#e9e4d6)`; };
  el.style.gridTemplateColumns = `7.5em repeat(${cols.length},1fr)`;
  el.innerHTML = '<div class="h"></div>' + cols.map(c => `<div class="h">${lab(c)}</div>`).join('') + rows.map(r => `<div class="h" style="justify-items:start">${lab(r)}</div>` + cols.map(c => `<div data-v="${S[r][c]}" data-l="${lab(r)}, ${lab(c)}" style="background:${col(S[r][c])};color:#0d1530;${r.includes('+0') && c.includes('+0') ? 'outline:3px solid #0d1530;outline-offset:-3px' : ''}">${CZ(S[r][c] * 100, 1)}</div>`).join('')).join('');
  el.querySelectorAll('[data-v]').forEach(d => { d.onpointermove = e => showTip(`<b>${d.dataset.l}</b><br>IRR ${pct(d.dataset.v * 100, 2)}<br>${d.dataset.v >= disc ? 'nad' : 'pod'} požadovaným výnosem 6 %`, e); d.onpointerleave = hideTip; });
})();

/* ================= 4 · o projektu ================= */
$$('.flipc').forEach(b => b.addEventListener('click', () => { b.classList.toggle('on'); b.setAttribute('aria-pressed', b.classList.contains('on')); }));
if (has('#agent') && typeof D !== 'undefined') agentRun($('#agent'), {
  meta: 'Python 3 · numpy · scipy', path: '~/portfolio-risk-engine',
  activity: [['dnes', 'backtest VaR 99 %'], ['dnes', 'byt v Brně'], ['včera', 'stress testy']],
  newsTitle: 'Výsledky', news: [`VaR 99 %: ${kc(R0.res.var_es.hist_99_1d.VaR)}`, `byt: ${kc(D.byt.res.monthly_cash_flow_y1)} / měs.`],
  prompt: 'python portfolio_risk.py && python nemovitosti/kalkulacka.py',
  steps: [{t: 'Načítám ceny 6 aktiv a kurz USD/CZK', bar: [CZ(R0.res.observations) + ' dní', R0.res.period.map(czDate).join(' – ')]},
    {t: `VaR 99 % historický: <u>${kc(R0.res.var_es.hist_99_1d.VaR)}</u>`, sub: `normální model jen ${kc(R0.res.var_es.param_99_1d.VaR)}`},
    {t: `Backtest: ${R0.res.backtest_99.var_hist.exceptions} překročení z ${CZ(R0.res.backtest_99.var_hist.days)} dní`, sub: `Kupiec p = ${CZ(R0.res.backtest_99.var_hist.kupiec_p, 3)}`},
    {t: `Byt: IRR ${pct(D.byt.res.irr_levered * 100, 2)} s hypotékou, ${pct(D.byt.res.irr_unlevered * 100, 2)} bez`, sub: 'záporná finanční páka'},
    {t: 'Testy: 15 passed', sub: 'grafy a results.json v outputs/'}]
});
wakeRobots();
setTimeout(() => { const b = document.querySelector('#agent svg.robot'); b && b.wave && b.wave(); }, 1500);
