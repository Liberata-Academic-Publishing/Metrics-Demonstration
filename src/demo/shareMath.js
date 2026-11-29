// Pure math for the Concept tab. Every number the Max script says comes from here.
// Paper refs: shares sum to one (eq. 2), AC_{m,c} = s_{m,c} * w_m (eq. 3), each citing paper
// gives one unit split over its reference list (weighted citations, eq. 6), and the two
// marketplace conditions of section 2.4.

/** Shares from time spent. A teaching proxy: in Liberata the authors agree shares at submission. */
export function sharesFromDays(contributors) {
  const total = contributors.reduce((sum, c) => sum + Math.max(0, Number(c.days) || 0), 0);
  return contributors.map((c) => ({
    id: c.id,
    share: total > 0 ? Math.max(0, Number(c.days) || 0) / total : 0,
  }));
}

/** Weight one citing paper gives to the cited paper: 1 / (its reference count). */
export function citingWeight(refCount) {
  const n = Math.max(1, Math.round(Number(refCount) || 1));
  return 1 / n;
}

/** w: weighted citations the paper has received. */
export function weightedCitations(citingRefCounts) {
  return citingRefCounts.reduce((sum, refs) => sum + citingWeight(refs), 0);
}

/** Capital each contributor receives: share * w. */
export function capitalSplit(shares, w) {
  return shares.map(({ id, share }) => ({ id, capital: share * w }));
}

/** Ordinal byline: only order survives (1st, 2nd, ...), the times are ignored. */
export function bylineRanks(contributors) {
  return contributors.map((c, index) => ({ id: c.id, rank: index + 1 }));
}

/**
 * Marketplace conditions (paper section 2.4), illustrative inputs.
 *  authors:  E[w'] > (sA / sA') * E[w]   with sA' = sA - offered
 *  reviewer: tP < tA * offered           (review time below the authors' work time times the share offered)
 * Effort is in days. `uplift` is how much a careful review raises the paper's expected capital. It is an ASSUMPTION:
 * the evidence we found (final_demo/report.md) measures reporting quality, not capital, and finds the gain small.
 */
export const TRADE_DEFAULTS = {
  authorShare: 1,       // s_A before review
  wBefore: 1.5,         // E[w], the unreviewed paper
  uplift: 0.1,          // E[w'] = E[w] * (1 + uplift)
  reviewDays: 2,        // t_p, a careful review
  authorWorkDays: 100,  // t_a, the authors' total work on the paper (2 to 3 months of work between them)
};

/** The two conditions as one window: the reviewer needs offered > t_p / t_a, the authors give at most uplift / (1 + uplift). */
export function tradeWindow(p = TRADE_DEFAULTS) {
  return [p.reviewDays / p.authorWorkDays, p.uplift / (1 + p.uplift)];
}

export function tradeLights(offered, params = TRADE_DEFAULTS) {
  const s = Math.min(Math.max(Number(offered) || 0, 0), 0.99);
  const after = params.authorShare - s;
  const wAfter = params.wBefore * (1 + params.uplift);
  const authorsOk = s > 0 && wAfter > (params.authorShare / after) * params.wBefore;
  const reviewerOk = s > 0 && params.reviewDays < params.authorWorkDays * s;
  return { authorsOk, reviewerOk, deal: authorsOk && reviewerOk };
}

/**
 * The trade as a 2x2 game (illustrative numbers, not results). Authors choose Offer (give the reviewer share s) or Keep;
 * the reviewer chooses Careful or Sloppy. Payoffs are capital.
 *  - A careful review lifts the paper's capital from wBefore to wAfter; a sloppy one does not.
 *  - The share is paid only for a review that is accepted, i.e. a careful one. A sloppy review is not paid and costs ~nothing.
 *  - A careful review costs reviewDays at the authors' own rate on this paper, wAfter / authorWorkDays per day.
 * So the reviewer prefers careful when s * wAfter > reviewDays * wAfter / authorWorkDays, i.e. s > t_p / t_a, and the authors
 * prefer to offer when (1 - s) * wAfter > wBefore. These are the two section 2.4 conditions; tradeWindow() gives their range.
 */
export const GAME = { ...TRADE_DEFAULTS, sDefault: 0.05 };

export function payoffGrid(offered, g = GAME) {
  const s = offered > 0.001 ? Math.min(offered, 0.9) : g.sDefault;
  const wAfter = g.wBefore * (1 + g.uplift);
  const costCareful = (g.reviewDays * wAfter) / g.authorWorkDays;
  const cell = (offer, careful) => {
    const paid = offer && careful ? s : 0; // only an accepted (careful) review is paid
    const w = offer && careful ? wAfter : g.wBefore;
    return { authors: (1 - paid) * w, reviewer: paid * w - (careful ? costCareful : 0) };
  };
  const c = { OC: cell(true, true), OS: cell(true, false), KC: cell(false, true), KS: cell(false, false) };
  // best responses
  const authorBR = { C: c.OC.authors > c.KC.authors ? "O" : "K", S: c.OS.authors > c.KS.authors ? "O" : "K" };
  const reviewerBR = { O: c.OC.reviewer > c.OS.reviewer ? "C" : "S", K: c.KC.reviewer > c.KS.reviewer ? "C" : "S" };
  const equilibria = [];
  [["O", "C"], ["O", "S"], ["K", "C"], ["K", "S"]].forEach(([a, r]) => {
    if (authorBR[r] === a && reviewerBR[a] === r) equilibria.push(a + r);
  });
  return { s, cells: c, authorBR, reviewerBR, equilibria };
}
