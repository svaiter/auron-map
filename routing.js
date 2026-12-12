export const distance = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
export function network(features, transfers) {
  const edges = new Map();
  function add(a, b, f) {
    if (String(a) === String(b)) return;
    const list = edges.get(String(a)) || [];
    list.push({ a, b, f, d: distance(a, b) });
    edges.set(String(a), list);
  }
  for (const f of features) {
    if (f.k > 4) continue;
    if (f.k === 4) add(f.p[0], f.p.at(-1), f);
    else f.p.slice(1).forEach((b, i) => add(f.p[i], b, f));
  }
  for (const [a, b] of transfers) {
    add(a, b, null);
    add(b, a, null);
  }
  return function route(start, end, limit = 3) {
    const costs = new Map([[String(start), 0]]),
      prev = new Map(),
      queue = new Set([String(start)]);
    while (queue.size) {
      let u,
        min = Infinity;
      for (const v of queue)
        if (costs.get(v) < min) {
          min = costs.get(v);
          u = v;
        }
      queue.delete(u);
      if (u === String(end)) break;
      for (const edge of edges.get(u) || []) {
        const { b, d, f } = edge;
        if (f && f.k !== 4 && f.k > limit) continue;
        const score = min + (f ? (f.k === 4 ? d * 1.35 + 300 : d) : 4 * d + 50);
        const key = String(b);
        if (score >= (costs.get(key) ?? Infinity)) continue;
        costs.set(key, score);
        prev.set(key, edge);
        queue.add(key);
      }
    }
    const steps = [];
    for (let v = String(end); v !== String(start);) {
      const edge = prev.get(v);
      if (!edge) return null;
      const { f, a, b, d } = edge;
      if (steps.length && steps[0].f?.k === f?.k && steps[0].f?.n === f?.n) {
        steps[0].p.unshift(a);
        steps[0].d += d;
      } else steps.unshift({ f, p: [a, b], d });
      v = String(a);
    }
    return steps;
  };
}
