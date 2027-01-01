import { plan as makePlan, count, DEFAULTS, machineFor } from './solver.js';
import { layout as makeLayout } from './layout.js';
import { toBlueprint, encode } from './blueprint.js';
import { createMap } from './map.js';
import { drawFlow } from './flow.js';
import { icon } from './icons.js';
import { TEXT, parseRate, validRate } from './text.js';
import { TRICKS, TOPICS } from './tricks.js';
import { complete, fromFolder, fromList, loaded, restore, take } from './sprites.js';

const PLATES = ['iron-plate', 'copper-plate', 'steel-plate', 'stone-brick'];
const $ = id => document.getElementById(id);
const data = await (await fetch('data/factorio.json')).json();

// ---------- state, mirrored in the address so a plan can be shared as a link ----------
const pick = (value, allowed, fallback) => (allowed.includes(value) ? value : fallback);
const belts = data.belts.map(b => b.id);
const assemblers = ['assembling-machine-1', 'assembling-machine-2', 'assembling-machine-3'];
const furnaces = ['stone-furnace', 'steel-furnace', 'electric-furnace'];

function read() {
  const q = new URLSearchParams(location.hash.slice(1));
  const targets = (q.get('t') ?? '').split(',').map(t => t.split(':')).filter(([id]) => Object.hasOwn(data.items, id))
    .map(([id, rate]) => ({ id, perMinute: validRate(rate) ?? 60 }));
  return {
    targets: targets.length ? targets : [{ id: 'automation-science-pack', perMinute: 60 }],
    assembler: pick(q.get('a'), assemblers, DEFAULTS.assembler),
    furnace: pick(q.get('f'), furnaces, DEFAULTS.furnace),
    belt: pick(q.get('b'), belts, DEFAULTS.belt),
    oil: pick(q.get('o'), ['advanced', 'basic', 'coal'], DEFAULTS.oil),
    kovarex: q.get('k') === '1',
    supplied: (q.get('s') ?? '').split(',').filter(id => Object.hasOwn(data.items, id)),
    lang: pick(q.get('l'), ['de', 'en'], navigator.language.startsWith('de') ? 'de' : 'en'),
  };
}
function write() {
  const s = state, q = new URLSearchParams({ t: s.targets.map(t => `${t.id}:${t.perMinute}`).join(','), a: s.assembler, f: s.furnace, b: s.belt, o: s.oil, l: s.lang });
  if (s.kovarex) q.set('k', 1);
  if (s.supplied.length) q.set('s', s.supplied.join(','));
  history.replaceState(null, '', `#${decodeURIComponent(q)}`);
}
let state = read(), current = null, sheet = null, tab = 'map', topic = 'all';

// ---------- small helpers ----------
const t = (key, ...args) => { const v = TEXT[state.lang][key]; return typeof v === 'function' ? v(...args) : v; };
const num = (n, digits = n < 10 ? 2 : n < 100 ? 1 : 0) => n.toLocaleString(state.lang, { maximumFractionDigits: n > 0 && n < 0.01 ? 5 : digits });
const thing = id => data.items[id] ?? data.machines[id] ?? data.entities[id] ?? data.recipes[id];
const label = id => thing(id)[state.lang];
const perMin = rate => t('perMinute', num(rate * 60));
function h(tag, props = {}, ...children) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (k in e && k !== 'list' && k !== 'form') e[k] = v;
    else e.setAttribute(k, v);
  }
  e.append(...children.flat().filter(c => c !== null && c !== undefined && c !== false));
  return e;
}
// Rebuilding a part of the page must not throw keyboard users back to the top: focus the control at the same place again.
function keepFocus(root, render) {
  const controls = () => [...root.querySelectorAll('button, select, input')], at = controls().indexOf(document.activeElement);
  render();
  if (at >= 0) (controls()[at] ?? controls().at(-1))?.focus({ preventScroll: true });
}
const button = (text, onclick, props = {}) => h('button', { type: 'button', onclick, ...props }, text);
const blueprintText = (layout, name) => encode(toBlueprint(data, layout, name, Object.fromEntries(Object.keys(data.items).map(id => [id, label(id)]))));
const copyButton = (text, status, props) => button(t('copy'), async () => {
  try { await navigator.clipboard.writeText(await text()); status.textContent = `${t('copied')}. ${t('howto')}`; } catch { status.textContent = t('copyFail'); }
}, props);

// ---------- map ----------
const map = createMap($('map'), data, {
  covered() {
    const b = $('titleblock');
    return b.hidden || getComputedStyle(b).position !== 'absolute' ? { w: 0, h: 0 } : { w: b.offsetWidth, h: b.offsetHeight };
  },
  onHover(e, x, y) {
    const tip = $('tip');
    tip.hidden = !e;
    if (!e) return;
    const s = e.step !== undefined ? current.steps[e.step] : null;
    const about = e.machine ? `${t('makesHere')} ${label(data.recipes[e.recipe] && !data.items[e.recipe] ? e.recipe : s.id)}`
      : e.item && e.name !== 'display-panel' ? `${t('carries')} ${[e.item].flat().map(label).join(' + ')}` : e.item ? label(e.item) : '';
    tip.replaceChildren(h('strong', {}, label(e.name)), about && h('span', {}, about));
    const box = $('sheet').getBoundingClientRect(), m = $('map').getBoundingClientRect();
    tip.style.left = `${Math.min(x + 16, m.width - tip.offsetWidth - 8)}px`;
    tip.style.top = `${Math.min(y + 16, m.height - tip.offsetHeight - 8) + m.top - box.top}px`;
  },
});

// ---------- rendering ----------
function renderTargets() {
  $('targets').replaceChildren(h('span', { className: 'want' }, t('want')),
    ...state.targets.map((target, i) => h('span', { className: 'target' },
      h('button', { type: 'button', className: 'product', title: t('change'), onclick: () => openCatalog(i) }, icon(data.items[target.id]), h('span', {}, label(target.id))),
      h('input', { type: 'text', inputMode: 'decimal', value: String(target.perMinute).replace('.', state.lang === 'de' ? ',' : '.'), 'aria-label': `${label(target.id)} ${t('perMin')}`,
        oninput: e => { const rate = parseRate(e.target.value, state.lang); e.target.setAttribute('aria-invalid', rate === null); if (rate !== null) { target.perMinute = rate; later(); } } }),
      h('span', { className: 'unit', 'aria-hidden': 'true' }, '/min'),
      state.targets.length > 1 && button('×', () => { state.targets.splice(i, 1); update(true); }, { className: 'drop', title: t('remove'), ariaLabel: `${t('remove')}: ${label(target.id)}` }))),
    button('+', () => openCatalog(state.targets.length), { className: 'add', title: t('addTarget'), ariaLabel: t('addTarget') }));
}

function renderSettings() {
  const select = (name, key, options) => h('label', {}, h('span', {}, name),
    h('select', { onchange: e => { state[key] = e.target.value; update(key === 'lang'); } }, options.map(([value, text]) => h('option', { value, selected: state[key] === value }, text))));
  const look = h('label', {}, h('span', {}, t('look')), h('select', { onchange: e => setLook(e.target.value) }, [['drawing', t('lookDrawing')], ['game', t('lookGame')]].map(([value, text]) => h('option', { value, selected: value === (inGameLook() ? 'game' : 'drawing') }, text))));
  const check = (name, checked, set) => h('label', { className: 'check' }, h('input', { type: 'checkbox', checked, onchange: e => { set(e.target.checked); update(); } }), h('span', {}, name));
  const has = id => current?.flow[id];
  $('settings').replaceChildren(...[
    select(t('belt'), 'belt', belts.map(id => [id, label(id)])),
    select(t('assembler'), 'assembler', assemblers.map(id => [id, label(id)])),
    select(t('furnace'), 'furnace', furnaces.map(id => [id, label(id)])),
    select(t('oil'), 'oil', [['advanced', t('oilAdvanced')], ['basic', t('oilBasic')], ['coal', t('oilCoal')]]),
    check(t('plates'), PLATES.every(id => state.supplied.includes(id)), on => { state.supplied = [...state.supplied.filter(id => !PLATES.includes(id)), ...(on ? PLATES : [])]; }),
    (has('uranium-235') || state.kovarex) && check(t('kovarex'), state.kovarex, on => { state.kovarex = on; }),
    look,
    select(t('language'), 'lang', [['de', 'Deutsch'], ['en', 'English']]),
    button('◐', toggleTheme, { className: 'theme', title: t('theme'), ariaLabel: t('theme') }),
  ].filter(Boolean));
}

// Machines actually standing on the map (all blocks together); it can be a few more than the exact need.
const placed = (s, index) => (sheet ? sheet.entities.filter(e => e.machine && e.step === index).length * sheet.copies : count(s.machines));
const product = s => (s.out.length === 1 || data.items[s.id] ? s.out[0].id : s.id);

function renderParts() {
  const root = $('parts');
  if (!current) { root.replaceChildren(h('h2', {}, t('parts')), h('p', { className: 'message' }, t('noPlan'))); return; }
  const raw = !current.steps.length;
  const totals = new Map();
  current.steps.forEach((s, i) => totals.set(s.machine, (totals.get(s.machine) ?? 0) + placed(s, i)));
  const out = [h('h2', {}, t('parts'))];
  if (raw) out.push(h('p', { className: 'message' }, t('onlyRaw')));
  else {
    out.push(h('h3', {}, t('machines')), h('ul', { className: 'totals' }, [...totals].sort((a, b) => b[1] - a[1]).map(([id, n]) => h('li', {}, h('b', {}, num(n, 0)), icon(thing(id)), h('span', {}, label(id))))));
    out.push(h('h3', {}, t('perProduct')), h('p', { className: 'hint' }, t('supplyHint')), h('ul', { className: 'steps' }, current.steps.map((s, i) => [s, i]).reverse().map(([s, i]) => {
      const made = product(s), target = state.targets.some(x => s.out.some(o => o.id === x.id));
      const row = h('li', { onpointerenter: () => map.focus(i), onpointerleave: () => map.focus(null) },
        h('b', {}, num(placed(s, i), 0)),
        h('button', { type: 'button', className: 'step', onclick: () => { show('map'); map.goTo(i); } }, icon(thing(made)),
          h('span', { className: 'what' }, h('strong', {}, label(s.id)), h('small', {}, label(s.machine) + (Math.abs(placed(s, i) - s.machines) > 0.005 ? `, ${t('exact', num(s.machines))}` : ''))),
          h('span', { className: 'rate' }, perMin(s.out[0].n * s.runs))),
        !target && s.out.length === 1 && button('⤓', () => { state.supplied.push(s.out[0].id); update(); }, { className: 'swap', title: t('supply'), ariaLabel: `${label(s.id)}: ${t('supply')}` }));
      return row;
    })));
  }
  const made = new Set(Object.values(data.recipes).flatMap(r => r.out.map(o => o.id)));
  out.push(h('h3', {}, t('inputs')), h('ul', { className: 'steps inputs' }, [...current.inputs].sort((a, b) => b.rate - a.rate).map(i => {
    const m = !state.supplied.includes(i.id) && data.mining[i.id];
    return h('li', {}, h('div', { className: 'step' }, icon(thing(i.id)), h('span', { className: 'what' }, h('strong', {}, label(i.id)), m && h('small', {}, t('miners', num(count(i.rate / m.perSecond), 0), label(m.by)))), h('span', { className: 'rate' }, perMin(i.rate))),
      state.supplied.includes(i.id) && made.has(i.id) && button('⚒', () => { state.supplied = state.supplied.filter(x => x !== i.id); update(); }, { className: 'swap', title: t('build'), ariaLabel: `${label(i.id)}: ${t('build')}` }));
  })));
  if (!raw) {
    const extras = new Map();
    for (const e of sheet?.entities ?? []) if (!e.machine) extras.set(e.name, (extras.get(e.name) ?? 0) + sheet.copies);
    out.push(h('h3', {}, t('extras')), h('ul', { className: 'totals small' },
      [...extras].sort((a, b) => b[1] - a[1]).map(([id, n]) => h('li', {}, h('b', {}, num(n, 0)), icon(thing(id)), h('span', {}, label(id)))),
      h('li', { className: 'power' }, h('b', {}, current.powerKW >= 1000 ? `${num(current.powerKW / 1000)} MW` : `${num(current.powerKW, 0)} kW`), h('span', {}, t('power')))));
  }
  root.replaceChildren(...out);
}

function notes() {
  if (!current || !sheet) return [];
  const list = [], ids = current.steps.map(s => s.id);
  if (sheet.copies > 1) list.push(t('noteCopies', num(sheet.copies, 0), label(state.belt)) + (state.belt !== belts.at(-1) ? ` ${t('noteFaster')}` : ''));
  for (const id of sheet.loose) list.push(t('noteLoose', label(id)));
  for (const [id, f] of Object.entries(current.flow)) if (f.surplus) list.push(t('noteSurplus', label(id), perMin(f.surplus)));
  if (ids.includes('coal-liquefaction')) list.push(t('noteCoalStart'));
  if (ids.includes('space-science-pack')) list.push(t('noteLaunch'));
  if (sheet.padLimit) list.push(t('notePad', perMin(sheet.padLimit)));
  if (current.inputs.some(i => i.id === 'uranium-ore')) list.push(t('noteAcid'));
  if (current.steps.length > 6) list.push(t('noteWarmup'));
  return list;
}

function renderTitleBlock() {
  const block = $('titleblock');
  if (!sheet) return;
  const name = state.targets.map(x => label(x.id)).join(' + ');
  const status = h('p', { className: 'status', role: 'status' }, t('howto'));
  const text = () => blueprintText(sheet, name);
  const copy = copyButton(text, status, { className: 'primary' });
  const save = button(t('save'), async () => saveFile(await text(), state.targets.map(x => x.id).join('+')));
  const list = notes();
  block.replaceChildren(h('h2', {}, name),
    h('dl', {}, h('div', {}, h('dt', {}, t('size')), h('dd', {}, t('tiles', sheet.width, sheet.height))), h('div', {}, h('dt', {}, t('copies')), h('dd', {}, sheet.copies > 1 ? t('times', num(sheet.copies, 0)) : t('once'))), h('div', {}, h('dt', {}, t('version')), h('dd', {}, data.version))),
    list.length ? h('ul', { className: 'notes' }, list.map(n => h('li', {}, n))) : '', h('div', { className: 'actions' }, copy, save), status);
}
function saveFile(text, name) {
  const a = h('a', { href: URL.createObjectURL(new Blob([text], { type: 'text/plain' })), download: `${name}.txt` });
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

// ---------- the game's own graphics, lent by the visitor ----------
let look = null; // localStorage throws when the browser blocks site data
try { look = localStorage.getItem('look'); } catch { /* asks again next time */ }
const inGameLook = () => loaded() && look !== 'drawing';
const stills = new Map(); // one drawing per trick, kept so that they are not built again and again
const applyLook = () => { for (const m of [map, ...[...stills.values()].map(s => s.map)]) m.real(inGameLook()); $('sheet').classList.toggle('in-game', inGameLook()); $('lend').hidden = loaded(); };
function setLook(value, ask = true) {
  look = value;
  try { localStorage.setItem('look', value); } catch { /* lasts until the page is closed */ }
  applyLook();
  keepFocus($('settings'), renderSettings);
  if (ask && value === 'game' && !complete()) askForGraphics();
}
// setTheme and system live in index.html. The colour of the system is stored as '', so the page keeps following it.
function toggleTheme() {
  const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
  setTheme(next === (system.matches ? 'dark' : 'light') ? '' : next);
  try { localStorage.setItem('theme', setTheme.choice); } catch { /* lasts until the page is closed */ }
}
function askForGraphics() {
  const dialog = $('graphics'), status = h('p', { role: 'status', className: 'message', hidden: true });
  const use = async open => {
    status.hidden = false;
    status.textContent = t('graphicsReading');
    if (!await take(open)) { status.textContent = t('graphicsMissing'); return; }
    dialog.close();
    setLook('game', false);
  };
  const input = h('input', { type: 'file', webkitdirectory: true, hidden: true, onchange: e => use(fromList(e.target.files)) });
  dialog.ondragover = e => e.preventDefault();
  dialog.ondrop = e => { e.preventDefault(); const entry = e.dataTransfer.items[0]?.webkitGetAsEntry(); use(entry?.isDirectory ? fromFolder(entry) : () => null); };
  const marked = text => text.split('`').map((part, i) => (i % 2 ? h('code', {}, part) : part));
  const system = /mac|linux/i.exec(navigator.platform)?.[0].toLowerCase() ?? 'windows';
  dialog.replaceChildren(h('h2', {}, t('graphicsTitle')), h('p', {}, t('graphicsIntro')),
    h('div', {}, Object.entries(t('graphicsSteps')).map(([name, steps]) => h('details', { name: 'system', open: name.toLowerCase() === system }, h('summary', {}, name),
      h('ol', {}, steps.map(step => h('li', {}, marked(step))))))), h('p', {}, marked(t('graphicsOr'))),
    h('div', { className: 'actions' }, button(t('graphicsPick'), () => input.click(), { className: 'primary' }), button(t('close'), () => dialog.close())), input, status, h('p', { className: 'hint' }, t('graphicsNote')));
  dialog.showModal();
}

// ---------- tricks ----------
const inPlan = id => !!current?.flow[id] || !!current?.steps.some(s => s.machine === id || s.id === id);
// Wiki page title, number of the developer blog post, otherwise the site.
const sourceName = url => {
  const { hostname, pathname } = new URL(url), last = decodeURIComponent(pathname.split('/').at(-1)).replaceAll('_', ' ');
  return hostname === 'wiki.factorio.com' ? last : /^fff-\d+$/.test(last) ? last.toUpperCase() : hostname;
};
function renderTricks() {
  const fits = trick => !!trick.fits?.some(inPlan);
  const shown = TRICKS.filter(x => topic === 'all' || (topic === 'plan' ? fits(x) : x.topic === topic)).sort((a, b) => fits(b) - fits(a));
  const choice = (id, name) => button(name, () => { topic = id; keepFocus($('tricks'), renderTricks); $('tricks').scrollTop = 0; }, { ariaPressed: topic === id });
  $('tricks').replaceChildren(h('div', { className: 'topics', role: 'group', 'aria-label': t('topics') }, choice('all', t('allTricks')), choice('plan', t('planTricks')), Object.entries(TOPICS).map(([id, name]) => choice(id, name[state.lang]))),
    ...(shown.length ? shown.map(trick => {
      const text = trick[state.lang], build = trick.build, canvas = build && still(trick);
      const status = h('p', { className: 'hint', role: 'status' });
      return h('article', { className: build ? (build.width > 12 ? 'trick wide' : 'trick') : 'trick plain' }, canvas && h('figure', {}, canvas),
        h('div', {}, h('h2', {}, text.title), fits(trick) && h('p', { className: 'fits' }, t('fitsPlan')), h('p', {}, text.when), h('ol', {}, text.steps.map(step => h('li', {}, step))), h('p', {}, text.why),
          build && h('div', { className: 'actions' }, copyButton(() => blueprintText(build, text.title), status), button(t('save'), async () => saveFile(await blueprintText(build, text.title), trick.id))), build && status,
          trick.sources.length > 0 && h('p', { className: 'hint' }, `${t('sources')}: `, trick.sources.flatMap((url, i) => [i ? ', ' : '', h('a', { href: url, target: '_blank', rel: 'noopener' }, sourceName(url))]))));
    }) : [h('p', { className: 'message' }, t('noTricks'))]));
}
function still({ id, build, ...trick }) {
  if (!stills.has(id)) {
    const canvas = h('canvas', { role: 'img', style: `aspect-ratio:${build.width + 1}/${build.height + 1};max-width:${(build.width + 1) * 28}px` }), drawing = createMap(canvas, data, { still: true });
    drawing.show(build, { port: () => '', row: () => '' });
    drawing.real(inGameLook());
    stills.set(id, { canvas, map: drawing });
  }
  const { canvas } = stills.get(id);
  canvas.setAttribute('aria-label', trick[state.lang].title);
  return canvas;
}

function show(next) {
  tab = next;
  $('map').hidden = $('zoom').hidden = tab !== 'map';
  $('flow').hidden = tab !== 'flow';
  $('tricks').hidden = tab !== 'tricks';
  $('titleblock').hidden = !sheet || tab !== 'map';
  for (const b of $('views').children) b.setAttribute('aria-selected', b.dataset.tab === tab);
  if (tab === 'map') map.resize();
  if (tab === 'tricks') renderTricks();
}

function renderChrome() {
  document.documentElement.lang = state.lang;
  document.title = `${state.targets.map(x => label(x.id)).join(' + ')} | ${t('title')}`;
  $('views').replaceChildren(...['map', 'flow', 'tricks'].map(id => button(t(id), () => show(id), { role: 'tab', 'data-tab': id })));
  $('lend').textContent = t('graphicsTitle');
  $('zoom').replaceChildren(button('+', map.zoomIn, { ariaLabel: t('zoomIn'), title: t('zoomIn') }), button('−', map.zoomOut, { ariaLabel: t('zoomOut'), title: t('zoomOut') }), button('⤢', map.fit, { ariaLabel: t('fit'), title: t('fit') }));
  $('map').setAttribute('aria-label', t('mapLabel'));
  show(tab);
}

let timer;
const later = () => { clearTimeout(timer); timer = setTimeout(update, 200); };
function update(targetsChanged) {
  clearTimeout(timer);
  write();
  current = makePlan(data, state.targets.map(x => ({ id: x.id, rate: x.perMinute / 60 })), state);
  sheet = null;
  let failed = false;
  if (current?.steps.length) try { sheet = makeLayout(data, current); } catch (e) { console.error(e); failed = true; }
  if (targetsChanged === true) keepFocus($('targets'), renderTargets);
  keepFocus($('settings'), renderSettings);
  keepFocus($('parts'), renderParts);
  if (failed) $('parts').querySelector('h2').after(h('p', { className: 'message' }, t('noMap')));
  renderTitleBlock();
  renderChrome();
  map.show(sheet, { port: p => `${label(p.id)} ${perMin(p.rate)}`, row: r => `${r.machines} × ${label(current.steps[r.step].id)}` });
  if (current) drawFlow($('flow'), data, current, {
    name: label, rate: perMin, onPick: i => { show('map'); map.goTo(i); },
    step: { title: s => label(s.id), sub: (s, i) => `${num(placed(s, i), 0)} × ${label(s.machine)}` },
  }); else $('flow').replaceChildren();
}

// ---------- catalogue: every material, what it needs and what it is for ----------
const uses = {};
for (const [id, r] of Object.entries(data.recipes)) for (const i of r.in) (uses[i.id] ??= []).push(id);
const recipesFor = id => Object.entries(data.recipes).filter(([, r]) => r.out.some(o => o.id === id));

function openCatalog(slot) {
  const dialog = $('catalog');
  let chosen = state.targets[slot]?.id ?? null;
  const grid = h('div', { className: 'grid' }), detail = h('div', { className: 'detail' });
  const search = h('input', { type: 'search', placeholder: t('search'), 'aria-label': t('search'), oninput: () => fill() });
  const choose = id => {
    if (state.targets[slot]) state.targets[slot].id = id; else state.targets.push({ id, perMinute: 60 });
    state.supplied = state.supplied.filter(x => x !== id);
    dialog.close();
    update(true);
  };
  const amounts = list => h('ul', { className: 'amounts' }, list.map(i => h('li', {}, button('', () => select(i.id), { className: 'chip' }))));
  const chips = list => { const ul = amounts(list); [...ul.querySelectorAll('button')].forEach((b, k) => b.append(icon(thing(list[k].id)), h('b', {}, num(list[k].n, 3)), h('span', {}, label(list[k].id)))); return ul; };
  function select(id) {
    chosen = id;
    for (const b of grid.querySelectorAll('button')) b.setAttribute('aria-pressed', b.dataset.id === id);
    const item = data.items[id], recipes = recipesFor(id);
    detail.replaceChildren(h('header', {}, icon(item), h('h3', {}, item[state.lang]), h('p', {}, state.lang === 'de' ? item.en : item.de)),
      button(t('choose'), () => choose(id), { className: 'primary', disabled: !recipes.length }),
      ...(recipes.length ? recipes.map(([rid, r]) => h('section', { className: 'recipe' }, recipes.length > 1 && h('h4', {}, r[state.lang]),
        h('h5', {}, t('needs')), chips(r.in), h('h5', {}, t('makes')), chips(r.out),
        h('p', {}, `${t('time')}: ${t('seconds', num(r.time, 2))}. ${t('madeIn')}: ${label(machineFor(data, r, state))}.`))) : [h('p', {}, t('raw'))]),
      uses[id] ? h('section', {}, h('h5', {}, t('usedIn')), h('div', { className: 'uses' }, [...new Set(uses[id])].map(rid => button(icon(thing(data.items[rid] ? rid : data.recipes[rid].out[0].id), label(rid)), () => select(data.items[rid] ? rid : data.recipes[rid].out[0].id), { title: label(rid) })))) : '',
    );
    detail.scrollTop = 0;
  }
  function fill() {
    const q = search.value.trim().toLowerCase(), hit = i => !q || i.de.toLowerCase().includes(q) || i.en.toLowerCase().includes(q);
    const sections = Object.entries(data.groups).map(([g, name]) => [name, Object.entries(data.items).filter(([, i]) => i.group === g && hit(i))]).filter(([, l]) => l.length);
    grid.replaceChildren(...sections.map(([name, l]) => h('section', {}, h('h4', {}, name[state.lang]), h('div', { className: 'tiles' }, l.map(([id, i]) =>
      h('button', { type: 'button', 'data-id': id, title: i[state.lang], ariaPressed: id === chosen, onclick: () => select(id), ondblclick: () => recipesFor(id).length && choose(id) }, icon(i, i[state.lang])))))));
    if (!sections.length) { chosen = null; detail.replaceChildren(); grid.append(h('p', { className: 'message' }, t('none', search.value))); }
    else if (q || !chosen) select(sections[0][1][0][0]);
  }
  dialog.replaceChildren(h('form', { onsubmit: e => { e.preventDefault(); if (chosen && recipesFor(chosen).length) choose(chosen); } }, search, button(t('close'), () => dialog.close())), h('div', { className: 'columns' }, grid, detail));
  fill();
  select(chosen ?? 'electronic-circuit');
  dialog.showModal();
  search.focus();
}
addEventListener('pointerdown', () => { $('tip').hidden = true; }); // after a tap nothing else would close it
$('catalog').addEventListener('click', e => { if (e.target === e.currentTarget) e.currentTarget.close(); });
$('targets').addEventListener('submit', e => e.preventDefault());
addEventListener('hashchange', () => { state = read(); update(true); });

document.fonts?.ready.then(() => map.resize());
$('lend').addEventListener('click', askForGraphics);
restore().then(() => { applyLook(); if (loaded()) renderSettings(); });
update(true);
