// One place that says which side panels pop out in which section (plan: Concept/Graphs/Outlook collapsed,
// Market pops the metrics panel, Portfolio pops both). Change the booleans here to retune the show.
export const SECTIONS = [
  { id: "concept", label: "Concept", presenter: "Max", left: false, right: false, steps: ["Drag", "Byline", "Shares", "Cite", "Trade"] },
  { id: "graphs", label: "Graphs", presenter: "Hanlin", left: false, right: false, steps: ["Today", "Shares", "Capital", "Two-step", "Cluster"] },
  { id: "market", label: "Market", presenter: "Eva", left: false, right: true, rightTab: "market", steps: ["Prices", "Roles"] },
  { id: "portfolio", label: "Portfolio", presenter: "Mandy", left: true, right: true, rightTab: "portfolio", steps: ["Fairness", "Diversity", "Risk"] },
  { id: "outlook", label: "Outlook", presenter: "Close", left: false, right: false, steps: ["Close"] },
];

export const sectionById = (id) => SECTIONS.find((s) => s.id === id) || SECTIONS[0];

/** The deck. The first three authors and the first two papers are Max's scripted path; the rest are for playing. */
export const TRAY_AUTHORS = [
  { id: "a1", name: "Author 1", days: 50 },
  { id: "a2", name: "Author 2", days: 30 },
  { id: "a3", name: "Author 3", days: 20 },
  { id: "a4", name: "Author 4", days: 40 },
  { id: "a5", name: "Author 5", days: 10 },
];
export const TRAY_PAPERS = [
  { id: "p1", name: "Paper X", refs: 1 },
  { id: "p2", name: "Paper Y", refs: 2 },
  { id: "p3", name: "Paper Z", refs: 4 },
  { id: "p4", name: "Paper W", refs: 10 },
];
const SCRIPTED_AUTHORS = ["a1", "a2", "a3"];
const SCRIPTED_PAPERS = ["p1", "p2"];

/**
 * Moving to a Concept step (clicker or deep link) fills in what that step needs but never throws work away:
 * authors, times, citing papers, the reviewer and the offer the presenter set by hand all stay. Only the view
 * (byline vs shares) follows the step.
 */
export function stepInto(b, step) {
  const want = presetFor(step);
  return {
    ...b,
    contributors: step >= 1 && b.contributors.length === 0 ? want.contributors : b.contributors,
    mode: step >= 2 ? "shares" : "byline",
    citedBy: step >= 3 && b.citedBy.length === 0 ? want.citedBy : b.citedBy,
    reviewer: step >= 4 ? true : b.reviewer,
  };
}

/** Builder presets, one per Concept step (clicker or deep link jumps straight to a state). */
export function presetFor(step) {
  return {
    contributors: step >= 1 ? TRAY_AUTHORS.filter((a) => SCRIPTED_AUTHORS.includes(a.id)).map((a) => ({ ...a })) : [],
    mode: step >= 2 ? "shares" : "byline",
    citedBy: step >= 3 ? SCRIPTED_PAPERS.slice() : [],
    reviewer: step >= 4,
    offered: 0.05,
    reviewDays: 2,
    review: "careful",
  };
}
