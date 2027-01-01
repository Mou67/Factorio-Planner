// Turns a production plan into a buildable 2D factory.
//
// Shape: a vertical bus on the left (one lane per item, flowing down) and one row of machines per
// recipe on the right. Rows tap the bus with splitters and send their product back onto it.
// Coordinates are tiles, x to the right, y down; entities store their top-left tile.
import { count } from './solver.js';

const N = 0, E = 4, S = 8, W = 12; // Factorio 2 directions
const PITCH = 3;                   // bus lane plus two free columns for splitters and undergrounds
const MARGIN = 2;                  // room for a belt that joins the first lane from the left
const JOIN = 1, RISER = 3, GUTTER = 5; // columns between the bus and the first machine
const PIPE_REACH = 10, WIRE = 9;
const FILL = 0.9;                  // plan belts at 90 %: inserters never pack a belt perfectly
// Items per second between belt and machine, measured in Factorio 2.1.28 without capacity research
// (bulk inserters with the +1 their own technology gives).
const NEAR = [['inserter', 0.84], ['fast-inserter', 2.45], ['bulk-inserter', 4.6]];
const FAR = [['long-handed-inserter', 1.15]];

const padLimit = beltSpeed => Math.min(beltSpeed / 2, 3 * NEAR.at(-1)[1]); // one lane, three powered inserters

const sum = a => a.reduce((s, v) => s + v, 0);

function inserters(rate, kinds, slots) {
  for (let n = 1; n <= slots; n++) for (const [name, speed] of kinds) if (n * speed >= rate) return { name, n };
  return null;
}

// Assign solid ingredients to the belts beside a machine: top near, top far, bottom far; two items share a belt by lane.
function chooseBelts(solids, outs, per, topSlots, bottomSlots, noLow) {
  let best = null;
  const total = 3 ** solids.length;
  for (let code = 0; code < total; code++) {
    const belts = [[], [], []];
    for (let i = 0, c = code; i < solids.length; i++, c = Math.floor(c / 3)) belts[c % 3].push(solids[i]);
    const [near, far, low] = belts;
    if (belts.some(b => b.length > 2) || (far.length && !near.length) || (low.length && (noLow || outs.length > 1))) continue;
    const need = (items, kinds, slots) => (items.length ? inserters(sum(items.map(i => i.n)) * per, kinds, slots) : { n: 0 });
    const a = need(near, NEAR, topSlots), b = need(far, FAR, topSlots);
    const out = need(outs.slice(0, 1), NEAR, bottomSlots), c = need(outs.length > 1 ? outs.slice(1) : low, FAR, bottomSlots);
    if (!a || !b || !out || !c || a.n + b.n > topSlots || out.n + c.n > bottomSlots) continue;
    const cost = 20 * belts.filter(x => x.length > 1).length + 3 * belts.filter(x => x.length).length + a.n + b.n + c.n + (a.name === 'bulk-inserter' ? 2 : 0) + (low.length ? 1 : 0);
    if (!best || cost < best.cost) best = { cost, near, far, low, ins: { near: a, far: b, out, low: c } };
  }
  return best;
}

// Machine ports with inputs on top. Refineries have them at the bottom, so they get turned around.
function ports(data, step) {
  const m = data.machines[step.machine];
  const pick = (list, io) => {
    const boxes = (m.boxes ?? []).filter(b => b.io === io);
    const all = m.boxes ?? [];
    return list.filter(i => data.items[i.id].fluid).map((i, k) => ({ id: i.id, n: i.n, box: i.box ? (boxes[i.box - 1] ?? all[i.box - 1]) : boxes[k] }));
  };
  const ins = pick(step.in, 'input'), outs = pick(step.out, 'output');
  const flip = [...ins.map(p => p.box.y > 0), ...outs.map(p => p.box.y < 0)].some(Boolean);
  const half = (m.size - 1) / 2;
  const at = p => ({ id: p.id, dx: (flip ? -p.box.x : p.box.x) + half });
  return { dir: flip ? S : N, ins: ins.map(at), outs: outs.map(at) };
}

// Vertical structure of one row, relative to its top inserter row (y = 0).
function rowShape(size, b, port) {
  const taps = [], sends = [], q = size + 1;
  let lim = 0;
  const belt = (items, dest, free, dirDown) => {
    // items.length === 1: straight tap; 2: both lanes meet head-on at `join` and share the belt
    if (items.length === 1) { taps.push({ y: free, id: items[0].id, dest, belt: dest }); return free; }
    const join = free + (dirDown ? 1 : -1);
    const [hi, lo] = [join - 1, join + 1];
    taps.push({ y: hi, id: items[0].id, join, dest, belt: dest }, { y: lo, id: items[1].id, join, dest, belt: dest });
    return dirDown ? lo : hi;
  };
  if (b.near.length) lim = belt(b.near, -1, b.near.length > 1 ? 0 : -1, false);
  if (b.far.length) lim = belt(b.far, -2, lim - 2, false);
  const pipesIn = port.ins.map((p, k) => ({ ...p, y: lim - 2 - 2 * k }));
  let low = q;
  const solidOut = b.outs;
  solidOut.forEach((o, k) => { sends.push({ y: q + 1 + k, id: o.id }); low = q + 1 + k; });
  if (b.low.length) low = belt(b.low, q + 2, b.low.length > 1 ? q + 3 : q + 2, true);
  const pipesOut = port.outs.map((p, k) => ({ ...p, y: low + 2 + 2 * k }));
  const top = Math.min(lim - 1, ...pipesIn.map(p => p.y)), bottom = Math.max(low, ...pipesOut.map(p => p.y));
  return { q, taps, sends, pipesIn, pipesOut, top, bottom };
}

// Inserters fill only the far lane of a belt. Products that need both lanes come from an even number of
// rows, and every second row joins the bus from the other side.
function prepare(data, plan, copies, beltSpeed, maxWidth, oneLane) {
  const rows = [], loose = [];
  plan.steps.forEach((step, index) => {
    const m = data.machines[step.machine], size = m.size;
    const solids = step.in.filter(i => !data.items[i.id].fluid).sort((a, b) => b.n - a.n);
    const outs = step.out.filter(o => !data.items[o.id].fluid);
    const port = ports(data, step), runs = step.runs / copies;
    const sides = Math.min(size, size > 5 ? 3 : size); // on a silo only the tiles next to the pole have power
    const loop = solids.some(i => outs.some(o => o.id === i.id));
    const exact = count(step.machines / copies);
    const both = size <= 5 && outs.length === 1 && !oneLane.has(outs[0].id) && outs[0].n * runs > beltSpeed / 2 * FILL;
    let machines = exact, belts = null;
    if (!loop && solids.length <= 6 && outs.length <= 2)
      for (; machines <= exact * 6 + 6 && !(belts = chooseBelts(solids, outs, runs / machines, sides - port.ins.length, sides - port.outs.length, both)); machines++);
    if (!belts && both) { oneLane.add(outs[0].id); return; }
    if (!belts) { loose.push({ step, index, size, machines: exact }); return; }
    belts.outs = outs;
    const group = size === 2 ? 3 : size === 3 ? 2 : 1;
    const perRow = size > 5 ? 1 : Math.max(group, group * Math.floor((maxWidth - 1) / (group * size + 1)));
    const load = Math.max(...[belts.near, belts.far, belts.low].flatMap(b => b.map(i => i.n * runs / FILL / (b.length > 1 ? beltSpeed / 2 : beltSpeed))), 0);
    let n = Math.max(Math.ceil(machines / perRow), Math.ceil(load - 1e-9));
    if (both) n += n % 2;
    machines = Math.max(machines, n);
    // Equal rows, where a fuller one would need more than its belt carries.
    if (both || Math.ceil(machines / n) * load > machines) machines = Math.ceil(machines / n) * n;
    for (let k = 0; k < n; k++) {
      const here = Math.floor(machines / n) + (k < machines % n ? 1 : 0);
      // Science from a rocket launch arrives at the landing pad. A planet can only have one, so it has to hand out the packs of all blocks.
      const pad = size > 5 && k === 0 ? inserters(Math.min(outs[0].n * step.runs, padLimit(beltSpeed)), NEAR, 3) : null;
      const b = size > 5 && !pad ? { ...belts, outs: [] } : belts;
      rows.push({ step, index, size, machines: here, group, port, belts: b, pad, west: both && k % 2 === 1, shape: rowShape(size, b, port) });
    }
  });
  return { rows, loose };
}

/** Returns { copies, width, height, entities, wires, ports, loose, extra } for one plan. */
export function layout(data, plan) {
  let best = null;
  for (const maxWidth of [36, 57, 85, 120]) {
    const l = build(data, plan, maxWidth);
    if (!best || Math.max(l.width, l.height) < Math.max(best.width, best.height)) best = l;
  }
  return best;
}

function build(data, plan, maxWidth) {
  const tier = data.belts.find(b => b.id === plan.opts.belt);
  // Every item gets one belt. If that is too little, the whole block is meant to be pasted several times.
  const makers = id => plan.steps.filter(s => s.out.some(o => o.id === id));
  const oneLane = new Set(Object.keys(plan.flow).filter(id => makers(id).some(s => makers(id).length > 1 || s.out.length > 1)));
  let copies, rows, loose, known;
  do {
    known = oneLane.size;
    copies = Math.max(1, ...Object.entries(plan.flow).filter(([id]) => !data.items[id].fluid)
      .map(([id, f]) => Math.ceil(Math.max(f.supplied, f.made * (oneLane.has(id) ? 2 : 1)) / (tier.perSecond * FILL) - 1e-6)));
    ({ rows, loose } = prepare(data, plan, copies, tier.perSecond, maxWidth, oneLane));
  } while (oneLane.size > known);

  const grid = new Map(), entities = [], wires = [];
  const free = (x, y) => !grid.has(`${x},${y}`);
  const put = (name, x, y, props = {}, w = 1, h = 1) => {
    const e = { name, x, y, w, h, ...props };
    for (let i = 0; i < w; i++) for (let j = 0; j < h; j++) {
      if (!free(x + i, y + j)) throw new Error(`layout collision at ${x + i},${y + j}: ${name} on ${grid.get(`${x + i},${y + j}`).name}`);
      grid.set(`${x + i},${y + j}`, e);
    }
    entities.push(e);
    return e;
  };
  const belt = (x, y, dir, item) => put(tier.id, x, y, { dir, item });

  // 1. Stack the rows.
  let y = 3;
  for (const r of rows) { r.y = y - r.shape.top; y = r.y + r.shape.bottom + 2; }
  const yEnd = y + 1;

  // 2. Collect what every bus lane has to do.
  const lanes = new Map();
  const lane = id => {
    if (!lanes.has(id)) lanes.set(id, { id, fluid: !!data.items[id].fluid, taps: [], sends: [] });
    return lanes.get(id);
  };
  for (const r of rows) {
    for (const t of r.shape.taps) lane(t.id).taps.push(r.y + t.y);
    for (const t of r.shape.pipesIn) lane(t.id).taps.push(r.y + t.y);
    for (const t of [...r.shape.sends, ...r.shape.pipesOut]) lane(t.id).sends.push(r.y + t.y);
  }
  for (const i of plan.inputs) if (lanes.has(i.id)) lanes.get(i.id).in = i.rate;
  for (const [id, f] of Object.entries(plan.flow)) {
    const l = lanes.get(id);
    if (!l) continue;
    const byHand = sum(loose.flatMap(s => s.step.in.filter(i => i.id === id).map(i => i.n * s.step.runs)));
    const handMade = sum(loose.flatMap(s => s.step.out.filter(o => o.id === id).map(o => o.n * s.step.runs)));
    if (handMade || (!l.sends.length && !l.in)) l.in = (l.in ?? 0) + handMade;
    if (f.target) l.out = f.target;
    if (byHand) l.hand = byHand;
    if (f.surplus) l.surplus = f.surplus;
  }
  for (const l of lanes.values()) {
    const ys = [...l.taps, ...l.sends];
    l.top = l.in !== undefined ? 0 : Math.min(...ys);
    l.open = l.out || l.hand || l.surplus; // runs to the bottom edge
    l.bottom = l.open ? yEnd : Math.max(...ys);
  }

  // 3. Give lanes columns, reusing a column once its lane has ended.
  const columns = [];
  for (const l of [...lanes.values()].sort((a, b) => a.top - b.top || Math.min(...a.taps) - Math.min(...b.taps))) {
    let c = columns.findIndex(bottom => bottom + 2 < l.top);
    if (c < 0) c = columns.length;
    columns[c] = l.bottom;
    l.x = MARGIN + c * PITCH;
  }
  const bus = MARGIN + columns.length * PITCH, x0 = bus + GUTTER;

  // 4. Lanes, with a splitter above every tap except the last one.
  for (const l of lanes.values()) {
    if (l.fluid) { for (let v = l.top; v <= l.bottom; v++) put('pipe', l.x, v, { item: l.id }); continue; }
    const splits = new Set(l.taps.filter(t => l.open || t !== l.bottom).map(t => t - 1));
    for (let v = l.top; v <= l.bottom; v++) {
      if (splits.has(v)) put(tier.split, l.x, v, { dir: S, item: l.id }, 2, 1);
      else belt(l.x, v, !l.open && v === l.bottom ? E : S, l.id);
    }
  }

  // Horizontal belt from xs to xe that dives under whatever is in the way.
  const run = (v, xs, xe, item) => {
    const s = Math.sign(xe - xs) || 1, dir = s > 0 ? E : W, cost = new Map([[xs, 0]]), from = new Map();
    const relax = (a, b, c, via) => { if (c < (cost.get(b) ?? Infinity)) { cost.set(b, c); from.set(b, { a, via }); } };
    for (let x = xs; x !== xe; x += s) {
      if (!cost.has(x)) continue;
      const c = cost.get(x);
      if (!free(x + s, v)) continue;
      relax(x, x + s, c + 1);
      for (let d = 2; d <= tier.reach; d++) {
        const out = x + s + d * s;
        if ((xe - out) * s >= 0 && free(out, v)) relax(x, out, c + d + 4, x + s); // dearer than surface belts: inserters cannot reach underground
      }
    }
    if (!cost.has(xe)) throw new Error(`no belt path for ${item} at y=${v}`);
    const tiles = [];
    for (let x = xe; x !== xs; x = from.get(x).a) tiles.unshift({ x, via: from.get(x).via });
    belt(xs, v, dir, item);
    for (const t of tiles) {
      if (t.via === undefined) { belt(t.x, v, dir, item); continue; }
      put(tier.under, t.via, v, { dir, type: 'input', item });
      put(tier.under, t.x, v, { dir, type: 'output', item });
    }
  };
  const column = (x, a, b, item) => { for (let v = a; v !== b; v += Math.sign(b - a)) belt(x, v, b > a ? S : N, item); };

  // Pipe from a bus lane to the gutter: only pipe-to-ground inside the bus, so it never touches other lanes.
  const pipeRun = (v, xs, xe, item) => {
    const steps = new Map([[xs, 0]]), from = new Map();
    for (let x = xs; x < bus; x++) {
      if (!steps.has(x) || !free(x, v)) continue;
      for (let d = PIPE_REACH; d >= 1; d--) {
        if (x + d >= x0 || !free(x + d, v) || !free(x + d + 1, v)) continue;
        if (steps.get(x) + 1 < (steps.get(x + d + 1) ?? Infinity)) { steps.set(x + d + 1, steps.get(x) + 1); from.set(x + d + 1, x); }
      }
    }
    const end = [...steps.keys()].filter(x => x >= bus).sort((a, b) => steps.get(a) - steps.get(b) || a - b)[0];
    if (end === undefined) throw new Error(`no pipe path for ${item} at y=${v}`);
    for (let x = end; x !== xs; x = from.get(x)) {
      put('pipe-to-ground', from.get(x), v, { dir: W, item });
      put('pipe-to-ground', x - 1, v, { dir: E, item });
    }
    for (let x = end; x <= xe; x++) put('pipe', x, v, { item });
  };

  // 5. Machines first (their positions decide how far belts run), then the connections.
  const poles = [];
  const pole = (x, v) => { const e = put('medium-electric-pole', x, v); poles.push(e); return e; };
  const machineRow = (r, connect) => {
    const xs = [], gaps = [x0];
    let x = x0 + 1;
    for (let k = 0; k < r.machines; k++) {
      xs.push(x);
      x += r.size;
      if ((k + 1) % r.group === 0 || k === r.machines - 1) { if (r.size <= 5) gaps.push(x); x++; }
    }
    for (const mx of xs) {
      put(r.step.machine, mx, r.y + 1, { dir: r.port.dir, recipe: r.step.id, step: r.index, machine: true }, r.size, r.size);
      if (connect) connect(mx);
    }
    const mid = r.y + 1 + Math.floor((r.size - 1) / 2), heights = r.size > 5 ? [r.y, mid, r.y + r.size + 1] : [mid];
    let last = null;
    for (const g of gaps) for (const h of heights) {
      const p = pole(g, h);
      if (last) wires.push([last, p]);
      last = p;
      if (g === x0) (r.spine ??= []).push(p);
    }
    return xs.at(-1) + r.size - 1;
  };

  for (const r of rows) {
    const { shape, belts, port } = r, { ins } = belts, q = shape.q;
    let end = machineRow(r, mx => {
      const usedTop = new Set(port.ins.map(p => p.dx)), usedBottom = new Set(port.outs.map(p => p.dx));
      const slots = used => Array.from({ length: r.size }, (_, i) => i).filter(i => !used.has(i));
      const top = slots(usedTop), bottom = slots(usedBottom);
      const place = (list, v, kind, dir, filter) => { for (let k = 0; k < kind.n; k++) put(kind.name, mx + list.shift(), v, { dir, step: r.index, ...(filter && { filter }) }); };
      place(top, r.y, ins.near, N);
      place(top, r.y, ins.far, N);
      const filters = belts.outs.length > 1 ? belts.outs.map(o => o.id) : [];
      if (r.size <= 5) place(bottom, r.y + q, ins.out, N, filters[0]);
      place(bottom, r.y + q, ins.low, belts.outs.length > 1 ? N : S, filters[1]);
      for (const p of shape.pipesIn) {
        put('pipe-to-ground', mx + p.dx, r.y, { dir: S, item: p.id });
        put('pipe-to-ground', mx + p.dx, r.y + p.y + 1, { dir: N, item: p.id });
      }
      for (const p of shape.pipesOut) {
        put('pipe-to-ground', mx + p.dx, r.y + q, { dir: N, item: p.id });
        put('pipe-to-ground', mx + p.dx, r.y + p.y - 1, { dir: S, item: p.id });
      }
    });
    const inputEnd = end;
    if (r.pad) {
      put('cargo-landing-pad', x0 + 11, r.y + 2, { step: r.index }, 8, 8);
      const middle = pole(x0 + 5, r.y + q), right = pole(x0 + 10, r.y + q);
      wires.push([r.spine.at(-1), middle], [middle, right]);
      for (let k = 0; k < r.pad.n; k++) put(r.pad.name, x0 + 11 + k, r.y + q, { dir: N, step: r.index });
      end = x0 + 18;
    }
    for (const p of [...shape.pipesIn, ...shape.pipesOut]) pipeRun(r.y + p.y, lanes.get(p.id).x + 1, end, p.id);
    for (const t of shape.sends) {
      const { x } = lanes.get(t.id), v = r.y + t.y;
      if (!r.west) { run(v, end, x + 1, t.id); continue; }
      run(v, end, x - 1, t.id); // under the lane, turn around, join from the left
      belt(x - 2, v, N, t.id);
      belt(x - 2, v - 1, E, t.id);
      belt(x - 1, v - 1, E, t.id);
    }
    const joined = new Set();
    for (const t of shape.taps) {
      const from = lanes.get(t.id).x + 1, v = r.y + t.y, dest = r.y + t.dest;
      if (t.join === undefined) {
        if (v === dest) { run(v, from, inputEnd, t.id); continue; }
        run(v, from, bus + RISER - 1, t.id);
        column(bus + RISER, v, dest, t.id);
        run(dest, bus + RISER, inputEnd, t.id);
        continue;
      }
      const join = r.y + t.join, mix = shape.taps.filter(o => o.join === t.join).map(o => o.id);
      run(v, from, bus + JOIN - 1, t.id);
      belt(bus + JOIN, v, v < join ? S : N, t.id);
      if (joined.has(t.join)) continue;
      joined.add(t.join);
      if (join === dest) { run(join, bus + JOIN, inputEnd, mix); continue; }
      run(join, bus + JOIN, bus + RISER - 1, mix);
      column(bus + RISER, join, dest, mix);
      run(dest, bus + RISER, inputEnd, mix);
    }
  }

  // 6. Recipes the bus cannot feed automatically stand at the bottom, powered but without belts.
  let ly = yEnd + 2;
  for (const s of loose) {
    const r = { ...s, y: ly, group: s.size === 2 ? 3 : s.size === 3 ? 2 : 1, port: { dir: N }, loose: true };
    machineRow(r);
    rows.push(r);
    ly += s.size + 3;
  }

  // 7. One power grid: link the rows along the first pole column.
  for (let i = 1; i < rows.length; i++) {
    let a = rows[i - 1].spine.at(-1);
    const b = rows[i].spine[0];
    while (b.y - a.y > WIRE) {
      let v = a.y + WIRE;
      while (v > a.y && !free(x0, v)) v--;
      if (v === a.y) throw new Error('no room for a power pole');
      const p = pole(x0, v);
      wires.push([a, p]);
      a = p;
    }
    wires.push([a, b]);
  }

  // 8. Labels where belts and pipes enter or leave.
  const io = [], launched = rows.find(r => r.pad)?.belts.outs[0].id;
  for (const l of lanes.values()) {
    if (l.in !== undefined) io.push({ id: l.id, kind: 'in', rate: l.in / copies, x: l.x, y: 0 });
    for (const kind of ['out', 'hand', 'surplus']) if (l[kind]) io.push({ id: l.id, kind, rate: l[kind] / (l.id === launched ? 1 : copies), x: l.x, y: yEnd });
  }
  for (const key of new Set(io.map(p => `${p.x},${p.y}`))) {
    const p = io.find(o => `${o.x},${o.y}` === key);
    put('display-panel', p.x + 1, p.y, { item: p.id, label: p.kind });
  }

  const width = Math.max(...entities.map(e => e.x + e.w)), height = Math.max(...entities.map(e => e.y + e.h));
  return {
    copies, width, height, entities, wires, ports: io, padLimit: launched && plan.flow[launched].made > padLimit(tier.perSecond) ? padLimit(tier.perSecond) : null, loose: loose.map(l => l.step.id),
    rows: rows.map(r => ({ step: r.index, x: x0, y: r.y + 1, h: r.size, w: Math.max(...entities.filter(e => e.machine && e.step === r.index && e.y === r.y + 1).map(e => e.x + e.w)) - x0, machines: r.machines, loose: !!r.loose })),
  };
}
