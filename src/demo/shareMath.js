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
 *  reviewer: tP < tA * offered
 */
export const TRADE_DEFAULTS = {
  authorShare: 1,      // s_A before review
  wBefore: 1.5,        // E[w], the unreviewed paper
  wAfter: 2.4,         // E[w'], illustrative expectation after a careful review
  reviewDays: 2,       // t_p
  authorWorkDays: 10,  // t_a, time to author comparable work alone
};

export function tradeLights(offered, params = TRADE_DEFAULTS) {
  const s = Math.min(Math.max(Number(offered) || 0, 0), 0.99);
  const after = params.authorShare - s;
  const authorsOk = s > 0 && params.wAfter > (params.authorShare / after) * params.wBefore;
  const reviewerOk = s > 0 && params.reviewDays < params.authorWorkDays * s;
  return { authorsOk, reviewerOk, deal: authorsOk && reviewerOk };
}

/**
 * The trade as a 2x2 game (illustrative numbers, not results). Authors choose Offer (give the reviewer share s) or Keep;
 * the reviewer chooses Careful or Sloppy. Payoffs are capital: authors keep (1 - s) of w, the reviewer gets s * w minus effort.
 * A careful review lifts w from `wBefore` to `wAfter`; a sloppy one does not. Costs are chosen so the Offer/Careful cell is
 * stable exactly for s between 0.2 and 0.375, the same window as the two section 2.4 conditions above.
 */
export const GAME = { wBefore: 1.5, wAfter: 2.4, costCareful: 0.2, costSloppy: 0.02, sDefault: 0.3 };

export function payoffGrid(offered, g = GAME) {
  const s = offered > 0.01 ? Math.min(offered, 0.9) : g.sDefault;
  const cell = (offer, careful) => {
    const w = offer && careful ? g.wAfter : g.wBefore;
    const sh = offer ? s : 0;
    return { authors: (1 - sh) * w, reviewer: sh * w - (careful ? g.costCareful : g.costSloppy) };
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
