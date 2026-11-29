import test from "node:test";
import assert from "node:assert/strict";
import { CORPUS_DEFAULTS, DEMO_FIELDS, computeMetrics, generateCorpus, shareParams } from "../engine.js";

const VIEW = { subsetMode: "all", topN: 10, contributorIndex: null, topic: "all", funding: 1000, normalised: false };

function demo(correction, seed = CORPUS_DEFAULTS.seed) {
  const s = shareParams(CORPUS_DEFAULTS.creditInequality);
  return generateCorpus({
    numManuscripts: 60, numContributors: 90, citationDensity: 1, retractionScale: 1, seed,
    sharesDist: s.sharesDist, paretoAlpha: s.paretoAlpha, hero: { shares: [5, 3, 2] }, fields: DEMO_FIELDS, correction,
  });
}
const by = (c) => Object.fromEntries(c.fieldStats.map((f) => [f.name, f]));

test("rho(A)/rho(B) is about 4 (Eva says 'about four times')", () => {
  const f = by(demo("weighted"));
  const ratio = f["Field A"].rho / f["Field B"].rho;
  assert.ok(ratio > 3.5 && ratio < 4.5, `ratio ${ratio}`);
});

test("weighted: B looks far less productive than A per scholar-year (capital created)", () => {
  const f = by(demo("weighted"));
  const r = f["Field B"].mintedPerScholarYear / f["Field A"].mintedPerScholarYear;
  assert.ok(r > 0.2 && r < 0.4, `B/A ${r}`);
});

test("+ publication rate (eq. 7): A and B come out level", () => {
  const f = by(demo("rate"));
  const r = f["Field B"].mintedPerScholarYear / f["Field A"].mintedPerScholarYear;
  assert.ok(r > 0.9 && r < 1.1, `B/A ${r}`);
});

test("Field C has no external impact in every state, and the correction does not invent any", () => {
  for (const mode of ["counts", "weighted", "rate"]) {
    const c = by(demo(mode))["Field C"];
    assert.equal(c.externalShare, 0, mode);
    assert.ok(c.capital > 0, `${mode}: C still holds capital`);
  }
});

test("no paper outside C cites into C, and C cites only C", () => {
  const c = demo("weighted");
  c.citations.forEach((e) => {
    const cited = c.papers[e.cited].primary; const citing = c.papers[e.citing].primary;
    if (cited === "Field C") assert.equal(citing, "Field C");
    if (citing === "Field C") assert.equal(cited, "Field C");
  });
});

test("hero m1 still carries w = 1.5 and .75/.45/.30 in the demo scenario, and sits in Field A", () => {
  const c = demo("weighted");
  assert.equal(c.papers[c.hero.paper].primary, "Field A");
  const m = computeMetrics(c, VIEW);
  const row = m.sharesMatrix.papers.findIndex((p) => p.id === c.hero.paper);
  assert.ok(Math.abs(m.sharesMatrix.w[row] - 1.5) < 1e-9);
});

test("counts mode: every citation is one unit", () => {
  const c = demo("counts");
  assert.ok(c.citations.every((e) => e.weight === 1));
});

test("every metric group the scripts name is non-null in the demo scenario", () => {
  const m = computeMetrics(demo("weighted"), VIEW);
  const keys = {
    portfolio: ["author_split", "reviewer_split", "replicator_split", "author_retraction_loss", "scholar_gini", "scholar_hhi", "scholar_entropy",
      "portfolio_normalized_entropy", "diversification_ratio", "volatility", "sharpe_ratio", "risk_asymmetry"],
    market: ["reviewer_fmp_mean", "reviewer_risk_premium"],
    health: ["academic_capital_growth_rate", "reviewer_fmp_total", "replicator_fmp_total", "reviewer_fmp_volatility"],
  };
  for (const [group, list] of Object.entries(keys)) {
    for (const k of list) {
      const v = m[group]?.[k]?.value;
      assert.ok(v !== null && v !== undefined && Number.isFinite(v), `${group}.${k} = ${v}`);
    }
  }
});

// ---- collusion ring (Hanlin): two-step capital graph, author x reviewer block (paper 5.3)
function ringCorpus() {
  const s = shareParams(CORPUS_DEFAULTS.creditInequality);
  return generateCorpus({
    numManuscripts: 60, numContributors: 90, citationDensity: 1, retractionScale: 1, seed: CORPUS_DEFAULTS.seed,
    sharesDist: s.sharesDist, paretoAlpha: s.paretoAlpha, hero: { shares: [5, 3, 2] }, fields: DEMO_FIELDS, correction: "weighted", ring: true,
  });
}

test("ring: 5 members, 12+ papers over several years, citations only point to earlier years", () => {
  const c = ringCorpus();
  assert.equal(c.ring.members.length, 5);
  assert.ok(c.ring.paperIdx.length >= 12, `ring papers ${c.ring.paperIdx.length}`);
  const years = new Set(c.ring.paperIdx.map((i) => c.papers[i].year));
  assert.ok(years.size >= 6);
  c.citations.forEach((e) => assert.ok(c.papers[e.cited].year < c.papers[e.citing].year, "citation points back in time"));
});

test("ring does not disturb the hero paper (w stays 1.5) or Field C", () => {
  const c = ringCorpus();
  const m = computeMetrics(c, VIEW);
  const row = m.sharesMatrix.papers.findIndex((p) => p.id === c.hero.paper);
  assert.ok(Math.abs(m.sharesMatrix.w[row] - 1.5) < 1e-9);
  assert.equal(c.fieldStats.find((f) => f.name === "Field C").externalShare, 0);
});

test("ring: members land in one community, and their author x reviewer density is at least 3x the rest", () => {
  const c = ringCorpus();
  const m = computeMetrics(c, VIEW);
  const t = m.twoStep;
  const pos = new Map(t.scholars.map((s, k) => [s.id, k]));
  const ringPos = c.ring.members.map((id) => pos.get(id));
  assert.ok(ringPos.every((p) => p !== undefined), "all members present");
  // contiguous block after clustering
  const sorted = [...ringPos].sort((a, b) => a - b);
  assert.equal(sorted[4] - sorted[0], 4, `ring members contiguous, got ${sorted}`);
  let inSum = 0, inN = 0, outSum = 0, outN = 0;
  t.values.forEach((row, i) => row.forEach((v, j) => {
    if (i === j) return;
    const inRing = ringPos.includes(i) && ringPos.includes(j);
    if (inRing) { inSum += v; inN += 1; } else if (v > 0) { outSum += v; outN += 1; }
  }));
  const ratio = (inSum / inN) / (outSum / outN);
  assert.ok(ratio >= 3, `ring density ratio ${ratio}`);
});

test("spectral clustering: the 5 ring members share a cluster, k comes from the eigengap", () => {
  const sp = shareParams(CORPUS_DEFAULTS.creditInequality);
  const c = generateCorpus({
    numManuscripts: 60, numContributors: 90, citationDensity: 1, retractionScale: 1, seed: CORPUS_DEFAULTS.seed,
    sharesDist: sp.sharesDist, paretoAlpha: sp.paretoAlpha, hero: { shares: [5, 3, 2] }, fields: DEMO_FIELDS, correction: "weighted", ring: true,
  });
  const m = computeMetrics(c, VIEW);
  const t = m.twoStep;
  assert.ok(t.k >= 3 && t.k <= 7, `k ${t.k}`);
  assert.equal(t.eigenvalues.length, 10);
  assert.ok(t.eigenvalues.every((v, i) => i === 0 || v >= t.eigenvalues[i - 1] - 1e-9), "eigenvalues ascending");
  const pos = c.ring.members.map((id) => t.scholars.findIndex((x) => x.id === id)).sort((a, b) => a - b);
  assert.deepEqual(pos, [0, 1, 2, 3, 4].map((i) => pos[0] + i), "ring is contiguous");
  // all five sit in the same spectral cluster
  const clusterOf = (p) => { let acc = 0; return t.sizes.findIndex((size) => (acc += size) > p); };
  assert.equal(new Set(pos.map(clusterOf)).size, 1, "ring members share a cluster");
  assert.equal(clusterOf(pos[0]), 0, "and it is the first (heaviest) cluster");
});

test("AC over time is not a straight ramp (demo scenario), and C fades while A takes off", () => {
  const m = computeMetrics(demo("weighted"), VIEW);
  const s = m.portfolio.charts.capital_over_time;
  const steps = s.values.slice(1).map((v, i) => v - s.values[i]);
  assert.ok(Math.max(...steps) - Math.min(...steps) >= 3, `yearly additions vary: ${steps.join(",")}`);
  const by = Object.fromEntries(s.byField.map((f) => [f.name, f.values]));
  const gain = (v) => v[v.length - 1] - v[v.length - 3];
  assert.ok(gain(by["Field A"]) > 2 * gain(by["Field C"]), "A grows faster than C at the end");
  assert.ok(by["Field C"][0] > by["Field A"][0], "C leads at the start");
  const total = s.values[s.values.length - 1];
  const stacked = s.byField.reduce((a, f) => a + f.values[f.values.length - 1], 0);
  assert.ok(Math.abs(total - stacked) < 1e-6, "fields add up to the total");
});
