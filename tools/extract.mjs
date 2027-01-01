// Turns a Factorio `--dump-data` export into data/factorio.json and data/sprites.json.
// Usage: node tools/extract.mjs <data-raw-dump.json> <Factorio/data folder>
import fs from 'node:fs';
import path from 'node:path';

const [dump, gameData] = process.argv.slice(2);
if (!dump || !gameData) throw new Error('usage: node tools/extract.mjs <data-raw-dump.json> <Factorio/data folder>');
const raw = JSON.parse(fs.readFileSync(dump, 'utf8'));
const list = x => Object.values(x ?? {});

function locale(lang) {
  const names = {};
  for (const mod of ['core', 'base']) {
    let section = '';
    for (const line of fs.readFileSync(path.join(gameData, mod, 'locale', lang, `${mod}.cfg`), 'utf8').split(/\r?\n/)) {
      if (line.startsWith('[')) section = line.slice(1, -1);
      else if (line.includes('=')) names[`${section}.${line.slice(0, line.indexOf('='))}`] = line.slice(line.indexOf('=') + 1);
    }
  }
  return names;
}
const loc = { de: locale('de'), en: locale('en') };
function name(lang, id, place, sections) {
  for (const s of sections) for (const n of [id, place]) if (n && loc[lang][`${s}.${n}`]) return loc[lang][`${s}.${n}`];
  throw new Error(`no ${lang} name for ${id}`);
}

const protos = {};
for (const type of Object.values(raw)) for (const p of list(type)) if (p?.stack_size) protos[p.name] = { ...p, kind: 'item' };
for (const p of list(raw.fluid)) protos[p.name] = { ...p, kind: 'fluid' };

const kW = s => parseFloat(s) * { k: 1, M: 1000 }[s.replace(/[\d.]/g, '')[0]];
const expected = r => (r.amount ?? (r.amount_min + r.amount_max) / 2)
  * (r.shared_probability ? r.shared_probability.max - r.shared_probability.min : r.probability ?? 1);

const recipes = {};
for (const r of list(raw.recipe)) {
  const cats = r.categories ?? ['crafting'];
  if (r.hidden || cats.includes('parameters') || r.name === 'recipe-unknown' || r.name === 'rocket-part') continue;
  if (['fill-barrel', 'empty-barrel'].includes(r.subgroup)) continue;
  const side = (arr, io) => list(arr).map(i => {
    const o = { id: i.name, n: io === 'in' ? i.amount : +expected(i).toPrecision(6) };
    if (i.fluidbox_index) o.box = i.fluidbox_index;
    return o;
  });
  const out = side(r.results, 'out');
  const main = out.find(o => o.id === r.name) ?? out[0];
  const label = lang => loc[lang][`recipe-name.${r.name}`] ?? name(lang, main.id, protos[main.id].place_result, ['item-name', 'fluid-name', 'entity-name', 'equipment-name']);
  recipes[r.name] = { de: label('de'), en: label('en'), cats, time: r.energy_required ?? 0.5, in: side(r.ingredients, 'in'), out };
}
// Base-game space science: 100 rocket parts plus a satellite per launch.
const silo = raw['rocket-silo']['rocket-silo'];
const part = raw.recipe['rocket-part'];
recipes['space-science-pack'] = {
  de: loc.de['item-name.space-science-pack'], en: loc.en['item-name.space-science-pack'],
  cats: ['rocket-building'],
  // shortcut: ~41 s launch animation is the community-measured value, not in the prototype data
  time: part.energy_required * silo.rocket_parts_required + 41,
  in: [...list(part.ingredients).map(i => ({ id: i.name, n: i.amount * silo.rocket_parts_required })), { id: 'satellite', n: 1 }],
  out: list(raw.item.satellite.rocket_launch_products).map(i => ({ id: i.name, n: i.amount })),
};

const machines = {};
for (const type of ['assembling-machine', 'furnace', 'rocket-silo']) for (const e of list(raw[type])) {
  if (e.hidden) continue;
  const m = { de: loc.de[`entity-name.${e.name}`], en: loc.en[`entity-name.${e.name}`], cats: e.crafting_categories, speed: e.crafting_speed,
    size: Math.ceil(e.collision_box[1][0] - e.collision_box[0][0]), kW: kW(e.energy_usage) };
  if (e.energy_source.type === 'burner') m.burner = true;
  const boxes = list(e.fluid_boxes).filter(b => b?.pipe_connections);
  if (boxes.length) m.boxes = boxes.map(b => ({ io: b.production_type, x: b.pipe_connections[0].position[0], y: b.pipe_connections[0].position[1] }));
  machines[e.name] = m;
}

// Everything that appears in a recipe, plus things the map uses.
const items = {};
const groupOf = Object.fromEntries(list(raw['item-subgroup']).map(s => [s.name, { group: s.group, order: `${raw['item-group'][s.group].order}|${s.order}|${s.name}` }]));
const need = new Set(Object.values(recipes).flatMap(r => [...r.in, ...r.out].map(i => i.id)));
for (const id of need) {
  const p = protos[id];
  const sub = groupOf[p.subgroup ?? (p.kind === 'fluid' ? 'fluid' : 'other')];
  const place = p.place_result ?? p.place_as_equipment_result;
  const sections = p.kind === 'fluid' ? ['fluid-name'] : ['item-name', 'entity-name', 'equipment-name'];
  items[id] = { de: name('de', id, place, sections), en: name('en', id, place, sections), group: sub.group, sort: `${sub.order}|${p.order ?? ''}|${id}` };
  if (p.kind === 'fluid') items[id].fluid = true; else items[id].stack = p.stack_size;
}
const sorted = Object.fromEntries(Object.entries(items).sort((a, b) => (a[1].sort < b[1].sort ? -1 : 1)).map(([k, { sort, ...v }]) => [k, v]));

const belts = list(raw['transport-belt']).map(b => ({ id: b.name, perSecond: b.speed * 480,
  under: b.related_underground_belt, split: b.name.replace('transport-belt', 'splitter'),
  reach: raw['underground-belt'][b.related_underground_belt].max_distance }));
const drill = raw['mining-drill'];
const mining = {};
for (const r of list(raw.resource)) {
  const m = r.minable, id = m.result ?? m.results[0].name;
  const d = r.category === 'basic-fluid' ? drill.pumpjack : drill['electric-mining-drill'];
  mining[id] = { by: d.name, perSecond: d.mining_speed / m.mining_time * (m.results?.[0].amount ?? 1), kW: kW(d.energy_usage) };
  if (m.required_fluid) mining[id].needs = m.required_fluid;
}
mining.water = { by: 'offshore-pump', perSecond: raw['offshore-pump']['offshore-pump'].pumping_speed * 60, kW: kW(raw['offshore-pump']['offshore-pump'].energy_usage) };
// 1.8 MW heats water from 15 to 165 °C at 0.2 kJ per unit and degree.
mining.steam = { by: 'boiler', perSecond: kW(raw.boiler.boiler.energy_consumption) / (150 * 0.2), kW: 0 };
mining.wood = mining['raw-fish'] = mining['depleted-uranium-fuel-cell'] = null;

const entities = {};
for (const type of ['inserter', 'electric-pole', 'pipe', 'pipe-to-ground', 'transport-belt', 'underground-belt', 'splitter', 'mining-drill', 'offshore-pump', 'boiler', 'display-panel', 'cargo-landing-pad'])
  for (const e of list(raw[type])) entities[e.name] = { de: loc.de[`entity-name.${e.name}`], en: loc.en[`entity-name.${e.name}`] };

// Icons load from the official wiki by English name; these three files are named differently there.
sorted.rail.icon = 'Straight_rail';
recipes['heavy-oil-cracking'].icon = 'Heavy_oil_cracking';
recipes['light-oil-cracking'].icon = 'Light_oil_cracking';

// Where each picture sits in the game's sprite sheets: numbers and file names only, no artwork (see js/sprites.js).
const ENTITY = '__base__/graphics/entity/';
const sheetWidth = file => { const b = Buffer.alloc(24), fd = fs.openSync(path.join(gameData, 'base/graphics/entity', file)); fs.readSync(fd, b, 0, 24, 0); fs.closeSync(fd); return b.readUInt32BE(16); };
// Flattens layers and sheets; `column` picks one picture of a sheet that holds one per direction.
function flat(sprite, column = 0) {
  if (!sprite) return [];
  const parts = [sprite].flat().flatMap(o => o.layers ?? o.sheets ?? (o.sheet ? [o.sheet] : o.filename ? [o] : []));
  return parts.filter(o => o.blend_mode !== 'additive' && !o.draw_as_light).map(o => {
    const file = o.filename.replace(ENTITY, ''), w = o.width ?? o.size, h = o.height ?? o.size, W = sheetWidth(file);
    return { f: file, W, w, h, x: (o.x ?? 0) + column % Math.round(W / w) * w, y: o.y ?? 0, s: o.scale ?? 1, dx: o.shift?.[0] ?? 0, dy: o.shift?.[1] ?? 0,
      ...(o.frame_count > 1 && !column ? { n: o.frame_count, c: o.line_length || o.frame_count } : {}), ...(o.draw_as_shadow ? { shadow: 1 } : {}) };
  });
}
const DIRS = { 0: 'north', 4: 'east', 8: 'south', 12: 'west' };
const turned = (set, pick = x => x) => Object.fromEntries(Object.entries(DIRS).filter(([, d]) => set[d]).map(([k, d]) => [k, flat(pick(set[d]))]));
const columns = (sheet, prefix = '') => Object.fromEntries(Object.keys(DIRS).map((k, i) => [prefix + k, flat(sheet, i)]));
const pictures = {};
for (const b of belts) {
  const u = raw['underground-belt'][b.under].structure, sp = raw.splitter[b.split];
  pictures[b.id] = { 0: flat(raw['transport-belt'][b.id].belt_animation_set.animation_set), speed: raw['transport-belt'][b.id].speed };
  pictures[b.under] = { ...columns(u.direction_in, 'input'), ...columns(u.direction_out, 'output'), belt: b.id };
  pictures[b.split] = { ...turned(sp.structure), belt: b.id };
  for (const k of [4, 12]) pictures[b.split][k].push(...flat(sp.structure_patch[DIRS[k]]));
}
for (const n of ['inserter', 'fast-inserter', 'bulk-inserter', 'long-handed-inserter', 'burner-inserter']) {
  const i = raw.inserter[n];
  pictures[n] = { ...columns(i.platform_picture), base: flat(i.hand_base_picture), hand: flat(i.hand_closed_picture), turns: i.rotation_speed * 60 };
}
for (const type of ['assembling-machine', 'furnace']) for (const e of list(raw[type])) {
  if (!machines[e.name]) continue;
  const g = e.graphics_set, a = g.animation ?? g.idle_animation, glow = type === 'furnace' ? list(g.working_visualisations).flatMap(v => flat(v.animation)) : [];
  pictures[e.name] = a.north ? turned(a) : { 0: [...flat(a), ...glow] };
}
pictures['rocket-silo'] = { 0: ['shadow_sprite', 'hole_sprite', 'door_back_sprite', 'door_front_sprite', 'base_day_sprite', 'base_front_sprite'].flatMap(k => flat(silo[k])) };
pictures['cargo-landing-pad'] = { 0: flat(raw['cargo-landing-pad']['cargo-landing-pad'].graphics_set.picture).filter(l => !l.f.includes('emission')) };
const pipe = raw.pipe.pipe.pictures; // keyed by open sides: north 1, east 2, south 4, west 8
pictures.pipe = Object.fromEntries(['straight_vertical_single', 'ending_up', 'ending_right', 'corner_up_right', 'ending_down', 'straight_vertical', 'corner_down_right', 't_right', 'ending_left', 'corner_up_left', 'straight_horizontal', 't_up', 'corner_down_left', 't_left', 't_down', 'cross'].map((k, mask) => [mask, flat(pipe[k])]));
pictures['pipe-to-ground'] = turned(raw['pipe-to-ground']['pipe-to-ground'].pictures);
pictures['medium-electric-pole'] = { 0: flat(raw['electric-pole']['medium-electric-pole'].pictures) };
pictures['storage-tank'] = columns(raw['storage-tank']['storage-tank'].pictures.picture);
pictures.pump = turned(raw.pump.pump.animations);
pictures['steam-engine'] = turned(raw.generator['steam-engine'].pictures, p => p.animation);
pictures.boiler = Object.fromEntries(Object.entries(DIRS).map(([k, d]) => [k, [...flat(raw.boiler.boiler.pictures[d].structure), ...flat(raw.boiler.boiler.pictures[d].fire)]]));
pictures['wooden-chest'] = { 0: flat(raw.container['wooden-chest'].picture) };
for (const n of ['requester-chest', 'passive-provider-chest']) pictures[n] = { 0: flat(raw['logistic-container'][n].robot_door.animation) };
pictures['burner-mining-drill'] = turned(raw['mining-drill']['burner-mining-drill'].graphics_set.animation);
pictures['solar-panel'] = { 0: flat(raw['solar-panel']['solar-panel'].picture) };
pictures.accumulator = { 0: flat(raw.accumulator.accumulator.chargable_graphics.picture) };
pictures.substation = { 0: flat(raw['electric-pole'].substation.pictures) };
// shortcut: walls only as a horizontal line and turrets only facing north, extend when a trick draws them differently.
const untinted = l => !l.f.includes('mask');
const gun = raw['ammo-turret']['gun-turret'], flame = raw['fluid-turret']['flamethrower-turret'];
pictures['stone-wall'] = { 0: flat(raw.wall['stone-wall'].pictures.straight_horizontal) };
pictures['gun-turret'] = { 0: [...flat(gun.graphics_set.base_visualisation.animation), ...flat(gun.folded_animation)].filter(untinted) };
pictures['flamethrower-turret'] = { 0: [...flat(flame.graphics_set.base_visualisation.animation.north), ...flat(flame.folded_animation.north)].filter(untinted) };
fs.writeFileSync(new URL('../data/sprites.json', import.meta.url), JSON.stringify(pictures));
console.log(new Set(Object.values(pictures).flatMap(p => Object.values(p).flat()).map(l => l.f).filter(Boolean)).size, 'sprite files listed');

const version = JSON.parse(fs.readFileSync(path.join(gameData, 'base', 'info.json'), 'utf8')).version;
const groups = Object.fromEntries(['logistics', 'production', 'intermediate-products', 'combat', 'fluids'].map(g => [g, { de: loc.de[`item-group-name.${g}`], en: loc.en[`item-group-name.${g}`] }]));
const coalMJ = parseFloat(raw.item.coal.fuel_value);
fs.writeFileSync(new URL('../data/factorio.json', import.meta.url), JSON.stringify({ version, coalMJ, groups, items: sorted, recipes, machines, belts, mining, entities }));
console.log(version, Object.keys(items).length, 'items', Object.keys(recipes).length, 'recipes', Object.keys(machines).length, 'machines');
