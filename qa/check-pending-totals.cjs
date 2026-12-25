/* City totals that wait for a municipal check (data/pending-totals-2570.json, revision 2.0.4, owner decision D-21).
   Arithmetic, drift against the tax engine's city figures, and the privacy limit: city totals only, nothing per title.
   Run from the repository root: node qa/check-pending-totals.cjs */
const fs = require('fs'), path = require('path'), assert = require('assert');
const ROOT = path.join(__dirname, '..');
const read = (f) => JSON.parse(fs.readFileSync(path.join(ROOT, f), 'utf8'));
const p = read('data/pending-totals-2570.json'), exp = read('qa/expected-figures.json');
const near = (a, b, t = 0.02) => Math.abs(a - b) <= t;

assert.strictEqual(p.schema, 'sila-pending-totals/1');
assert.strictEqual(p.scope, 'municipality');
assert.strictEqual(p.exposure, 'municipality_aggregate_only');
assert.strictEqual(p.recordDetailsAvailable, false);
assert.strictEqual(p.status, 'awaiting_municipal_check');
assert.strictEqual(p.evidence, 'Inference');

/* Arithmetic: the groups add up to the total, and the total with the map groups adds up too. */
assert.deepStrictEqual(p.groups.map((g) => g.id).sort(), ['farmOnceVacant', 'noFigure', 'vacantStep', 'vacantToFarm']);
assert.deepStrictEqual([...p.counting.order].sort(), [...p.groups.map((g) => g.id), 'mapGroups'].sort());
for (const g of p.groups) {
  assert.ok(Number.isInteger(g.titles) && g.titles > 0 && Number.isFinite(g.amount) && g.amount > 0, g.id);
  for (const k of ['label', 'detail', 'condition']) assert.ok(g[k].th && g[k].en, `${g.id}.${k}`);
  for (const l of ['th', 'en']) assert.ok(g.detail[l].includes(g.titles.toLocaleString('en-US')), `${g.id} detail states its title count (${l})`);
}
const sum = p.groups.reduce((a, g) => a + g.amount, 0), titles = p.groups.reduce((a, g) => a + g.titles, 0);
assert.ok(near(sum, p.total.amount), `groups ${sum} vs total ${p.total.amount}`);
/* Some titles are in two groups: the counts add up to more than the total, and the page says by how many. */
assert.strictEqual(titles - p.counting.titlesInTwoGroups, p.total.titles);
for (const l of ['th', 'en']) for (const n of [p.counting.titlesInTwoGroups, p.total.titles, titles]) assert.ok(p.counting[l].includes(n.toLocaleString('en-US')), `counting.${l} states ${n}`);
assert.ok(near(p.total.amount + p.mapGroups.amount, p.withMapGroups.amount));
assert.ok(p.withMapGroups.titles <= p.total.titles + p.mapGroups.titles);
assert.ok(p.notOnMap.titles < p.total.titles && p.notOnMap.amount < p.total.amount);

/* Drift: amounts already counted in the map groups were left out, so a change in the engine or its data needs a new run. */
assert.ok(near(p.mapGroups.amount, exp.negotiate.gainMaterial) && p.mapGroups.titles === exp.negotiate.parcelsMaterial,
  'the map groups changed: recompute data/pending-totals-2570.json from the restricted rolls');
const farm = p.groups.find((g) => g.id === 'farmOnceVacant');
assert.ok(farm.titles <= exp.agriWatch.titles && farm.amount <= exp.agriWatch.potential && farm.detail.th.includes(String(exp.agriWatch.titles)));

/* Privacy: only the keys below, and no string long enough to hold a deed, survey or person number. */
const KEYS = new Set(['schema', 'asOf', 'taxYear', 'scope', 'exposure', 'recordDetailsAvailable', 'status', 'evidence', 'decision', 'basis', 'counting', 'order', 'titlesInTwoGroups', 'mapGroups', 'groups',
  'total', 'withMapGroups', 'notOnMap', 'limits', 'id', 'titles', 'amount', 'source', 'label', 'detail', 'condition', 'th', 'en']);
(function walk(o) {
  if (typeof o === 'string') assert.ok(!/\d{5,}/.test(o), `long number in text: ${o}`);
  else if (Array.isArray(o)) o.forEach(walk);
  else if (o && typeof o === 'object') for (const [k, v] of Object.entries(o)) { assert.ok(KEYS.has(k), `unexpected key ${k}`); walk(v); }
})(p);

console.log(JSON.stringify({ result: 'PASS', groups: p.groups.length, titles: p.total.titles, amount: p.total.amount, withMapGroups: p.withMapGroups.amount }));
