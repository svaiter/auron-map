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
test("no estimated transfers over 80 m", () => {
  for (const [a, b] of transfers)
    assert.ok(Math.hypot(a[0] - b[0], a[1] - b[1]) <= 80);
});
