// One place that says which side panels pop out in which section (plan: Concept/Graphs collapsed,
// Market pops the metrics panel, Portfolio pops both). Change the booleans here to retune the show.
export const SECTIONS = [
  { id: "concept", label: "Concept", presenter: "Max", left: false, right: false, steps: ["Byline", "Citations", "Shares", "Credit", "Weighting", "Review"] },
  { id: "graphs", label: "Graphs", presenter: "Hanlin", left: false, right: false, steps: ["Today", "Shares", "Capital", "Heat map"] },
  { id: "market", label: "Market", presenter: "Eva", left: false, right: true, rightTab: "market", steps: ["Prices", "Risk", "Roles"] },
  { id: "portfolio", label: "Portfolio", presenter: "Mandy", left: true, right: true, rightTab: "portfolio", steps: ["Fairness", "Per scholar", "Diversity", "Risk"] },
];

export const sectionById = (id) => SECTIONS.find((s) => s.id === id) || SECTIONS[0];

/** The paper on the Concept page: three authors and the days each worked (Author 1 did the most, so goes first). */
export const AUTHORS = [
  { id: "a1", name: "Author 1", days: 50 },
  { id: "a2", name: "Author 2", days: 30 },
  { id: "a3", name: "Author 3", days: 20 },
];

/** Who can be on the paper: the three above, plus two more the presenter can add. Each has a days slider. */
export const AUTHOR_POOL = [
  ...AUTHORS,
  { id: "a4", name: "Author 4", days: 40 },
  { id: "a5", name: "Author 5", days: 10 },
];

/** Most reviewers on one paper, and the most one reviewer can be offered (so authors never give away more than 30% in all). */
export const MAX_REVIEWERS = 2;
export const MAX_OFFER = 0.15;
export const MAX_DAYS = 100;

/** Citing papers for the Credit and Weighting steps. Paper X cites only our paper; the others show the credit shrinking as the reference list grows. */
export const CITING_EXAMPLES = [
  { name: "Paper X", refs: 1 },
  { name: "Paper Y", refs: 2 },
  { name: "Paper Z", refs: 4 },
];

/** The share of the paper the authors offer the peer reviewer on the Review step. */
export const REVIEW_OFFER = 0.05;

/**
 * The paper at each Concept step. DemoApp keeps this as the paper that becomes m1 in the Graphs.
 *  0 Byline: three authors in order · 1 Citations: the presenter drags Paper X in · 2 Shares · 3 Credit
 *  4 Weighting: what one citation is worth · 5 Review: a reviewer at 5%.
 * The presenter can change who is on the paper, the days each worked, the reviewers and what each is offered;
 * `reviewers` is how many (0 to MAX_REVIEWERS), `auto` says the Review step added the first one, `reviewDays` is the review effort.
 */
export const REVIEW_DAYS = 2;
export function presetFor(step) {
  return {
    contributors: AUTHORS.map((a) => ({ ...a })),
    mode: step >= 2 ? "shares" : "byline",
    citedBy: step >= 2 ? ["Paper X"] : [],
    reviewers: step >= 5 ? 1 : 0,
    auto: step >= 5,
    offered: REVIEW_OFFER,
    reviewDays: REVIEW_DAYS,
  };
}

/**
 * Moving to a Concept step. The citing papers are the presenter's to drag in (Paper X on Citations; Paper Y and Z from
 * the Weighting card), so papers already dropped stay. From Shares on, Paper X is in if nobody dragged
 * any; back on Byline the paper is uncited again. Whatever the presenter set (authors, days, reviewers, offer)
 * stays across steps; only Reset restores the defaults. The Review step brings in a first reviewer if there is none,
 * and leaving it takes that one away again unless the presenter chose it.
 */
export function stepInto(b, step) {
  const want = presetFor(step);
  const kept = { contributors: b.contributors, offered: b.offered, reviewDays: b.reviewDays };
  let reviewers = b.reviewers;
  let auto = b.auto;
  if (step >= 5 && reviewers === 0) { reviewers = 1; auto = true; }
  if (step < 5 && auto) { reviewers = 0; auto = false; }
  const citedBy = step === 0 ? [] : step === 1 ? b.citedBy : b.citedBy.length ? b.citedBy : want.citedBy;
  return { ...want, ...kept, reviewers, auto, citedBy };
}
