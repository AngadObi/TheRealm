/* The Realm, campaigns edition: the hall.
   Laptop: banners hang from a pole across the top. Phone: flags fly from a pole on the left.
   Both are the same small cloth simulation, turned on its side. No library. */
'use strict';
const Hall = (() => {
const INK = '#1A1511', BONE = '#F8F1DF';
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const rnd = (seed) => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
function el(tag, cls, html) { const e = document.createElement(tag); if (cls) e.className = cls; if (html) e.innerHTML = html; return e; }
/* camps: one entry per campaign on the wall. b.q is the campaign id; everything else is cloth. */
let camps = [], order = null, held = null;

/* emblems: the app's own line icons, cut from cloth and stitched on. */
const iconPath = (n) => { const h = ICONS[n] || ICONS.flag, p = new Path2D(); for (const m of h.matchAll(/<path d="([^"]+)"/g)) p.addPath(new Path2D(m[1])); for (const m of h.matchAll(/<circle cx="([\d.]+)" cy="([\d.]+)" r="([\d.]+)"/g)) { const c = new Path2D(); c.arc(+m[1], +m[2], +m[3], 0, 7); p.addPath(c); } for (const m of h.matchAll(/<rect x="([\d.]+)" y="([\d.]+)" width="([\d.]+)" height="([\d.]+)"/g)) { const c = new Path2D(); c.rect(+m[1], +m[2], +m[3], +m[4]); p.addPath(c); } return p; };
function emblem(g, n, x, y, k, fg) { const p = iconPath(n), s = 4.700 * k; g.save(); g.translate(x - 12 * s, y - 12 * s); g.scale(s, s); if (fg !== INK) { g.strokeStyle = INK; g.lineWidth = 3.300; g.stroke(p); g.fillStyle = 'rgba(248,241,223,.16)'; } g.strokeStyle = fg; g.lineWidth = 2; g.stroke(p); g.restore(); }

/* ---------- layout ---------- */
const world = $('#world'), scroller = $('#scroll');
const COLS = 10, ROWS = 20, TOP = 66;
let content = 0, W, GAP, L, ROLL, ox, oy, worldW, worldH, H, dpr, phone, showArt = true;
let gl, prog, loc, glc, fx, fxc, onOpen = () => {}, onNew = () => {}, onRoll = () => {}, onStir = () => {}, onOrder = () => {};

/* read the campaigns again. Keeps the cloth of the ones already up. */
function sync(relayout) {
  if (held) return;                                  /* a banner is in his hand: wait until it hangs again */
  const list = flying(); order = list.map((q) => q.id);   /* they hang in the order he gave them */
  const old = new Map(camps.map((b) => [b.q, b])), want = order.filter((id) => list.some((q) => q.id === id));
  const falling = camps.filter((b) => b.falling), next = want.map((id) => { const q = questOf(id), b = old.get(id) || { q: id }, dye = DYES[dyeOf(q)], awake = !asleep(q), sig = [q.title, q.icon, dye[0], nextOf(q).text, awake].join('|');
    b.name = q.title; b.c = dye[0]; b.fg = dye[1]; b.icon = q.icon || 'flag'; b.next = nextOf(q).text; if (b.awake === undefined) b.d = awake ? 1 : 0; b.awake = awake; b.dirty = b.sig !== sig; b.sig = sig; return b; });
  const moved = next.length !== camps.length - falling.length || next.some((b, i) => camps[i] !== b); camps = next.concat(falling.filter((b) => !next.includes(b)));
  if (moved || relayout || !W) layout(); else camps.forEach((b) => { if (b.dirty) { paint(b); label(b); } });
  if (calm.matches) { camps.forEach((b) => { const d = b.awake ? 1 : 0; if (b.d !== d) { b.d = d; cloth(b); size(b); } }); rest(); }
}
function layout() {
  const vw = scroller.clientWidth, live = camps.filter((b) => !b.falling); H = scroller.clientHeight; phone = innerWidth <= 860;
  if (phone) {
    const n = live.length + 1, room = innerHeight - 256; W = Math.max(88, Math.min(118, room / Math.max(5, Math.min(6, n)) - 15)); GAP = W + 15; L = vw - 62; ROLL = Math.min(196, L * .58); ox = 34; oy = 22;
    worldW = vw; content = oy + GAP * n + 14; worldH = Math.max(innerHeight - 150, H, content);
  } else {
    W = 184; GAP = W + 24; ROLL = 142; L = Math.max(300, Math.min(600, H - TOP - 288)); const need = GAP * (live.length + 1) + 32;
    worldW = Math.max(vw, need); worldH = H; ox = (worldW - need) / 2 + 28;
  }
  dpr = Math.min(2, devicePixelRatio || 1, 4000 / Math.max(worldW, worldH), Math.sqrt(9e6 / (worldW * worldH)));
  world.style.width = phone ? '100%' : worldW + 'px'; world.style.height = (phone ? Math.max(H, content) : worldH) + 'px'; world.replaceChildren();
  world.append(el('div', '', wall(live.length)).firstElementChild);
  if (!glc) { glc = el('canvas'); fxc = el('canvas'); glc.addEventListener('webglcontextlost', (e) => { e.preventDefault(); glc = gl = null; camps.forEach((b) => { b.tex = b.rollTex = null; }); setTimeout(() => sync(true), 300); }); }
  for (const c of [glc, fxc]) { c.width = worldW * dpr; c.height = worldH * dpr; c.style.width = worldW + 'px'; c.style.height = c.height / dpr + 'px'; }
  const s = el('button', 'slot', '<span><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#F8F1DF" stroke-width="3" stroke-linecap="round" aria-hidden="true"><path d="M12 4v16M4 12h16"/></svg></span><b>Hang a new campaign</b>');
  s.style.cssText = phone ? `left:${ox}px;top:${oy + live.length * GAP}px;width:${L}px;height:${W}px` : `left:${ox + live.length * GAP}px;top:64px;width:${W}px;height:${L - 30}px`; s.onclick = () => onNew(); world.append(s, glc);
  const ringsNow = el('div', '', rings(live)).firstElementChild; world.append(ringsNow);
  world.append(fxc); fx = fxc.getContext('2d'); fx.setTransform(dpr, 0, 0, dpr, 0, 0);
  live.forEach((b, i) => {
    if (b.d === undefined) b.d = b.awake ? 1 : 0; b.v = b.v || 0; b.x = ox + (phone ? 0 : i * GAP); b.y = phone ? oy + i * GAP : TOP; b.slot = b.home = phone ? b.y : b.x; b.ring = ringsNow.children[i];
    const t = el('button', 'hang'); b.btn = t; t.style.cssText = phone ? `left:${b.x}px;top:${b.y}px;height:${W}px;width:${vis(b)}px` : `left:${b.x}px;top:64px;width:${W}px;height:${vis(b)}px`;
    label(b); t.onclick = () => onOpen(b.q); t.onfocus = () => { if (t.matches(':focus-visible')) tug(b, 5); };
    world.append(t); cloth(b);
  });
  initGL(); camps.forEach(paint);
  for (let i = 0; i < 70; i++) step(false);
  draw();
}
const label = (b) => b.btn.setAttribute('aria-label', b.awake ? `Open ${b.name}. Next: ${b.next}` : `Wake ${b.name}`);
const vis = (b) => ROLL + (L - ROLL) * b.d;

/* a wall somebody has lived with: uneven courses, old nail holes, window light, and the
   paler patch where the last banner kept the sun off the stone */
function wall(n) {
  const r = rnd(77), VH = worldH; let d = '', chip = '', y = -20;
  while (y < VH) { const h = 84 + r() * 16; let x = -r() * 160;
    while (x < worldW) { const w = 150 + r() * 110;
      if (r() < .5) d += `M${(x + 8).toFixed()} ${(y + r() * 3).toFixed()}h${(w - 20 - r() * 60).toFixed()}`;
      if (r() < .42) d += `M${x.toFixed()} ${(y + 8).toFixed()}v${(h - 18 - r() * 26).toFixed()}`;
      if (r() < .13) chip += `M${(x + w * .4).toFixed()} ${(y + h * .5).toFixed()}l9 -5 11 3 5 8 -10 6 -13 -3z`;
      x += w; } y += h; }
  let patch, holes = '';
  if (phone) { const x = ox - 4, t = oy + n * GAP, e = ox + L; patch = `M${x} ${t}H${e}L${e - 26} ${t + W / 2} ${e} ${t + W}H${x}Z`; for (let i = 0; i < 7; i++) holes += `<circle cx="${(4 + r() * 8).toFixed()}" cy="${(r() * VH).toFixed()}" r="2"/>`; }
  else { const px = ox + n * GAP, t = TOP - 2, b = TOP + L; patch = `M${px} ${t}H${px + W}V${b}L${px + W / 2} ${b - 44} ${px} ${b}Z`; for (let i = 0; i < 9; i++) holes += `<circle cx="${(r() * worldW).toFixed()}" cy="${(16 + r() * 22).toFixed()}" r="2.200"/>`; }
  const lx = phone ? worldW * .35 : ox + GAP * 2.1, a = phone ? 120 : 190, bb = phone ? 60 : 96, gap2 = phone ? 150 : 230, LH = Math.max(H, 700);
  const pole = phone ? `<path d="M27 -4V${VH + 4}H34V-4Z" fill="${INK}" fill-opacity=".13"/><path d="M13 -5V${VH + 5}H29V-5Z" fill="#8A6237" stroke="${INK}" stroke-width="3.500"/><path d="${Array.from({ length: Math.ceil(VH / 170) }, (_, i) => `M${i % 2 ? 24 : 18} ${i * 170 + 16}v${90 + (i * 37) % 50}`).join('')}" stroke="${INK}" stroke-width="1.600" stroke-linecap="round"/>`
    : `<path d="M-4 54H${worldW + 4}V68H-4Z" fill="${INK}" fill-opacity=".13"/><path d="M-5 42H${worldW + 5}V58H-5Z" fill="#8A6237" stroke="${INK}" stroke-width="3.500"/><path d="${Array.from({ length: Math.ceil(worldW / 220) }, (_, i) => `M${i * 220 + 20} ${i % 2 ? 52 : 47}h${120 + (i * 37) % 60}`).join('')}" stroke="${INK}" stroke-width="1.600" stroke-linecap="round"/>`;
  return `<svg width="${worldW}" height="${VH}" viewBox="0 0 ${worldW} ${VH}" aria-hidden="true"><rect width="${worldW}" height="${VH}" fill="#D9DFDB"/>
<path d="M${lx} 0h${a}l${LH * .42} ${LH}h${-a}ZM${lx + gap2} 0h${bb}l${LH * .42} ${LH}h${-bb}Z" fill="#E6EBE4"/>
<path d="${chip}" fill="#C6CEC9"/><path d="${d}" fill="none" stroke="${INK}" stroke-opacity=".15" stroke-width="2" stroke-linecap="round"/>
<path d="${patch}" fill="#EDF0EA"/><path d="${patch}" fill="none" stroke="${INK}" stroke-opacity=".28" stroke-width="2" stroke-dasharray="3 9" stroke-linecap="round"/>
<g fill="${INK}" fill-opacity=".5">${holes}</g>${pole}</svg>`;
}
function rings(live) {
  let s = ''; live.forEach((b, i) => { s += '<g>'; for (const f of [.15, .85]) {
    if (phone) { const y = oy + i * GAP + W * f - 6; s += `<path d="M7 ${y}h32v12h-32z" fill="#C9974F" stroke="${INK}" stroke-width="3"/><path d="M12 ${y + 4}h18" stroke="${INK}" stroke-width="1.400" stroke-linecap="round"/>`; }
    else { const x = ox + i * GAP + W * f - 7; s += `<path d="M${x} 34h14v36h-14z" fill="#C9974F" stroke="${INK}" stroke-width="3"/><path d="M${x + 4} 40v22" stroke="${INK}" stroke-width="1.400" stroke-linecap="round"/>`; } } s += '</g>'; });
  const w = phone ? 60 : worldW, h = phone ? worldH : 80; return `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" aria-hidden="true">${s}</svg>`;
}

/* ---------- banner artwork, painted once per change and then worn by the cloth ---------- */
const wrapText = (g, text, max, most) => { const out = ['']; text.split(/\s+/).forEach((w) => { while (g.measureText(w).width > max && w.length > 4) { let k = w.length; while (g.measureText(w.slice(0, k) + '-').width > max && k > 3) k--; if (out[out.length - 1]) out.push(''); out[out.length - 1] = w.slice(0, k) + '-'; out.push(''); w = w.slice(k); } const l = out[out.length - 1], t = l ? l + ' ' + w : w; if (!l || g.measureText(t).width <= max) out[out.length - 1] = t; else out.push(w); }); if (most && out.length > most) { out.length = most; let l = out[most - 1]; while (l && g.measureText(l + '\u2026').width > max) l = l.slice(0, -1); out[most - 1] = l.trimEnd() + '\u2026'; } return out; };
const TITLE = (n) => `700 ${n}px "Grenze Gotisch", Grenze, serif`;
function web(g, x, y, k) { g.save(); g.strokeStyle = '#FFFFFF'; g.globalAlpha = .8; g.lineWidth = 1.300; g.beginPath(); const R = [11, 20, 29], A = [0, .4, .8, 1.200, 1.570]; const at = (a, z) => [x - Math.cos(a) * z * k, y + Math.sin(a) * z * k]; A.forEach((a) => { g.moveTo(...at(a, 0)); g.lineTo(...at(a, 34)); }); R.forEach((z) => { for (let i = 0; i < 4; i++) { const m = (A[i] + A[i + 1]) / 2; g.moveTo(...at(A[i], z)); g.quadraticCurveTo(...at(m, z * .8), ...at(A[i + 1], z)); } }); g.stroke(); g.restore(); }
/* the flag: painted lying down, L long and W high */
function paintFlag(b) {
  const q = 2, c = b.cv || (b.cv = document.createElement('canvas')); c.width = L * q; c.height = W * q; const g = c.getContext('2d'); g.scale(q, q); g.lineJoin = g.lineCap = 'round';
  const out = new Path2D(`M0 2.500L${L * .5} 3.500 ${L - 4} 2.500 ${L - 30} ${W / 2} ${L - 4} ${W - 2.500} ${L * .5} ${W - 3.500} 0 ${W - 2.500}Z`);
  g.fillStyle = b.c; g.fill(out); g.save(); g.clip(out); g.fillStyle = 'rgba(26,21,17,.10)'; g.fillRect(0, W - 17, L, 17); g.restore(); g.strokeStyle = INK; g.lineWidth = 4.500; g.stroke(out);
  const x0 = 24, sleep = !b.awake, max = (sleep && b.d < .5 ? ROLL - 32 : L - 72); g.fillStyle = b.fg; g.textAlign = 'left'; let fs = Math.min(46, W * .43), t;
  const one = () => { g.font = TITLE(fs); return g.measureText(b.name).width <= max; }; while (!one() && fs > 27) fs--;
  if (one()) { const two = W > 96 && !sleep; t = wrapText(g, b.name, max, 1); g.textBaseline = 'alphabetic'; const y = sleep ? W / 2 + fs * .3 : W * .5; g.fillText(t[0], x0, y); if (!sleep) { let ts = Math.min(19, W * .178); g.font = `600 ${ts}px Grenze, Georgia, serif`; wrapText(g, b.next, L - 78, 1).forEach((l) => g.fillText(l, x0, y + ts * 1.450)); } }
  else { fs = Math.min(31, W * .29); g.font = TITLE(fs); t = wrapText(g, b.name, max, 2); const y = sleep ? W / 2 - fs * .15 : W * .335; t.forEach((l, i) => g.fillText(l, x0, y + i * fs * .92)); if (!sleep) { const ts = Math.min(17.500, W * .165); g.font = `600 ${ts}px Grenze, Georgia, serif`; g.fillText(wrapText(g, b.next, L - 78, 1)[0], x0, y + (t.length - 1) * fs * .92 + ts * 1.450); } }
  if (sleep) web(g, ROLL - 2, 4, .82);
}
function paint(b) {
  b.dirty = false; if (phone) { paintFlag(b); upTex(b); return; }
  const q = 2, c = b.cv || (b.cv = document.createElement('canvas')); c.width = W * q; c.height = L * q;
  const g = c.getContext('2d'); g.scale(q, q); g.lineJoin = g.lineCap = 'round';
  const out = new Path2D(`M3 2H${W - 3}L${W - 4} ${L * .4} ${W - 2.500} ${L - 5} ${W / 2} ${L - 46} 2.500 ${L - 5} 4 ${L * .5}Z`);
  g.fillStyle = b.c; g.fill(out); g.save(); g.clip(out);
  g.strokeStyle = b.fg; g.lineWidth = 5; g.stroke(new Path2D(`M0 ${L - 31}L${W / 2} ${L - 73} ${W} ${L - 31}`));
  g.restore(); g.strokeStyle = INK; g.lineWidth = 4.500; g.stroke(out);
  // name
  g.textAlign = 'center'; g.fillStyle = b.fg; let fs = 52, lines;
  do { g.font = TITLE(fs); lines = wrapText(g, b.name, W - 30); } while ((lines.length > 2 || lines.some((l) => l.endsWith('-') || g.measureText(l).width > W - 26)) && --fs > 25);
  if (lines.length > 3) lines = wrapText(g, b.name, W - 30, 3);
  const lh = fs * .9; let y = 24 + fs * .74; if (lines.length === 1) y += lh * .4;
  lines.forEach((l, i) => g.fillText(l, W / 2, y + i * lh)); const top = 24 + Math.max(2, lines.length) * lh + 6;
  // a darned patch: these have been up a while
  const r = rnd(b.name.length * 991 + 7); if (L > 280) { g.save(); g.translate(r() < .5 ? 21 : W - 21, top + 16 + r() * 8); g.rotate((r() - .5) * .3); g.fillStyle = 'rgba(255,255,255,.18)'; g.fillRect(-11, -11, 22, 22); g.strokeStyle = b.fg; g.globalAlpha = .75; g.lineWidth = 1.800; g.setLineDash([3.500, 3.500]); g.strokeRect(-11, -11, 22, 22); g.restore(); }
  // next step
  const ts = 19; g.font = `600 ${ts}px Grenze, Georgia, serif`; const tl = b.awake || b.d > .5 ? wrapText(g, b.next, W - 36, 3) : [''];
  const base = L - 84 - (tl.length - 1) * ts * 1.180; tl.forEach((l, i) => g.fillText(l, W / 2, base + i * ts * 1.180));
  // emblem takes whatever room is left
  const room = base - ts - top, k = Math.min(1, (room - 14) / 128, Math.max(.44, (L - 268) / 128)); if (k > .3) emblem(g, b.icon, W / 2, top + room / 2, k, b.fg);
  // cobweb, only while it sleeps
  if (!b.awake) web(g, W - 5, 4, 1);
  upTex(b);
}
function upTex(b) { if (!gl) return; b.tex = b.tex || gl.createTexture(); upload(b.tex, b.cv); b.rollTex = b.rollTex || gl.createTexture(); upload(b.rollTex, rollArt(b)); }
function rollArt(b) {
  const c = document.createElement('canvas'); c.width = 480; c.height = 200; const g = c.getContext('2d'); g.scale(2, 2); g.lineJoin = g.lineCap = 'round';
  const p = new Path2D('M12 6H228Q236 6 236 28 236 50 228 50H12Q4 50 4 28 4 6 12 6Z'); g.fillStyle = b.c; g.fill(p); g.fillStyle = 'rgba(26,21,17,.2)'; g.fill(p); g.strokeStyle = INK; g.lineWidth = 4.500; g.stroke(p); g.lineWidth = 2; g.stroke(new Path2D('M16 18H90M110 26H200M40 38H140M160 42H216M14 18C20 22 20 34 14 38'));
  if (!b.awake) { g.strokeStyle = '#B23F30'; g.lineWidth = 4; g.stroke(new Path2D('M55 50C48 62 44 70 46 84M55 50C62 62 64 68 61 80M185 50C178 62 176 70 178 80M185 50C192 62 194 72 191 86')); g.fillStyle = '#B23F30'; g.strokeStyle = INK; g.lineWidth = 3; for (const x of [50, 180]) { g.fillRect(x, 3, 10, 50); g.strokeRect(x, 3, 10, 50); } }
  return c;
}

/* ---------- cloth: a small sheet of points per banner, pinned to the pole ---------- */
const N = COLS * ROWS, id = (c, r) => r * COLS + c;
/* hanging cloth keeps standing folds. A flag has none: a slow ripple travels out from the pole instead. */
const fold = (b, c) => phone ? 0 : Math.sin(c / (COLS - 1) * Math.PI * 4.200 + b.name.length * 1.300) * 7;
const ripple = (b, f) => Math.sin(f * 8.500 - time * 1.700 + b.name.length) * 17 * (.2 + .8 * f);
function cloth(b) {
  b.p = new Float32Array(N * 3); b.o = new Float32Array(N * 3); b.n = new Float32Array(N * 3);
  const h = vis(b) / (ROWS - 1);
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) { const i = id(c, r) * 3; const u = W * c / (COLS - 1), v = h * r; b.p[i] = b.o[i] = b.x + (phone ? v : u); b.p[i + 1] = b.o[i + 1] = b.y + (phone ? u : v); b.p[i + 2] = b.o[i + 2] = fold(b, c); }
}
const LINKS = []; // [a, b, kind] kind 0 across, 1 down, 2 diagonal, 3 stiffener
for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) { if (c < COLS - 1) LINKS.push([id(c, r), id(c + 1, r), 0]); if (r < ROWS - 1) LINKS.push([id(c, r), id(c, r + 1), 1]); if (c < COLS - 1 && r < ROWS - 1) { LINKS.push([id(c, r), id(c + 1, r + 1), 2]); LINKS.push([id(c + 1, r), id(c, r + 1), 2]); } if (r < ROWS - 3) LINKS.push([id(c, r), id(c, r + 3), 3]); }

let time = 0; const mouse = { x: -999, y: -999, vx: 0, vy: 0, t: 0 }; let slide = 0, gust = -400, gustAt = 2.500, stir = 0;
/* slide a banner along the pole: the top goes at once, the cloth swings after it */
const spot = (b) => phone ? b.y : b.x;
function slideTo(b, to, stiff) {
  const d = to - spot(b), ax = phone ? 1 : 0; if (phone) b.y = to; else b.x = to;
  for (let i = 0; i < N; i++) { const m = d * (i < COLS || stiff ? 1 : .72); b.p[i * 3 + ax] += m; b.o[i * 3 + ax] += m; }
  b.btn.style[phone ? 'top' : 'left'] = to + 'px'; if (b.ring) b.ring.setAttribute('transform', phone ? `translate(0 ${to - b.slot})` : `translate(${to - b.slot} 0)`);
}
function step(live) {
  time += 1 / 60; if (held) carry();
  for (const b of camps) { if (b.falling || b.home === undefined || !b.btn) continue; const t = held && held.b === b ? held.to : b.home, d = t - spot(b); if (d) slideTo(b, Math.abs(d) < .4 ? t : spot(b) + d * (held && held.b === b ? .45 : .17)); }
  if (live && time > gustAt) { gust += 13; if (gust > (phone ? worldH : worldW) + 300) { gust = -400; gustAt = time + 9 + Math.random() * 6; } }
  const sp = Math.hypot(mouse.vx, mouse.vy);
  for (const b of camps) {
    if (b.falling) { b.fall = (b.fall || 0) + 1; }
    else if (b.held) { const was = b.d; b.d += (b.want - b.d) * .45; if (Math.abs(was - b.d) > .0005) size(b); }
    else if (b.awake && b.d < 1) { b.v += .0034; b.d += b.v; if (b.d >= 1) { b.d = 1; for (let i = COLS; i < N; i++) { b.o[i * 3 + (phone ? 0 : 1)] -= 5 * b.v * 16; b.o[i * 3 + 2] -= 2.200 * Math.sin(i); } b.v = 0; if (live) puffEnd(b, L - 30, 7); size(b); } }
    else if (!b.awake && b.d > 0) { b.d = Math.max(0, b.d - (b.up || .024)); if (!b.d) { b.up = 0; size(b); if (live) { b.o[(N - 1) * 3 + (phone ? 0 : 1)] += 6; puffEnd(b, ROLL, 4); } } }
    const p = b.p, o = b.o, h = vis(b) / (ROWS - 1), dx = W / (COLS - 1);
    for (let i = b.falling ? 0 : COLS; i < N; i++) {
      const k = i * 3, c = i % COLS, r = (i / COLS) | 0, f = r / (ROWS - 1), x = p[k], y = p[k + 1], z = p[k + 2];
      let ax = 0, ay = 0, az = 0;
      if (live) {
        az += Math.sin(time * 1.100 + x * .012 + y * .010) * .016 * f; ax += Math.sin(time * .7 + b.x + b.y) * .004 * f;
        const g = 1 - Math.abs((phone ? y : x) - gust) / 170; if (g > 0) { ax += g * .13 * f; az += g * .22 * f * Math.sin(y * .03 + time * 5); }
        if (sp > .2) { const d = Math.hypot(x - mouse.x, y - mouse.y); if (d < 110) { const q = (1 - d / 110) ** 2; if (phone) { ay += mouse.vy * q * .055; az += -sp * q * .075; o[k] -= mouse.vx * q * .015; } else { ax += mouse.vx * q * .062; az += -sp * q * .085; o[k + 1] -= mouse.vy * q * .02; } } }
        if (slide) { if (phone) ay += slide * .012 * f; else ax += slide * .012 * f; }
      }
      const vx = (x - o[k]) * (phone ? .97 : .985), vy = (y - o[k + 1]) * (phone ? .965 : .97), vz = (z - o[k + 2]) * .975;
      o[k] = x; o[k + 1] = y; o[k + 2] = z;
      if (b.falling) { p[k] = x + vx + ax; p[k + 1] = y + vy + .5; p[k + 2] = z + vz + az; continue; }
      if (phone) { p[k] = x + vx + .30; p[k + 1] = y + vy + ay + .012 * f + (b.y + dx * c + Math.sin(f * 7 - time * 1.700 + b.name.length + .8) * 6 * f - y) * .030; p[k + 2] = z + vz + az + (ripple(b, f) - z) * .060; }
      else { p[k] = x + vx + ax + (b.x + dx * c - x) * .0011; p[k + 1] = y + vy + .42; p[k + 2] = z + vz + az + (fold(b, c) * (1 - f * .5) - z) * .009; }
    }
    const F = [0, 0, 0, 0]; F[1] = h; F[3] = h * 3;
    for (let it = 0; it < 7; it++) for (let j = 0; j < LINKS.length; j++) {
      const q = LINKS[j], a = q[0] * 3, e = q[1] * 3, t = q[2]; let rest;
      if (t === 0) { const c = q[0] % COLS, s = fold(b, c + 1) - fold(b, c); rest = Math.sqrt(dx * dx + s * s); }
      else if (t === 2) rest = Math.sqrt(dx * dx + h * h) * 1.020; else rest = F[t];
      const X = p[e] - p[a], Y = p[e + 1] - p[a + 1], Z = p[e + 2] - p[a + 2], d = Math.sqrt(X * X + Y * Y + Z * Z) || 1; if (t === 3 && d > rest * .93) continue;
      const m = (d - rest) / d * (t === 3 ? .12 : t === 2 ? .35 : .5), pa = q[0] < COLS && !b.falling, pe = q[1] < COLS && !b.falling; if (pa && pe) continue;
      const wa = pa ? 0 : pe ? 2 : 1, we = pe ? 0 : pa ? 2 : 1;
      p[a] += X * m * wa; p[a + 1] += Y * m * wa; p[a + 2] += Z * m * wa; p[e] -= X * m * we; p[e + 1] -= Y * m * we; p[e + 2] -= Z * m * we;
    }
  }
  mouse.vx *= .82; mouse.vy *= .82; slide *= .86; stir *= .985;
}
const size = (b) => { if (b.btn) b.btn.style[phone ? 'width' : 'height'] = vis(b) + 'px'; };
const puffEnd = (b, at, n) => phone ? puff(b.x + at, b.y + W / 2, n) : puff(b.x + W / 2, TOP + at, n);
function tug(b, f) { if (calm.matches) return; for (let i = COLS; i < N; i++) { b.o[i * 3 + (phone ? 1 : 0)] -= f * (i / N) * (phone ? .5 : 1); b.o[i * 3 + 2] += f * .8 * (i / N); } }

/* ---------- drawing: the light falls in flat steps with ink hatching, like Sir Reg's own art ---------- */
const VS = `#version 300 es
in vec3 p;in vec3 n;in vec2 u;uniform vec2 s;uniform vec2 o;out vec2 U;out vec3 M;out vec2 P;void main(){U=u;M=n;vec2 q=p.xy+vec2(p.z*.22,-p.z*.10)+o*(1.+p.z*.02);P=p.xy;gl_Position=vec4(q.x/s.x*2.-1.,1.-q.y/s.y*2.,0.,1.);}`;
const FS = `#version 300 es
precision highp float;in vec2 U;in vec3 M;in vec2 P;uniform sampler2D t;uniform float mode;uniform vec2 sz;uniform float turn;out vec4 c;
float h(float x){return fract(sin(x*91.7)*437.5);}
void main(){vec4 a=texture(t,U);if(mode>.5&&mode<1.5){c=vec4(.08,.10,.09,1.)*a.a*.17;return;}if(mode>1.5){c=a;return;}
vec3 n=normalize(M)*mix(1.,-1.,turn);float l=dot(n,normalize(vec3(-.62,-.18,.76)));float w=fwidth(l)+.004;
float sh=mix(.74,.87,smoothstep(.47-w,.47+w,l));sh=mix(sh,1.,smoothstep(.66-w,.66+w,l));vec3 k=a.rgb*sh;
float hi=smoothstep(.965-w,.965+w,l);k=mix(k,k+.07*a.a,hi);
vec2 q=mix(U*sz,(U*sz).yx,turn);float col=floor(q.x/8.);float seg=floor((q.y+h(col)*90.)/46.);float on=step(.36,h(col*3.1+seg*7.7));float ln=smoothstep(1.5,.6,abs(fract(q.x/8.)*8.-4.));
float gap=fract((q.y+h(col)*90.)/46.);on*=smoothstep(.0,.05,gap)*smoothstep(.86,.8,gap);
k=mix(k,vec3(.102,.082,.067)*a.a,ln*on*.8*(1.-smoothstep(.45-w,.45+w,l)));c=vec4(k,a.a);}`;
let bufP, bufN, bufU, idx, quad;
function initGL() {
  if (gl) { gl.uniform2f(loc.s, worldW, glc.height / dpr); gl.viewport(0, 0, glc.width, glc.height); gl.uniform1f(loc.turn, phone ? 1 : 0); return; }
  gl = glc.getContext('webgl2', { preserveDrawingBuffer: true, antialias: true, premultipliedAlpha: true, alpha: true }); if (!gl) return;
  const sh = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(x)); return x; };
  prog = gl.createProgram(); gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS));
  ['p', 'n', 'u'].forEach((a, i) => gl.bindAttribLocation(prog, i, a)); gl.linkProgram(prog); gl.useProgram(prog);
  loc = {}; for (const k of ['s', 'o', 'mode', 'sz', 'turn']) loc[k] = gl.getUniformLocation(prog, k);
  gl.uniform2f(loc.s, worldW, glc.height / dpr); gl.uniform1f(loc.turn, phone ? 1 : 0); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.viewport(0, 0, glc.width, glc.height);
  bufP = gl.createBuffer(); bufN = gl.createBuffer(); bufU = gl.createBuffer(); idx = gl.createBuffer(); quad = gl.createBuffer();
  const ix = []; for (let r = 0; r < ROWS - 1; r++) for (let c = 0; c < COLS - 1; c++) { const a = id(c, r), b = a + 1, d = a + COLS, e = d + 1; ix.push(a, d, b, b, d, e); }
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, idx); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(ix), gl.STATIC_DRAW);
  [0, 1, 2].forEach((i) => gl.enableVertexAttribArray(i)); camps.forEach((b) => { b.tex = b.rollTex = null; });
}
function upload(t, c) { gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c); for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); }
const uv = new Float32Array(N * 2);
function put(buf, i, n, data) { gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, data, gl.DYNAMIC_DRAW); gl.vertexAttribPointer(i, n, gl.FLOAT, false, 0, 0); }
function draw() {
  if (!gl) { fx.clearRect(0, 0, worldW, H); camps.forEach((b) => { if (!b.cv || b.falling) return; const v = vis(b); if (phone) fx.drawImage(b.cv, 0, 0, v * 2, W * 2, b.x, b.y, v, W); else { fx.drawImage(b.cv, 0, 0, W * 2, v * 2, b.x, TOP, W, v); if (b.d < .97) fx.drawImage(rollArt(b), b.x - 12, TOP + v - 12, W + 24, (W + 24) / 2.400); } }); return; }
  gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); if (phone) gl.uniform2f(loc.sz, L, W); else gl.uniform2f(loc.sz, W, L);
  for (const b of held ? camps.filter((k) => k !== held.b).concat(held.b) : camps) {
    if (!b.p || !b.tex) continue; const p = b.p, n = b.n, f = vis(b) / L;
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
      const i = id(c, r), l = id(Math.max(0, c - 1), r) * 3, q = id(Math.min(COLS - 1, c + 1), r) * 3, u = id(c, Math.max(0, r - 1)) * 3, d = id(c, Math.min(ROWS - 1, r + 1)) * 3;
      const ax = p[q] - p[l], ay = p[q + 1] - p[l + 1], az = p[q + 2] - p[l + 2], bx = p[d] - p[u], by = p[d + 1] - p[u + 1], bz = p[d + 2] - p[u + 2];
      n[i * 3] = ay * bz - az * by; n[i * 3 + 1] = az * bx - ax * bz; n[i * 3 + 2] = ax * by - ay * bx;
      const across = c / (COLS - 1), along = r / (ROWS - 1) * f; uv[i * 2] = phone ? along : across; uv[i * 2 + 1] = phone ? across : along;
    }
    const roll = b.d < .97, a = id(0, ROWS - 1) * 3, e = id(COLS - 1, ROWS - 1) * 3; let qp, qu;
    if (roll) { const cx = (p[a] + p[e]) / 2, cy = (p[a + 1] + p[e + 1]) / 2, an = Math.atan2(p[e + 1] - p[a + 1], p[e] - p[a]), w = (W + (phone ? 18 : 26)) / 2, k = 1 - b.d * .75, hh = w * 2 / 2.400, y0 = -hh * .27 * k, y1 = y0 + hh * k, C = Math.cos(an), S = Math.sin(an), zz = (p[a + 2] + p[e + 2]) / 2; const v = (x, y) => [cx + x * C - y * S, cy + x * S + y * C, zz]; qp = new Float32Array([...v(-w, y0), ...v(w, y0), ...v(-w, y1), ...v(w, y1)]); qu = new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]); if (phone) { const m = (y0 + y1) / 2 - hh * .05; qp = new Float32Array([...v(-w, m + (y1 - y0) / 2), ...v(w, m + (y1 - y0) / 2), ...v(-w, m - (y1 - y0) / 2), ...v(w, m - (y1 - y0) / 2)]); qu = new Float32Array([0, 1, 1, 1, 0, 0, 1, 0]); } }
    const sheet = () => { put(bufP, 0, 3, p); put(bufN, 1, 3, n); put(bufU, 2, 2, uv); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, idx); gl.bindTexture(gl.TEXTURE_2D, b.tex); gl.drawElements(gl.TRIANGLES, (ROWS - 1) * (COLS - 1) * 6, gl.UNSIGNED_SHORT, 0); };
    const rolled = () => { if (!roll) return; put(bufP, 0, 3, qp); put(bufN, 1, 3, new Float32Array(12)); put(bufU, 2, 2, qu); gl.bindTexture(gl.TEXTURE_2D, b.rollTex); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); };
    gl.uniform2f(loc.o, 13, 15); gl.uniform1f(loc.mode, 1); sheet(); rolled();
    gl.uniform2f(loc.o, 0, 0); gl.uniform1f(loc.mode, 0); sheet(); gl.uniform1f(loc.mode, 2); rolled();
  }
}
let dust = [];
function puff(x, y, n) { if (calm.matches) return; for (let i = 0; i < n; i++) { const a = Math.random() * 6.300; dust.push({ x: x + (Math.random() - .5) * W * .8, y, vx: Math.cos(a) * 1.400, vy: -Math.random() * .9, r: 4 + Math.random() * 8, t: 0 }); } }
let dirty = false;
function drawDust() {
  if (!dust.length && !dirty) return; fx.clearRect(0, 0, worldW, worldH); dirty = dust.length > 0;
  dust = dust.filter((d) => (d.t += .026) < 1); for (const d of dust) { d.x += d.vx *= .95; d.y += d.vy + .25; const k = 1 - d.t; fx.beginPath(); fx.arc(d.x, d.y, d.r * (.6 + d.t * .8), 0, 6.300); fx.globalAlpha = Math.min(1, k * 1.600); fx.fillStyle = '#F2F3EE'; fx.fill(); fx.lineWidth = 2; fx.strokeStyle = INK; fx.stroke(); } fx.globalAlpha = 1;
}
let last = 0, acc = 0, shown = true, busy = 0, odd = false;
const stirUp = () => { busy = performance.now(); };
function loop(t) {
  requestAnimationFrame(loop); if (!shown || document.hidden || calm.matches) { last = t; return; }
  const quiet = t - busy; if (quiet > 45000) { last = t; return; } if (quiet > 2500) { odd = !odd; if (odd) return; }
  acc = Math.min(.05, acc + (t - last) / 1000); last = t; let did = 0; while (acc >= 1 / 60 && did < 3) { step(true); acc -= 1 / 60; did++; } if (did) { draw(); drawDust(); }
  const gone = camps.filter((b) => b.fall > 110); if (gone.length) { camps = camps.filter((b) => !gone.includes(b)); layout(); }
}

/* ---------- your hand in the hall ---------- */
let naps = 0;
scroller.addEventListener('pointermove', (e) => {
  stirUp(); const at0 = scroller.getBoundingClientRect(), x = e.clientX - at0.left + scroller.scrollLeft, y = e.clientY - at0.top + scroller.scrollTop, dt = Math.max(8, e.timeStamp - mouse.t);
  if (dt < 120) { const lim = (v) => Math.max(-34, Math.min(34, v)); mouse.vx = lim((x - mouse.x) / dt * 16); mouse.vy = lim((y - mouse.y) / dt * 16); if (phone || (y > TOP && y < TOP + L)) stir += Math.abs(phone ? mouse.vy : mouse.vx) * .02; }
  mouse.x = x; mouse.y = y; mouse.t = e.timeStamp;
  if (stir > 17 && e.timeStamp - naps > 15000) { naps = e.timeStamp; stir = 0; onStir(); }
});
/* roll a banner up by pushing it up, pull a rolled one down. It follows the hand; a quick flick finishes the job. */
let grab = null, swallow = false, hold = 0;
/* take a banner along the pole to another place: at once with a mouse, after a short hold with a finger */
const live = () => camps.filter((b) => !b.falling);
function lift(g, touch) {
  clearTimeout(hold); if (live().length < 2 || held) { grab = null; return; } grab = null; const r = scroller.getBoundingClientRect();
  held = { b: g.b, id: g.id, x: g.x, y: g.y, seq: live(), to: spot(g.b), r }; held.off = poleAt() - spot(g.b); g.b.v = 0;
  try { g.b.btn.setPointerCapture(g.id); } catch {} document.body.style.cursor = 'grabbing'; try { if (touch && navigator.vibrate) navigator.vibrate(12); } catch {} if (!calm.matches) tug(g.b, 4);
}
const poleAt = () => phone ? held.y - held.r.top + scroller.scrollTop : held.x - held.r.left + scroller.scrollLeft;
function carry() {
  const h = held, at = phone ? h.y - h.r.top : h.x - h.r.left, room = phone ? h.r.height : h.r.width, key = phone ? 'scrollTop' : 'scrollLeft';
  if (at < 60) { scroller[key] -= 7; stirUp(); } else if (at > room - 60) { scroller[key] += 7; stirUp(); }
  const first = phone ? oy : ox, n = h.seq.length; h.to = Math.max(first - 14, Math.min(first + (n - 1) * GAP + 14, poleAt() - h.off));
  const i = Math.max(0, Math.min(n - 1, Math.round((h.to - first) / GAP))); if (h.seq[i] !== h.b) { h.seq.splice(h.seq.indexOf(h.b), 1); h.seq.splice(i, 0, h.b); }
  h.seq.forEach((b, k) => { b.home = first + k * GAP; });
  if (calm.matches) { h.seq.forEach((b) => slideTo(b, b === h.b ? h.to : b.home, true)); draw(); }
}
function setOrder(seq) {
  const gone = camps.filter((b) => b.falling); camps = seq.concat(gone); order = seq.map((b) => b.q);
  if (calm.matches) { seq.forEach((b) => slideTo(b, b.home, true)); draw(); }
  setTimeout(() => { const f = document.activeElement; if (!held) camps.forEach((b) => { if (b.btn && b.btn.isConnected) world.insertBefore(b.btn, fxc); }); if (f && f !== document.activeElement && f.isConnected) f.focus({ preventScroll: true }); }, 120);
  onOrder(order.slice());
}
function putBack(e) {
  if (!held || e.pointerId !== held.id) return; const h = held; stirUp(); held = null; document.body.style.cursor = ''; swallow = true; setTimeout(() => { swallow = false; }, 350);
  if (e.type === 'pointercancel') { const first = phone ? oy : ox; h.seq = live(); h.seq.forEach((b, k) => { b.home = first + k * GAP; }); }
  setOrder(h.seq);
}
addEventListener('pointerup', putBack); addEventListener('pointercancel', putBack);
scroller.addEventListener('contextmenu', (e) => { if (e.target.closest('.hang') && (held || grab)) e.preventDefault(); });
const along = (e) => phone ? e.clientX : e.clientY, across = (e) => phone ? e.clientY : e.clientX;
scroller.addEventListener('pointerdown', (e) => {
  swallow = false; const b = e.isPrimary && e.button === 0 && camps.find((k) => k.btn.contains(e.target));
  stirUp(); if (b && e.pointerType !== 'mouse') hold = setTimeout(() => { if (grab && !grab.on) lift(grab, true); }, 320);
  if (b) grab = { x: e.clientX, y: e.clientY, mouse: e.pointerType === 'mouse', b, id: e.pointerId, a: along(e), c: across(e), d: b.d, on: false, l: along(e), lt: e.timeStamp, a0: along(e), t0: e.timeStamp, v: 0 };
});
addEventListener('pointermove', (e) => {
  if (held && e.pointerId === held.id) { held.x = e.clientX; held.y = e.clientY; stirUp(); if (calm.matches) carry(); return; }
  if (!grab || e.pointerId !== grab.id) return; stirUp(); const g = grab, dx = across(e) - g.c, dy = along(e) - g.a;
  if (!g.on) { if (Math.abs(dx) > 9 || Math.abs(dy) > 9) clearTimeout(hold); if (g.mouse && Math.abs(dx) > 9 && Math.abs(dx) > Math.abs(dy)) { lift(g); if (held) { held.x = e.clientX; held.y = e.clientY; } return; } if (Math.abs(dx) > 14 && Math.abs(dx) > Math.abs(dy)) { grab = null; return; } if (Math.abs(dy) < 9 || Math.abs(dy) < Math.abs(dx)) return; g.on = true; g.a += Math.sign(dy) * 9; g.d = g.b.d; try { g.b.btn.setPointerCapture(g.id); } catch {} document.body.style.cursor = 'grabbing'; }
  const dt = Math.max(1, e.timeStamp - g.lt); g.v = g.v * .4 + (along(e) - g.l) / dt * .6; g.l = along(e); g.lt = e.timeStamp;
  g.b.held = !calm.matches; g.b.want = Math.max(0, Math.min(1, g.d + (along(e) - g.a) / (L - ROLL)));
});
function letGo(e) {
  clearTimeout(hold);
  if (!grab || e.pointerId !== grab.id) return; const g = grab, b = g.b; grab = null; if (!g.on) return;
  document.body.style.cursor = ''; swallow = e.type === 'pointerup'; setTimeout(() => { swallow = false; }, 60); b.held = false; const took = e.timeStamp - g.t0, far = along(e) - g.a0, quick = took < 380 && Math.abs(far) > 36 ? far / took : 0, end = e.timeStamp - g.lt > 90 ? 0 : g.v, v = Math.abs(quick) > .14 && quick * end >= 0 ? Math.sign(quick) * Math.max(.5, Math.abs(quick), Math.abs(end)) : end, at = g.d + (along(e) - g.a) / (L - ROLL);
  const flying = e.type === 'pointercancel' ? b.awake : v < -.45 ? false : v > .45 ? true : at > .5;
  b.v = .004; b.up = Math.min(.09, Math.max(.024, -v * 16 / (L - ROLL)));
  if (flying !== b.awake) onRoll(b.q, flying);
}
addEventListener('pointerup', letGo); addEventListener('pointercancel', letGo);
scroller.addEventListener('click', (e) => { if (swallow) { swallow = false; e.stopPropagation(); e.preventDefault(); } }, true);
scroller.addEventListener('keydown', (e) => { const b = camps.find((k) => k.btn === e.target); if (!b) return;
  if (e.shiftKey && !held) { const i = live().indexOf(b), to = e.key === (phone ? 'ArrowUp' : 'ArrowLeft') ? i - 1 : e.key === (phone ? 'ArrowDown' : 'ArrowRight') ? i + 1 : -9, seq = live(); if (to > -9) { e.preventDefault(); if (to < 0 || to >= seq.length) return; stirUp(); seq.splice(i, 1); seq.splice(to, 0, b); seq.forEach((k, n) => { k.home = (phone ? oy : ox) + n * GAP; }); setOrder(seq); return; } }
  const up = phone ? 'ArrowLeft' : 'ArrowUp', down = phone ? 'ArrowRight' : 'ArrowDown'; if (e.key === up && b.awake) { e.preventDefault(); onRoll(b.q, false); } if (e.key === down && !b.awake) { e.preventDefault(); onRoll(b.q, true); } });
let sx = 0; scroller.addEventListener('scroll', () => { stirUp(); const pos = phone ? scroller.scrollTop : scroller.scrollLeft, d = pos - sx; sx = pos; slide = Math.max(-16, Math.min(16, slide * .7 + d * .4)); });

/* ---------- what the rest of the app may ask of the hall ---------- */
const find = (id) => camps.find((b) => b.q === id && !b.falling);
const rest = () => { for (let i = 0; i < 70; i++) step(false); draw(); };
/* call after the campaign's own data has changed */
function roll(id, up) { stirUp(); const b = find(id); if (!b) return; if (up) { b.v = .004; puffEnd(b, ROLL, 12); reveal(b); } sync(); }
function reveal(b) { const a = phone ? b.y : b.x, s = phone ? scroller.scrollTop : scroller.scrollLeft, w = phone ? scroller.clientHeight : scroller.clientWidth; if (a < s || a + W > s + w) scroller.scrollTo({ [phone ? 'top' : 'left']: a - (w - W) / 2, behavior: calm.matches ? 'auto' : 'smooth' }); }
function hung(id) { stirUp(); const b0 = { q: id, awake: true, d: 0, v: .004 }; camps.push(b0); order = order || []; if (!order.includes(id)) order.push(id); sync(true); const b = find(id); if (b) { b.d = calm.matches ? 1 : 0; b.v = .004; cloth(b); size(b); puffEnd(b, ROLL, 10); reveal(b); if (calm.matches) rest(); } }
/* a finished banner is let go: it drops off the pole */
function letFall(id) { stirUp(); const b = find(id); if (!b) return; if (calm.matches) { sync(true); return; } b.falling = true; b.btn.remove(); b.d = Math.max(b.d, .98); for (let i = 0; i < N; i++) b.o[i * 3] += (i % COLS - COLS / 2) * .12; }
function show(on) { shown = on; if (on) { stirUp(); if (calm.matches) draw(); } }
function focus(id) { const b = find(id); if (b) { b.btn.focus({ preventScroll: true }); tug(b, 5); reveal(b); } }
scroller.addEventListener('wheel', (e) => { if (!phone && !e.shiftKey && Math.abs(e.deltaY) > Math.abs(e.deltaX)) { scroller.scrollLeft += e.deltaY; e.preventDefault(); } }, { passive: false });
let rw = 0, rh = 0, rt; const ro = new ResizeObserver(() => { const w = scroller.clientWidth, h = scroller.clientHeight; if (w === rw && Math.abs(h - rh) < 3) return;
  /* on the phone the hall only gets a little shorter or taller (Sir Reg talks more, the keyboard opens): the flags stay as they are */
  if (phone && w === rw && h <= worldH) { rh = H = h; world.style.height = Math.max(h, content) + 'px'; stirUp(); return; }
  if (w === rw && /INPUT|TEXTAREA/.test((document.activeElement || {}).tagName)) return; rw = w; rh = h; clearTimeout(rt); rt = setTimeout(() => sync(true), 90); });
document.addEventListener('visibilitychange', () => { if (!document.hidden) stirUp(); });
addEventListener('pointerdown', stirUp, true); addEventListener('focusout', () => setTimeout(() => { if (!/INPUT|TEXTAREA/.test((document.activeElement || {}).tagName) && Math.abs(scroller.clientHeight - rh) > 3) { rh = scroller.clientHeight; sync(true); } }, 250));
function start(h) { onOpen = h.open; onNew = h.add; onRoll = h.roll; onStir = h.stir; onOrder = h.order; sync(true); rw = scroller.clientWidth; rh = scroller.clientHeight; ro.observe(scroller); stirUp(); requestAnimationFrame(loop); if (document.fonts) Promise.all([document.fonts.load('700 50px "Grenze Gotisch"'), document.fonts.load('600 19px Grenze')]).then(() => { camps.forEach(paint); draw(); }, () => {}); }
return { start, sync, roll, hung, letFall, show, focus, get carrying() { return !!held; }, get phone() { return phone; }, get debug() { return camps; } };
})();
