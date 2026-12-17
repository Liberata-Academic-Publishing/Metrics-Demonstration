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
  assert.equal(presetFor(4).reviewers, 0);
  assert.equal(presetFor(5).reviewers, 1);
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

test("what the presenter sets survives a change of step; Reset (presetFor) restores the defaults", () => {
  const mine = { ...presetFor(2), contributors: [{ id: "a1", name: "Author 1", days: 80 }, { id: "a4", name: "Author 4", days: 15 }], offered: 0.1, reviewDays: 4 };
  for (const step of [0, 1, 3, 5]) {
    const b = stepInto(mine, step);
    assert.deepEqual(b.contributors.map((c) => c.days), [80, 15]);
    assert.equal(b.offered, 0.1);
    assert.equal(b.reviewDays, 4);
  }
  assert.equal(presetFor(0).contributors.length, 3);
});

test("the Review step adds a first reviewer and leaving it takes that one away, but a reviewer the presenter chose stays", () => {
  const onReview = stepInto(presetFor(2), 5);
  assert.equal(onReview.reviewers, 1);
  assert.equal(stepInto(onReview, 4).reviewers, 0);
  const chosen = { ...presetFor(2), reviewers: 2, auto: false };
  assert.equal(stepInto(chosen, 5).reviewers, 2);
  assert.equal(stepInto(stepInto(chosen, 5), 3).reviewers, 2);
});
