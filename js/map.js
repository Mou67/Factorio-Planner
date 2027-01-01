import { bitmap, initials } from './icons.js';
import { about, changed, loaded, picture as sprite, stamp } from './sprites.js';

const N = 0, E = 4, S = 8, W = 12;
const STEP = { [N]: [0, -1], [E]: [1, 0], [S]: [0, 1], [W]: [-1, 0] };
const BELT = { 'transport-belt': '#f2c230', 'fast-transport-belt': '#ef6a5b', 'express-transport-belt': '#59c1f0' };
const beltColor = name => BELT[name.replace(/^(.*?)(underground-belt|splitter)$/, '$1transport-belt')];
const ARM = { inserter: '#ffd34d', 'fast-inserter': '#6cc6ff', 'bulk-inserter': '#8fe08a', 'long-handed-inserter': '#ff7d6b', 'burner-inserter': '#c9ae8c' };
const FLUID = { water: '#4fb4e8', 'crude-oil': '#0d1b26', 'heavy-oil': '#c76a2a', 'light-oil': '#e5b04a', 'petroleum-gas': '#a77bd1', 'sulfuric-acid': '#d3d63f', lubricant: '#62b45a', steam: '#dfe7ea' };
const MACHINE = { 'stone-furnace': '#8d8577', 'steel-furnace': '#8d8577', 'electric-furnace': '#8d8577', 'chemical-plant': '#4f8d80', 'oil-refinery': '#4f8d80', centrifuge: '#6f9a45', 'rocket-silo': '#7c8a96', 'cargo-landing-pad': '#7c8a96' };

const SIDES = [N, E, S, W];
// Rows of the belt sheet: straight by direction, curves by side they come from and direction, loose ends by side.
const STRAIGHT = { [E]: 0, [W]: 1, [N]: 2, [S]: 3 };
const CURVE = { [`${E},${N}`]: 4, [`${N},${E}`]: 5, [`${W},${N}`]: 6, [`${N},${W}`]: 7, [`${S},${E}`]: 8, [`${E},${S}`]: 9, [`${S},${W}`]: 10, [`${W},${S}`]: 11 };
const LOOSE = { [S]: 12, [W]: 14, [N]: 16, [E]: 18 };
const calm = matchMedia('(prefers-reduced-motion: reduce)');

const MIN_SCALE = 0.3; // pixels per tile
export function createMap(canvas, data, { onHover = () => {}, covered = () => ({ w: 0, h: 0 }), still = false } = {}) {
  const ctx = canvas.getContext('2d');
  let plan = null, view = null, grid = new Map(), focus = null, rowNames = [], names = null, queued = false;
  const cam = { x: 0, y: 0, s: 10 };
  let real = false, clock = 0, sorted = [], unfitted = false, ratio = 0; // unfitted: a fit() asked for while the canvas was hidden
  const iconOf = id => data.items[id] ?? data.recipes[id];
  const draw = () => { if (!queued) { queued = true; requestAnimationFrame(() => { queued = false; paint(); }); } };

  changed.addEventListener('change', draw);
  // Belts and arms move at the game's speed, drawn about 30 times a second while the plan is on screen and close enough.
  let last = 0, ticking = false;
  const tick = now => {
    ticking = real;
    if (real) requestAnimationFrame(tick);
    if (!real || !view || calm.matches || cam.s < 14 || now - last < 30 || !canvas.isConnected) return;
    const r = canvas.getBoundingClientRect();
    if (!r.width || r.bottom < 0 || r.top > innerHeight) return;
    last = now; clock = now / 1000; draw();
  };

  const resize = () => {
    const r = canvas.getBoundingClientRect(), d = devicePixelRatio || 1;
    if (!r.width) return;
    ratio = d;
    canvas.width = Math.round(r.width * d);
    canvas.height = Math.round(r.height * d);
    if (unfitted) fit(); else draw();
  };
  new ResizeObserver(() => { const first = canvas.width <= 300 && !canvas.dataset.sized; resize(); if (first || still) { canvas.dataset.sized = 1; fit(); } }).observe(canvas);

  function fit() {
    if (!view) return;
    // Use the larger free area beside or above the title block, with room for the labels around the plan.
    const r = canvas.getBoundingClientRect();
    unfitted = !r.width;
    if (unfitted) return;
    const c = covered(), top = still ? 0.5 : 10, W = view.width + (still ? 1 : 26), H = view.height + (still ? 1 : top + 10);
    const areas = [[r.width - c.w, r.height], [r.width, r.height - c.h]].map(([w, h]) => ({ w, h, s: Math.min((w - 24) / W, (h - 24) / H) }));
    const a = areas[0].s > areas[1].s ? areas[0] : areas[1];
    cam.s = Math.min(40, Math.max(MIN_SCALE, a.s));
    cam.x = (a.w - W * cam.s) / 2 + (still ? 0.5 : 2) * cam.s;
    cam.y = (a.h - H * cam.s) / 2 + top * cam.s;
    draw();
  }
  const zoom = (f, px, py) => {
    const s = Math.min(64, Math.max(MIN_SCALE, cam.s * f)), k = s / cam.s;
    cam.x = px - (px - cam.x) * k; cam.y = py - (py - cam.y) * k; cam.s = s;
    draw();
  };

  function paint() {
    if (ratio && ratio !== (devicePixelRatio || 1) && canvas.getBoundingClientRect().width) { resize(); return; } // moved to another screen
    const d = devicePixelRatio || 1, w = canvas.width / d, h = canvas.height / d, { s } = cam;
    ctx.setTransform(d, 0, 0, d, 0, 0);
    ctx.fillStyle = real ? '#45443a' : '#1a4d73';
    ctx.fillRect(0, 0, w, h);
    const x0 = Math.floor(-cam.x / s), x1 = Math.ceil((w - cam.x) / s), y0 = Math.floor(-cam.y / s), y1 = Math.ceil((h - cam.y) / s);
    const lines = (every, alpha) => {
      ctx.strokeStyle = `rgba(255,255,255,${alpha})`; ctx.lineWidth = 1; ctx.beginPath();
      for (let x = Math.ceil(x0 / every) * every; x <= x1; x += every) { const p = Math.round(cam.x + x * s) + 0.5; ctx.moveTo(p, 0); ctx.lineTo(p, h); }
      for (let y = Math.ceil(y0 / every) * every; y <= y1; y += every) { const p = Math.round(cam.y + y * s) + 0.5; ctx.moveTo(0, p); ctx.lineTo(w, p); }
      ctx.stroke();
    };
    if (s >= 9) lines(1, 0.06);
    if (!still && s >= 1) lines(10, 0.13);
    if (!view) return;
    ctx.translate(cam.x, cam.y);
    ctx.scale(s, s);
    const seen = view.entities.filter(e => e.x + e.w > x0 && e.x < x1 && e.y + e.h > y0 && e.y < y1);
    const dim = e => focus !== null && e.step !== focus;
    if (real) game(x0, x1, y0, y1, dim);
    else for (const e of seen) { ctx.globalAlpha = dim(e) ? 0.35 : 1; entity(e, s); }
    ctx.globalAlpha = focus === null ? 0.8 : 0.3;
    for (const [color, circuit] of [['#e8925a', false], ['#ff5a4a', true]]) {
      ctx.strokeStyle = color; ctx.lineWidth = Math.max(0.06, 0.8 / s); ctx.beginPath();
      for (const [a, b, connector] of view.wires) if (!!connector === circuit) {
        const top = e => e.y + e.h / 2 - (real && e.name.endsWith('electric-pole') ? 2.6 : 0), ax = a.x + a.w / 2, bx = b.x + b.w / 2;
        ctx.moveTo(ax, top(a));
        ctx.quadraticCurveTo((ax + bx) / 2, (top(a) + top(b)) / 2 + (real ? 0.9 : 0), bx, top(b));
      }
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    labels(s);
  }

  const box = (x, y, w, h, r) => { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); };
  const chevron = (x, y, dir) => {
    const [dx, dy] = STEP[dir];
    ctx.moveTo(x - dx * 0.12 - dy * 0.24, y - dy * 0.12 - dx * 0.24);
    ctx.lineTo(x + dx * 0.16, y + dy * 0.16);
    ctx.lineTo(x - dx * 0.12 + dy * 0.24, y - dy * 0.12 + dx * 0.24);
  };
  const picture = (id, x, y, size, back) => {
    const img = iconOf(id) && bitmap(iconOf(id), draw);
    if (back) { ctx.fillStyle = back; box(x - size * 0.58, y - size * 0.58, size * 1.16, size * 1.16, size * 0.16); ctx.fill(); }
    if (img) { ctx.drawImage(img, x - size / 2, y - size / 2, size, size); return; }
    ctx.fillStyle = '#fff'; ctx.font = `600 ${size * 0.6}px Titillium Web`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    if (iconOf(id)) ctx.fillText(initials(iconOf(id).de), x, y);
  };

  function entity(e, s) {
    const cx = e.x + e.w / 2, cy = e.y + e.h / 2, n = e.name;
    if (n.endsWith('belt') || n.endsWith('splitter')) {
      const under = n.includes('underground');
      ctx.fillStyle = beltColor(n);
      if (under) {
        const [dx, dy] = STEP[e.dir], k = e.type === 'input' ? -1 : 1; // open half faces the surface belt
        ctx.globalAlpha *= 0.55; ctx.fillRect(e.x + 0.08, e.y + 0.08, 0.84, 0.84); ctx.globalAlpha /= 0.55;
        ctx.fillRect(e.x + (dx ? (k * dx > 0 ? 0.5 : 0) : 0.08), e.y + (dy ? (k * dy > 0 ? 0.5 : 0) : 0.08), dx ? 0.5 : 0.84, dy ? 0.5 : 0.84);
      } else if (n.endsWith('splitter')) { box(e.x + 0.04, e.y + 0.1, e.w - 0.08, e.h - 0.2, 0.18); ctx.fill(); }
      else ctx.fillRect(e.x + (e.dir % 8 ? 0 : 0.08), e.y + (e.dir % 8 ? 0.08 : 0), e.dir % 8 ? 1 : 0.84, e.dir % 8 ? 0.84 : 1);
      if (s >= 7) {
        ctx.strokeStyle = 'rgba(20,45,65,.75)'; ctx.lineWidth = 0.1; ctx.beginPath();
        for (let i = 0; i < e.w; i++) for (let j = 0; j < e.h; j++) chevron(e.x + 0.5 + i, e.y + 0.5 + j, e.dir);
        ctx.stroke();
      }
      if (s >= 20 && !under && e.w === 1 && e.item && (still || (e.x + e.y * 3) % 5 === 0)) { const it = [e.item].flat(); it.forEach((id, i) => picture(id, cx, cy + (it.length > 1 ? (i ? 0.25 : -0.25) : 0), it.length > 1 ? 0.48 : 0.7)); }
      return;
    }
    if (n === 'pipe' || n === 'pipe-to-ground') {
      const color = FLUID[e.item];
      const reach = n === 'pipe' ? [N, E, S, W].filter(dir => { const o = grid.get(`${e.x + STEP[dir][0]},${e.y + STEP[dir][1]}`); return o && o.item === e.item && (o.name === 'pipe' || (o.name === 'pipe-to-ground' && o.dir === (dir + 8) % 16)); }) : [e.dir];
      for (const [width, style] of [[0.56, 'rgba(255,255,255,.85)'], [0.36, color]]) {
        ctx.strokeStyle = style; ctx.lineWidth = width; ctx.lineCap = n === 'pipe' ? 'round' : 'butt'; ctx.beginPath();
        for (const dir of reach) { ctx.moveTo(cx, cy); ctx.lineTo(cx + STEP[dir][0] * 0.5, cy + STEP[dir][1] * 0.5); }
        if (!reach.length) { ctx.moveTo(cx, cy); ctx.lineTo(cx, cy + 0.01); }
        ctx.stroke();
      }
      if (n === 'pipe-to-ground') { ctx.fillStyle = color; ctx.strokeStyle = '#fff'; ctx.lineWidth = 0.1; box(e.x + 0.2, e.y + 0.2, 0.6, 0.6, 0.3); ctx.fill(); ctx.stroke(); }
      return;
    }
    if (n in ARM) {
      const long = n === 'long-handed-inserter' ? 1.55 : 0.75;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate((e.dir ?? N) * Math.PI / 8); // north picks up above and drops below
      ctx.strokeStyle = ARM[n]; ctx.lineCap = 'round'; ctx.lineWidth = 0.16;
      ctx.beginPath(); ctx.moveTo(0, -long); ctx.lineTo(0, 0.7); ctx.moveTo(-0.2, 0.42); ctx.lineTo(0, 0.72); ctx.lineTo(0.2, 0.42); ctx.stroke();
      ctx.fillStyle = ARM[n]; ctx.beginPath(); ctx.arc(0, 0, 0.24, 0, 7); ctx.fill();
      ctx.restore();
      return;
    }
    if (n.endsWith('electric-pole')) {
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(cx, cy, 0.26, 0, 7); ctx.fill();
      ctx.fillStyle = '#e8925a'; ctx.beginPath(); ctx.arc(cx, cy, 0.15, 0, 7); ctx.fill();
      return;
    }
    if (n === 'display-panel') { picture(e.item, cx, cy, 0.9, 'rgba(255,255,255,.9)'); return; }
    ctx.fillStyle = MACHINE[n] ?? '#5b7f9c';
    box(e.x + 0.1, e.y + 0.1, e.w - 0.2, e.h - 0.2, 0.25);
    ctx.fill();
    ctx.strokeStyle = focus === e.step ? '#f2c230' : '#fff'; ctx.lineWidth = focus === e.step ? 0.28 : 0.12;
    ctx.stroke();
    if (s >= 4) picture(e.recipe ?? n, cx, cy, Math.min(e.w * 0.62, 3.4), 'rgba(18,42,62,.5)');
  }

  // ---------- the game's own graphics ----------
  const beltLike = e => e && /belt|splitter/.test(e.name);
  const tile = (x, y, dir, k = 1) => grid.get(`${x + STEP[dir][0] * k},${y + STEP[dir][1] * k}`);
  const back = dir => (dir + 8) % 16;
  const feeds = (x, y, side) => { const o = tile(x, y, side); return beltLike(o) && o.dir === back(side) && o.type !== 'input'; };
  const comesFrom = e => { // the side a belt is fed from; anything but the back makes it a curve
    const sides = [(e.dir + 4) % 16, (e.dir + 12) % 16].filter(side => feeds(e.x, e.y, side));
    return !feeds(e.x, e.y, back(e.dir)) && sides.length === 1 ? sides[0] : back(e.dir);
  };
  function game(x0, x1, y0, y1, dim) {
    const s = cam.s * (devicePixelRatio || 1), seen = sorted.filter(e => e.x + e.w > x0 - 3 && e.x < x1 + 3 && e.y + e.h > y0 - 3 && e.y < y1 + 5);
    const ticks = Math.floor(clock * 60), alpha = e => { ctx.globalAlpha = dim(e) ? 0.6 : 1; };
    for (const e of seen) if (beltLike(e)) {
      alpha(e);
      const kind = about(e.name).belt ?? e.name, l = sprite(kind, 0)?.[0];
      if (!l) { entity(e, cam.s); continue; }
      const opts = { frame: Math.floor(ticks * about(kind).speed * 32) }, cx = e.x + 0.5, cy = e.y + 0.5, [dx, dy] = STEP[e.dir];
      if (e.name.includes('underground')) { // only the half outside the tunnel shows
        const open = e.type === 'input' ? back(e.dir) : e.dir, [ox, oy] = STEP[open];
        stamp(ctx, l, cx, cy, s, { ...opts, row: STRAIGHT[e.dir], clip: [ox > 0 ? 0.5 : 0, oy > 0 ? 0.5 : 0, ox ? 0.5 : 1, oy ? 0.5 : 1] });
      } else for (let i = 0; i < e.w; i++) for (let j = 0; j < e.h; j++) {
        const from = e.w * e.h > 1 ? back(e.dir) : comesFrom(e);
        stamp(ctx, l, cx + i, cy + j, s, { ...opts, row: from === back(e.dir) ? STRAIGHT[e.dir] : CURVE[`${from},${e.dir}`] });
        if (e.w * e.h > 1) continue;
        if (from === back(e.dir) && !feeds(e.x, e.y, from)) stamp(ctx, l, cx - dx, cy - dy, s, { ...opts, row: LOOSE[from] });
        if (!beltLike(tile(e.x, e.y, e.dir))) stamp(ctx, l, cx + dx, cy + dy, s, { ...opts, row: LOOSE[e.dir] + 1 });
      }
    }
    if (cam.s >= 18) for (const e of seen) if (beltLike(e) && e.item && e.w * e.h === 1 && !e.name.includes('underground')) { alpha(e); cargo(e); }
    const layers = new Map();
    for (const e of seen) {
      const kind = e.name === 'pipe' ? SIDES.reduce((mask, side, i) => mask + (joined(e, side) ? 1 << i : 0), 0) : e.name.includes('underground') ? e.type + e.dir : e.dir ?? 0;
      if (!beltLike(e) || about(e.name).belt) layers.set(e, sprite(e.name, kind));
    }
    for (const shadow of [true, false]) for (const [e, list] of layers) {
      alpha(e);
      if (!list) { if (!shadow) entity(e, cam.s); continue; }
      if (shadow) ctx.globalAlpha *= 0.5;
      const frame = e.machine || beltLike(e) || e.name === 'pump' ? Math.floor(clock * 30) + e.x * 7 : 0;
      for (const l of list) if (!!l.shadow === shadow) stamp(ctx, l, e.x + e.w / 2, e.y + e.h / 2, s, { frame });
      if (!shadow && e.name in ARM) arm(e, s);
    }
    if (cam.s >= 8) for (const e of seen) if (e.recipe) { alpha(e); picture(e.recipe, e.x + e.w / 2, e.y + e.h / 2, Math.min(e.w * 0.4, 2), 'rgba(20,20,18,.6)'); }
  }
  const joined = (e, side) => { const o = tile(e.x, e.y, side); return o && o.item === e.item && (o.name === 'pipe' ? true : o.name === 'pipe-to-ground' ? o.dir === back(side) : false); };

  // Items ride along on both lanes: index 0 left, index 1 right of the direction of travel.
  function cargo(e) {
    const from = comesFrom(e), [dx, dy] = STEP[e.dir], [fx, fy] = STEP[from], ids = [e.item].flat(), bend = from !== back(e.dir);
    const shift = clock * about(e.name).speed * 60 % 0.5;
    for (const lane of [0, 1]) for (const start of [0, 0.5]) {
      const t = start + shift, out = lane ? 0.23 : -0.23; // right-hand side of the direction is (-dy, dx)
      let x = e.x + 0.5 + dx * (t - 0.5) - dy * out, y = e.y + 0.5 + dy * (t - 0.5) + dx * out;
      if (bend) { // quarter circle around the corner between both open sides
        const inner = -dy * fx + dx * fy > 0 === !!lane, r = inner ? 0.27 : 0.73, a = t * Math.PI / 2;
        x = e.x + 0.5 + (fx + dx) / 2 - dx * r * Math.cos(a) - fx * r * Math.sin(a);
        y = e.y + 0.5 + (fy + dy) / 2 - dy * r * Math.cos(a) - fy * r * Math.sin(a);
      }
      picture(ids[lane] ?? ids[0], x, y, 0.42);
    }
  }

  function arm(e, s) {
    const info = about(e.name), base = sprite(e.name, 'base')?.[0], hand = sprite(e.name, 'hand')?.[0];
    if (!base || !hand) return;
    const reach = e.name === 'long-handed-inserter' ? 2 : 1, phase = (clock * info.turns + (clock ? (e.x * 5 + e.y * 3) % 8 / 8 : 0)) % 1;
    const turn = (e.dir ?? N) * Math.PI / 8 + Math.PI * (1 - Math.cos(phase * 2 * Math.PI)) / 2;
    const cx = e.x + 0.5, cy = e.y + 0.5, ex = Math.sin(turn) * reach, ey = -Math.cos(turn) * reach, mx = ex * 0.4, my = ey * 0.4 - 0.45 * reach;
    const limb = (l, x, y, tx, ty) => {
      const length = Math.hypot(tx - x, ty - y);
      ctx.save(); ctx.translate(cx + (x + tx) / 2, cy + (y + ty) / 2); ctx.rotate(Math.atan2(ty - y, tx - x) + Math.PI / 2);
      stamp(ctx, l, 0, 0, s, { h: length * 1.1 }); ctx.restore();
    };
    limb(base, 0, -0.1, mx, my);
    limb(hand, mx, my, ex, ey);
    if (e.item && clock && phase < 0.5) picture([e.item].flat()[0], cx + ex, cy + ey, 0.42);
  }

  function labels(s) {
    const size = Math.min(Math.max(0.95, 11 / s), 24 / s);
    ctx.textBaseline = 'middle';
    if (s >= 4.5) for (const p of view.ports) {
      const up = p.kind === 'in';
      ctx.save();
      ctx.translate(p.x + 0.5, up ? p.y - 0.4 : p.y + 1.4);
      ctx.rotate(up ? -Math.PI / 4 : Math.PI / 4);
      ctx.font = `600 ${Math.min(size, 2.1)}px Titillium Web`; ctx.textAlign = 'left';
      ctx.fillStyle = up ? '#fff' : p.kind === 'out' ? '#ffd95c' : '#ffb3a3';
      ctx.fillText(names.port(p), 0, 0);
      ctx.restore();
    }
    ctx.font = `600 ${size}px Titillium Web`; ctx.textAlign = 'left';
    view.rows.forEach((r, i) => { ctx.fillStyle = focus === r.step ? '#ffd95c' : 'rgba(255,255,255,.92)'; ctx.fillText(rowNames[i], r.x + r.w + 1.6 + (view.entities.length && r.h > 5 ? 10 : 0), r.y + r.h / 2); });
  }

  // Input: drag, wheel, pinch, arrow keys.
  const touches = new Map();
  const listen = (type, fn, options) => { if (!still) canvas.addEventListener(type, fn, options); };
  const at = e => { const r = canvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  listen('pointerdown', e => { canvas.setPointerCapture(e.pointerId); touches.set(e.pointerId, at(e)); canvas.classList.add('dragging'); });
  listen('pointermove', e => {
    const [x, y] = at(e), before = touches.get(e.pointerId);
    if (!before) { hover(x, y); return; }
    const others = [...touches].filter(([id]) => id !== e.pointerId).map(([, p]) => p);
    if (others.length) { const o = others[0], k = Math.hypot(x - o[0], y - o[1]) / (Math.hypot(before[0] - o[0], before[1] - o[1]) || 1); zoom(k, (x + o[0]) / 2, (y + o[1]) / 2); }
    else { cam.x += x - before[0]; cam.y += y - before[1]; draw(); if (Math.hypot(x - before[0], y - before[1]) > 2) onHover(null); }
    touches.set(e.pointerId, [x, y]);
  });
  const up = e => { touches.delete(e.pointerId); if (!touches.size) canvas.classList.remove('dragging'); if (e.type === 'pointerup') hover(...at(e)); };
  listen('pointerup', up);
  listen('pointercancel', up);
  listen('pointerleave', e => { if (e.pointerType !== 'touch') onHover(null); }); // a finger leaves right after every tap
  listen('wheel', e => { e.preventDefault(); zoom(Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0015)), ...at(e)); }, { passive: false });
  listen('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const move = { ArrowLeft: [60, 0], ArrowRight: [-60, 0], ArrowUp: [0, 60], ArrowDown: [0, -60] }[e.key];
    if (move) { cam.x += move[0]; cam.y += move[1]; draw(); }
    else if (e.key === '+' || e.key === '-') center(e.key === '+' ? 1.3 : 1 / 1.3);
    else if (e.key === '0') fit();
    else return;
    e.preventDefault();
  });
  const hover = (px, py) => onHover(view && grid.get(`${Math.floor((px - cam.x) / cam.s)},${Math.floor((py - cam.y) / cam.s)}`) || null, px, py);
  const center = f => { const r = canvas.getBoundingClientRect(); zoom(f, r.width / 2, r.height / 2); };

  return {
    show(layout, text, keepView) {
      view = layout; names = text; focus = null; grid = new Map();
      if (view) {
        sorted = [...view.entities].sort((a, b) => a.y + a.h - b.y - b.h);
        for (const e of view.entities) for (let i = 0; i < e.w; i++) for (let j = 0; j < e.h; j++) grid.set(`${e.x + i},${e.y + j}`, e);
        rowNames = view.rows.map(text.row);
      }
      if (keepView) draw(); else fit();
    },
    focus(step) { focus = step; draw(); },
    goTo(step) {
      const r = view?.rows.find(o => o.step === step);
      if (!r) return;
      const c = canvas.getBoundingClientRect();
      cam.s = Math.min(26, Math.max(12, c.width / (r.w + 14)));
      cam.x = c.width / 2 - (r.x + Math.min(r.w, c.width / cam.s - 8) / 2) * cam.s;
      cam.y = c.height / 2 - (r.y + r.h / 2) * cam.s;
      focus = step;
      draw();
    },
    real(on) { real = on && loaded(); if (real && !ticking) { ticking = true; requestAnimationFrame(tick); } draw(); },
    zoomIn: () => center(1.4), zoomOut: () => center(1 / 1.4), fit() { focus = null; fit(); }, resize,
  };
}
