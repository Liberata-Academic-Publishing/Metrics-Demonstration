// One place that says which side panels pop out in which section (plan: Concept/Graphs/Outlook collapsed,
// Market pops the metrics panel, Portfolio pops both). Change the booleans here to retune the show.
export const SECTIONS = [
  { id: "concept", label: "Concept", presenter: "Max", left: false, right: false, steps: ["Byline", "Citations", "Shares", "Credit", "Weighting", "Review"] },
  { id: "graphs", label: "Graphs", presenter: "Hanlin", left: false, right: false, steps: ["Today", "Shares", "Capital", "Two-step", "Cluster"] },
  { id: "market", label: "Market", presenter: "Eva", left: false, right: true, rightTab: "market", steps: ["Prices", "Risk", "Roles"] },
  { id: "portfolio", label: "Portfolio", presenter: "Mandy", left: true, right: true, rightTab: "portfolio", steps: ["Fairness", "Per scholar", "Diversity", "Risk"] },
  { id: "outlook", label: "Outlook", presenter: "Close", left: false, right: false, steps: ["Thanks", "Conferences", "Continuing", "Next"] },
];

export const sectionById = (id) => SECTIONS.find((s) => s.id === id) || SECTIONS[0];

/** The paper on the Concept page: three authors and the days each worked (Author 1 did the most, so goes first). */
export const AUTHORS = [
  { id: "a1", name: "Author 1", days: 50 },
  { id: "a2", name: "Author 2", days: 30 },
  { id: "a3", name: "Author 3", days: 20 },
];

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
 */
export function presetFor(step) {
  return {
    contributors: AUTHORS.map((a) => ({ ...a })),
    mode: step >= 2 ? "shares" : "byline",
    citedBy: step >= 2 ? ["Paper X"] : [],
    reviewer: step >= 5,
    offered: REVIEW_OFFER,
  };
}

/**
 * Moving to a Concept step. The citing papers are the presenter's to drag in (Paper X on Citations; Paper Y and Z from
 * the Weighting card), so papers already dropped stay. From Shares on, Paper X is in if nobody dragged
 * any; back on Byline the paper is uncited again.
 */
export function stepInto(b, step) {
  const want = presetFor(step);
  if (step === 0) return want;
  if (step === 1) return { ...want, citedBy: b.citedBy };
  return { ...want, citedBy: b.citedBy.length ? b.citedBy : want.citedBy };
}
