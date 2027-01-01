// Drawings and blueprints for the tricks, keyed by trick id (texts: data/tricks.json).
import { sketch, N, E, S, W } from './sketch.js';

const I = 'iron-plate', C = 'copper-plate', RIGHT = { output_priority: 'right' }, ONLY = { ...RIGHT, filter: { name: C, quality: 'normal', comparator: '=' } };

// Inserters are named by the side they pick up from, like in the game.
export const BUILDS = {
  'two-items-one-belt': sketch(b => {
    b.belt(0, 3, E, 2, I); b.belt(4, 3, W, 2, C); b.belt(2, 3, N, 4, [I, C]);
    b.port('in', 0, 3, I); b.port('in', 4, 3, C); b.port('out', 2, 0, I);
  }),
  'bus-tap-priority-cascade': sketch(b => {
    for (const x of [0, 1, 2, 3]) { b.belt(x, 6, N, x === 3 ? 2 : 3 + (x < 2) + (x < 1), I); b.belt(x, x < 2 ? 0 : x === 2 ? 1 : 2, N, x < 2 ? 1 : x, I); b.port('in', x, 6, I); b.port('out', x, 0, I); }
    b.splitter(3, 4, N, RIGHT, I); b.splitter(2, 3, N, RIGHT, I); b.splitter(1, 2, N, RIGHT, I); b.splitter(0, 1, N, RIGHT, I);
    b.belt(4, 3, E, 3, I); b.port('out', 6, 3, I);
  }),
  'priority-merge': sketch(b => {
    b.belt(0, 4, N, 2, I); b.belt(1, 4, N, 2, I); b.splitter(0, 2, N, { input_priority: 'left' }, I); b.belt(0, 1, N, 2, I);
    b.port('in', 0, 4, I); b.port('in', 1, 4, I); b.port('out', 0, 0, I);
  }),
  'splitter-filter': sketch(b => {
    b.belt(0, 4, N, 2, [I, C]); b.splitter(0, 2, N, ONLY, [I, C]); b.belt(0, 1, N, 2, I); b.belt(1, 1, E, 2, C); b.put('inserter', 3, 1, W, { item: C }); b.put('wooden-chest', 4, 1); b.pole(3, 2);
    b.port('in', 0, 4, [I, C]); b.port('out', 0, 0, I);
  }),
  'balancer-2-2-and-4-4': sketch(b => {
    for (const x of [0, 1, 2, 3]) { b.belt(x, 9, N, 1, I); b.belt(x, 0, N, 1, I); b.port('in', x, 9, I); b.port('out', x, 0, I); }
    b.splitter(0, 8, N, undefined, I); b.splitter(2, 8, N, undefined, I); b.belt(0, 7, N, 2, I); b.belt(3, 7, N, 2, I); b.splitter(1, 7, N, undefined, I);
    b.under(1, 6, N, 4, I); b.under(2, 6, N, 4, I); b.belt(0, 5, E, 1, I); b.belt(3, 5, W, 1, I); b.belt(1, 5, N, 1, I); b.belt(2, 5, N, 1, I);
    b.splitter(1, 4, N, undefined, I); b.belt(1, 3, W, 1, I); b.belt(2, 3, E, 1, I); b.belt(0, 3, N, 2, I); b.belt(3, 3, N, 2, I);
    b.splitter(0, 1, N, undefined, I); b.splitter(2, 1, N, undefined, I);
  }),
  'lane-balancer-3x3': sketch(b => {
    b.belt(1, 5, N, 2, I); b.splitter(0, 3, N, undefined, I); b.belt(0, 2, N, 1, I); b.belt(0, 1, E, 1, I); b.belt(1, 2, E, 1, I); b.belt(2, 2, N, 1, I); b.belt(2, 1, W, 1, I); b.belt(1, 1, N, 3, I);
    b.port('in', 1, 5, [I]); b.port('out', 1, -1, I);
  }),
  'underground-lane-filter': sketch(b => {
    b.belt(3, 3, N, 2, [I, C]); b.splitter(3, 1, N, undefined, [I, C]); b.under(3, 0, W, 1, C); b.belt(1, 0, W, 2, C); b.under(4, 0, E, 1, I); b.belt(6, 0, E, 2, I);
    b.port('in', 3, 3, [I, C]); b.port('out', 0, 0, C); b.port('out', 7, 0, I);
  }),
  'belt-weaving': sketch(b => {
    const R = ['electronic-circuit', 'plastic-bar'], Y = [I, C];
    b.belt(0, 1, E, 1, R, 'fast-'); b.under(1, 1, E, 3, R, 'fast-'); b.under(5, 1, E, 3, R, 'fast-'); b.belt(9, 1, N, 2, R, 'fast-');
    b.belt(2, 3, N, 2, Y); b.belt(2, 1, E, 1, Y); b.under(3, 1, E, 3, Y); b.under(7, 1, E, 3, Y); b.belt(11, 1, E, 1, Y);
    b.port('in', 0, 1, R); b.port('in', 2, 3, Y); b.port('out', 9, 0, R[0]); b.port('out', 11, 1, Y[0]);
  }),
  'circuit-3-2-direct-insertion': sketch(b => {
    b.belt(0, 1, E, 19, ['iron-plate', 'copper-plate']); b.belt(18, 7, W, 19, 'electronic-circuit');
    for (const x of [0, 8, 16]) { b.machine('assembling-machine-2', x, 3, 'copper-cable'); b.put('fast-inserter', x + 1, 2, N, { item: 'copper-plate' }); }
    for (const x of [4, 12]) { b.machine('assembling-machine-2', x, 3, 'electronic-circuit'); b.put('fast-inserter', x + 1, 2, N, { item: 'iron-plate' }); b.put('fast-inserter', x + 1, 6, N, { item: 'electronic-circuit' }); }
    for (const [x, y, dir] of [[3, 3, W], [3, 4, W], [7, 4, E], [11, 4, W], [15, 3, E], [15, 4, E]]) b.put('fast-inserter', x, y, dir, { item: 'copper-cable' });
    for (const x of [3, 7, 11, 15]) b.pole(x, 5);
    b.port('in', 0, 1, ['iron-plate', 'copper-plate']); b.port('out', 0, 7, 'electronic-circuit');
  }),
  'furnace-column-48': sketch(b => {
    b.belt(0, 0, E, 48, ['iron-ore', 'coal']); b.belt(0, 5, E, 48, 'iron-plate'); b.belt(0, 10, E, 48, ['iron-ore', 'coal']);
    for (let x = 0; x < 48; x += 2) {
      b.put('stone-furnace', x, 2, undefined, { machine: true }, 2); b.put('stone-furnace', x, 7, undefined, { machine: true }, 2);
      b.put('inserter', x, 1, N, { item: 'iron-ore' }); b.put('inserter', x, 4, N, { item: 'iron-plate' }); b.put('inserter', x, 6, S, { item: 'iron-plate' }); b.put('inserter', x, 9, S, { item: 'iron-ore' });
    }
    for (let x = 3; x < 48; x += 6) b.pole(x, 4);
    for (let x = 3; x < 48; x += 6) b.pole(x, 6);
    b.port('in', 0, 0, ['iron-ore', 'coal']); b.port('in', 0, 10, ['iron-ore', 'coal']); b.port('out', 47, 5, 'iron-plate');
  }),
  'four-ingredients-one-side': sketch(b => {
    b.belt(0, 0, E, 5, 'advanced-circuit'); b.put('inserter', 1, 1, S, { item: 'advanced-circuit' }); b.pole(3, 1);
    b.machine('assembling-machine-2', 0, 2, 'advanced-circuit'); b.put('inserter', 0, 5, S, { item: 'electronic-circuit' }); b.put('long-handed-inserter', 2, 5, S, { item: 'copper-cable' }); b.pole(3, 5);
    b.belt(0, 6, E, 5, ['electronic-circuit', 'plastic-bar']); b.belt(0, 7, E, 5, 'copper-cable');
    b.port('in', 0, 6, ['electronic-circuit', 'plastic-bar']); b.port('in', 0, 7, 'copper-cable'); b.port('out', 4, 0, 'advanced-circuit');
  }),
  'mall-chest-chain': sketch(b => {
    b.machine('assembling-machine-1', 0, 0, 'transport-belt'); b.put('inserter', 3, 1, W, { item: 'transport-belt' }); b.put('wooden-chest', 4, 1, undefined, { extra: { bar: 2 } }); b.put('inserter', 5, 1, W, { item: 'transport-belt' });
    b.machine('assembling-machine-1', 6, 0, 'underground-belt'); b.put('inserter', 9, 1, W, { item: 'underground-belt' }); b.put('wooden-chest', 10, 1, undefined, { extra: { bar: 1 } });
    b.put('inserter', 1, 3, S, { item: 'iron-plate' }); b.put('inserter', 7, 3, S, { item: 'iron-plate' }); b.belt(0, 4, E, 11, ['iron-plate', 'iron-gear-wheel']);
    b.pole(3, 2); b.pole(9, 2); b.port('in', 0, 4, ['iron-plate', 'iron-gear-wheel']);
  }),
  'limit-chest-red-x': sketch(b => { b.machine('assembling-machine-1', 0, 0, 'iron-gear-wheel'); b.put('inserter', 3, 1, W, { item: 'iron-gear-wheel' }); b.put('wooden-chest', 4, 1, undefined, { extra: { bar: 1 } }); b.pole(3, 0); }),
  'bot-mall-four-clicks': sketch(b => {
    b.put('requester-chest', 0, 1); b.put('inserter', 1, 1, W); b.machine('assembling-machine-2', 2, 0, 'fast-inserter');
    b.put('inserter', 5, 1, W, { item: 'fast-inserter', extra: { control_behavior: { connect_to_logistic_network: true, logistic_condition: { first_signal: { name: 'fast-inserter' }, constant: 100, comparator: '<' } } } });
    b.put('passive-provider-chest', 6, 1); b.pole(1, 0); b.pole(5, 0);
  }),
  'self-feeding-coal-drills': sketch(b => { for (const y of [0, 2]) { b.put('burner-mining-drill', 0, y, E, { machine: true }, 2); b.put('burner-mining-drill', 2, y, W, { machine: true }, 2); } }),
  'steam-ratio-2-0': sketch(b => {
    for (const x of [0, 7]) {
      for (const bx of [x, x + 4]) {
        for (const y of [0, 5]) b.put('steam-engine', bx, y, N, { machine: true }, 3, 5);
        b.put('boiler', bx, 10, N, { machine: true }, 3, 2); b.put('burner-inserter', bx + 1, 12, S, { item: 'coal' });
      }
      b.put('pipe', x + 3, 11, undefined, { item: 'water' }); b.pole(x + 3, 2); b.pole(x + 3, 8);
    }
    b.belt(0, 13, E, 14, 'coal'); b.port('in', 0, 13, 'coal'); b.port('water', -1, 11, 'water');
  }),
  'oil-cracking-pump-threshold': sketch(b => {
    const on = { circuit_enabled: true, circuit_condition: { first_signal: { type: 'fluid', name: 'heavy-oil' }, constant: 15000, comparator: '>' } };
    const tank = b.put('storage-tank', 0, 1, N), pump = b.put('pump', 3, 3, E, { extra: { control_behavior: on } }, 2, 1);
    b.wire(tank, pump); b.put('pipe', 5, 3, undefined, { item: 'heavy-oil' }); b.put('pipe', 7, 3, undefined, { item: 'water' });
    b.machine('chemical-plant', 5, 0, 'heavy-oil-cracking', S); b.pole(4, 2);
    b.port('water', 8, 3, 'water');
  }),
  'solar-block-12x12': sketch(b => {
    for (const x of [0, 3, 6, 9]) for (const y of [0, 3]) b.put('solar-panel', x, y, undefined, {}, 3);
    for (const [x, y] of [[0, 6], [0, 9], [9, 6]]) b.put('solar-panel', x, y, undefined, {}, 3);
    for (const x of [3, 5, 7]) for (const y of [6, 8, 10]) b.put(x === 5 && y === 8 ? 'substation' : 'accumulator', x, y, undefined, {}, 2);
    b.put('accumulator', 9, 9, undefined, {}, 2);
  }),
  'wall-with-flamethrowers': sketch(b => { // enemies come from the top; repeats every 12 tiles
    for (let x = 0; x < 12; x++) for (const y of [0, 1]) b.put('stone-wall', x, y);
    for (const x of [2, 8]) { b.put('gun-turret', x, 5, N, {}, 2); b.put('inserter', x, 7, S, { item: 'firearm-magazine' }); }
    b.put('flamethrower-turret', 5, 5, N, {}, 2, 3); b.put('pipe-to-ground', 4, 7, E, { item: 'crude-oil' }); b.put('pipe-to-ground', 7, 7, W, { item: 'crude-oil' });
    b.pole(3, 7); b.pole(10, 7); b.belt(0, 8, E, 12, 'firearm-magazine'); b.port('in', 0, 8, 'firearm-magazine');
  }),
};
