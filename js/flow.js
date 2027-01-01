import { iconUrl } from './icons.js';

const SVG = 'http://www.w3.org/2000/svg';
const COL = 292, ROW = 92, BOX_W = 214, BOX_H = 54;

function el(tag, attrs = {}, ...children) {
  const e = document.createElementNS(SVG, tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
  e.append(...children);
  return e;
}

// Raw materials on the left, products on the right, one line per item stream.
export function drawFlow(root, data, plan, { name, step: stepText, rate, onPick }) {
  const nodes = [
    ...plan.inputs.map(i => ({ key: `in:${i.id}`, id: i.id, out: [i.id], in: [], title: name(i.id), sub: rate(i.rate), kind: 'raw', col: 0 })),
    ...plan.steps.map((s, index) => ({ key: s.id, id: s.id, out: s.out.map(o => o.id), in: s.in.map(i => i.id), title: stepText.title(s), sub: stepText.sub(s, index), kind: 'step', step: s, index, col: 1 })),
  ];
  const makers = id => nodes.filter(n => n.out.includes(id));
  const done = new Set();
  for (const n of nodes) { // steps arrive producers first, so one pass is enough
    for (const id of n.in) for (const m of makers(id)) if (done.has(m)) n.col = Math.max(n.col, m.col + 1);
    done.add(n);
  }
  const edges = [];
  for (const n of nodes) for (const i of n.step?.in ?? []) {
    const from = makers(i.id).filter(m => m !== n), total = from.reduce((s, m) => s + supply(m, i.id, plan), 0);
    for (const m of from) edges.push({ from: m, to: n, id: i.id, rate: i.n * n.step.runs * supply(m, i.id, plan) / (total || 1) });
  }
  const columns = [];
  for (const n of nodes) (columns[n.col] ??= []).push(n);
  for (let c = 0; c < columns.length; c++) columns[c] ??= [];
  const place = () => columns.forEach(c => c.forEach((n, i) => { n.y = (i - (c.length - 1) / 2) * ROW; }));
  place();
  for (let sweep = 0; sweep < 6; sweep++) {
    for (const c of sweep % 2 ? [...columns].reverse() : columns) {
      for (const n of c) { const near = edges.filter(e => (sweep % 2 ? e.from : e.to) === n).map(e => (sweep % 2 ? e.to : e.from).y); n.want = near.length ? near.reduce((a, b) => a + b) / near.length : n.y; }
      c.sort((a, b) => a.want - b.want);
    }
    place();
  }
  const tall = Math.max(...columns.map(c => c.length)) * ROW, W = columns.length * COL - (COL - BOX_W) + 40, H = tall + 40;
  const max = Math.max(...edges.map(e => e.rate), 1e-9);
  const svg = el('svg', { viewBox: `-20 ${-H / 2} ${W} ${H}`, style: `min-width:${Math.round(W * 0.72)}px;max-width:${W}px`, role: 'group' });
  const lines = edges.map(e => {
    const x1 = e.from.col * COL + BOX_W, x2 = e.to.col * COL, y1 = e.from.y, y2 = e.to.y, mid = Math.max(40, (x2 - x1) / 2);
    const p = el('path', { d: `M${x1} ${y1}C${x1 + mid} ${y1} ${x2 - mid} ${y2} ${x2} ${y2}`, class: 'stream', 'stroke-width': (1.5 + 9 * Math.sqrt(e.rate / max)).toFixed(1) }, el('title', {}, `${name(e.id)}: ${rate(e.rate)}`));
    svg.append(p);
    return p;
  });
  for (const n of nodes) {
    const g = el('g', { class: `node ${n.kind}`, transform: `translate(${n.col * COL} ${n.y - BOX_H / 2})` });
    const cut = s => (s.length > 24 ? `${s.slice(0, 23)}…` : s);
    const source = data.items[n.id] ?? data.recipes[n.id];
    g.append(el('title', {}, `${n.title}, ${n.sub}`), el('rect', { width: BOX_W, height: BOX_H, rx: 3 }),
      el('image', { href: iconUrl(source), x: 8, y: 11, width: 32, height: 32 }),
      el('text', { x: 47, y: 23, class: 'name' }, cut(n.title)), el('text', { x: 47, y: 41 }, cut(n.sub)));
    const light = on => { edges.forEach((e, i) => lines[i].classList.toggle('lit', on && (e.from === n || e.to === n))); };
    g.addEventListener('pointerenter', () => light(true));
    g.addEventListener('pointerleave', () => light(false));
    if (n.step) {
      g.setAttribute('tabindex', '0'); g.setAttribute('role', 'button');
      g.addEventListener('focus', () => light(true)); g.addEventListener('blur', () => light(false));
      g.addEventListener('click', () => onPick(n.index));
      g.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onPick(n.index); } });
    }
    svg.append(g);
  }
  root.replaceChildren(svg);
}

const supply = (node, id, plan) => (node.step ? node.step.out.find(o => o.id === id).n * node.step.runs : plan.flow[id].supplied);
