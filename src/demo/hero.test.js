import test from "node:test";
import assert from "node:assert/strict";
import { CORPUS_DEFAULTS, computeMetrics, generateCorpus, shareParams } from "../engine.js";

const near = (a, b, tol = 1e-9) => assert.ok(Math.abs(a - b) < tol, `${a} !~ ${b}`);

function build(hero, seed = CORPUS_DEFAULTS.seed) {
  const s = shareParams(CORPUS_DEFAULTS.creditInequality);
  return generateCorpus({
    numManuscripts: CORPUS_DEFAULTS.numManuscripts,
    numContributors: CORPUS_DEFAULTS.numContributors,
    citationDensity: CORPUS_DEFAULTS.citationDensity,
    retractionScale: CORPUS_DEFAULTS.retractionRate,
    seed,
    sharesDist: s.sharesDist,
    paretoAlpha: s.paretoAlpha,
    hero,
  });
}

const VIEW = { subsetMode: "all", topN: 10, contributorIndex: null, topic: "all", funding: 1000, normalised: false };

test("without a hero the corpus is unchanged", () => {
  const c = build(undefined);
  assert.equal(c.hero, null);
});

test("hero paper m1 is cited by exactly two papers, weights 1 and .5, so w = 1.5", () => {
  const c = build({ shares: [5, 3, 2] });
  assert.ok(c.hero);
  const into = c.citations.filter((e) => e.cited === c.hero.paper);
  assert.equal(into.length, 2);
  near(into.map((e) => e.weight).sort().reverse().reduce((a, b) => a + b, 0), 1.5);
  assert.deepEqual(into.map((e) => e.weight).sort(), [0.5, 1]);
});

test("hero capital splits .75 / .45 / .30 across Author 1..3 in the matrices", () => {
  const c = build({ shares: [5, 3, 2] });
  const m = computeMetrics(c, VIEW);
  const row = m.sharesMatrix.papers.findIndex((p) => p.id === c.hero.paper);
  assert.ok(row >= 0);
  near(m.sharesMatrix.w[row], 1.5);
  const cols = c.hero.people.map((id) => m.sharesMatrix.scholars.findIndex((s) => s.id === id));
  [0.5, 0.3, 0.2].forEach((v, k) => near(m.sharesMatrix.values[row][cols[k]], v));
  // capital matrix: author block is the first block, same scholar order
  const nScholars = m.capitalMatrix.scholars.length;
  [0.75, 0.45, 0.3].forEach((v, k) => near(m.capitalMatrix.values[row][cols[k]], v));
  assert.ok(nScholars > 3);
  assert.equal(c.names[c.hero.people[0]], "Author 1");
});

test("other hero shares flow through: 1/1/2 gives .25/.25/.5", () => {
  const c = build({ shares: [1, 1, 2] });
  const m = computeMetrics(c, VIEW);
  const row = m.sharesMatrix.papers.findIndex((p) => p.id === c.hero.paper);
  const cols = c.hero.people.map((id) => m.sharesMatrix.scholars.findIndex((s) => s.id === id));
  [0.25, 0.25, 0.5].forEach((v, k) => near(m.sharesMatrix.values[row][cols[k]], v));
  near(m.sharesMatrix.w[row], 1.5);
});

test("citation counts stay consistent with the edge list after the edit", () => {
  const c = build({ shares: [5, 3, 2] });
  const counted = new Array(c.M).fill(0);
  c.citations.forEach((e) => { counted[e.cited] += 1; });
  assert.deepEqual(c.citeCount, counted);
});
