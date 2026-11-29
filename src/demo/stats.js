import { computeMetrics } from "../engine";

// Numbers behind the demo's Portfolio charts, computed from the same corpus the rest of the demo uses.
// One call per field and per scholar (about 40 scholars), so it runs only while the Portfolio section is open.

const view = (o) => ({ subsetMode: "all", topN: 10, contributorIndex: null, topic: "all", funding: 1000, normalised: false, ...o });
const val = (m) => (m && typeof m === "object" ? m.value : m);

export function gini(values) {
  const x = values.filter((v) => v >= 0).sort((a, b) => a - b);
  const total = x.reduce((a, b) => a + b, 0);
  if (!x.length || total <= 0) return 0;
  let c = 0;
  x.forEach((v, i) => { c += (2 * (i + 1) - x.length - 1) * v; });
  return c / (x.length * total);
}

/** Cumulative share of capital held by the poorest k scholars: [[0,0] ... [1,1]]. */
export function lorenz(values) {
  const x = values.filter((v) => v >= 0).sort((a, b) => a - b);
  const total = x.reduce((a, b) => a + b, 0) || 1;
  let run = 0;
  return [[0, 0], ...x.map((v, i) => [(i + 1) / x.length, (run += v) / total])];
}

export function portfolioStats(corpus) {
  const all = computeMetrics(corpus, view({}));
  const fields = corpus.topics.map((topic) => {
    const m = computeMetrics(corpus, view({ topic }));
    const d = m.distribution.charts.scholar_capital;
    const totals = d.papers.map((x, i) => x + d.reviews[i] + d.replications[i]);
    return {
      name: topic,
      gini: gini(totals),
      lorenz: lorenz(totals),
      author: val(m.portfolio.author_split),
      reviewer: val(m.portfolio.reviewer_split),
      replicator: val(m.portfolio.replicator_split),
      capital: val(m.portfolio.academic_capital),
      scholars: totals.length,
    };
  });

  const nodes = all.authorNetwork.nodes;
  const scholars = nodes.map((n) => {
    const p = computeMetrics(corpus, view({ subsetMode: "single", contributorIndex: n.id })).portfolio;
    return {
      id: n.id,
      field: n.topic,
      citations: n.citations,
      capital: n.metrics.academicCapital,
      vol: val(p.volatility) || 0,
      ret: val(p.expected_proportional_returns) || 0,
      entropy: val(p.portfolio_normalized_entropy) || 0,
      diversification: val(p.diversification_ratio) || 0,
      middle: (corpus.middle || []).includes(n.id),
    };
  });

  // Rank by citations received vs rank by capital (1 = highest).
  const rankOf = (key) => {
    const order = scholars.map((s, i) => [s[key], i]).sort((a, b) => b[0] - a[0] || a[1] - b[1]);
    const r = new Array(scholars.length);
    order.forEach(([, i], k) => { r[i] = k + 1; });
    return r;
  };
  const byCites = rankOf("citations");
  const byCapital = rankOf("capital");
  scholars.forEach((s, i) => { s.citeRank = byCites[i]; s.capRank = byCapital[i]; });
  const spearman = (() => {
    const n = scholars.length;
    const d2 = scholars.reduce((a, s) => a + (s.citeRank - s.capRank) ** 2, 0);
    return n > 2 ? 1 - (6 * d2) / (n * (n * n - 1)) : 1;
  })();

  return {
    fields,
    scholars,
    spearman,
    loss: {
      author: val(all.portfolio.author_retraction_loss),
      reviewer: val(all.portfolio.reviewer_retraction_loss),
      replicator: val(all.portfolio.replicator_retraction_loss),
    },
    split: { author: val(all.portfolio.author_split), reviewer: val(all.portfolio.reviewer_split), replicator: val(all.portfolio.replicator_split) },
  };
}
