import test from "node:test";
import assert from "node:assert/strict";
import { presetFor, stepInto } from "./sections.js";

test("stepping forward keeps what the presenter changed", () => {
  const edited = { ...presetFor(1), contributors: [{ id: "a1", name: "Author 1", days: 60 }, { id: "a4", name: "Author 4", days: 12 }] };
  const next = stepInto(edited, 2);
  assert.deepEqual(next.contributors, edited.contributors);
  assert.equal(next.mode, "shares");
});

test("steps fill in only what is missing", () => {
  const empty = presetFor(0);
  assert.equal(stepInto(empty, 1).contributors.length, 3);
  assert.equal(stepInto(empty, 3).citedBy.length, 2);
  assert.equal(stepInto(empty, 4).reviewer, true);
  const own = { ...presetFor(3), citedBy: ["p4"], offered: 0.1, review: "sloppy" };
  const t = stepInto(own, 4);
  assert.deepEqual(t.citedBy, ["p4"]);
  assert.equal(t.offered, 0.1);
  assert.equal(t.review, "sloppy");
});

test("stepping back keeps the work and only switches the view", () => {
  const full = { ...presetFor(4), contributors: [{ id: "a1", name: "Author 1", days: 40 }] };
  const back = stepInto(full, 1);
  assert.deepEqual(back.contributors, full.contributors);
  assert.deepEqual(back.citedBy, full.citedBy);
  assert.equal(back.mode, "byline");
});
