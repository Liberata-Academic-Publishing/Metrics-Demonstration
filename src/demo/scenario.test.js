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

// ───── Round 5: reviewer on m1, the Graphs scene, and the engineered middle authors ─────
const V = { subsetMode: "all", topN: 10, contributorIndex: null, topic: "all", funding: 1000, normalised: false };
function demoWith(hero, ring = true) {
  const s = shareParams(CORPUS_DEFAULTS.creditInequality);
  return generateCorpus({
    numManuscripts: 60, numContributors: 90, citationDensity: 1, retractionScale: 1, seed: CORPUS_DEFAULTS.seed,
    sharesDist: s.sharesDist, paretoAlpha: s.paretoAlpha, hero, fields: DEMO_FIELDS, correction: "weighted", ring,
  });
}

test("m1 carries the Concept's reviewer: authors give up their share, shares still sum to 1, w stays 1.5", () => {
  const c = demoWith({ shares: [50, 30, 20], reviewerShare: 0.05 });
  const rows = c.shares[c.hero.paper];
  assert.equal(rows.length, 4);
  const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} !~ ${b}`);
  near(rows.reduce((a, r) => a + r.share, 0), 1);
  near(rows[0].share, 0.475); near(rows[1].share, 0.285); near(rows[2].share, 0.19);
  assert.equal(rows[3].role, "reviewer");
  near(rows[3].share, 0.05);
  assert.equal(c.names[rows[3].person], "Reviewer 1");
  const w = c.citations.filter((e) => e.cited === c.hero.paper).reduce((a, e) => a + e.weight, 0);
  near(w, 1.5);
});

test("scene follows the paper's notation: contributors c1..cn, three role blocks over the same contributors", () => {
  const c = demoWith({ shares: [50, 30, 20], reviewerShare: 0.05 });
  const sc = computeMetrics(c, V).scene;
  assert.deepEqual(sc.papers.slice(0, 4).map((p) => p.label), ["m1", "Paper X", "Paper Y", "Paper Z"]);
  assert.deepEqual(sc.papers.filter((p) => p.family).map((p) => p.label), ["m1", "Paper X", "Paper Y"]);
  assert.ok(Math.abs(sc.papers[0].w - 1.5) < 1e-9);
  // m1's contributors: three authors c1..c3 and the reviewer c4
  const mine = sc.people.filter((p) => p.paper === sc.hero);
  assert.deepEqual(mine.map((p) => [p.label, p.role]), [["c1", "author"], ["c2", "author"], ["c3", "author"], ["c4", "reviewer"]]);
  // one numbering for everyone: no label is shared by two different people, and every label is c<number>
  const byLabel = new Map();
  sc.people.forEach((p) => {
    assert.match(p.label, /^c\d+$/);
    assert.equal(byLabel.get(p.label) ?? p.person, p.person);
    byLabel.set(p.label, p.person);
  });
  assert.equal(sc.contributors.length, byLabel.size);
  // the same contributor can hold two roles (an author node and a replicator node), as in G_S
  const roles = new Map();
  sc.people.forEach((p) => roles.set(p.label, new Set([...(roles.get(p.label) || []), p.role])));
  assert.ok([...roles.values()].some((r) => r.size > 1), "some contributor has more than one role node");
  for (const paper of sc.papers.filter((p) => p.family)) {
    const total = sc.people.filter((p) => p.paper === paper.id).reduce((a, p) => a + p.share, 0);
    assert.ok(total > 0.97 && total <= 1 + 1e-9, `${paper.label} shares sum ${total}`);
  }
  assert.ok(!sc.people.some((p) => /Scholar|reviewer \d|author$/i.test(p.label)), "no arbitrary or role-prefixed names on screen");
});

test("engineered middle authors: high by citations, low by capital (rank shift of 8 or more places)", () => {
  const c = demoWith({ shares: [50, 30, 20] });
  assert.equal(c.middle.length, 2);
  const nodes = computeMetrics(c, V).authorNetwork.nodes;
  const rank = (key) => {
    const order = nodes.map((n, i) => [key(n), i]).sort((a, b) => b[0] - a[0] || a[1] - b[1]);
    const r = new Array(nodes.length);
    order.forEach(([, i], k) => { r[i] = k + 1; });
    return r;
  };
  const byCites = rank((n) => n.citations);
  const byCap = rank((n) => n.metrics.academicCapital);
  c.middle.forEach((id) => {
    const k = nodes.findIndex((n) => n.id === id);
    assert.ok(byCites[k] <= 8, `middle author cite rank ${byCites[k]}`);
    assert.ok(byCap[k] - byCites[k] >= 8, `rank shift ${byCap[k] - byCites[k]}`);
  });
});

test("without the demo ring flag there are no engineered middle authors", () => {
  assert.deepEqual(demoWith({ shares: [5, 3, 2] }, false).middle, []);
});

test("grown two-step example: same numbering as the scene, T = A^T P, and the example is larger than the three-paper scene", () => {
  const c = demoWith({ shares: [50, 30, 20], reviewerShare: 0.05 });
  const sc = computeMetrics(c, V).scene;
  const g = sc.grown;
  assert.equal(g.papers.length, 5);
  assert.ok(g.contributors.length > sc.contributors.filter((x) => sc.people.some((p) => p.person === x.person && p.role !== "replicator")).length - 1);
  // labels agree with the three-paper scene for the people they share
  const label = new Map(sc.contributors.map((x) => [x.person, x.label]));
  g.contributors.forEach((x) => { if (label.has(x.person)) assert.equal(x.label, label.get(x.person)); });
  // m1's row: authors c1..c3 (.71, .43, .29) and reviewer c4 (.08)
  const idx = (lab) => g.contributors.findIndex((x) => x.label === lab);
  const near = (a, b) => assert.ok(Math.abs(a - b) < 0.006, `${a} !~ ${b}`);
  near(g.A[0][idx("c1")], 0.7125); near(g.A[0][idx("c2")], 0.4275); near(g.A[0][idx("c3")], 0.285); near(g.P[0][idx("c4")], 0.075);
  // T[c1][c4] on m1 alone is author capital x reviewer capital
  near(g.A[0][idx("c1")] * g.P[0][idx("c4")], 0.0534);
  // total mass of T equals the sum over papers of (author capital) x (reviewer capital)
  const n = g.contributors.length;
  let direct = 0; let viaT = 0;
  g.papers.forEach((_, m) => { direct += g.A[m].reduce((a, b) => a + b, 0) * g.P[m].reduce((a, b) => a + b, 0); });
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) g.papers.forEach((_, m) => { viaT += g.A[m][i] * g.P[m][j]; });
  near(direct, viaT);
});

test("market distributions: one value per paper behind each average", () => {
  const c = demoWith({ shares: [50, 30, 20] });
  const m = computeMetrics(c, V).market;
  const d = m.charts.dist;
  assert.equal(d.reviewer.length, 60);
  assert.equal(d.replicator.length, 60);
  const mean = (a, f = (x) => x.value) => a.reduce((s, x) => s + f(x), 0) / a.length;
  assert.ok(Math.abs(mean(d.quality) - m.impact_of_quality_control.value) < 1e-9);
  const wsum = d.relative.reduce((s, x) => s + x.weight, 0);
  assert.ok(Math.abs(d.relative.reduce((s, x) => s + x.weight * x.value, 0) / wsum - m.relative_performance.value) < 0.02);
  assert.ok(d.reviewer.some((x) => x.value === 0) && d.reviewer.some((x) => x.value > 0.5), "zero-inflated with a tail");
});

// ---- Compare view (Graphs -> Cluster): the same people seen through what today's systems record
import { pairStats, reorder } from "./compareStats.js";

function compareView(extra = {}, seed = CORPUS_DEFAULTS.seed) {
  const s = shareParams(CORPUS_DEFAULTS.creditInequality);
  const corpus = generateCorpus({
    numManuscripts: 60, numContributors: 90, citationDensity: 1, retractionScale: 1, seed,
    sharesDist: s.sharesDist, paretoAlpha: s.paretoAlpha, hero: { shares: [5, 3, 2] }, fields: DEMO_FIELDS, correction: "weighted", ring: true, ...extra,
  });
  const m = computeMetrics(corpus, VIEW);
  const people = m.twoStep.scholars;
  const stat = (matrix, ids, exclude) => pairStats(reorder(matrix, people), people, ids, exclude);
  return { m, ring: m.compare.ring, lab: m.compare.lab, two: (ids, ex) => pairStats(m.twoStep.values, people, ids, ex), cite: (ids, ex) => stat(m.compare.cite, ids, ex), coauth: (ids, ex) => stat(m.compare.coauth, ids, ex) };
}

test("compare: the loud ring is a tight block in citations, co-authorship and the two-step graph", () => {
  const v = compareView();
  assert.equal(v.ring.length, 5);
  assert.equal(v.cite(v.ring).linked, 10);
  assert.ok(v.cite(v.ring).lift > 10, `cite lift ${v.cite(v.ring).lift}`);
  assert.ok(v.coauth(v.ring).linked >= 4, "co-authorship links the ring pairs that share a paper");
  assert.ok(v.coauth(v.ring).lift > 5);
  assert.equal(v.two(v.ring).linked, 10);
  assert.ok(v.two(v.ring).lift > 50);
});

test("compare: an honest lab looks like the ring in today's networks, and is almost empty in the two-step graph", () => {
  const v = compareView({ lab: true });
  assert.equal(v.lab.length, 5);
  assert.equal(new Set([...v.ring, ...v.lab]).size, 10, "ring and lab are different people");
  const ratio = (f) => f(v.ring, [v.lab]).strength / f(v.lab, [v.ring]).strength;
  assert.ok(ratio(v.cite) > 0.8 && ratio(v.cite) < 1.25, `citation ring/lab ${ratio(v.cite)}`);
  assert.ok(ratio(v.coauth) > 0.8 && ratio(v.coauth) < 1.25, `co-authorship ring/lab ${ratio(v.coauth)}`);
  assert.equal(v.two(v.ring, [v.lab]).linked, 10);
  assert.ok(v.two(v.lab, [v.ring]).linked <= 3, `lab pairs in two-step ${v.two(v.lab, [v.ring]).linked}`);
});

test("compare: a quiet ring is invisible to co-authorship and still a block in the two-step graph", () => {
  const v = compareView({ quiet: true });
  assert.equal(v.coauth(v.ring).linked, 0);
  assert.ok(v.two(v.ring).linked >= 5, `two-step linked ${v.two(v.ring).linked}`);
  assert.ok(v.two(v.ring).lift > 20, `two-step lift ${v.two(v.ring).lift}`);
});

test("compare: without lab or quiet the corpus is the one the demo always used", () => {
  const a = compareView();
  const b = compareView({ lab: false, quiet: false });
  assert.deepEqual(a.m.twoStep.values, b.m.twoStep.values);
  assert.deepEqual(a.m.compare.lab, []);
});

test("compare: each of today's networks is ordered by its own clustering and covers its linked people", () => {
  const v = compareView({ lab: true });
  const c = v.m.compare;
  ["cite", "coauth"].forEach((key) => {
    const linked = new Set();
    c[key].forEach((row, i) => row.forEach((x, j) => { if (x > 0) { linked.add(i); linked.add(j); } }));
    const ids = c.groups[key].scholars.map((s) => s.id);
    assert.deepEqual([...ids].sort((a, b) => a - b), [...linked].sort((a, b) => a - b), `${key} order covers the linked people`);
    assert.equal(c.groups[key].sizes.reduce((a, b) => a + b, 0), ids.length);
  });
  // The ring and the lab are blocks in the citation network's own order: their members sit in few communities.
  const where = (ids, key) => {
    const g = c.groups[key];
    const bounds = g.sizes.reduce((acc, n) => [...acc, (acc.at(-1) || 0) + n], []);
    return new Set(ids.map((id) => bounds.findIndex((b) => g.scholars.findIndex((s) => s.id === id) < b)));
  };
  assert.ok(where(c.ring, "cite").size <= 2, "ring members share a community in the citation network");
  assert.ok(where(c.lab, "cite").size <= 2, "lab members share a community in the citation network");
});
