// One place that says which side panels pop out in which section (plan: Concept/Graphs/Outlook collapsed,
// Market pops the metrics panel, Portfolio pops both). Change the booleans here to retune the show.
export const SECTIONS = [
  { id: "concept", label: "Concept", presenter: "Max", left: false, right: false, steps: ["Drag", "Byline", "Shares", "Cite", "Trade"] },
  { id: "graphs", label: "Graphs", presenter: "Hanlin", left: false, right: false, steps: ["Today", "Citations", "Shares", "Capital", "Cluster"] },
  { id: "market", label: "Market", presenter: "Eva", left: false, right: true, rightTab: "market", steps: ["Prices", "Fairness"] },
  { id: "portfolio", label: "Portfolio", presenter: "Mandy", left: true, right: true, rightTab: "portfolio", steps: ["Walk"] },
  { id: "outlook", label: "Outlook", presenter: "Close", left: false, right: false, steps: ["Close"] },
];

export const sectionById = (id) => SECTIONS.find((s) => s.id === id) || SECTIONS[0];

/** The deck. The first three authors and the first two papers are Max's scripted path; the rest are for playing. */
export const TRAY_AUTHORS = [
  { id: "a1", name: "Author 1", days: 5 },
  { id: "a2", name: "Author 2", days: 3 },
  { id: "a3", name: "Author 3", days: 2 },
  { id: "a4", name: "Author 4", days: 4 },
  { id: "a5", name: "Author 5", days: 1 },
];
export const TRAY_PAPERS = [
  { id: "p1", name: "Paper X", refs: 1 },
  { id: "p2", name: "Paper Y", refs: 2 },
  { id: "p3", name: "Paper Z", refs: 4 },
  { id: "p4", name: "Paper W", refs: 10 },
];
const SCRIPTED_AUTHORS = ["a1", "a2", "a3"];
const SCRIPTED_PAPERS = ["p1", "p2"];

/** Builder presets, one per Concept step (clicker or deep link jumps straight to a state). */
export function presetFor(step) {
  return {
    contributors: step >= 1 ? TRAY_AUTHORS.filter((a) => SCRIPTED_AUTHORS.includes(a.id)).map((a) => ({ ...a })) : [],
    mode: step >= 2 ? "shares" : "byline",
    citedBy: step >= 3 ? SCRIPTED_PAPERS.slice() : [],
    reviewer: step >= 4,
    offered: 0.3,
    review: "careful",
  };
}
