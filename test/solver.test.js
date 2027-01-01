import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { plan } from '../js/solver.js';

const data = JSON.parse(fs.readFileSync(new URL('../data/factorio.json', import.meta.url)));
const step = (p, id) => p.steps.find(s => s.id === id);
const input = (p, id) => p.inputs.find(i => i.id === id).rate;
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-6 * Math.max(1, Math.abs(b)), `${a} should be ${b}`);

test('electronic circuits: the 3:2 cable ratio', () => {
  const p = plan(data, [{ id: 'electronic-circuit', rate: 1 }], { assembler: 'assembling-machine-1', furnace: 'electric-furnace' });
  near(step(p, 'electronic-circuit').machines, 1);
  near(step(p, 'copper-cable').machines, 1.5);
  near(step(p, 'iron-plate').machines, 1.6);
  near(step(p, 'copper-plate').machines, 2.4);
  near(input(p, 'iron-ore'), 1);
  near(input(p, 'copper-ore'), 1.5);
});

test('stone furnaces burn 90 kW of coal', () => {
  const p = plan(data, [{ id: 'iron-plate', rate: 0.3125 }], { furnace: 'stone-furnace' });
  near(step(p, 'iron-plate').machines, 1);
  near(input(p, 'coal'), 90 / 4000);
});

test('advanced oil: everything cracked to petroleum leaves no surplus', () => {
  const p = plan(data, [{ id: 'petroleum-gas', rate: 19.5 }]);
  near(input(p, 'crude-oil'), 20); // 100 crude → 55 + (45 + 25·¾)·⅔ = 97.5 petroleum
  assert.ok(Object.values(p.flow).every(f => !f.surplus));
});

test('lubricant alone reports the by-products as surplus', () => {
  const p = plan(data, [{ id: 'lubricant', rate: 1 }]);
  assert.ok(p.flow['petroleum-gas'].surplus > 0 || p.flow['light-oil'].surplus > 0);
});

test('supplied items are not produced', () => {
  const p = plan(data, [{ id: 'electronic-circuit', rate: 1 }], { supplied: ['iron-plate', 'copper-plate'] });
  assert.deepEqual(p.steps.map(s => s.id).sort(), ['copper-cable', 'electronic-circuit']);
});

test('tiny and huge rates scale linearly', () => {
  const [a, b] = [1e-5, 1e4].map(rate => plan(data, [{ id: 'utility-science-pack', rate }]));
  assert.equal(a.steps.length, b.steps.length);
  near(input(b, 'iron-ore') / 1e9, input(a, 'iron-ore'));
});

test('every item can be planned, balances out, and lists producers first', () => {
  for (const opts of [{}, { oil: 'basic', furnace: 'electric-furnace', assembler: 'assembling-machine-3' }, { oil: 'coal', kovarex: true, assembler: 'assembling-machine-1' }]) {
    const loops = opts.oil === 'coal' || opts.kovarex;
    for (const id of Object.keys(data.items)) {
      const p = plan(data, [{ id, rate: 1 }], opts);
      if (!p) { assert.equal(opts.oil, 'basic', `${id} has no plan`); continue; }
      for (const [item, f] of Object.entries(p.flow)) assert.ok(f.made + f.supplied - f.used - f.target > -1e-6 * (1 + f.used), `${id}: short of ${item}`);
      const seen = new Set(p.inputs.map(i => i.id));
      for (const s of p.steps) {
        for (const i of s.in) assert.ok(seen.has(i.id) || loops, `${id}: ${s.id} listed before its ${i.id}`);
        for (const o of s.out) seen.add(o.id);
      }
    }
  }
});
