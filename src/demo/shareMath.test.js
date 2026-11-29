import test from "node:test";
import assert from "node:assert/strict";
import {
  bylineRanks, capitalSplit, citingWeight, sharesFromDays, tradeLights, weightedCitations,
} from "./shareMath.js";

const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} !~ ${b}`);

const HERO = [
  { id: "a1", days: 50 },
  { id: "a2", days: 30 },
  { id: "a3", days: 20 },
];

test("shares from 50/30/20 days are .5/.3/.2 and sum to one", () => {
  const s = sharesFromDays(HERO).map((x) => x.share);
  [0.5, 0.3, 0.2].forEach((v, i) => near(s[i], v));
  near(s.reduce((a, b) => a + b, 0), 1);
});

test("a citing paper with 1 reference gives 1, with 2 gives .5", () => {
  near(citingWeight(1), 1);
  near(citingWeight(2), 0.5);
  near(weightedCitations([1, 2]), 1.5);
});

test("hero paper capital is 1.5, split .75 / .45 / .30 (matches the animator film)", () => {
  const w = weightedCitations([1, 2]);
  const cap = capitalSplit(sharesFromDays(HERO), w).map((x) => x.capital);
  [0.75, 0.45, 0.3].forEach((v, i) => near(cap[i], v));
  near(cap.reduce((a, b) => a + b, 0), w);
});

test("changing a time moves every share continuously", () => {
  const before = sharesFromDays(HERO).map((x) => x.share);
  const after = sharesFromDays([{ ...HERO[0], days: 60 }, HERO[1], HERO[2]]).map((x) => x.share);
  assert.ok(after[0] > before[0] && after[1] < before[1] && after[2] < before[2]);
});

test("byline keeps order only: 20/2 and 11/11 give the same ranks", () => {
  const a = bylineRanks([{ id: "x", days: 20 }, { id: "y", days: 2 }]).map((r) => r.rank);
  const b = bylineRanks([{ id: "x", days: 11 }, { id: "y", days: 11 }]).map((r) => r.rank);
  assert.deepEqual(a, b);
});

test("no time at all gives zero shares, not NaN", () => {
  assert.deepEqual(sharesFromDays([{ id: "x", days: 0 }]).map((s) => s.share), [0]);
});

import { GAME, payoffGrid, tradeWindow } from "./shareMath.js";

test("trade window: reviewer needs t_p / t_a (2 / 100 = 2%), authors give at most u / (1 + u) (about 9.1%)", () => {
  const [lo, hi] = tradeWindow();
  assert.ok(Math.abs(lo - 0.02) < 1e-12);
  assert.ok(Math.abs(hi - 0.1 / 1.1) < 1e-12);
});

test("trade lights: both green only inside the window", () => {
  assert.equal(tradeLights(0.01).deal, false);   // reviewer not paid enough
  assert.equal(tradeLights(0.01).reviewerOk, false);
  assert.equal(tradeLights(0.05).deal, true);
  assert.equal(tradeLights(0.15).authorsOk, false); // authors give up too much
  assert.equal(tradeLights(0.15).reviewerOk, true);
});

test("payoff grid at 5% offered: Offer+Careful and Keep+Sloppy are the stable outcomes", () => {
  const g = payoffGrid(0.05);
  assert.deepEqual(g.equilibria.sort(), ["KS", "OC"]);
  const wAfter = 1.5 * 1.1;
  assert.ok(Math.abs(g.cells.OC.authors - 0.95 * wAfter) < 1e-9);
  assert.ok(Math.abs(g.cells.OC.reviewer - (0.05 * wAfter - 0.02 * wAfter)) < 1e-9);
  assert.equal(g.cells.OS.reviewer, 0);   // a sloppy review is not paid
  assert.equal(g.authorBR.C, "O");
  assert.equal(g.authorBR.S, "K");
});

test("payoff grid matches the section 2.4 window for any effort ratio", () => {
  for (const params of [GAME, { ...GAME, reviewDays: 5 }, { ...GAME, authorWorkDays: 40 }, { ...GAME, uplift: 0.25 }]) {
    const [lo, hi] = tradeWindow(params);
    for (let i = 1; i < 60; i++) {
      const s = i / 100;
      if (Math.abs(s - lo) < 0.004 || Math.abs(s - hi) < 0.004) continue; // skip the boundaries
      const stable = payoffGrid(s, params).equilibria.includes("OC");
      assert.equal(stable, s > lo && s < hi, `s=${s} lo=${lo} hi=${hi}`);
      assert.equal(tradeLights(s, params).deal, s > lo && s < hi);
    }
  }
});

test("the scripted 50/30/20 days are .5/.3/.2 and give the 2% figure", () => {
  assert.deepEqual(sharesFromDays([{ id: "a", days: 50 }, { id: "b", days: 30 }, { id: "c", days: 20 }]).map((x) => x.share), [0.5, 0.3, 0.2]);
  assert.equal(GAME.reviewDays / GAME.authorWorkDays, 0.02);
});
