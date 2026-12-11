import { useEffect, useMemo, useRef, useState } from "react";
import TwoStepHeatmap from "./TwoStepHeatmap";
import TwoStepNetwork from "./TwoStepNetwork";
import TodayGraph from "./TodayGraph";
import { CapitalHeatmap, EigenChart } from "./ClusterPanels";
import { spectralOrder } from "../engine";
import { pairStats, reorder } from "./compareStats";

/**
 * One line per step, and per press within a step. Steps 0-2 run on the small hand-made example (TodayGraph); step 3
 * switches to the whole dataset and shows what a heat map of it can tell us.
 */
const CAPTIONS = {
  0: ["Today", " Today a citation is a count. Liberata weighs it, and the same papers then carry the people behind them."],
  1: ["Shares", " The people behind each paper, as lines sized by their share. Rows of the matrix are the same lines."],
  2: ["Capital", " Each line becomes share × w, the weighted citations the paper earned: that is the capital graph."],
  "3.0": ["Heat map", " The capital matrix of the whole dataset, drawn as a heat map: darker = more capital."],
  "3.1": ["Communities", " Decomposing the capital matrix finds the groups: one eigenvalue near zero per community."],
  "3.2": ["Reviews", " Zoom in on reviewing: the shares two-step matrix counts the capital each author and each of their reviewers made together."],
  "3.3": ["Collusion", " One block is far too dense: the same few people keep reviewing each other. That is the planted collusion ring."],
};

// Presses within each step, and how many there are (the last index).
const SUBS = { 0: 1, 1: 1, 2: 1, 3: 3 };

// The same people in the same order, seen through different records. "two" is Liberata; the other two are what exists today.
const COMPARE = {
  two: { tab: "Two-step capital", directed: true },
  cite: {
    tab: "Citations (today)", directed: true,
    kicker: "Today: citation network", title: "Who cites whom, clustered the same way",
    colLabel: "Cited author (columns)", rowLabel: "Citing author (rows)",
    note: "What today’s systems record: author-level citations. No reviewers and no shares, so a research group and a ring look alike.",
    netTitle: "Citations as a network", netNote: "Dot = contributor, arrow = cites, thicker = more citations. Groups are this network’s own communities, found the same way.",
    tip: (a, r, v) => ({ head: `${a} cites ${r}`, body: `${v} citing × cited author pairs` }),
  },
  coauth: {
    tab: "Co-authorship (today)", directed: false,
    kicker: "Today: co-authorship network", title: "Who writes together, clustered the same way",
    colLabel: "Co-author (columns)", rowLabel: "Co-author (rows)",
    note: "What today’s systems record: shared authorship. Reviewers never appear, and a person who only reviews has no link at all.",
    netTitle: "Co-authorship as a network", netNote: "Dot = contributor, line = wrote a paper together, thicker = more papers. Groups are this network’s own communities, found the same way.",
    tip: (a, r, v) => ({ head: `${a} & ${r}`, body: `${v} shared paper${v === 1 ? "" : "s"}` }),
  },
};

const fx = (v) => (Number.isFinite(v) ? (v >= 100 ? Math.round(v) : v.toFixed(v >= 10 ? 0 : 1)) : "∞");

/** Two drop-downs that sit at the right of the caption line: which record to draw, and which engineered extra to add. */
function CompareControls({ view, setView, variant, onVariant }) {
  const mode = variant.lab ? "lab" : variant.quiet ? "quiet" : "default";
  return (
    <span className="cmp-ctl">
      <label className="cmp-pick"><span className="cmp-label">Graph</span>
        <select value={view} onChange={(e) => setView(e.target.value)} aria-label="Kind of graph">
          {Object.entries(COMPARE).map(([key, meta]) => <option key={key} value={key}>{meta.tab}</option>)}
        </select>
      </label>
      <label className="cmp-pick"><span className="cmp-label">Case</span>
        <select value={mode} onChange={(e) => onVariant({ lab: e.target.value === "lab", quiet: e.target.value === "quiet" })} aria-label="Ring case">
          <option value="default">Default (planted ring)</option>
          <option value="lab">Add an honest lab</option>
          <option value="quiet">Quiet ring</option>
        </select>
      </label>
    </span>
  );
}

/** What the chosen view sees of the ring (and the lab): how many of its pairs are linked, and how heavily. */
function CompareReadout({ ring, lab, hint }) {
  const stat = (s) => `${s.linked}/${s.total} pairs linked · ${s.linked === 0 ? "no link" : s.lift < 0.1 ? "almost no weight" : `${fx(s.lift)}× the average pair`}`;
  return (
    <div className="cmp">
      <p className="cmp-read">
        <span className="cmp-line"><span className="cmp-key ring">Ring</span> {stat(ring)}</span>
        {lab ? <span className="cmp-line"><span className="cmp-key lab">Honest lab</span> {stat(lab)}</span> : null}
        {hint ? <span className="cmp-hint">{hint}</span> : null}
      </p>
    </div>
  );
}

/**
 * The overall capital graph of the whole dataset: two contributors are linked by the capital they hold on the same papers,
 * in any role (W = C^T C with C the paper x contributor capital, summed over roles), then clustered spectrally.
 */
function overallGraph(cm, ring) {
  if (!cm?.values?.length) return null;
  const nS = cm.scholars.length;
  const cap = cm.values.map((row) => Array.from({ length: nS }, (_, s) => row[s] + row[nS + s] + row[2 * nS + s]));
  const W = Array.from({ length: nS }, (_, i) => Array.from({ length: nS }, (_, j) => (i === j ? 0 : cap.reduce((a, r) => a + r[i] * r[j], 0))));
  const co = spectralOrder(W);
  return {
    scholars: co.order.map((i) => ({ id: cm.scholars[i].id, label: cm.scholars[i].label })),
    values: co.order.map((i) => co.order.map((j) => W[i][j])),
    sizes: co.sizes, eigenvalues: co.eigenvalues, k: co.k, ring: ring || [],
  };
}

/**
 * Graphs, four steps. Every step has presses the arrow keys walk through first: DemoApp asks `subRef.current.next()/
 * prev()` and only changes step when they return false.
 *  0 Today:   counted -> weighted.          1 Shares: contributors grow out -> shares matrix slides in.
 *  2 Capital: w multiplies each row -> the full capital matrix [0 G'; G'^T 0].
 *  3 Heat map (whole dataset): overall graph + capital heat map -> + Laplacian eigenvalues -> reviewer graph + shares
 *    two-step matrix -> the collusion ring marked on both.
 */
export default function GraphsStage({ data, step, noAnim, subRef, locateRef, variant = { lab: false, quiet: false }, onVariant = () => {}, variantData = null }) {
  const [sub, setSub] = useState(0);
  // Collusion press: the ring in the two-step graph, or in what today's systems record (citations, co-authorship).
  const [view, setView] = useState("two");
  useEffect(() => { setView("two"); }, [step, sub]);
  // Today's counted/weighted toggle can also be clicked; it is the same thing as step 0's press.
  const [reweighed, setReweighed] = useState(false);
  const prevStep = useRef(null);
  useEffect(() => {
    const from = prevStep.current;
    prevStep.current = step;
    // Coming back from a later step lands on the last press; a jump with animations off shows the finished step.
    const back = from !== null && from > step;
    const s = noAnim || back ? SUBS[step] ?? 0 : 0;
    // Capital's full matrix is only shown when coming back to it, never on a jump.
    setSub(step === 2 && noAnim && !back ? 0 : s);
    if (step === 0) setReweighed(noAnim || back);
  }, [step, noAnim]);
  const now = useRef({});
  now.current = { step, sub, noAnim };
  useEffect(() => {
    if (!subRef) return undefined;
    subRef.current = {
      next: () => {
        const c = now.current;
        if (c.noAnim || c.sub >= (SUBS[c.step] ?? 0)) return false;
        if (c.step === 0) setReweighed(true);
        setSub(c.sub + 1);
        return true;
      },
      prev: () => {
        const c = now.current;
        if (c.noAnim || c.sub <= 0) return false;
        if (c.step === 0) setReweighed(false);
        setSub(c.sub - 1);
        return true;
      },
    };
    return () => { subRef.current = null; };
  }, [subRef]);

  const collusion = step === 3 && sub === 3;
  // The lab and the quiet ring change the corpus, so only the Collusion press runs on it; every other press stays on the demo corpus.
  const cdata = collusion && (variant.lab || variant.quiet) && variantData ? variantData : data;
  const base = cdata?.twoStep;
  const overall = useMemo(() => overallGraph(cdata?.capitalMatrix, cdata?.twoStep?.ring), [cdata]);
  if (!data?.scene || !base) return null;
  const [tag, text] = CAPTIONS[step <= 2 ? step : `${step}.${sub}`] || CAPTIONS[0];
  const reviews = step === 3 && sub >= 2;
  const graph = reviews || !overall ? base : overall;
  const ring = step === 3 && sub >= 3;
  const onToday = (v) => { setReweighed(v); setSub(v ? 1 : 0); };
  // Today's networks are clustered the same way as the two-step graph, each on its own data.
  const meta = COMPARE[collusion ? view : "two"];
  const shown = collusion && view !== "two" && cdata.compare
    ? (() => { const g = cdata.compare.groups[view]; return { ...base, scholars: g.scholars, sizes: g.sizes, values: reorder(cdata.compare[view], g.scholars) }; })()
    : graph;
  const labIds = collusion ? cdata?.compare?.lab || [] : [];
  const ringStat = collusion ? pairStats(shown.values, shown.scholars, base.ring || [], labIds.length ? [labIds] : []) : null;
  const labStat = collusion && labIds.length ? pairStats(shown.values, shown.scholars, labIds, [base.ring || []]) : null;
  const hint = !collusion ? "" : variant.quiet && view === "coauth" ? "The quiet ring never co-authors, so it is invisible here."
    : labStat && view !== "two" ? "Ring and lab look alike in this view: it cannot see who reviewed whom."
    : labStat ? "Only the ring is a block: the lab’s reviewers are outsiders." : "";

  return (
    <div className={`graph-step${step >= 3 ? " with-net" : ""}${collusion ? " with-cmp" : ""}`}>
      <p className="graph-cap"><span className="tag">{tag}</span><span className="graph-cap-text">{text}</span>
        {collusion ? <CompareControls view={view} setView={setView} variant={variant} onVariant={onVariant} /> : null}
      </p>
      <div className="graph-body">
        {step <= 2 ? (
          <TodayGraph key="today" stage={step} matrix={step === 2 || (step === 1 && sub >= 1)} full={step === 2 && sub >= 1}
            weighted={step > 0 || reweighed} onWeighted={onToday} noAnim={noAnim} locateRef={locateRef} />
        ) : null}
        {step >= 3 ? (
          <div key={reviews ? `net-rev${view}` : "net-all"} className="gfade">
            <TwoStepNetwork twoStep={shown} showRing={ring} labIds={labIds} directed={collusion ? meta.directed : reviews}
              kicker={view !== "two" && collusion ? meta.kicker : reviews ? "Two-step capital graph" : "Capital graph, whole dataset"}
              title={view !== "two" && collusion ? meta.netTitle : reviews ? "Authors → their reviewers, coloured by community" : "Contributors linked by shared capital, coloured by community"}
              note={view !== "two" && collusion ? meta.netNote : reviews ? "Arrow = author → reviewer, thicker = more capital made together." : "Dot = contributor, line = capital on the same papers, thicker = more."} />
          </div>
        ) : null}
        {step === 3 && sub === 0 ? <div key="cap" className="gfade"><CapitalHeatmap matrix={data.capitalMatrix} graph={overall} /></div> : null}
        {step === 3 && sub === 1 ? <div key="eig" className="gfade"><EigenChart values={overall?.eigenvalues || base.eigenvalues} k={overall?.k ?? base.k} /></div> : null}
        {reviews ? (
          <div key={`hm${view}`} className="gfade">
            <TwoStepHeatmap twoStep={shown} labMark={labIds} showRing={ring} onRing={() => {}} ringButton={false} showScree={false}
              kicker={view !== "two" ? meta.kicker : "Shares two-step capital matrix"}
              title={view !== "two" ? meta.title : ring ? "The collusion ring: a block of people reviewing each other" : "Authors × reviewers: capital each pair made together"}
              colLabel={view !== "two" ? meta.colLabel : "Reviewers (columns)"} rowLabel={view !== "two" ? meta.rowLabel : "Authors (rows)"} cellTip={view !== "two" ? meta.tip : undefined}
              note={view !== "two" ? meta.note : ring
                ? "Dense, closed and repeated: the ring’s authors and reviewers pass capital back and forth. A flag to look into, not a verdict."
                : "Cell = Σ over papers of (author’s share × w) × (reviewer’s share × w). It adds up across every paper the pair shared, so a dark block means the same people keep reviewing each other."} />
          </div>
        ) : null}
      </div>
      {/* Below the panels, so it never pushes them: they must not move between presses. */}
      {collusion ? <CompareReadout ring={ringStat} lab={labStat} hint={hint} /> : null}
    </div>
  );
}
