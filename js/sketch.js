// Small hand-made builds for the tricks section. Same shape as layout(), so the map renderer and the
// blueprint export work on them unchanged.
export const N = 0, E = 4, S = 8, W = 12;
const STEP = { [N]: [0, -1], [E]: [1, 0], [S]: [0, 1], [W]: [-1, 0] };
const sizeOf = name => (['storage-tank', 'chemical-plant'].includes(name) || name.startsWith('assembling-machine') ? 3 : 1);

export function sketch(draw) {
  const entities = [], wires = [], ports = [];
  const put = (name, x, y, dir, props = {}, w = sizeOf(name), h = w) => { const e = { name, x, y, w, h, dir, ...props }; entities.push(e); return e; };
  const api = {
    put,
    // `n` belts from (x, y) in direction `dir`; returns the last one
    belt(x, y, dir, n = 1, item, kind = '') { let e; for (let i = 0; i < n; i++) e = put(`${kind}transport-belt`, x + STEP[dir][0] * i, y + STEP[dir][1] * i, dir, { item }); return e; },
    under(x, y, dir, d, item, kind = '') {
      put(`${kind}underground-belt`, x, y, dir, { type: 'input', item });
      put(`${kind}underground-belt`, x + STEP[dir][0] * d, y + STEP[dir][1] * d, dir, { type: 'output', item });
    },
    splitter(x, y, dir, extra, item) { return put('splitter', x, y, dir, { extra, item }, dir % 8 ? 1 : 2, dir % 8 ? 2 : 1); },
    machine(name, x, y, recipe, dir) { return put(name, x, y, dir, { recipe, machine: true }); },
    pole(x, y) { const p = put('medium-electric-pole', x, y); const near = entities.filter(e => e !== p && e.name === p.name && Math.hypot(e.x - x, e.y - y) <= 9); if (near.length) wires.push([near.sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y))[0], p]); return p; },
    wire(a, b, connector = 1) { wires.push([a, b, connector]); },
    port(kind, x, y, id) { ports.push({ kind, x, y, id }); },
  };
  draw(api);
  const minX = Math.min(...entities.map(e => e.x)), minY = Math.min(...entities.map(e => e.y));
  for (const o of [...entities, ...ports]) { o.x -= minX; o.y -= minY; }
  return { copies: 1, entities, wires, ports, rows: [], loose: [], width: Math.max(...entities.map(e => e.x + e.w)), height: Math.max(...entities.map(e => e.y + e.h)) };
}
