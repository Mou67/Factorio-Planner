import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { inflateSync } from 'node:zlib';
import { plan } from '../js/solver.js';
import { layout } from '../js/layout.js';
import { toBlueprint, encode } from '../js/blueprint.js';

const data = JSON.parse(fs.readFileSync(new URL('../data/factorio.json', import.meta.url)));
const STEP = { 0: [0, -1], 4: [1, 0], 8: [0, 1], 12: [-1, 0] };
const fluid = id => data.items[id].fluid;

// Follows every belt tile and inserter, the way the game would, and reports the first broken link.
function check(p, l) {
  const at = new Map();
  for (const e of l.entities) for (let i = 0; i < e.w; i++) for (let j = 0; j < e.h; j++) at.set(`${e.x + i},${e.y + j}`, e);
  const get = (x, y) => at.get(`${x},${y}`);
  const items = e => [e?.item].flat();
  const ends = new Set(l.ports.map(o => `${o.x},${o.y}`));
  for (const e of l.entities.filter(o => o.dir !== undefined && /belt|splitter/.test(o.name))) {
    const [dx, dy] = STEP[e.dir];
    if (e.type === 'input') {
      const reach = data.belts.find(b => b.under === e.name).reach;
      let d = 1;
      while (d <= reach && !(get(e.x + d * dx, e.y + d * dy)?.type === 'output' && get(e.x + d * dx, e.y + d * dy).dir === e.dir)) d++;
      assert.ok(d <= reach, `underground at ${e.x},${e.y} has no exit`);
      continue;
    }
    for (let i = 0; i < e.w; i++) {
      const next = get(e.x + i + dx, e.y + dy);
      if (next?.dir !== undefined && /belt|splitter/.test(next.name)) assert.ok(items(e).every(id => items(next).includes(id)), `${items(e)} runs into ${items(next)} at ${next.x},${next.y}`);
      else assert.ok(e.w === 1 && (ends.has(`${e.x},${e.y}`) || e.step === undefined), 'splitter output leads nowhere');
    }
  }
  const sides = new Map();
  for (const e of l.entities.filter(o => o.name.endsWith('inserter'))) {
    const far = e.name.startsWith('long') ? 2 : 1, [dx, dy] = STEP[e.dir];
    const from = get(e.x + dx * far, e.y + dy * far), to = get(e.x - dx * far, e.y - dy * far);
    const machine = from?.machine ? from : to;
    assert.ok(from && to && (machine?.machine || from.name === 'cargo-landing-pad'), `inserter at ${e.x},${e.y} misses`);
    const s = sides.get(machine) ?? sides.set(machine, { in: new Set(), out: new Set() }).get(machine);
    for (const id of items(from === machine ? to : from)) s[from === machine ? 'out' : 'in'].add(id);
  }
  for (const m of l.entities.filter(e => e.machine)) {
    const step = p.steps[m.step];
    if (l.loose.includes(step.id)) continue;
    for (const i of step.in) if (!fluid(i.id)) assert.ok(sides.get(m)?.in.has(i.id), `${step.id} gets no ${i.id}`);
    for (const o of step.out) if (!fluid(o.id) && m.w < 9) assert.ok(sides.get(m).out.has(o.id), `${step.id} cannot drop ${o.id}`);
    for (const f of [...step.in, ...step.out].filter(i => fluid(i.id))) {
      const ring = []; for (let x = m.x; x < m.x + m.w; x++) ring.push(get(x, m.y - 1), get(x, m.y + m.h));
      assert.ok(ring.some(e => e?.name === 'pipe-to-ground' && e.item === f.id), `${step.id} has no pipe for ${f.id}`);
    }
  }
  for (const [a, b] of l.wires) assert.ok(Math.hypot(a.x - b.x, a.y - b.y) <= 9, 'power pole out of reach');
}

const OPTS = {
  'early game': {},
  'late game': { belt: 'express-transport-belt', furnace: 'electric-furnace', assembler: 'assembling-machine-3' },
  'coal and steel': { belt: 'fast-transport-belt', furnace: 'steel-furnace', assembler: 'assembling-machine-1', oil: 'coal', kovarex: true },
};
for (const [name, opts] of Object.entries(OPTS)) for (const rate of [0.05, 3]) test(`every item, ${name}, ${rate}/s: belts, inserters and pipes connect`, () => {
  for (const id of Object.keys(data.items)) {
    const p = plan(data, [{ id, rate }], opts);
    if (!p?.steps.length) continue;
    try { check(p, layout(data, p)); } catch (e) { e.message = `${id}: ${e.message}`; throw e; }
  }
});

test('several products in one plan', () => {
  const packs = ['automation', 'logistic', 'military', 'chemical', 'production', 'utility'].map(k => ({ id: `${k}-science-pack`, rate: 0.75 }));
  const p = plan(data, packs, { belt: 'express-transport-belt', furnace: 'electric-furnace' });
  check(p, layout(data, p));
});

test('blueprint string decodes to the same entities', async () => {
  const p = plan(data, [{ id: 'plastic-bar', rate: 1 }]), l = layout(data, p);
  const { blueprint } = JSON.parse(inflateSync(Buffer.from((await encode(toBlueprint(data, l, 'x'))).slice(1), 'base64')));
  assert.equal(blueprint.entities.length, l.entities.length);
  assert.equal(blueprint.version, 562954250223616);
  const refinery = blueprint.entities.find(e => e.name === 'oil-refinery');
  assert.deepEqual([refinery.direction, refinery.recipe], [8, 'advanced-oil-processing']);
  for (const rate of [0.1, 1, 5, 12]) for (const belt of data.belts.map(b => b.id)) {
    const pad = toBlueprint(data, layout(data, plan(data, [{ id: 'space-science-pack', rate }], { belt })), 'x').blueprint.entities.find(e => e.name === 'cargo-landing-pad');
    assert.deepEqual([pad.position.x % 2, pad.position.y % 2], [0, 0], 'landing pad off the game grid');
  }
});

test('no row makes or takes more than its belt carries, and the landing pad serves every block', () => {
  for (const [id, perMinute, opts] of [['electronic-circuit', 270, { assembler: 'assembling-machine-3' }], ['copper-cable', 800, { assembler: 'assembling-machine-3' }], ['utility-science-pack', 180, { assembler: 'assembling-machine-3' }], ['heat-pipe', 300, { belt: 'fast-transport-belt', supplied: ['copper-plate', 'steel-plate'] }], ['iron-gear-wheel', 700, {}]]) {
    const p = plan(data, [{ id, rate: perMinute / 60 }], opts), l = layout(data, p), lane = data.belts.find(b => b.id === p.opts.belt).perSecond / 2;
    check(p, l);
    for (const r of l.rows.filter(o => !o.loose)) {
      const step = p.steps[r.step], all = l.rows.filter(o => o.step === r.step).reduce((s, o) => s + o.machines, 0), runs = step.runs / l.copies * r.machines / all;
      for (const o of step.out) if (!fluid(o.id)) assert.ok(o.n * runs <= lane + 1e-9, `${id}: a row of ${step.id} makes ${o.n * runs}/s on one lane`);
      for (const i of step.in) if (!fluid(i.id)) assert.ok(i.n * runs <= 2 * lane + 1e-9, `${id}: a row of ${step.id} needs ${i.n * runs}/s ${i.id}`);
    }
  }
  const pad = (perMinute, belt, supplied = ['processing-unit', 'low-density-structure', 'rocket-fuel', 'satellite']) => {
    const l = layout(data, plan(data, [{ id: 'space-science-pack', rate: perMinute / 60 }], { belt, supplied }));
    const box = l.entities.find(e => e.name === 'cargo-landing-pad'), out = l.entities.filter(e => e.name.endsWith('inserter') && e.y === box.y + 8 && e.x >= box.x);
    return [out.length, out[0].name, l.padLimit];
  };
  assert.deepEqual(pad(60, 'transport-belt'), [1, 'fast-inserter', null]);
  assert.deepEqual(pad(300, 'transport-belt'), [2, 'bulk-inserter', null]);
  assert.deepEqual(pad(600, 'transport-belt'), [2, 'bulk-inserter', 7.5]);
  assert.deepEqual(pad(300, 'transport-belt', []), [2, 'bulk-inserter', null]); // 35 blocks, one pad
});
