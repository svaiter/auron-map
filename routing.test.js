import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { network } from "./routing.js";
const [features, transfers] = JSON.parse(fs.readFileSync("public/map.json"));
const plan = network(features, transfers);
const lifts = features.filter((f) => f.k === 4);
const station = (name, i = 0) => lifts.find((f) => f.n === name).p.at(i);
test("resort access lifts only go uphill", () => {
  for (const name of ["Télériou", "Pinatelle"]) {
    const a = station(name),
      b = station(name, -1);
    assert.equal(plan(a, b)[0].f.n, name);
    assert.equal(plan(b, a), null);
  }
});
test("every mapped lift summit has an onward path to Chastellarès", () => {
  for (const f of lifts)
    assert.ok(plan(f.p.at(-1), station("Las Donnas")), f.n);
});
test("difficulty limit allows lifts and excludes harder pistes", () => {
  const a = station("Télériou"),
    b = station("Dôme", -1);
  const steps = plan(a, b, 1);
  assert.ok(steps.length);
  assert.ok(steps.every((s) => !s.f || s.f.k <= 1 || s.f.k === 4));
  assert.equal(plan(a, b, 0), null);
});
test("identical endpoints give an empty route, not an unreachable one", () => {
  const a = station("Dôme", -1);
  assert.deepEqual(plan(a, a), []);
  assert.deepEqual(plan(a, [...a], 0), []);
  assert.equal(plan(a, station("Télériou")), null);
});
test("Stade 2B rejoins Colombier as on the official plan", () => {
  const stade = features.find((f) => f.id === 148762522),
    colombier = features.find((f) => f.id === 30321545);
  const steps = plan(stade.p.at(-1), colombier.p.at(-1), 2);
  assert.ok(steps);
  assert.equal(steps[0].f, null);
  assert.ok(steps[0].d < 80);
});
test("only the bottom of Le Puy ends without an onward link", () => {
  const onward = new Set(transfers.flat().map(String));
  for (const f of features)
    if (f.k < 4) f.p.slice(0, -1).forEach((p) => onward.add(String(p)));
    else if (f.k === 4) onward.add(String(f.p[0]));
  const dead = features.filter((f) => f.k < 4 && !onward.has(String(f.p.at(-1))));
  assert.deepEqual([...new Set(dead.map((f) => f.n))], ["Le Puy"]);
});
test("no estimated transfers over 80 m", () => {
  for (const [a, b] of transfers)
    assert.ok(Math.hypot(a[0] - b[0], a[1] - b[1]) <= 80);
});
