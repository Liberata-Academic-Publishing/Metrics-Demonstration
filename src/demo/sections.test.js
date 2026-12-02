import test from "node:test";
import assert from "node:assert/strict";
import { CITING_EXAMPLES, presetFor, REVIEW_OFFER, sectionById, stepInto } from "./sections.js";
import { citingWeight, sharesFromDays } from "./shareMath.js";

test("the Concept has one step per idea in the script", () => {
  assert.deepEqual(sectionById("concept").steps, ["Byline", "Citations", "Shares", "Credit", "Weighting", "Review"]);
});

test("every step shows the same three authors at 50/30/20", () => {
  for (let step = 0; step < 6; step++) {
    const shares = sharesFromDays(presetFor(step).contributors).map((s) => s.share);
    assert.deepEqual(shares, [0.5, 0.3, 0.2]);
  }
});

test("the citation is dragged in on the Citations step and filled in from Shares on", () => {
  const start = presetFor(0);
  assert.deepEqual(stepInto(start, 1).citedBy, []);
  const dropped = { ...stepInto(start, 1), citedBy: ["Paper X"] };
  assert.deepEqual(stepInto(dropped, 1).citedBy, ["Paper X"]);
  assert.deepEqual(stepInto(start, 2).citedBy, ["Paper X"]);
  assert.deepEqual(stepInto(dropped, 0).citedBy, []);
});

test("papers dragged in stay cited on later steps, and Paper X fills in only when none were", () => {
  const two = { ...presetFor(1), citedBy: ["Paper X", "Paper Z"] };
  assert.deepEqual(stepInto(two, 3).citedBy, ["Paper X", "Paper Z"]);
  assert.deepEqual(stepInto(two, 5).citedBy, ["Paper X", "Paper Z"]);
  assert.deepEqual(stepInto(presetFor(1), 3).citedBy, ["Paper X"]);
  assert.deepEqual(stepInto(two, 0).citedBy, []);
});

test("each step adds only its own idea", () => {
  assert.deepEqual(presetFor(0).citedBy, []);
  assert.deepEqual(presetFor(1).citedBy, []);
  assert.deepEqual(presetFor(2).citedBy, ["Paper X"]);
  assert.equal(presetFor(1).mode, "byline");
  assert.equal(presetFor(2).mode, "shares");
  assert.equal(presetFor(4).reviewer, false);
  assert.equal(presetFor(5).reviewer, true);
  assert.equal(presetFor(5).offered, REVIEW_OFFER);
});

test("Paper X brings one full credit, and credit shrinks with the citing paper's reference list", () => {
  assert.deepEqual(CITING_EXAMPLES.map((p) => citingWeight(p.refs)), [1, 0.5, 0.25]);
});

test("with the reviewer at 5% the shares still add up to one", () => {
  const p = presetFor(5);
  const authors = sharesFromDays(p.contributors).map((s) => s.share * (1 - p.offered));
  const total = authors.reduce((a, b) => a + b, 0) + p.offered;
  assert.ok(Math.abs(total - 1) < 1e-12);
  assert.deepEqual(authors.map((s) => Math.round(s * 1000) / 1000), [0.475, 0.285, 0.19]);
});
