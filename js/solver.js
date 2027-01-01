// Turns "I want X per second" into recipes, machine counts and raw inputs.

// Alternative recipes that stay off unless the plan asks for them.
const OIL = {
  advanced: ['advanced-oil-processing', 'heavy-oil-cracking', 'light-oil-cracking'],
  basic: ['basic-oil-processing'],
  coal: ['coal-liquefaction', 'heavy-oil-cracking', 'light-oil-cracking'],
};
const OPTIONAL = new Set([...Object.values(OIL).flat(), 'kovarex-enrichment-process', 'nuclear-fuel-reprocessing']);
const RAW_COST = { water: 1e-4, steam: 1e-3, 'crude-oil': 0.1 };

export const DEFAULTS = { assembler: 'assembling-machine-2', furnace: 'stone-furnace', belt: 'transport-belt', oil: 'advanced', kovarex: false, supplied: [] };

export const count = machines => Math.max(1, Math.ceil(machines - 1e-6));

export function machineFor(data, recipe, opts) {
  const ok = id => data.machines[id].cats.some(c => recipe.cats.includes(c));
  // Assembling machine 1 has no fluid port, so fluid recipes fall through to machine 2.
  const fluid = [...recipe.in, ...recipe.out].some(i => data.items[i.id].fluid);
  const preferred = [opts.assembler, opts.furnace, 'assembling-machine-2'];
  return preferred.find(id => ok(id) && (!fluid || data.machines[id].boxes)) ?? Object.keys(data.machines).find(ok);
}

function activeRecipes(data, opts) {
  const on = new Set([...OIL[opts.oil], ...(opts.kovarex ? ['kovarex-enrichment-process'] : [])]);
  return Object.entries(data.recipes).filter(([id]) => !OPTIONAL.has(id) || on.has(id)).map(([id, r]) => {
    const machine = machineFor(data, r, opts);
    const m = data.machines[machine];
    const time = r.time / m.speed;
    const inputs = r.in.map(i => ({ ...i }));
    if (m.burner) inputs.push({ id: 'coal', n: m.kW * time / (data.coalMJ * 1000), fuel: true });
    return { id, machine, time, in: inputs, out: r.out };
  });
}

// min c·x with A·x ≥ b, x ≥ 0, all c ≥ 0. Solved through the dual, which starts feasible.
export function minimize(c, A, b) {
  const n = c.length, m = b.length, w = m + n + 1;
  const T = c.map((cj, j) => Float64Array.from({ length: w }, (_, k) => (k < m ? A[k][j] : k === m + j ? 1 : k === w - 1 ? cj : 0)));
  const z = Float64Array.from({ length: w }, (_, k) => (k < m ? -b[k] : 0));
  const basis = c.map((_, j) => m + j);
  for (let step = 0; step < 20000; step++) {
    const col = z.findIndex((v, k) => k < w - 1 && v < -1e-9); // Bland's rule: cannot cycle
    if (col < 0) return Array.from(z.subarray(m, m + n));
    let row = -1, best = Infinity;
    for (let i = 0; i < n; i++) {
      if (T[i][col] <= 1e-9) continue;
      const q = T[i][w - 1] / T[i][col];
      if (q < best - 1e-12 || (q < best + 1e-12 && basis[i] < basis[row])) { best = q; row = i; }
    }
    if (row < 0) return null; // demand cannot be met with these recipes
    const p = T[row][col];
    for (let k = 0; k < w; k++) T[row][k] /= p;
    for (const R of [...T, z]) {
      if (R === T[row] || !R[col]) continue;
      const f = R[col];
      for (let k = 0; k < w; k++) R[k] -= f * T[row][k];
    }
    basis[row] = col;
  }
  throw new Error('solver did not converge');
}

/**
 * targets: [{id, rate}] in items per second.
 * Returns steps (recipes, producers first), inputs, every item's flow and the power draw, or null if impossible.
 */
export function plan(data, targets, options = {}) {
  const opts = { ...DEFAULTS, ...options };
  const makers = {};
  for (const r of activeRecipes(data, opts)) for (const o of r.out) (makers[o.id] ??= []).push(r);
  const supplied = new Set(opts.supplied);
  const isInput = id => supplied.has(id) || !makers[id];

  const index = new Map(), recipes = new Set(), queue = targets.map(t => t.id);
  while (queue.length) {
    const id = queue.pop();
    if (index.has(id)) continue;
    index.set(id, index.size);
    if (isInput(id)) continue;
    for (const r of makers[id]) { recipes.add(r); queue.push(...r.in.map(i => i.id), ...r.out.map(o => o.id)); }
  }
  const ids = [...index.keys()], rs = [...recipes], sources = ids.filter(isInput);
  // Scaling the demand keeps the solver's tolerances meaningful for tiny and huge rates.
  const scale = targets.reduce((s, t) => s + t.rate, 0) || 1;
  const b = ids.map(id => targets.filter(t => t.id === id).reduce((s, t) => s + t.rate / scale, 0));
  const A = ids.map(() => new Float64Array(rs.length + sources.length));
  rs.forEach((r, j) => {
    for (const i of r.in) A[index.get(i.id)][j] -= i.n;
    for (const o of r.out) A[index.get(o.id)][j] += o.n;
  });
  sources.forEach((id, j) => { A[index.get(id)][rs.length + j] = 1; });
  const x = minimize([...rs.map(r => 1e-4 * r.time), ...sources.map(id => RAW_COST[id] ?? 1)], A, b);
  if (!x) return null;

  const steps = rs.map((r, j) => ({ ...r, runs: x[j] * scale, machines: x[j] * scale * r.time })).filter((_, j) => x[j] > 1e-10);
  const inputs = sources.map((id, j) => ({ id, rate: x[rs.length + j] * scale })).filter(i => i.rate > 1e-10 * scale);
  const flow = {};
  const at = id => (flow[id] ??= { made: 0, used: 0, supplied: 0, target: b[index.get(id)] * scale, surplus: 0 });
  for (const s of steps) {
    for (const i of s.in) at(i.id).used += i.n * s.runs;
    for (const o of s.out) at(o.id).made += o.n * s.runs;
  }
  for (const i of inputs) at(i.id).supplied += i.rate;
  for (const f of Object.values(flow)) {
    const s = f.made + f.supplied - f.used - f.target;
    if (s > 1e-6 * (f.made + f.supplied)) f.surplus = s;
  }
  return { opts, steps: order(steps), inputs, flow, powerKW: power(data, steps) };
}

function power(data, steps) {
  // Electric machines also draw 1/30 of their rated power while idle.
  return steps.reduce((sum, s) => {
    const m = data.machines[s.machine];
    return m.burner ? sum : sum + m.kW * (s.machines + count(s.machines) / 30);
  }, 0);
}

// Producers before consumers. Loops (coal liquefaction, Kovarex) ignore their own output.
function order(steps) {
  const done = [], seen = new Set();
  const visit = s => {
    if (seen.has(s)) return;
    seen.add(s);
    for (const i of s.in) for (const p of steps) if (p !== s && p.out.some(o => o.id === i.id)) visit(p);
    done.push(s);
  };
  steps.forEach(visit);
  return done;
}
