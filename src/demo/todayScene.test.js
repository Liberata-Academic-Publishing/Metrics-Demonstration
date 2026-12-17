import { test } from "node:test";
import assert from "node:assert/strict";
import { todayScene } from "./todayScene.js";

test("today: every citation is drawn, so each paper's count and w can be read off the arrows", () => {
  const sc = todayScene();
  const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} !~ ${b}`);
  const m1 = sc.papers.find((p) => p.id === "m1");
  assert.equal(m1.count, 3);
  near(m1.w, 1.75);
  // the three citing papers are cited too, so their numbers move between counted and weighted
  ["X", "Y", "Z"].forEach((id) => assert.ok(sc.papers.find((p) => p.id === id).count > 0, `${id} is cited`));
  // no two papers cite each other (no arrow drawn over another)
  sc.links.forEach((l) => assert.ok(!sc.links.some((k) => k.source === l.target && k.target === l.source), `${l.source}<->${l.target}`));
  sc.papers.forEach((p) => {
    const out = sc.links.filter((l) => l.source === p.id);
    if (p.citing) { assert.equal(out.length, p.refs); near(out.reduce((a, l) => a + l.weight, 0), 1); }
  });
  // the Shares step: people only on m1, X and Y, each paper's shares sum to 1, nine contributors in all
  ["m1", "X", "Y"].forEach((id) => near(sc.people.filter((r) => r.paper === id).reduce((a, r) => a + r.share, 0), 1));
  assert.deepEqual([...new Set(sc.people.map((r) => r.paper))], ["m1", "X", "Y"]);
  assert.equal(new Set(sc.people.map((r) => r.person)).size, 9);
  assert.equal(sc.contributors.length, 9);
});
