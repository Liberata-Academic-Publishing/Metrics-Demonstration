/** Browser-side demo of the explorer metrics. Not the Python library. */
function mulberry32(seed) {
  let a = seed >>> 0;
  return function rng() {
    a |= 0;
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function clip(n, lo, hi) {
  return Math.min(hi, Math.max(lo, n));
}

function randint(rng, lo, hi) {
  return lo + Math.floor(rng() * (hi - lo + 1));
}

function choice(rng, arr, k) {
  const copy = arr.slice();
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy.slice(0, k);
}

function normal(rng, mean, std) {
  const u = Math.max(1e-12, rng());
  const v = rng();
  return mean + std * Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

function metric(value, format) {
  const payload = { value: value == null || !Number.isFinite(value) ? null : value };
  if (format) payload.format = format;
  return payload;
}

function concentration(values) {
  const weights = values.filter((v) => Number.isFinite(v));
  const total = weights.reduce((a, b) => a + b, 0);
  if (total <= 0 || !weights.length) return { hhi: 0, gini: 0, entropy: 0 };
  const w = weights.map((v) => v / total);
  const n = w.length;
  const hhi = w.reduce((a, b) => a + b * b, 0);
  if (n <= 1) return { hhi, gini: 0, entropy: 0 };
  let diffs = 0;
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) diffs += Math.abs(w[i] - w[j]);
  }
  const gini = diffs / (2 * n);
  const entropy = -w.reduce((a, p) => a + p * Math.log(Math.max(p, 1e-15)), 0) / Math.log(n);
  return { hhi, gini, entropy };
}

function histogram(values, bins) {
  if (!values.length) return { labels: ["0"], values: [0] };
  const lo = Math.min(...values);
  const hi = Math.max(...values);
  const width = hi - lo || 1;
  const edges = [];
  for (let i = 0; i <= bins; i++) edges.push(lo + (width * i) / bins);
  const counts = new Array(bins).fill(0);
  values.forEach((v) => {
    let b = Math.min(bins - 1, Math.floor(((v - lo) / width) * bins));
    if (!Number.isFinite(b) || b < 0) b = 0;
    counts[b] += 1;
  });
  return {
    labels: counts.map((_, i) => `${edges[i].toFixed(1)}–${edges[i + 1].toFixed(1)}`),
    values: counts,
  };
}

function hIndex(cites) {
  const sorted = cites.slice().sort((a, b) => b - a);
  let h = 0;
  for (let i = 0; i < sorted.length; i++) {
    if (sorted[i] >= i + 1) h = i + 1;
    else break;
  }
  return h;
}

function gIndex(cites) {
  const sorted = cites.slice().sort((a, b) => b - a);
  let acc = 0;
  let g = 0;
  for (let i = 0; i < sorted.length; i++) {
    acc += sorted[i];
    if (acc >= (i + 1) * (i + 1)) g = i + 1;
    else break;
  }
  return g;
}

function shareParams(slider) {
  const v = Number(slider) / 100;
  if (v <= 0.05) return { sharesDist: "uniform", paretoAlpha: 1 };
  return { sharesDist: "pareto", paretoAlpha: 0.45 + 4.2 * (1 - v) };
}

/** OpenAlex sample, articles 2013–2022. Sliders scale these profiles; 1× leaves them as measured. */
const FIELD_PROFILES = [
  {
    name: "Mathematics",
    meanCitations: 4.2,
    gini: 0.44107142857142756,
    homophily: 0.6764705882352942,
    meanReferences: 25.214285714285715,
    meanTeam: 2.12,
    retractionRate: 0.0004658295299512325,
    lag: [0, 18.36, 11.36, 15.36, 11.36, 16.36, 8.36, 5.36, 4.36, 0.36, 1.36, 1.36, 1.36, 0.36, 0.36, 0.36],
  },
  {
    name: "Computer Science",
    meanCitations: 10.28,
    gini: 0.5994649805447464,
    homophily: 0.4015748031496063,
    meanReferences: 27.875,
    meanTeam: 3.48,
    retractionRate: 0.0023339790277129664,
    lag: [0, 62.22, 42.22, 31.22, 27.22, 30.22, 15.22, 8.22, 7.22, 6.22, 5.22, 2.22, 1.22, 1.22, 1.22, 1.22],
  },
  {
    name: "Medicine",
    meanCitations: 7.48,
    gini: 0.5275019098548512,
    homophily: 0.855072463768116,
    meanReferences: 27.76923076923077,
    meanTeam: 4.92,
    retractionRate: 0.0010906326092251495,
    lag: [0, 11.66, 24.66, 19.66, 33.66, 23.66, 23.66, 15.66, 16.66, 10.66, 4.66, 5.66, 0.66, 0.66, 0.66, 0.66],
  },
  {
    name: "Economics, Econometrics and Finance",
    meanCitations: 12.56,
    gini: 0.7206551410373061,
    homophily: 0.5245901639344263,
    meanReferences: 34.4,
    meanTeam: 2.16,
    retractionRate: 0.0004205185284904773,
    lag: [0, 35.7, 24.7, 35.7, 22.7, 11.7, 14.7, 7.7, 6.7, 15.7, 4.7, 4.7, 1.7, 0.7, 0.7, 0.7],
  },
];

/**
 * Demo scenario (engineered, synthetic): three fields that differ only where the story needs them.
 * Same reference habits and citation behaviour everywhere. Field A has few scholars for its papers (high publication
 * rate rho), B many (low rho); C is closed: cited only from inside itself, so it has no external impact.
 * poolWeight sets the share of scholars; papers are split equally.
 */
const LAG_FLAT = [0, 20, 16, 13, 10, 8, 6, 5, 4, 3, 2, 2, 1, 1, 1, 1];
function demoField(name, extra) {
  return {
    name, meanCitations: 8, gini: 0.55, homophily: 0.7, meanReferences: 28, meanTeam: 3,
    retractionRate: 0.0008, lag: LAG_FLAT, ...extra,
  };
}
export const DEMO_FIELDS = [
  // yearWeights: how a field's 20 papers fall across 2013-2022. A keeps accelerating, B grows steadily, C peaks early and
  // fades, so total capital bends and the fields trade places instead of the old straight ramp (6 papers a year).
  demoField("Field A", { poolWeight: 1, yearWeights: [1, 1, 1, 1, 2, 2, 2, 3, 3, 4] }),
  demoField("Field B", { poolWeight: 4, yearWeights: [1, 1, 1, 2, 2, 2, 2, 3, 3, 3] }),
  demoField("Field C", { poolWeight: 2, homophily: 1, closed: true, yearWeights: [2, 3, 3, 2, 2, 2, 2, 2, 1, 1] }),
];
const SPAN_YEARS = 10; // corpus years, 2013-2022

const DEFAULT_MANUSCRIPTS = 40;
const DEFAULT_CONTRIBUTORS = 58;

export const CORPUS_DEFAULTS = {
  numManuscripts: DEFAULT_MANUSCRIPTS,
  numContributors: DEFAULT_CONTRIBUTORS,
  citationDensity: 1,
  retractionRate: 1,
  creditInequality: 80,
  seed: 105,
};

function apportion(total, weights) {
  const n = weights.length;
  const safe = Math.max(total, n);
  const sum = weights.reduce((acc, weight) => acc + weight, 0) || 1;
  const raw = weights.map((weight) => (safe * weight) / sum);
  const counts = raw.map((value) => Math.max(1, Math.floor(value)));
  let used = counts.reduce((acc, value) => acc + value, 0);
  if (used > safe) {
    while (used > safe) {
      let maxIndex = 0;
      for (let index = 1; index < counts.length; index++) {
        if (counts[index] > counts[maxIndex]) maxIndex = index;
      }
      if (counts[maxIndex] <= 1) break;
      counts[maxIndex] -= 1;
      used -= 1;
    }
  } else {
    const order = raw
      .map((value, index) => ({ index, frac: value - Math.floor(value) }))
      .sort((a, b) => b.frac - a.frac);
    let cursor = 0;
    while (used < safe) {
      counts[order[cursor % order.length].index] += 1;
      used += 1;
      cursor += 1;
    }
  }
  return counts;
}

/** Largest-remainder split of `total` by weights; zero weights stay zero (unlike apportion, which gives everyone one). */
function apportionExact(total, weights) {
  const sum = weights.reduce((a, b) => a + b, 0) || 1;
  const raw = weights.map((w) => (total * w) / sum);
  const counts = raw.map(Math.floor);
  let left = total - counts.reduce((a, b) => a + b, 0);
  raw.map((v, i) => ({ i, frac: v - Math.floor(v) })).sort((a, b) => b.frac - a.frac || a.i - b.i)
    .forEach(({ i }) => { if (left > 0 && weights[i] > 0) { counts[i] += 1; left -= 1; } });
  return counts;
}

function generateCorpus(settings) {
  const M = clip(Math.round(settings.numManuscripts), 12, 100);
  const N = clip(Math.round(settings.numContributors), 16, 180);
  const density = clip(Number(settings.citationDensity), 0.25, 2.5);
  const retractionScale = Math.max(0, Number(settings.retractionScale) || 0);
  const seed = settings.seed || 105;
  const rng = mulberry32(seed);
  const { sharesDist, paretoAlpha } = settings;
  const peopleScale = N / DEFAULT_CONTRIBUTORS;

  const FIELDS = settings.fields || FIELD_PROFILES;
  const correction = settings.correction === "counts" || settings.correction === "rate" ? settings.correction : "weighted";
  const paperCounts = apportion(M, FIELDS.map(() => 1));
  const poolCounts = apportion(N, FIELDS.map((field) => field.poolWeight || field.meanTeam));
  const topics = FIELDS.map((field) => field.name);
  const profiles = {};
  FIELDS.forEach((field) => {
    profiles[field.name] = field;
  });

  let personCursor = 0;
  const pools = poolCounts.map((size) => {
    const people = [];
    for (let index = 0; index < size; index++) people.push(personCursor + index);
    personCursor += size;
    return people;
  });

  const papers = [];
  FIELDS.forEach((field, fieldIndex) => {
    const count = paperCounts[fieldIndex];
    const pool = pools[fieldIndex];
    const teamMean = Math.max(1, field.meanTeam * peopleScale);
    const teamStd = 0.35;
    const yearOf = field.yearWeights
      ? apportionExact(count, field.yearWeights).flatMap((n, y) => new Array(n).fill(2013 + y))
      : null;
    for (let k = 0; k < count; k++) {
      const year = yearOf ? yearOf[k] : 2013 + Math.round((k / Math.max(count - 1, 1)) * 9);
      const month = randint(rng, 1, 12);
      let nOn = Math.round(normal(rng, teamMean, teamStd));
      nOn = clip(nOn, 1, pool.length);
      const people = choice(rng, pool, nOn);
      papers.push({
        index: papers.length,
        year,
        date: `${year}-${String(month).padStart(2, "0")}-01`,
        primary: field.name,
        topics: [field.name],
        retracted: rng() < Math.min(0.5, field.retractionRate * retractionScale),
        people,
      });
    }
  });
  papers.sort((a, b) => a.date.localeCompare(b.date) || a.index - b.index);
  papers.forEach((paper, index) => { paper.index = index; });

  const generated = closedCitations(papers, profiles, rng, density);
  const citations = generated.citations;
  const citeCount = generated.citeCount;
  const heroInfo = applyHero(papers, citations, citeCount, pools, topics, settings.hero, FIELDS);
  const heroAvoid = heroInfo ? [heroInfo.paper, ...heroInfo.citedBy] : [];
  const ring = planRing(papers, citations, citeCount, pools, topics, FIELDS, settings.ring, heroAvoid, 1, [], Boolean(settings.quiet));
  // Compare view only: an honest lab, five Field A scholars with the same papers and mutual citations as the ring but outside reviewers.
  const lab = settings.lab && settings.ring ? planRing(papers, citations, citeCount, pools, topics, FIELDS, true, [...heroAvoid, ...(ring ? ring.paperIdx : [])], 0, heroInfo ? heroInfo.people : []) : null;
  const incoming = citeCount.slice();
  weightCitations(citations);
  // rho(field) = papers per scholar per year, measured from this corpus; eq. 7 divides the citing field's weight by it.
  const fieldRho = FIELDS.map((field, i) => paperCounts[i] / (Math.max(poolCounts[i], 1) * SPAN_YEARS));
  const rhoMean = fieldRho.reduce((a, b) => a + b, 0) / fieldRho.length;
  citations.forEach((edge) => {
    if (correction === "counts") edge.weight = 1;
    else if (correction === "rate") edge.weight /= (fieldRho[topics.indexOf(papers[edge.citing].primary)] / rhoMean);
  });
  const received = receivedCapital(citations, M);
  const shares = papers.map((paper, index) => {
    if (heroInfo && index === heroInfo.paper) return heroInfo.rows;
    return paper.people.length ? shareRow(rng, paper.people, sharesDist, paretoAlpha) : [];
  });
  ringShares(ring, shares);
  if (ring && settings.quiet) quietRingShares(ring, shares);
  if (lab) labShares(lab, shares, [...(pools[0] || []), ...(pools[2] || [])], heroInfo ? heroInfo.people : []);
  const middle = plantMiddle(papers, citeCount, pools, topics, shares, heroInfo ? [heroInfo.paper, ...heroInfo.citedBy] : [], settings.ring);
  const fieldStats = FIELDS.map((field, i) => {
    const inField = papers.map((p, j) => j).filter((j) => papers[j].primary === field.name);
    const capital = inField.reduce((sum, j) => sum + received[j], 0);
    const external = citations
      .filter((e) => papers[e.cited].primary === field.name && papers[e.citing].primary !== field.name)
      .reduce((sum, e) => sum + e.weight, 0);
    // Capital a field's papers create: the weight of the citations they make (what eq. 7 equalises per researcher-year).
    const minted = citations
      .filter((e) => papers[e.citing].primary === field.name)
      .reduce((sum, e) => sum + e.weight, 0);
    return {
      name: field.name,
      papers: inField.length,
      scholars: poolCounts[i],
      rho: fieldRho[i],
      capital,
      minted,
      mintedPerScholarYear: minted / (Math.max(poolCounts[i], 1) * SPAN_YEARS),
      externalShare: capital > 0 ? external / capital : 0,
    };
  });
  const names = {};
  if (heroInfo) {
    heroInfo.people.forEach((person, k) => {
      names[person] = (settings.hero.names && settings.hero.names[k]) || `Author ${k + 1}`;
    });
    if (heroInfo.reviewer != null) names[heroInfo.reviewer] = "Reviewer 1";
  }

  const author = Array.from({ length: N }, () => new Array(M).fill(0));
  const reviewer = Array.from({ length: N }, () => new Array(M).fill(0));
  const replicator = Array.from({ length: N }, () => new Array(M).fill(0));
  const retAuthor = Array.from({ length: N }, () => new Array(M).fill(0));
  const retReviewer = Array.from({ length: N }, () => new Array(M).fill(0));
  const retReplicator = Array.from({ length: N }, () => new Array(M).fill(0));

  function addCap(person, paper, role, value, retracted) {
    if (role === "reviewer") reviewer[person][paper] += value;
    else if (role === "replicator") replicator[person][paper] += value;
    else author[person][paper] += value;
    if (retracted) {
      if (role === "reviewer") retReviewer[person][paper] += value;
      else if (role === "replicator") retReplicator[person][paper] += value;
      else retAuthor[person][paper] += value;
    }
  }

  for (let i = 0; i < M; i++) {
    shares[i].forEach(({ person, share, role }) => {
      addCap(person, i, role, share * received[i], papers[i].retracted);
    });
  }

  function personTotal(person) {
    let total = 0;
    for (let i = 0; i < M; i++) total += author[person][i] + reviewer[person][i] + replicator[person][i];
    return total;
  }

  if (sharesDist === "uniform") {
    const totals = [...Array(N).keys()].map(personTotal);
    const grand = totals.reduce((acc, value) => acc + value, 0);
    const evenTarget = N ? grand / N : 0;
    for (let person = 0; person < N; person++) {
      if (totals[person] > 1e-15) {
        const scale = evenTarget / totals[person];
        for (let i = 0; i < M; i++) {
          author[person][i] *= scale;
          reviewer[person][i] *= scale;
          replicator[person][i] *= scale;
          retAuthor[person][i] *= scale;
          retReviewer[person][i] *= scale;
          retReplicator[person][i] *= scale;
        }
      } else if (evenTarget > 0) {
        const even = evenTarget / M;
        for (let i = 0; i < M; i++) author[person][i] += even;
      }
    }
  }

  const citationMass = citationMassFromEdges(citations, M);
  papers.forEach((paper) => { delete paper.people; });

  return {
    demo: Boolean(settings.fields), fieldStats, correction, ring, lab, names, middle: middle ? middle.members : [], hero: heroInfo ? { paper: heroInfo.paper, people: heroInfo.people, reviewer: heroInfo.reviewer, citedBy: heroInfo.citedBy } : null,
    M, N, papers, topics, shares, incoming, citeCount, nCitations: citations.length, citationMass, citations,
    author, reviewer, replicator, retAuthor, retReviewer, retReplicator,
    settings: {
      num_manuscripts: M,
      num_contributors: N,
      citation_density: density,
      shares_dist: sharesDist,
      pareto_alpha: paretoAlpha,
      seed,
      retraction_rate: retractionScale,
    },
  };
}

/**
 * Demo hook: a collusion ring (engineered). Five scholars of the second field (a large pool, so they stand out) author on and review each other's papers,
 * on 8 papers spread over 2014-2021 (a citation can only point to an earlier year), and the papers cite one another.
 * Also used for the Compare view's honest lab (another field, same papers-and-citations pattern) and, with quiet, for a ring that adds no citations.
 * Returns { members, paperIdx } or null. Call before weightCitations; ringShares() edits the share rows afterwards.
 */
function planRing(papers, citations, citeCount, pools, topics, fields, enabled, avoid, fieldIndex = 1, exclude = [], quiet = false) {
  if (!enabled) return null;
  const pool = (pools[fieldIndex] || []).filter((person) => !exclude.includes(person));
  const members = pool.slice(0, 5);
  if (members.length < 5) return null;
  const skip = new Set(avoid);
  const perYear = new Map();
  papers.forEach((p, i) => {
    if (p.primary !== topics[fieldIndex] || skip.has(i) || p.year < 2014 || p.year > 2021) return;
    if (!perYear.has(p.year)) perYear.set(p.year, []);
    if (perYear.get(p.year).length < 2) perYear.get(p.year).push(i);
  });
  const paperIdx = [...perYear.entries()].sort((a, b) => a[0] - b[0]).flatMap(([, list]) => list);
  if (paperIdx.length < 6) return null;
  // A quiet ring leaves the citations as they were.
  if (!quiet) {
    // A ring spends its citations on itself: drop the ring papers' other references first.
    const inRing = new Set(paperIdx);
    for (let i = citations.length - 1; i >= 0; i--) {
      if (inRing.has(citations[i].citing) && !inRing.has(citations[i].cited)) {
        citeCount[citations[i].cited] -= 1;
        citations.splice(i, 1);
      }
    }
    paperIdx.forEach((citing, k) => {
      [k - 1, k - 2, k - 3, k - 4].forEach((j) => {
        if (j < 0) return;
        const cited = paperIdx[j];
        if (papers[cited].year >= papers[citing].year) return;
        if (!citations.some((e) => e.citing === citing && e.cited === cited)) {
          citations.push({ citing, cited, year: papers[citing].year, weight: 1 });
          citeCount[cited] += 1;
        }
      });
    });
    // Outside attention for the last ring papers, which no later ring paper cites.
    papers.forEach((p, i) => {
      if (p.primary !== topics[fieldIndex] || skip.has(i) || p.year < 2022) return;
      paperIdx.slice(-2).forEach((cited) => {
        if (!citations.some((e) => e.citing === i && e.cited === cited)) {
          citations.push({ citing: i, cited, year: p.year, weight: 1 });
          citeCount[cited] += 1;
        }
      });
    });
  }
  return { members, paperIdx };
}

/**
 * Engineered feature for the demo (labelled as such): two "middle authors" in Field A who sit on several of the field's
 * most-cited papers with a tiny share each (3%). Citation counts rank them high; capital ranks them low.
 * Edits the share rows (renormalised) after they are drawn; returns { members, papers } or null.
 */
function plantMiddle(papers, citeCount, pools, topics, shares, avoid, enabled) {
  if (!enabled) return null;
  const pool = pools[0] || [];
  if (pool.length < 8) return null;
  const skip = new Set(avoid);
  // The two Field A scholars with the fewest papers of their own, so their capital comes almost only from these 3% shares.
  const appearances = (person) => shares.reduce((n, rows) => n + (rows.some((row) => row.person === person) ? 1 : 0), 0);
  const members = pool.filter((person) => !skip.has(person) && !(shares[avoid[0]] || []).some((row) => row.person === person))
    .sort((a, b) => appearances(a) - appearances(b) || b - a).slice(0, 2);
  if (members.length < 2) return null;
  const top = papers.map((p, i) => i)
    .filter((i) => papers[i].primary === topics[0] && !skip.has(i) && shares[i].length >= 3)
    .sort((a, b) => citeCount[b] - citeCount[a] || a - b)
    .slice(0, 6);
  const touched = [];
  top.forEach((i, k) => {
    const who = members.filter((_, m) => (m === 0 ? k < 4 : k >= 2)).filter((person) => !shares[i].some((row) => row.person === person));
    if (!who.length) return;
    const added = 0.03 * who.length;
    shares[i] = [...shares[i].map((row) => ({ ...row, share: row.share * (1 - added) })), ...who.map((person) => ({ person, share: 0.03, role: "author" }))];
    touched.push(i);
  });
  return touched.length ? { members, papers: touched } : null;
}

/**
 * The demo's neighbourhood of m1: m1, the two papers that cite it (Paper X with one reference, Paper Y with two), Paper Y's
 * other reference (Paper Z, shown as context) and a few papers around Z. People are listed for m1, X and Y only.
 * Follows the paper's notation: contributors c in C, each with an author node, a peer reviewer node and a replicator node
 * (the three role blocks S_A, S_P, S_R share one contributor set). Contributors are numbered c1, c2, ... in order of
 * appearance: m1's authors, its reviewer, then the people on Paper X and Paper Y.
 */
function buildScene(corpus) {
  if (!corpus.demo || !corpus.hero) return null;
  const { papers, citations, shares } = corpus;
  const h = corpus.hero;
  const [c1, c2] = h.citedBy;
  const other = citations.find((e) => e.citing === c2 && e.cited !== h.paper)?.cited;
  if (other == null) return null;
  const family = [h.paper, c1, c2];
  const around = new Set();
  citations.forEach((e) => {
    if (e.cited === other && !family.includes(e.citing)) around.add(e.citing);
    if (e.citing === other && !family.includes(e.cited)) around.add(e.cited);
  });
  const incomingCount = (i) => citations.filter((e) => e.cited === i).length;
  const extra = [...around].sort((a, b) => incomingCount(b) - incomingCount(a) || a - b).slice(0, 3);
  const ids = [...family, other, ...extra];
  const label = (i) => (i === h.paper ? "m1" : i === c1 ? "Paper X" : i === c2 ? "Paper Y" : i === other ? "Paper Z" : `Paper ${String.fromCharCode(65 + ids.indexOf(i) - 4)}`);
  const w = (i) => citations.filter((e) => e.cited === i).reduce((sum, e) => sum + e.weight, 0);
  const sceneId = new Map(ids.map((id, k) => [id, k]));
  const ROLE_ORDER = { author: 0, reviewer: 1, replicator: 2 };

  // Number the contributors c1, c2, ... in order of first appearance (authors first on each paper, larger shares first).
  const number = new Map();
  const rows = [];
  family.forEach((paper) => {
    [...(shares[paper] || [])]
      .filter((row) => row.share >= 0.005)
      .sort((a, b) => ROLE_ORDER[a.role] - ROLE_ORDER[b.role] || b.share - a.share)
      .forEach((row) => {
        if (!number.has(row.person)) number.set(row.person, number.size + 1);
        rows.push({ paper, person: row.person, contributor: number.get(row.person), label: `c${number.get(row.person)}`, role: row.role, share: row.share, capital: row.share * w(paper) });
      });
  });
  const famContributors = [...number.entries()].map(([person, n]) => ({ person, n, label: `c${n}` }));

  // A slightly larger example for the two-step graph: m1, X, Y, Z and one more paper. Only the author and peer reviewer
  // blocks matter for S_A S_P, so replicators are left out here. Numbering continues from c11 for the new people.
  const gIds = [h.paper, c1, c2, other, ...(extra.length ? [extra[0]] : [])];
  const gRows = [];
  gIds.forEach((paper) => {
    [...(shares[paper] || [])]
      .filter((row) => row.share >= 0.005 && row.role !== "replicator")
      .sort((a, b) => ROLE_ORDER[a.role] - ROLE_ORDER[b.role] || b.share - a.share)
      .forEach((row) => {
        if (!number.has(row.person)) number.set(row.person, number.size + 1);
        gRows.push({ paper, person: row.person, role: row.role, capital: row.share * w(paper) });
      });
  });
  const gContrib = [...new Set(gRows.map((r) => r.person))].sort((x, y) => number.get(x) - number.get(y)).map((person) => ({ person, n: number.get(person), label: `c${number.get(person)}` }));
  const gIndex = new Map(gContrib.map((c, k) => [c.person, k]));
  const block = (role) => gIds.map((paper) => {
    const row = new Array(gContrib.length).fill(0);
    gRows.filter((r) => r.paper === paper && r.role === role).forEach((r) => { row[gIndex.get(r.person)] += r.capital; });
    return row;
  });

  return {
    papers: ids.map((id) => ({ id, label: label(id), field: papers[id].primary, year: papers[id].year, count: incomingCount(id), w: w(id), family: family.includes(id) })),
    links: citations.filter((e) => sceneId.has(e.citing) && sceneId.has(e.cited)).map((e) => ({ source: e.citing, target: e.cited, weight: e.weight })),
    contributors: famContributors,
    people: rows,
    grown: { papers: gIds.map((id) => ({ id, label: label(id), w: w(id) })), contributors: gContrib, A: block("author"), P: block("reviewer") },
    hero: h.paper,
  };
}

/** Quiet ring: one author per paper, two other ring members review it. Nothing links the five except the reviewing. */
// What a review earns in a planted group: a few percent of the paper (the Concept trade tops out near 9%), never half of it.
const REVIEW_SHARES = [0.08, 0.05];

function quietRingShares(ring, shares) {
  const n = ring.members.length;
  ring.paperIdx.forEach((paper, k) => {
    shares[paper] = [
      { person: ring.members[k % n], share: 0.9, role: "author" },
      { person: ring.members[(k + 2) % n], share: REVIEW_SHARES[0], role: "reviewer" },
      { person: ring.members[(k + 3) % n], share: REVIEW_SHARES[1], role: "reviewer" },
    ];
  });
}

/** Honest lab: the same author pairs as the ring, but the reviewers are outsiders rotating through a wider pool. */
function labShares(lab, shares, pool, avoid) {
  const outside = pool.filter((person) => !lab.members.includes(person) && !avoid.includes(person)).slice(0, 8);
  const n = lab.members.length;
  lab.paperIdx.forEach((paper, k) => {
    shares[paper] = [
      { person: lab.members[k % n], share: 0.55, role: "author" },
      { person: lab.members[(k + 1) % n], share: 0.35, role: "author" },
      { person: outside[(2 * k) % outside.length], share: REVIEW_SHARES[0], role: "reviewer" },
      { person: outside[(2 * k + 1) % outside.length], share: REVIEW_SHARES[1], role: "reviewer" },
    ];
  });
}

function ringShares(ring, shares) {
  if (!ring) return;
  const n = ring.members.length;
  ring.paperIdx.forEach((paper, k) => {
    shares[paper] = [
      { person: ring.members[k % n], share: 0.55, role: "author" },
      { person: ring.members[(k + 1) % n], share: 0.35, role: "author" },
      { person: ring.members[(k + 2) % n], share: REVIEW_SHARES[0], role: "reviewer" },
      { person: ring.members[(k + 3) % n], share: REVIEW_SHARES[1], role: "reviewer" },
    ];
  });
}

/** Two-step capital graph block (paper 5.3): T[i][j] = sum over papers of author-capital(i) * reviewer-capital(j). */
function twoStepAuthorReviewer(author, reviewer, N, M) {
  const T = Array.from({ length: N }, () => new Array(N).fill(0));
  for (let p = 0; p < M; p++) {
    const as = [];
    const rs = [];
    for (let i = 0; i < N; i++) {
      if (author[i][p] > 0) as.push(i);
      if (reviewer[i][p] > 0) rs.push(i);
    }
    as.forEach((i) => rs.forEach((j) => { if (i !== j) T[i][j] += author[i][p] * reviewer[j][p]; }));
  }
  return T;
}

/**
 * What today's systems record about the same people (Compare view): who cites whom at author level, and who co-authors.
 * No reviewers, no capital. cite[i][j] counts papers of i that cite papers of j; coauth[i][j] counts shared papers.
 * `groups` orders each network by the same spectral clustering the two-step graph uses, on its own data, so a block in
 * that network looks like a block (a shared order would flatter the two-step graph).
 */
function compareNetworks(corpus) {
  const { N, M } = corpus;
  const authors = (p) => (corpus.shares[p] || []).filter((row) => row.role === "author").map((row) => row.person);
  const cite = Array.from({ length: N }, () => new Array(N).fill(0));
  const coauth = Array.from({ length: N }, () => new Array(N).fill(0));
  corpus.citations.forEach((edge) => {
    const to = authors(edge.cited);
    authors(edge.citing).forEach((i) => to.forEach((j) => { if (i !== j) cite[i][j] += 1; }));
  });
  for (let p = 0; p < M; p++) {
    const list = authors(p);
    list.forEach((i) => list.forEach((j) => { if (i !== j) coauth[i][j] += 1; }));
  }
  const grouped = (matrix) => {
    const co = spectralOrder(matrix);
    return { scholars: co.order.map((i) => ({ id: i, label: corpus.names?.[i] || `Scholar ${i + 1}` })), sizes: co.sizes };
  };
  return { cite, coauth, groups: { cite: grouped(cite), coauth: grouped(coauth) }, ring: corpus.ring ? corpus.ring.members : [], lab: corpus.lab ? corpus.lab.members : [] };
}

/** Jacobi eigenvalue iteration for a small symmetric matrix. Returns ascending eigenvalues and matching eigenvectors (columns of V). */
function jacobiEigen(matrix) {
  const n = matrix.length;
  const A = matrix.map((row) => row.slice());
  const V = Array.from({ length: n }, (_, i) => Array.from({ length: n }, (__, j) => (i === j ? 1 : 0)));
  for (let sweep = 0; sweep < 60; sweep++) {
    let off = 0;
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) off += A[i][j] * A[i][j];
    if (off < 1e-20) break;
    for (let p = 0; p < n - 1; p++) {
      for (let q = p + 1; q < n; q++) {
        if (Math.abs(A[p][q]) < 1e-14) continue;
        const theta = (A[q][q] - A[p][p]) / (2 * A[p][q]);
        const t = Math.sign(theta || 1) / (Math.abs(theta) + Math.sqrt(theta * theta + 1));
        const c = 1 / Math.sqrt(t * t + 1);
        const sn = t * c;
        for (let k = 0; k < n; k++) {
          const akp = A[k][p];
          const akq = A[k][q];
          A[k][p] = c * akp - sn * akq;
          A[k][q] = sn * akp + c * akq;
        }
        for (let k = 0; k < n; k++) {
          const apk = A[p][k];
          const aqk = A[q][k];
          A[p][k] = c * apk - sn * aqk;
          A[q][k] = sn * apk + c * aqk;
        }
        for (let k = 0; k < n; k++) {
          const vkp = V[k][p];
          const vkq = V[k][q];
          V[k][p] = c * vkp - sn * vkq;
          V[k][q] = sn * vkp + c * vkq;
        }
      }
    }
  }
  const order = A.map((_, i) => i).sort((a, b) => A[a][a] - A[b][b]);
  return { values: order.map((i) => A[i][i]), vectors: order.map((i) => V.map((row) => row[i])) };
}

/**
 * Spectral clustering (Ng-Jordan-Weiss) of the symmetrised two-step matrix S = T + T^T.
 * Normalised Laplacian L = I - D^-1/2 S D^-1/2 on the scholars who appear at all; k comes from the largest gap among the
 * smallest eigenvalues (the "eigengap"); the first k eigenvectors, row-normalised, are grouped by k-means from a
 * deterministic start. Inside a group scholars are ordered by the Fiedler-like second eigenvector.
 * Edges carry the capital created together, so a group that keeps trading large shares pulls tighter than one-off contacts.
 */
export function spectralOrder(T, { maxK = 7, minK = 2 } = {}) {
  const N = T.length;
  const S = T.map((row, i) => row.map((v, j) => (v + T[j][i] > 1e-9 ? v + T[j][i] : 0)));
  const active = [...Array(N).keys()].filter((i) => S[i].some((v) => v > 0));
  const n = active.length;
  if (n < 3) return { order: active, sizes: [n], eigenvalues: [], k: 1, labels: new Map(active.map((i) => [i, 0])) };
  const deg = active.map((i) => active.reduce((a, j) => a + S[i][j], 0));
  const L = active.map((i, a) => active.map((j, b) => (a === b ? 1 : 0) - S[i][j] / Math.sqrt(deg[a] * deg[b])));
  const { values, vectors } = jacobiEigen(L);
  const eigenvalues = values.slice(0, Math.min(10, n)).map((v) => Math.max(0, v));
  let k = minK;
  let bestGap = -1;
  for (let i = minK; i <= Math.min(maxK, n - 1); i++) {
    const gap = values[i] - values[i - 1];
    if (gap > bestGap + 1e-9) { bestGap = gap; k = i; }
  }
  const rows = active.map((_, a) => {
    const row = vectors.slice(0, k).map((vec) => vec[a]);
    const norm = Math.hypot(...row) || 1;
    return row.map((v) => v / norm);
  });
  // deterministic k-means: first centre = the busiest scholar, then farthest-point
  const dist2 = (u, v) => u.reduce((s, x, i) => s + (x - v[i]) ** 2, 0);
  const centres = [rows[deg.indexOf(Math.max(...deg))]];
  while (centres.length < k) {
    let far = 0;
    let farD = -1;
    rows.forEach((r, a) => {
      const d = Math.min(...centres.map((c) => dist2(r, c)));
      if (d > farD + 1e-12) { farD = d; far = a; }
    });
    centres.push(rows[far]);
  }
  let assign = new Array(n).fill(0);
  for (let it = 0; it < 40; it++) {
    const next = rows.map((r) => { let b = 0; let bd = Infinity; centres.forEach((c, ci) => { const d = dist2(r, c); if (d < bd - 1e-12) { bd = d; b = ci; } }); return b; });
    const same = next.every((v, i) => v === assign[i]);
    assign = next;
    centres.forEach((_, ci) => {
      const members = rows.filter((__, a) => assign[a] === ci);
      if (members.length) centres[ci] = members[0].map((__, d) => members.reduce((s, m) => s + m[d], 0) / members.length);
    });
    if (same && it > 0) break;
  }
  const fiedler = vectors[1] || [];
  const groups = [...Array(k).keys()].map((ci) => active.map((id, a) => ({ id, a })).filter((x) => assign[x.a] === ci));
  const weightOf = (g) => g.reduce((sum, x) => sum + g.reduce((s2, y) => s2 + T[x.id][y.id], 0), 0) / Math.max(1, g.length);
  const ordered = groups.filter((g) => g.length).map((g) => ({ g: g.slice().sort((p, q) => (fiedler[p.a] || 0) - (fiedler[q.a] || 0)), w: weightOf(g) }))
    .sort((p, q) => q.w - p.w || q.g.length - p.g.length);
  const labels = new Map();
  ordered.forEach((o, gi) => o.g.forEach((x) => labels.set(x.id, gi)));
  return { order: ordered.flatMap((o) => o.g.map((x) => x.id)), sizes: ordered.map((o) => o.g.length), eigenvalues, k, labels };
}

/**
 * Demo hook: make paper 0 "m1", held by the builder's authors with the builder's shares, and cited by exactly
 * two papers, one with a single reference (weight 1) and one with two references (weight .5), so w = 1.5.
 * `hero` is { shares: [..] } (one entry per author, summing to 1). Returns null when no override is asked for.
 */
function applyHero(papers, citations, citeCount, pools, topics, hero, fields) {
  const shares = hero && Array.isArray(hero.shares) ? hero.shares.filter((s) => Number.isFinite(s) && s > 0) : [];
  if (!shares.length || !papers.length) return null;
  const heroIdx = papers.findIndex((p) => p.primary === topics[0]);
  if (heroIdx < 0) return null;
  const heroPaper = papers[heroIdx];
  const open = (i) => !fields.find((f) => f.name === papers[i].primary)?.closed;
  const pool = pools[Math.max(0, topics.indexOf(heroPaper.primary))] || [];
  const people = pool.slice(0, Math.min(shares.length, pool.length));
  if (people.length !== shares.length) return null;
  const total = shares.reduce((a, b) => a + b, 0);
  // Optional reviewer who holds part of the paper (the Concept's Reviewer 1): the authors give up `r` between them.
  const r = hero.reviewerShare > 0 && hero.reviewerShare < 0.9 && pool.length > people.length ? hero.reviewerShare : 0;
  const reviewer = r > 0 ? pool[people.length] : null;

  heroPaper.retracted = false;
  heroPaper.label = "m1";
  heroPaper.short = "m1";

  const drop = (predicate) => {
    for (let i = citations.length - 1; i >= 0; i--) {
      if (predicate(citations[i])) {
        citeCount[citations[i].cited] -= 1;
        citations.splice(i, 1);
      }
    }
  };
  const add = (citing, cited) => {
    citations.push({ citing, cited, year: papers[citing].year, weight: 1 });
    citeCount[cited] += 1;
  };

  drop((edge) => edge.cited === heroIdx);
  const later = papers.map((p, i) => i).filter((i) => papers[i].year > heroPaper.year && open(i));
  if (later.length < 2) return null;
  const [c1, c2] = later;
  drop((edge) => edge.citing === c1);
  add(c1, heroIdx);
  drop((edge) => edge.citing === c2);
  const other = papers.map((p, i) => i).find((i) => i !== heroIdx && open(i) && papers[i].year < papers[c2].year);
  if (other == null) return null;
  add(c2, other);
  add(c2, heroIdx);

  return {
    paper: heroIdx,
    people,
    reviewer,
    citedBy: [c1, c2],
    rows: [
      ...people.map((person, k) => ({ person, share: (shares[k] / total) * (1 - r), role: "author" })),
      ...(reviewer != null ? [{ person: reviewer, share: r, role: "reviewer" }] : []),
    ],
  };
}

function shareRow(rng, people, sharesDist, paretoAlpha) {
  const nOn = people.length;
  let raw;
  if (sharesDist === "uniform") {
    raw = people.map(() => 1 / nOn);
  } else if (sharesDist === "dirichlet") {
    raw = people.map(() => -Math.log(Math.max(rng(), 1e-12)));
    const total = raw.reduce((sum, value) => sum + value, 0);
    raw = raw.map((value) => value / total);
  } else {
    raw = people.map(() => (Math.pow(Math.max(rng(), 1e-12), -1 / paretoAlpha) - 1) + 1e-12);
    const total = raw.reduce((sum, value) => sum + value, 0);
    raw = raw.map((value) => value / total);
  }
  const order = raw.map((value, index) => index).sort((a, b) => raw[b] - raw[a]);
  const roles = new Array(nOn).fill("author");
  if (nOn >= 2) roles[order[nOn - 1]] = "reviewer";
  if (nOn >= 3) roles[order[nOn - 2]] = "reviewer";
  if (nOn >= 4) roles[order[nOn - 3]] = "replicator";
  if (nOn >= 5) roles[order[nOn - 4]] = "replicator";
  return people.map((person, index) => ({ person, share: raw[index], role: roles[index] }));
}

function poisson(rng, lambda) {
  if (lambda <= 0) return 0;
  const limit = Math.exp(-lambda);
  let count = 0;
  let product = 1;
  do {
    count += 1;
    product *= rng();
  } while (product > limit && count < 40);
  return count - 1;
}

function weightedSample(rng, weights, k) {
  const ranked = [];
  weights.forEach((weight, index) => {
    if (weight > 0) ranked.push({ index, key: rng() ** (1 / weight) });
  });
  ranked.sort((a, b) => b.key - a.key);
  return ranked.slice(0, k).map((row) => row.index);
}

/** Citations stay inside the corpus. Outgoing rates follow reference-list length.
 *  Incoming rates, homophily, inequality, and timing follow each field's OpenAlex profile.
 */
function closedCitations(papers, fields, rng, density = 1) {
  const list = Object.values(fields || {});
  const averageOf = (key) => {
    const values = list.map((field) => field[key] || 0).filter((value) => value > 0);
    return values.reduce((sum, value) => sum + value, 0) / Math.max(values.length, 1) || 1;
  };
  const citeAverage = averageOf("meanCitations");
  const referenceAverage = averageOf("meanReferences");
  const target = 5 * (Number.isFinite(density) ? density : 1);
  const citeCount = new Array(papers.length).fill(0);
  const citations = [];
  const order = papers
    .map((_, index) => index)
    .sort((a, b) => papers[a].date.localeCompare(papers[b].date) || a - b);

  order.forEach((citing) => {
    const profile = fields?.[papers[citing].primary];
    const earlier = order.filter((index) => papers[index].year < papers[citing].year);
    if (!profile || !earlier.length) return;
    const rate = target * (profile.meanReferences || referenceAverage) / referenceAverage;
    const k = Math.min(poisson(rng, rate), earlier.length, 10);
    const homophily = profile.closed ? 1 : Math.min(0.92, Math.max(0.2, profile.homophily || 0.5));
    // A closed field is cited only from inside itself.
    const allowed = (cited) => papers[cited].primary === papers[citing].primary || !fields?.[papers[cited].primary]?.closed;
    const chosen = new Set();
    let guard = 0;
    while (chosen.size < k && guard < k * 12) {
      guard += 1;
      const stay = rng() < homophily;
      let pool = earlier
        .map((index, local) => ({ index, local }))
        .filter((row) => !chosen.has(row.local) && allowed(row.index) && ((papers[row.index].primary === papers[citing].primary) === stay));
      if (!pool.length) {
        if (stay) continue;
        pool = earlier
          .map((index, local) => ({ index, local }))
          .filter((row) => !chosen.has(row.local) && allowed(row.index));
      }
      const weights = pool.map((row) => {
        const field = fields?.[papers[row.index].primary] || {};
        const alpha = Math.min(1.7, 0.6 + 1.2 * (field.gini || 0.5));
        const attract = ((field.meanCitations || citeAverage) / citeAverage) ** 2;
        const gap = papers[citing].year - papers[row.index].year;
        const lag = field.lag || [];
        const lagWeight = lag[Math.min(gap, Math.max(lag.length - 1, 0))] || 1;
        return (citeCount[row.index] + 1) ** alpha * attract * lagWeight;
      });
      const picked = weightedSample(rng, weights, 1)[0];
      if (picked == null) break;
      chosen.add(pool[picked].local);
      citeCount[pool[picked].index] += 1;
      citations.push({ citing, cited: pool[picked].index, year: papers[citing].year, weight: 1 });
    }
  });
  return { citations, citeCount };
}

/** Each citing paper contributes 1, split equally across the papers it cites. */
function weightCitations(citations) {
  const outgoing = new Map();
  citations.forEach((edge) => {
    outgoing.set(edge.citing, (outgoing.get(edge.citing) || 0) + 1);
  });
  citations.forEach((edge) => {
    edge.weight = 1 / outgoing.get(edge.citing);
  });
}

function receivedCapital(citations, paperCount) {
  const received = new Array(paperCount).fill(0);
  citations.forEach((edge) => { received[edge.cited] += edge.weight; });
  return received;
}

function citationMassFromEdges(citations, paperCount) {
  const byPaper = Array.from({ length: paperCount }, () => new Map());
  citations.forEach(({ cited, year, weight }) => {
    byPaper[cited].set(year, (byPaper[cited].get(year) || 0) + weight);
  });
  return byPaper.map((map) => {
    const rows = [...map.entries()].sort((a, b) => a[0] - b[0]);
    const total = rows.reduce((sum, [, weight]) => sum + weight, 0);
    let cum = 0;
    return rows.map(([year, weight]) => {
      cum += weight;
      return { year, cum, total };
    });
  });
}

function personTotalOn(corpus, person, paperSet, role) {
  let total = 0;
  paperSet.forEach((paperIndex) => {
    if (role) total += corpus[role][person][paperIndex];
    else {
      total += corpus.author[person][paperIndex]
        + corpus.reviewer[person][paperIndex]
        + corpus.replicator[person][paperIndex];
    }
  });
  return total;
}

function fractionAt(mass, year, paperYear) {
  if (!mass.length) return year >= paperYear ? 1 : 0;
  let cum = 0;
  for (let i = 0; i < mass.length; i++) {
    if (mass[i].year > year) break;
    cum = mass[i].cum;
  }
  return mass[0].total > 0 ? cum / mass[0].total : 0;
}

function populationStd(values) {
  if (!values.length) return 0;
  const mean = values.reduce((a, b) => a + b, 0) / values.length;
  return Math.sqrt(values.reduce((a, v) => a + (v - mean) ** 2, 0) / values.length);
}

function capitalPaths(corpus, subset, paperSet) {
  const paperCap = paperSet.map((i) => {
    let s = 0;
    subset.forEach((p) => {
      s += corpus.author[p][i] + corpus.reviewer[p][i] + corpus.replicator[p][i];
    });
    return s;
  });
  let minY = Infinity;
  let maxY = -Infinity;
  paperSet.forEach((i, k) => {
    if (paperCap[k] <= 1e-15) return;
    const mass = corpus.citationMass[i];
    if (!mass.length) {
      minY = Math.min(minY, corpus.papers[i].year);
      maxY = Math.max(maxY, corpus.papers[i].year);
      return;
    }
    minY = Math.min(minY, mass[0].year);
    maxY = Math.max(maxY, mass[mass.length - 1].year);
  });
  if (!Number.isFinite(minY)) return { years: [], series: [], paperSeries: paperCap.map(() => []) };
  const years = [];
  for (let y = minY; y <= maxY; y++) years.push(y);
  const paperSeries = paperSet.map((i, k) => years.map((y) => paperCap[k] * fractionAt(corpus.citationMass[i], y, corpus.papers[i].year)));
  const series = years.map((_, t) => paperSeries.reduce((sum, row) => sum + row[t], 0));
  return { years, series, paperSeries };
}

function rolePath(corpus, people, paperSet, years, roleKey) {
  const base = paperSet.map((paperIndex) => {
    let total = 0;
    people.forEach((person) => { total += corpus[roleKey][person][paperIndex]; });
    return total;
  });
  return years.map((year) => paperSet.reduce((sum, paperIndex, index) => (
    sum + base[index] * fractionAt(corpus.citationMass[paperIndex], year, corpus.papers[paperIndex].year)
  ), 0));
}

function spanReturn(series) {
  if (!series || series.length < 2) return 0;
  return (series[series.length - 1] - series[0]) / (series.length - 1);
}

function covariance(left, right) {
  const count = Math.min(left.length, right.length);
  if (count < 2) return 0;
  let meanLeft = 0;
  let meanRight = 0;
  for (let i = 0; i < count; i++) {
    meanLeft += left[i];
    meanRight += right[i];
  }
  meanLeft /= count;
  meanRight /= count;
  let total = 0;
  for (let i = 0; i < count; i++) total += (left[i] - meanLeft) * (right[i] - meanRight);
  return total / count;
}

function proportionalReturns(series) {
  const returns = [];
  for (let t = 1; t < series.length; t++) {
    const prev = series[t - 1];
    returns.push(prev > 1e-12 ? (series[t] - prev) / prev : 0);
  }
  return returns;
}

function fiedlerValue(neighbors, degrees, normalised) {
  const n = degrees.length;
  if (n < 2) return 0;
  const shift = normalised ? 2 : Math.max(1, ...degrees) * 2;
  const kernel = degrees.map((d) => (normalised ? Math.sqrt(Math.max(d, 0)) : 1));
  const v = degrees.map((_, i) => ((i * 17) % 11) - 5);
  const Lv = new Array(n);
  const Mv = new Array(n);
  function applyL(src, out) {
    if (!normalised) {
      for (let i = 0; i < n; i++) {
        let acc = degrees[i] * src[i];
        const nbrs = neighbors[i];
        for (let k = 0; k < nbrs.length; k++) acc -= nbrs[k].w * src[nbrs[k].j];
        out[i] = acc;
      }
      return;
    }
    for (let i = 0; i < n; i++) {
      if (degrees[i] <= 0) {
        out[i] = 0;
        continue;
      }
      let acc = src[i];
      const invDi = 1 / Math.sqrt(degrees[i]);
      const nbrs = neighbors[i];
      for (let k = 0; k < nbrs.length; k++) {
        const j = nbrs[k].j;
        if (degrees[j] <= 0) continue;
        acc -= nbrs[k].w * src[j] * invDi / Math.sqrt(degrees[j]);
      }
      out[i] = acc;
    }
  }
  function project(vec) {
    let dot = 0;
    let kk = 0;
    for (let i = 0; i < n; i++) {
      dot += vec[i] * kernel[i];
      kk += kernel[i] * kernel[i];
    }
    if (kk <= 0) return;
    const scale = dot / kk;
    for (let i = 0; i < n; i++) vec[i] -= scale * kernel[i];
  }
  project(v);
  let lambda = 0;
  for (let iter = 0; iter < 80; iter++) {
    applyL(v, Lv);
    let norm2 = 0;
    for (let i = 0; i < n; i++) {
      Mv[i] = shift * v[i] - Lv[i];
      norm2 += Mv[i] * Mv[i];
    }
    project(Mv);
    norm2 = 0;
    for (let i = 0; i < n; i++) norm2 += Mv[i] * Mv[i];
    const norm = Math.sqrt(norm2) || 1;
    for (let i = 0; i < n; i++) v[i] = Mv[i] / norm;
    applyL(v, Lv);
    let num = 0;
    let den = 0;
    for (let i = 0; i < n; i++) {
      num += v[i] * Lv[i];
      den += v[i] * v[i];
    }
    lambda = den > 0 ? num / den : 0;
  }
  return Math.max(0, lambda);
}

function computeMetrics(corpus, view) {
  const { M, N, papers, topics } = corpus;
  let paperSet = papers.map((_, i) => i);
  if (view.topic && view.topic !== "all") {
    paperSet = papers.map((p, i) => (p.primary === view.topic ? i : -1)).filter((i) => i >= 0);
    if (!paperSet.length) paperSet = papers.map((_, i) => i);
  }
  const fieldActive = Boolean(view.topic && view.topic !== "all");
  const scholarsInField = new Set();
  paperSet.forEach((i) => {
    corpus.shares[i].forEach((share) => scholarsInField.add(share.person));
  });

  const totals = [...Array(N).keys()].map((p) => personTotalOn(corpus, p, paperSet));
  const ranked = totals.map((cap, index) => ({ index, cap })).sort((a, b) => b.cap - a.cap);
  const rankedInView = fieldActive ? ranked.filter((row) => scholarsInField.has(row.index)) : ranked;
  const pool = rankedInView.length ? rankedInView : ranked;
  let subset;
  if (view.subsetMode === "single") {
    const requested = view.contributorIndex == null ? null : Number(view.contributorIndex);
    const allowed = requested != null && pool.some((row) => row.index === requested);
    subset = [allowed ? requested : pool[0].index];
  } else if (view.subsetMode === "top_n") {
    subset = pool.slice(0, clip(view.topN || 10, 1, pool.length)).map((row) => row.index);
  } else {
    subset = pool.map((row) => row.index);
  }
  const subsetSet = new Set(subset);
  const touched = paperSet.filter((i) => corpus.shares[i].some((share) => subsetSet.has(share.person)));
  const viewPapers = touched.length ? touched : paperSet;
  const viewMark = new Set(viewPapers);
  const citeInView = new Array(M).fill(0);
  if (corpus.useGlobalCitations) {
    papers.forEach((paper, index) => {
      citeInView[index] = paper.citedByCount || 0;
    });
  } else {
    corpus.citations.forEach((edge) => {
      if (viewMark.has(edge.citing) && viewMark.has(edge.cited)) citeInView[edge.cited] += 1;
    });
  }
  const wrotePaper = (share) => corpus.everyoneAuthored || share.role === "author";
  const activeTopics = topics.filter((topic) => viewPapers.some((i) => papers[i].primary === topic));

  const selectedTotals = subset.map((p) => totals[p]);
  const academic = selectedTotals.reduce((a, b) => a + b, 0);
  const scholar = concentration(selectedTotals);

  const paperCap = viewPapers.map((i) => {
    let s = 0;
    subset.forEach((p) => {
      s += corpus.author[p][i] + corpus.reviewer[p][i] + corpus.replicator[p][i];
    });
    return s;
  });
  const paperConc = concentration(paperCap.filter((v) => v > 0));

  let authorCap = 0;
  let reviewerCap = 0;
  let replicatorCap = 0;
  let retA = 0;
  let retR = 0;
  let retP = 0;
  subset.forEach((p) => {
    viewPapers.forEach((i) => {
      authorCap += corpus.author[p][i];
      reviewerCap += corpus.reviewer[p][i];
      replicatorCap += corpus.replicator[p][i];
      retA += corpus.retAuthor[p][i];
      retR += corpus.retReviewer[p][i];
      retP += corpus.retReplicator[p][i];
    });
  });

  const rowHhi = [];
  corpus.shares.forEach((row, i) => {
    if (!viewMark.has(i)) return;
    rowHhi.push(row.reduce((a, s) => a + s.share * s.share, 0));
  });
  const shareIneq = rowHhi.length ? rowHhi.reduce((a, b) => a + b, 0) / rowHhi.length : 0;
  const allRowHhi = corpus.shares.map((row) => row.reduce((a, s) => a + s.share * s.share, 0));
  const fieldIneq = allRowHhi.reduce((a, b) => a + b, 0) / Math.max(allRowHhi.length, 1);

  const mixRole = [authorCap, reviewerCap, replicatorCap];
  const mixTag = topics.map((topic) => {
    let s = 0;
    papers.forEach((p, i) => {
      if (p.primary !== topic || !viewMark.has(i)) return;
      subset.forEach((person) => {
        s += corpus.author[person][i] + corpus.reviewer[person][i] + corpus.replicator[person][i];
      });
    });
    return s;
  });

  const weightPairs = viewPapers.map((i, k) => ({ i, v: paperCap[k] }))
    .filter((row) => row.v > 0)
    .sort((a, b) => b.v - a.v)
    .slice(0, 24);

  const paths = capitalPaths(corpus, subset, viewPapers);
  const capitalSeries = paths.series;
  const returns = proportionalReturns(capitalSeries);
  const meanRet = returns.length ? returns.reduce((a, b) => a + b, 0) / returns.length : 0;
  const vol = populationStd(returns);
  const first = capitalSeries.find((v) => v > 1e-12) || 0;
  const last = capitalSeries.length ? capitalSeries[capitalSeries.length - 1] : 0;
  const propReturn = first > 1e-12 ? (last - first) / first : 0;
  const yearsSpan = Math.max(paths.years.length - 1, 1);
  const absoluteChanges = [];
  for (let t = 1; t < capitalSeries.length; t++) absoluteChanges.push(capitalSeries[t] - capitalSeries[t - 1]);
  const meanAbsolute = absoluteChanges.length
    ? absoluteChanges.reduce((a, b) => a + b, 0) / absoluteChanges.length
    : 0;
  const skew = vol > 1e-12 && returns.length
    ? returns.reduce((a, r) => a + ((r - meanRet) / vol) ** 3, 0) / returns.length
    : 0;
  let diversification = 1;
  if (vol > 1e-12 && last > 1e-12) {
    let weightedVol = 0;
    paths.paperSeries.forEach((row) => {
      const finalCap = row.length ? row[row.length - 1] : 0;
      if (finalCap <= 1e-12) return;
      weightedVol += (finalCap / last) * populationStd(proportionalReturns(row));
    });
    diversification = weightedVol / vol;
  }

  function sumRole(roleKey, paperIndexes, people) {
    let total = 0;
    paperIndexes.forEach((paperIndex) => {
      people.forEach((person) => { total += corpus[roleKey][person][paperIndex]; });
    });
    return total;
  }
  const everyone = [...Array(N).keys()];
  const fmpReviewer = [];
  const fmpReplicator = [];
  // The same price in shares: the average fraction of a paper's credit held by its reviewers (replicators), per paper of the field.
  const fmpShareReviewer = [];
  const fmpShareReplicator = [];
  const premiumReviewer = [];
  const premiumReplicator = [];
  activeTopics.forEach((topic) => {
    const inField = viewPapers.filter((paperIndex) => papers[paperIndex].primary === topic);
    const count = Math.max(inField.length, 1);
    const reviewerPrice = sumRole("reviewer", inField, everyone) / count;
    const replicatorPrice = sumRole("replicator", inField, everyone) / count;
    fmpReviewer.push(reviewerPrice);
    fmpReplicator.push(replicatorPrice);
    const shareOf = (role) => inField.reduce((t, i) => t + corpus.shares[i].reduce((a, r) => a + (r.role === role ? r.share : 0), 0), 0) / count;
    fmpShareReviewer.push(shareOf("reviewer"));
    fmpShareReplicator.push(shareOf("replicator"));
    const authored = inField.filter((paperIndex) => (
      corpus.shares[paperIndex].some((share) => wrotePaper(share) && subsetSet.has(share.person))
    ));
    premiumReviewer.push(sumRole("reviewer", authored, everyone) - reviewerPrice);
    premiumReplicator.push(sumRole("replicator", authored, everyone) - replicatorPrice);
  });
  const average = (values) => (values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : 0);

  const fieldSeries = new Map(activeTopics.map((topic) => {
    const series = paths.years.map((_, time) => viewPapers.reduce((sum, paperIndex, index) => (
      papers[paperIndex].primary === topic ? sum + (paths.paperSeries[index][time] || 0) : sum
    ), 0));
    return [topic, series];
  }));
  const paperMu = viewPapers.map((_, index) => spanReturn(paths.paperSeries[index]));
  const fieldMu = viewPapers.map((paperIndex) => spanReturn(fieldSeries.get(papers[paperIndex].primary)));
  let performanceNumerator = 0;
  let performanceWeight = 0;
  paperMu.forEach((mu, index) => {
    const weight = paperCap[index];
    if (weight <= 0) return;
    performanceWeight += weight;
    const domain = fieldMu[index];
    if (Math.abs(domain) > 1e-10) performanceNumerator += weight * (mu / domain);
    else if (Math.abs(mu) < 1e-10) performanceNumerator += weight;
  });
  const relativePerformance = performanceWeight > 0 ? performanceNumerator / performanceWeight : 0;
  const domainVariance = covariance(fieldMu, fieldMu);
  const sensitivity = Math.abs(domainVariance) > 1e-12 ? covariance(paperMu, fieldMu) / domainVariance : 0;
  const alphas = paperMu.map((mu, index) => mu - sensitivity * fieldMu[index]);
  const excessReturn = average(alphas);
  const riskAdjustedRelative = alphas.reduce((sum, alpha, index) => (
    Math.abs(fieldMu[index]) > 1e-10 ? sum + alpha / fieldMu[index] : sum
  ), 0);
  let qualitySum = 0;
  let qualityCount = 0;
  const qualityPer = [];
  viewPapers.forEach((paperIndex, index) => {
    const start = paths.years.indexOf(papers[paperIndex].year);
    const end = paths.years.indexOf(papers[paperIndex].year + 1);
    if (start < 0 || end < 0) return;
    const paperDelta = (paths.paperSeries[index][end] || 0) - (paths.paperSeries[index][start] || 0);
    const field = fieldSeries.get(papers[paperIndex].primary) || [];
    const fieldDelta = (field[end] || 0) - (field[start] || 0);
    if (Math.abs(fieldDelta) < 1e-12) return;
    qualitySum += paperDelta / fieldDelta;
    qualityCount += 1;
    qualityPer.push({ value: paperDelta / fieldDelta, field: papers[paperIndex].primary });
  });
  const qualityImpact = qualityCount ? qualitySum / qualityCount : 0;

  const reviewerHistory = rolePath(corpus, everyone, viewPapers, paths.years, "reviewer");
  const replicatorHistory = rolePath(corpus, everyone, viewPapers, paths.years, "replicator");
  const historySpan = Math.max(paths.years.length - 1, 1);
  const growthRate = first > 1e-12 && capitalSeries.length > 1
    ? (last / first) ** (1 / historySpan) - 1
    : 0;
  const shrinkage = (history) => (
    history.length > 1 ? (history[0] - history[history.length - 1]) / (history.length - 1) : 0
  );
  const priceVolatility = (history) => populationStd(history) * Math.sqrt(Math.max(history.length, 1));
  let leadingFieldShare = 0;
  activeTopics.forEach((topic) => {
    const share = academic > 0 ? mixTag[topics.indexOf(topic)] / academic : 0;
    if (share > leadingFieldShare) leadingFieldShare = share;
  });

  const topicCites = viewPapers.map((i) => citeInView[i]);
  const citeHist = histogram(topicCites, Math.min(10, Math.max(4, Math.floor(topicCites.length / 5) || 4)));
  citeHist.labels = citeHist.labels.map((lab) => lab.replace(/\.0/g, ""));

  const hVals = [];
  const i10Vals = [];
  const gVals = [];
  subset.forEach((p) => {
    const cites = [];
    corpus.shares.forEach((row, i) => {
      if (!viewMark.has(i)) return;
      if (row.some((s) => s.person === p && wrotePaper(s))) cites.push(citeInView[i]);
    });
    hVals.push(hIndex(cites));
    i10Vals.push(cites.filter((c) => c >= 10).length);
    gVals.push(gIndex(cites));
  });

  const parent = new Map();
  function ensure(x) {
    if (!parent.has(x)) parent.set(x, x);
  }
  function find(x) {
    let root = x;
    while (parent.get(root) !== root) root = parent.get(root);
    let cursor = x;
    while (parent.get(cursor) !== root) {
      const next = parent.get(cursor);
      parent.set(cursor, root);
      cursor = next;
    }
    return root;
  }
  function union(a, b) {
    const pa = find(a);
    const pb = find(b);
    if (pa !== pb) parent.set(pa, pb);
  }
  const pairEven = new Map();
  corpus.shares.forEach((row, i) => {
    if (!viewMark.has(i)) return;
    const people = row.filter((s) => subsetSet.has(s.person));
    people.forEach((s) => ensure(s.person));
    for (let a = 0; a < people.length; a++) {
      for (let b = a + 1; b < people.length; b++) {
        const p = people[a].person;
        const q = people[b].person;
        const lo = Math.min(p, q);
        const hi = Math.max(p, q);
        const key = `${lo}|${hi}`;
        const shareSum = people[a].share + people[b].share;
        const even = shareSum > 1e-15 ? (2 * Math.min(people[a].share, people[b].share)) / shareSum : 0;
        const rec = pairEven.get(key) || { w: 0, n: 0, p: lo, q: hi };
        rec.w += even;
        rec.n += 1;
        pairEven.set(key, rec);
        union(p, q);
      }
    }
  });
  let edges = 0;
  let weight = 0;
  pairEven.forEach((rec) => {
    edges += 1;
    weight += rec.n > 0 ? rec.w / rec.n : 0;
  });
  const involved = [...parent.keys()];
  const componentCount = new Set(involved.map(find)).size;
  const forest = Math.max(involved.length - componentCount, 0);
  const str = forest > 0 ? edges / forest : 0;
  const wstr = forest > 0 ? weight / forest : 0;
  let fiedler = 0;
  if (componentCount === 1 && involved.length >= 2) {
    const indexOf = new Map(involved.map((id, idx) => [id, idx]));
    const neighbors = involved.map(() => []);
    pairEven.forEach((rec) => {
      const i = indexOf.get(rec.p);
      const j = indexOf.get(rec.q);
      neighbors[i].push({ j, w: 1 });
      neighbors[j].push({ j: i, w: 1 });
    });
    const degrees = neighbors.map((nbrs) => nbrs.length);
    fiedler = fiedlerValue(neighbors, degrees, Boolean(view.normalised));
  }

  const sharePeople = [...subset].sort((a, b) => totals[b] - totals[a] || a - b);
  const shareGrand = sharePeople.reduce((sum, person) => sum + totals[person], 0);

  const authorsOn = (paperIndex) => corpus.shares[paperIndex]
    .filter((share) => wrotePaper(share) && subsetSet.has(share.person))
    .map((share) => share.person);
  const authorSet = new Set();
  viewPapers.forEach((paperIndex) => authorsOn(paperIndex).forEach((person) => authorSet.add(person)));
  const citeWeight = new Map();
  const incomingAuthors = new Map();
  corpus.citations.forEach((edge) => {
    if (!viewMark.has(edge.citing) || !viewMark.has(edge.cited)) return;
    const sources = authorsOn(edge.citing);
    const targets = authorsOn(edge.cited);
    sources.forEach((source) => {
      targets.forEach((target) => {
        if (source === target) return;
        const key = `${source}|${target}`;
        citeWeight.set(key, (citeWeight.get(key) || 0) + 1);
        incomingAuthors.set(target, (incomingAuthors.get(target) || 0) + 1);
      });
    });
  });
  const homeField = (person) => {
    const score = new Map();
    viewPapers.forEach((paperIndex) => {
      const cap = corpus.author[person][paperIndex]
        + corpus.reviewer[person][paperIndex]
        + corpus.replicator[person][paperIndex];
      if (cap <= 0) return;
      const topic = papers[paperIndex].primary;
      score.set(topic, (score.get(topic) || 0) + cap);
    });
    let best = activeTopics[0] || topics[0] || "";
    let bestValue = -1;
    score.forEach((value, topic) => {
      if (value > bestValue) {
        bestValue = value;
        best = topic;
      }
    });
    return best;
  };
  const scholarProfile = (person) => {
    const papersOut = [];
    viewPapers.forEach((paperIndex) => {
      const authored = corpus.shares[paperIndex].some((row) => row.person === person && wrotePaper(row));
      if (!authored) return;
      papersOut.push({
        id: paperIndex,
        label: papers[paperIndex].label || `Paper ${paperIndex + 1}`,
        short: papers[paperIndex].short || papers[paperIndex].label || `Paper ${paperIndex + 1}`,
        year: papers[paperIndex].year,
        ac: corpus.author[person][paperIndex],
        citations: citeInView[paperIndex],
      });
    });
    papersOut.sort((a, b) => b.citations - a.citations || b.ac - a.ac || a.id - b.id);
    return {
      papers: papersOut,
      metrics: {
        academicCapital: papersOut.reduce((sum, paper) => sum + paper.ac, 0),
        citations: incomingAuthors.get(person) || 0,
        papers: papersOut.length,
        hIndex: hIndex(papersOut.map((paper) => paper.citations)),
      },
    };
  };
  const authorNetwork = {
    nodes: [...authorSet].map((person) => {
      const received = incomingAuthors.get(person) || 0;
      const profile = scholarProfile(person);
      return {
        id: person,
        label: corpus.names?.[person] || `Scholar ${person + 1}`,
        topic: homeField(person),
        citations: received,
        detail: `${received} citation${received === 1 ? "" : "s"} received`,
        papers: profile.papers,
        metrics: profile.metrics,
        retracted: false,
        selected: true,
      };
    }),
    links: [...citeWeight.entries()].map(([key, weight]) => {
      const [source, target] = key.split("|").map(Number);
      return { source, target, weight };
    }),
  };

  const matrixBlocks = [
    { key: "author", label: "Authors", short: "Authors" },
    { key: "reviewer", label: "Peer reviewers", short: "Reviewers" },
    { key: "replicator", label: "Replicators", short: "Replicators" },
  ];
  const matrixScholars = [...subset]
    .sort((a, b) => a - b)
    .map((person) => ({ id: person, label: corpus.names?.[person] || `Scholar ${person + 1}`, n: person + 1 }));
  const matrixPapers = [...viewPapers]
    .sort((a, b) => a - b)
    .map((paperIndex) => ({
      id: paperIndex,
      label: papers[paperIndex].label || `Paper ${paperIndex + 1}`,
      n: paperIndex + 1,
      topic: papers[paperIndex].primary,
    }));
  const capitalMatrix = {
    scholars: matrixScholars,
    papers: matrixPapers,
    blocks: matrixBlocks,
    values: matrixPapers.map((paper) => matrixBlocks.flatMap((block) => matrixScholars.map((scholar) => (
      corpus[block.key][scholar.id][paper.id]
    )))),
  };
  const sharesMatrix = {
    papers: matrixPapers,
    scholars: matrixScholars,
    w: matrixPapers.map((paper) => {
      const mass = corpus.citationMass[paper.id];
      return mass && mass.length ? mass[mass.length - 1].total : 0;
    }),
    values: matrixPapers.map((paper) => matrixScholars.map((scholar) => (
      corpus.shares[paper.id].filter((row) => row.person === scholar.id).reduce((sum, row) => sum + row.share, 0)
    ))),
  };
  const referenceWeight = new Map();
  corpus.citations.forEach((edge) => {
    if (!viewMark.has(edge.citing) || !viewMark.has(edge.cited)) return;
    referenceWeight.set(`${edge.citing}|${edge.cited}`, edge.weight);
  });
  const referencesMatrix = {
    papers: matrixPapers,
    values: matrixPapers.map((citing) => matrixPapers.map((cited) => (
      referenceWeight.get(`${citing.id}|${cited.id}`) || 0
    ))),
  };

  return {
    corpus: {
      num_manuscripts: viewPapers.length,
      num_contributors: subset.length,
      num_citations: viewPapers.reduce((sum, index) => sum + citeInView[index], 0),
      num_retractions: viewPapers.filter((i) => papers[i].retracted).length,
      topics,
      papers: viewPapers.map((i) => ({
        id: String(i),
        label: papers[i].label || `Paper ${i + 1}`,
        topic: papers[i].primary,
        date: papers[i].date,
        citations: citeInView[i],
      })),
      contributors: (fieldActive ? [...scholarsInField] : [...Array(N).keys()]).map((index) => ({
        id: String(index),
        index,
        label: corpus.names?.[index] || `Scholar ${index + 1}`,
        capital: totals[index],
        selected: subsetSet.has(index),
      })),
      settings: corpus.settings,
      selected_count: subset.length,
    },
    network: {
      nodes: viewPapers.map((i) => ({
        id: i,
        label: papers[i].short || papers[i].label || `Paper ${i + 1}`,
        topic: papers[i].primary,
        year: papers[i].year,
        citations: citeInView[i],
        capital: corpus.demo ? corpus.citations.reduce((sum, e) => (e.cited === i ? sum + e.weight : sum), 0) : undefined,
        retracted: papers[i].retracted,
        selected: true,
      })),
      links: corpus.citations
        .filter((edge) => viewMark.has(edge.citing) && viewMark.has(edge.cited))
        .map((edge) => ({ source: edge.citing, target: edge.cited, weight: corpus.demo ? edge.weight : 1 })),
    },
    authorNetwork,
    capitalMatrix,
    sharesMatrix,
    scene: buildScene(corpus),
    referencesMatrix,
    twoStep: (() => {
      const T = twoStepAuthorReviewer(corpus.author, corpus.reviewer, N, M);
      const co = spectralOrder(T);
      return {
        scholars: co.order.map((i) => ({ id: i, label: corpus.names?.[i] || `Scholar ${i + 1}` })),
        values: co.order.map((i) => co.order.map((j) => T[i][j])),
        sizes: co.sizes,
        eigenvalues: co.eigenvalues,
        k: co.k,
        ring: corpus.ring ? corpus.ring.members : [],
      };
    })(),
    compare: compareNetworks(corpus),
    fieldStats: corpus.fieldStats,
    correction: corpus.correction,
    heroId: corpus.hero ? corpus.hero.paper : null,
    portfolio: {
      academic_capital: metric(academic),
      scholar_hhi: metric(scholar.hhi),
      scholar_gini: metric(scholar.gini),
      scholar_entropy: metric(scholar.entropy),
      share_splits_inequality: metric(shareIneq),
      portfolio_hhi: metric(paperConc.hhi),
      portfolio_gini: metric(paperConc.gini),
      portfolio_normalized_entropy: metric(paperConc.entropy),
      author_split: metric(academic > 0 ? authorCap / academic : 0),
      reviewer_split: metric(academic > 0 ? reviewerCap / academic : 0),
      replicator_split: metric(academic > 0 ? replicatorCap / academic : 0),
      author_retraction_loss: metric(authorCap > 0 ? retA / authorCap : 0, "pct"),
      reviewer_retraction_loss: metric(reviewerCap > 0 ? retR / reviewerCap : 0, "pct"),
      replicator_retraction_loss: metric(replicatorCap > 0 ? retP / replicatorCap : 0, "pct"),
      proportional_return: metric(propReturn),
      expected_proportional_returns: metric(meanRet),
      expected_returns: metric(meanAbsolute),
      returns_per_year: metric(paths.years.length > 1 ? propReturn / yearsSpan : 0),
      volatility: metric(vol),
      sharpe_ratio: metric(vol > 1e-12 ? meanRet / vol : 0),
      arc: metric(last > 1e-12 && returns.length ? returns[returns.length - 1] / last : 0),
      risk_asymmetry: metric(skew),
      diversification_ratio: metric(diversification),
      funding_efficiency: metric(view.funding > 0 ? academic / view.funding : 0),
      time_efficiency: metric(paths.years.length > 1 ? (last - first) / yearsSpan : 0),
      charts: {
        allocation_weights: {
          labels: weightPairs.map((row) => papers[row.i].short || papers[row.i].label || `Paper ${row.i + 1}`),
          values: weightPairs.map((row) => row.v / Math.max(academic, 1e-12)),
        },
        mix_role: { labels: ["Papers", "Peer reviews", "Replications"], values: mixRole },
        mix_tag: {
          labels: activeTopics,
          values: activeTopics.map((topic) => mixTag[topics.indexOf(topic)]),
        },
        capital_over_time: {
          labels: paths.years.map(String),
          values: capitalSeries,
          // Per-field stack (same papers, same weights), for the demo's stacked-area view.
          byField: !corpus.demo ? undefined : topics.map((topic) => ({
            name: topic,
            values: paths.years.map((_, t) => viewPapers.reduce((sum, paperIndex, k) => (
              papers[paperIndex].primary === topic ? sum + paths.paperSeries[k][t] : sum), 0)),
          })),
        },
      },
    },
    market: {
      reviewer_fmp_mean: metric(average(fmpReviewer)),
      replicator_fmp_mean: metric(average(fmpReplicator)),
      reviewer_risk_premium: metric(average(premiumReviewer)),
      replicator_risk_premium: metric(average(premiumReplicator)),
      relative_performance: metric(relativePerformance),
      sensitivity: metric(sensitivity),
      risk_adjusted_excess_return: metric(excessReturn),
      risk_adjusted_relative_performance: metric(riskAdjustedRelative),
      impact_of_quality_control: metric(qualityImpact),
      charts: {
        fmp: { labels: activeTopics, reviewer: fmpReviewer, replicator: fmpReplicator },
        fmp_share: { labels: activeTopics, reviewer: fmpShareReviewer, replicator: fmpShareReplicator },
        premium: { labels: activeTopics, reviewer: premiumReviewer, replicator: premiumReplicator },
        // One value per paper behind each average, for the demo's distribution cards.
        dist: {
          reviewer: viewPapers.map((i) => ({ value: sumRole("reviewer", [i], everyone), field: papers[i].primary })),
          replicator: viewPapers.map((i) => ({ value: sumRole("replicator", [i], everyone), field: papers[i].primary })),
          relative: paperMu.map((mu, k) => ({ value: Math.abs(fieldMu[k]) > 1e-10 ? mu / fieldMu[k] : null, weight: paperCap[k], field: papers[viewPapers[k]].primary })).filter((d) => d.value !== null),
          quality: qualityPer,
        },
        history: { years: paths.years, reviewer: reviewerHistory, replicator: replicatorHistory },
      },
    },
    distribution: {
      share_splits_inequality: metric(shareIneq),
      hhi_discrepancy: metric(Math.abs(fieldIneq - shareIneq)),
      charts: {
        scholar_capital: {
          labels: sharePeople.map((_, i) => String(i + 1)),
          papers: sharePeople.map((person) => (shareGrand > 0 ? personTotalOn(corpus, person, paperSet, "author") / shareGrand : 0)),
          reviews: sharePeople.map((person) => (shareGrand > 0 ? personTotalOn(corpus, person, paperSet, "reviewer") / shareGrand : 0)),
          replications: sharePeople.map((person) => (shareGrand > 0 ? personTotalOn(corpus, person, paperSet, "replicator") / shareGrand : 0)),
        },
      },
    },
    traditional: {
      mean_citations: metric(topicCites.length ? topicCites.reduce((a, b) => a + b, 0) / topicCites.length : 0),
      max_citations: metric(topicCites.length ? Math.max(...topicCites) : 0),
      mean_h_index: metric(hVals.length ? hVals.reduce((a, b) => a + b, 0) / hVals.length : 0),
      mean_i10_index: metric(i10Vals.length ? i10Vals.reduce((a, b) => a + b, 0) / i10Vals.length : 0),
      mean_g_index: metric(gVals.length ? gVals.reduce((a, b) => a + b, 0) / gVals.length : 0),
      charts: { citation_hist: citeHist },
    },
    graph: {
      fiedler_value: metric(fiedler),
      connected_components: metric(componentCount),
      spanning_tree_ratio: metric(str),
      weighted_spanning_tree_ratio: metric(wstr),
      relative_spanning_tree_ratio: metric(str > 1e-12 ? wstr / str : 0),
    },
    health: {
      academic_capital_growth_rate: metric(growthRate),
      reviewer_fmp_total: metric(reviewerHistory.length ? reviewerHistory[reviewerHistory.length - 1] : 0),
      replicator_fmp_total: metric(replicatorHistory.length ? replicatorHistory[replicatorHistory.length - 1] : 0),
      reviewer_shrinkage_rate: metric(shrinkage(reviewerHistory)),
      replicator_shrinkage_rate: metric(shrinkage(replicatorHistory)),
      reviewer_fmp_volatility: metric(priceVolatility(reviewerHistory)),
      replicator_fmp_volatility: metric(priceVolatility(replicatorHistory)),
      leading_field_share: metric(leadingFieldShare),
    },
  };
}

export { generateCorpus, computeMetrics, shareParams };
