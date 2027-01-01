// Factorio blueprint strings: "0" + base64(zlib(JSON)).
const COPPER_WIRE = 5; // wire connector id of an electric pole

export function toBlueprint(data, layout, label, names = {}) {
  const [major, minor, patch] = data.version.split('.').map(Number);
  const signal = id => (data.items[id].fluid ? { type: 'fluid', name: id } : { name: id });
  const number = new Map(layout.entities.map((e, i) => [e, i + 1]));
  // The game puts a landing pad on even coordinates only and would slide it off its inserters, so the whole blueprint moves along.
  const pad = layout.entities.find(e => e.name === 'cargo-landing-pad'), dx = pad ? (pad.x + pad.w / 2) % 2 : 0, dy = pad ? (pad.y + pad.h / 2) % 2 : 0;
  const entities = layout.entities.map(e => {
    const o = { entity_number: number.get(e), name: e.name, position: { x: e.x + e.w / 2 + dx, y: e.y + e.h / 2 + dy } };
    if (e.dir) o.direction = e.dir;
    if (e.type) o.type = e.type;
    if (e.recipe && data.machines[e.name].cats[0] !== 'smelting') o.recipe = e.recipe === 'space-science-pack' ? 'rocket-part' : e.recipe;
    if (e.name === 'rocket-silo') o.launch_to_orbit_automatically = true;
    if (e.filter) Object.assign(o, { use_filters: true, filters: [{ index: 1, name: e.filter, quality: 'normal', comparator: '=' }] });
    if (e.name === 'display-panel') Object.assign(o, { icon: signal(e.item), text: names[e.item] ?? e.item, always_show: true });
    return Object.assign(o, e.extra);
  });
  return { blueprint: {
    item: 'blueprint', label,
    icons: [...new Set(layout.ports.filter(p => p.kind === 'out').map(p => p.id))].slice(0, 4).map((id, i) => ({ index: i + 1, signal: signal(id) })),
    entities,
    wires: layout.wires.map(([a, b, connector = COPPER_WIRE]) => [number.get(a), connector, number.get(b), connector]),
    version: major * 2 ** 48 + minor * 2 ** 32 + patch * 2 ** 16,
  } };
}

export async function encode(blueprint) {
  const stream = new Blob([JSON.stringify(blueprint)]).stream().pipeThrough(new CompressionStream('deflate'));
  const bytes = new Uint8Array(await new Response(stream).arrayBuffer());
  let binary = '';
  for (let i = 0; i < bytes.length; i += 32768) binary += String.fromCharCode(...bytes.subarray(i, i + 32768));
  return '0' + btoa(binary);
}
