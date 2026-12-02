// The Graphs "Today" step: a small, hand-written set of papers where every citation is on screen, so every number can
// be checked by eye. Only the Today step uses it; Shares, Capital and the later steps keep their own data.
//
//   Paper X cites m1                       (1 reference:  gives 1.00)
//   Paper Y cites m1 and Paper W           (2 references: .50 each)
//   Paper Z cites m1, Paper T, U and V     (4 references: .25 each)
//   Paper W cites X, Z and V               (3 references: .33 each)
//   Paper T cites Y                        (1 reference:  1.00)
//   Paper U cites X, Y, W, T and V         (5 references: .20 each)
//
// X, Y and Z are the Concept page's three citing papers, so m1 has 3 citations and w = 1.00 + .50 + .25 = 1.75.
// The other numbers come out uneven on purpose (.53, 1.20, .33, .70, .45, .78), and the counts and weights disagree:
// Paper V has 3 citations but only .78, Paper Y has 2 and gets 1.20. No two papers cite each other.

export const TODAY_PAPERS = [
  { id: "X", label: "Paper X", refs: ["m1"], tone: "pink" },
  { id: "Y", label: "Paper Y", refs: ["m1", "W"], tone: "pink" },
  { id: "Z", label: "Paper Z", refs: ["m1", "T", "U", "V"], tone: "pink" },
  { id: "m1", label: "m1" },
  { id: "W", label: "Paper W", refs: ["X", "Z", "V"] },
  { id: "T", label: "Paper T", refs: ["Y"] },
  { id: "U", label: "Paper U", refs: ["X", "Y", "W", "T", "V"] },
  { id: "V", label: "Paper V" },
];

// The people behind m1, Paper X and Paper Y, for the Shares step: nine contributors, c1 to c9. Each paper's shares add
// up to 1. Some people work on more than one paper, in different roles (c1 writes m1 and X, c2 writes m1 and reviews Y,
// c4 writes X and replicates Y), which is why the matrix lists every contributor under every role.
export const SHARES_FOCUS = ["m1", "X", "Y"];
export const TODAY_SHARES = {
  m1: [["c1", "author", 0.5], ["c2", "author", 0.3], ["c3", "author", 0.2]],
  X: [["c4", "author", 0.52], ["c1", "author", 0.26], ["c5", "reviewer", 0.14], ["c6", "replicator", 0.08]],
  Y: [["c7", "author", 0.44], ["c8", "author", 0.28], ["c9", "reviewer", 0.12], ["c2", "reviewer", 0.1], ["c4", "replicator", 0.06]],
};

export function todayScene() {
  const links = TODAY_PAPERS.flatMap((p) => (p.refs || []).map((cited) => ({ source: p.id, target: cited, weight: 1 / p.refs.length })));
  const into = (id) => links.filter((l) => l.target === id);
  return {
    papers: TODAY_PAPERS.map((p) => ({
      id: p.id,
      label: p.label,
      refs: (p.refs || []).length,
      citing: Boolean(p.refs),
      tone: p.tone || "blue",
      count: into(p.id).length,
      w: into(p.id).reduce((sum, l) => sum + l.weight, 0),
    })),
    links,
    people: Object.entries(TODAY_SHARES).flatMap(([paper, rows]) => rows.map(([label, role, share]) => ({ paper, person: label, label, role, share }))),
    contributors: Array.from({ length: 9 }, (_, k) => ({ person: `c${k + 1}`, n: k + 1, label: `c${k + 1}` })),
    focus: SHARES_FOCUS,
    hero: "m1",
  };
}
