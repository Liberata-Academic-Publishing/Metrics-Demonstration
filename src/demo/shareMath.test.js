import test from "node:test";
import assert from "node:assert/strict";
import {
  bylineRanks, capitalSplit, citingWeight, sharesFromDays, tradeLights, weightedCitations,
} from "./shareMath.js";

const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} !~ ${b}`);

const HERO = [
  { id: "a1", days: 5 },
  { id: "a2", days: 3 },
  { id: "a3", days: 2 },
];

test("shares from 5/3/2 days are .5/.3/.2 and sum to one", () => {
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
  const after = sharesFromDays([{ ...HERO[0], days: 6 }, HERO[1], HERO[2]]).map((x) => x.share);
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

test("trade: both lights green only inside the window (.2, .375)", () => {
  assert.equal(tradeLights(0.1).deal, false);   // reviewer not paid enough
  assert.equal(tradeLights(0.1).reviewerOk, false);
  assert.equal(tradeLights(0.3).deal, true);
  assert.equal(tradeLights(0.5).authorsOk, false); // authors give up too much
  assert.equal(tradeLights(0.5).reviewerOk, true);
});

import { payoffGrid } from "./shareMath.js";

test("payoff grid: at 30% offered, Offer+Careful and Keep+Sloppy are the stable outcomes", () => {
  const g = payoffGrid(0.3);
  assert.deepEqual(g.equilibria.sort(), ["KS", "OC"]);
  assert.ok(Math.abs(g.cells.OC.authors - 1.68) < 1e-9);
  assert.ok(Math.abs(g.cells.OC.reviewer - 0.52) < 1e-9);
  assert.equal(g.authorBR.C, "O");
  assert.equal(g.authorBR.S, "K");
});

test("payoff grid matches the section 2.4 window: deal is stable only for 0.2 < s < 0.375", () => {
  const stable = (s) => payoffGrid(s).equilibria.includes("OC");
  assert.equal(stable(0.15), false);
  assert.equal(stable(0.25), true);
  assert.equal(stable(0.35), true);
  assert.equal(stable(0.45), false);
  assert.equal(tradeLights(0.25).deal, true);
  assert.equal(tradeLights(0.15).deal, false);
});
