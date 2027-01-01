// The game's own graphics. Their licence forbids putting them into this repo, so every visitor lends the page
// the folder of their own game once. The pictures stay in this browser and are never uploaded.
const STORE = 'game-graphics';
const FOLDERS = ['', 'entity/', 'graphics/entity/', 'base/graphics/entity/', 'data/base/graphics/entity/', 'Contents/data/base/graphics/entity/', 'factorio.app/Contents/data/base/graphics/entity/'];
const files = new Map(), sheets = new Map();
const table = await (await fetch('data/sprites.json')).json();
const needed = [...new Set(Object.values(table).flatMap(kinds => Object.values(kinds).flat()).map(l => l.f).filter(Boolean))];
const PROBE = table['transport-belt'][0][0].f;
export const changed = new EventTarget();
export const loaded = () => files.has(PROBE);
export const complete = () => needed.every(f => files.has(f));

// Pictures from an earlier visit. Browsers without a store (plain http, private mode) ask again each time.
export async function restore() {
  try {
    if (!await caches.has(STORE)) return;
    const store = await caches.open(STORE);
    await Promise.all(needed.map(async f => { const hit = await store.match(`/${STORE}/${f}`); if (hit) files.set(f, await hit.blob()); }));
  } catch (e) { console.warn('no saved graphics', e); }
}

// `open(path)` returns a file below the folder the visitor picked, or null.
export async function take(open) {
  let base;
  for (const folder of FOLDERS) if (await open(folder + PROBE)) { base = folder; break; }
  if (base === undefined) return false;
  await Promise.all(needed.map(async f => { const file = await open(base + f); if (file) files.set(f, file); }));
  sheets.clear();
  try {
    const store = await caches.open(STORE);
    await Promise.all([...files].map(([f, file]) => store.put(`/${STORE}/${f}`, new Response(file))));
  } catch (e) { console.warn('graphics not saved for the next visit', e); }
  changed.dispatchEvent(new Event('change'));
  return true;
}
export function fromList(list) {
  const byPath = new Map([...list].map(f => [f.webkitRelativePath.split('/').slice(1).join('/'), f]));
  return path => byPath.get(path) ?? null;
}
export const fromFolder = folder => path => new Promise(done => folder.getFile(path, {}, entry => entry.file(done, () => done(null)), () => done(null)));

// A sheet at 1/2^level size. While it loads, a size that is already there stands in.
function sheet(l, level) {
  const key = `${level}|${l.f}`;
  if (!sheets.has(key)) {
    sheets.set(key, null);
    createImageBitmap(files.get(l.f), level ? { resizeWidth: l.W >> level, resizeQuality: 'high' } : {})
      .then(b => { sheets.set(key, b); changed.dispatchEvent(new Event('change')); }, e => console.warn(l.f, e));
  }
  for (const k of [level, 0, 1, 2, 3]) { const b = sheets.get(`${k}|${l.f}`); if (b) return b; }
  return null;
}

export const picture = (name, kind) => { const l = table[name]?.[kind] ?? table[name]?.[0]; return l?.length && files.has(l[0].f) ? l : null; };
export const about = name => table[name];
// Draws one layer centred on (x, y) in tile units; `pixels` is the current size of a tile on screen.
export function stamp(ctx, l, x, y, pixels, { frame = 0, row = 0, w = l.w * l.s / 32, h = l.h * l.s / 32, clip } = {}) {
  if (!files.has(l.f)) return;
  const level = Math.max(0, Math.min(3, Math.floor(Math.log2(32 / l.s / pixels)))), img = sheet(l, level);
  if (!img) return;
  const k = img.width / l.W, at = l.n ? frame % l.n : 0, [cx, cy, cw, ch] = clip ?? [0, 0, 1, 1];
  const sx = l.x + at % (l.c ?? 1) * l.w, sy = l.y + (Math.floor(at / (l.c ?? 1)) + row) * l.h;
  ctx.drawImage(img, (sx + cx * l.w) * k, (sy + cy * l.h) * k, cw * l.w * k, ch * l.h * k, x + l.dx - w / 2 + cx * w, y + l.dy - h / 2 + cy * h, cw * w, ch * h);
}
