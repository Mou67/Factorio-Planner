import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { BUILDS } from '../js/builds.js';
import { toBlueprint } from '../js/blueprint.js';
import { TEXT, parseRate } from '../js/text.js';

const read = name => JSON.parse(fs.readFileSync(new URL(`../data/${name}.json`, import.meta.url)));
const data = read('factorio'), tricks = read('tricks'), sprites = read('sprites');

test('every trick is complete in both languages and every build belongs to a trick', () => {
  const ids = tricks.map(t => t.id);
  assert.equal(new Set(ids).size, ids.length);
  for (const id of Object.keys(BUILDS)) assert.ok(ids.includes(id), `${id} has no text`);
  for (const t of tricks) {
    for (const lang of ['de', 'en']) for (const key of ['title', 'when', 'steps', 'why']) assert.ok(t[lang][key]?.length, `${t.id}.${lang}.${key}`);
    assert.equal(t.de.steps.length, t.en.steps.length, t.id);
    for (const url of t.sources) assert.match(url, /^https:\/\//);
    for (const id of t.fits ?? []) assert.ok(data.items[id] || data.machines[id] || data.recipes[id], `${t.id} fits unknown ${id}`);
  }
  assert.deepEqual(Object.keys(TEXT.de), Object.keys(TEXT.en));
});

for (const [id, build] of Object.entries(BUILDS)) test(`build ${id}: no overlap, everything powered, exportable`, () => {
  const used = new Set();
  for (const e of build.entities) for (let x = e.x; x < e.x + e.w; x++) for (let y = e.y; y < e.y + e.h; y++) {
    assert.ok(!used.has(`${x},${y}`), `${e.name} overlaps at ${x},${y}`);
    used.add(`${x},${y}`);
  }
  const poles = build.entities.filter(e => e.name === 'medium-electric-pole');
  const powered = e => poles.some(p => e.x < p.x + 4 && e.x + e.w > p.x - 3 && e.y < p.y + 4 && e.y + e.h > p.y - 3);
  for (const e of build.entities) if (/^(inserter|fast-|long-|assembling|chemical|pump$)/.test(e.name) && !/belt|splitter/.test(e.name)) assert.ok(powered(e), `${e.name} at ${e.x},${e.y} has no power`);
  const { blueprint } = toBlueprint(data, build, id);
  assert.equal(blueprint.entities.length, build.entities.length);
  for (const e of build.entities) if (e.recipe) assert.ok(data.recipes[e.recipe], e.recipe);
});

test('sprite table lists pictures inside the game folder only', () => {
  for (const kinds of Object.values(sprites)) for (const l of Object.values(kinds).flat()) if (l.f) assert.match(l.f, /^[\w/-]+\.png$/);
});

test('rates are read the way the page prints them', () => {
  for (const [text, lang, rate] of [['1.500', 'de', 1500], ['1,500', 'en', 1500], ['1.500,5', 'de', 1500.5], ['1,5', 'de', 1.5], ['1.5', 'de', 1.5], ['0.125', 'de', 0.125], ['1,5', 'en', 1.5], ['1,500,000', 'en', 1e6], ['5e9', 'en', 1e6], ['0', 'de', null], ['-3', 'de', null], ['abc', 'de', null], ['', 'en', null]])
    assert.equal(parseRate(text, lang), rate, `${text} ${lang}`);
});
