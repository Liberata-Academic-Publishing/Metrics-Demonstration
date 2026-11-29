import { useEffect, useMemo, useRef, useState } from "react";
import { CORPUS_DEFAULTS } from "../engine";
import { evaluate } from "../App";
import Masthead from "../components/Masthead";
import Sidebar from "../components/Sidebar";
import Measures from "../components/Measures";
import Figures from "../components/Figures";
import CitationNetwork from "../components/CitationNetwork";
import Concept from "./Concept";
import FlyingPaper from "./FlyingPaper";
import SharesMatrix from "./SharesMatrix";
import Productivity from "./Productivity";
import TwoStepHeatmap from "./TwoStepHeatmap";
import { SECTIONS, presetFor, sectionById } from "./sections";
import "./demo.css";


const BASE = {
  numManuscripts: 60,
  numContributors: 90,
  citationDensity: CORPUS_DEFAULTS.citationDensity,
  creditInequality: CORPUS_DEFAULTS.creditInequality,
  retractionRate: CORPUS_DEFAULTS.retractionRate,
  seed: CORPUS_DEFAULTS.seed,
  subsetMode: "all",
  topN: 10,
  contributorIndex: null,
  topic: "all",
  funding: 1000,
  normalised: false,
  scenario: "demo",
  correction: "weighted",
};

const go = (section, step = 0) => {
  window.location.hash = `#/demo/${section}${step ? `/${step}` : ""}`;
};

function useStopwatch(resetKey) {
  const [ms, setMs] = useState(0);
  useEffect(() => {
    const t0 = performance.now();
    setMs(0);
    const id = setInterval(() => setMs(performance.now() - t0), 250);
    return () => clearInterval(id);
  }, [resetKey]);
  return ms;
}

const clock = (ms) => {
  const s = Math.floor(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
};

function Outlook() {
  return (
    <section className="outlook" aria-label="Outlook">
      <h2>What the Algos team built</h2>
      <ol>
        <li><strong>Shares</strong> replace bylines, so credit is continuous and sums to one.</li>
        <li><strong>A market</strong> for quality control: citations × shares gives capital, which can be priced.</li>
        <li><strong>Graphs and portfolios</strong> measure bias, inequality, diversity, risk and system health.</li>
      </ol>
      <div className="outlook-cols">
        <div>
          <h3>Achieved</h3>
          <p>[metaRoR for graphs paper: title, venue, status. Owner to fill.]</p>
        </div>
        <div>
          <h3>Next semester</h3>
          <p>The game theory paper, with simulations to test whether honest work is the best response.</p>
        </div>
        <div>
          <h3>Then</h3>
          <p>The software that puts these metrics in the hands of authors, reviewers and librarians.</p>
        </div>
      </div>
    </section>
  );
}

export default function DemoApp({ section: sectionId, step: stepRaw }) {
  const cfg = sectionById(sectionId);
  const step = Math.min(stepRaw, cfg.steps.length - 1);

  const [settings, setSettings] = useState(BASE);
  const [mixBy, setMixBy] = useState("role");
  const [category, setCategory] = useState(cfg.rightTab || "portfolio");
  const [builder, setBuilder] = useState(() => presetFor(sectionId === "concept" ? step : 3));
  const [barHidden, setBarHidden] = useState(false);
  const [skipAnim, setSkipAnim] = useState(
    () => typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches,
  );
  const [fly, setFly] = useState(null);
  const landed = useRef(null);
  const locateRef = useRef(null);
  const heroRowRef = useRef(null);
  const heroIdRef = useRef(0);

  // The builder's paper becomes m1 in the live corpus.
  const hero = useMemo(() => {
    const authors = builder.contributors.filter((c) => c.days > 0);
    if (!authors.length) return { shares: [5, 3, 2], names: ["Author 1", "Author 2", "Author 3"] };
    return { shares: authors.map((c) => c.days), names: authors.map((c) => c.name) };
  }, [builder.contributors]);

  const evalKey = JSON.stringify({ settings, hero });
  const [data, setData] = useState(() => evaluate({ ...BASE, hero }));
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return undefined; }
    let cancelled = false;
    const timer = setTimeout(() => {
      try {
        const next = evaluate({ ...settings, hero });
        if (!cancelled) setData(next);
      } catch {
        // keep the last good corpus on screen
      }
    }, 50);
    return () => { cancelled = true; clearTimeout(timer); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [evalKey]);

  // "Today": the same corpus counted the traditional way (every citation = 1). Separate from the Fairness toggle.
  const inGraphs = sectionId === "graphs";
  const todayData = useMemo(
    () => (inGraphs ? evaluate({ ...settings, hero, correction: "counts" }) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [inGraphs, JSON.stringify({ ...settings, correction: 0 }), hero],
  );
  // Liberata view: node area follows capital received, arrow width follows the weight each citation carries.
  // Node area is rescaled so the total matches the "Today" picture; only the redistribution shows.
  const liberataNetwork = useMemo(() => {
    const n = data?.network;
    if (!n) return null;
    const cites = n.nodes.reduce((a, x) => a + (x.citations || 0), 0);
    const cap = n.nodes.reduce((a, x) => a + (x.capital || 0), 0) || 1;
    const maxW = Math.max(...n.links.map((l) => l.weight), 1e-9);
    return {
      nodes: n.nodes.map((node) => ({ ...node, size: (node.capital ?? 0) * (cites / cap) })),
      // CitationNetwork draws width ~ sqrt(weight): this maps a citation worth 1 to a bold arrow and a 1/10 one to a hairline.
      links: n.links.map((l) => ({ ...l, weight: (0.2 + (4 * l.weight) / maxW) ** 2 })),
    };
  }, [data]);

  // Right panel follows the section.
  useEffect(() => {
    if (cfg.rightTab) setCategory(cfg.rightTab);
  }, [cfg.rightTab]);

  // Clicker steps on the Concept tab jump the builder to that step's state (manual edits do not).
  const prevStep = useRef({ sectionId, step });
  useEffect(() => {
    const prev = prevStep.current;
    if (sectionId === "concept" && prev.sectionId === "concept" && prev.step !== step) setBuilder(presetFor(step));
    prevStep.current = { sectionId, step };
  }, [sectionId, step]);

  // Second flight: node -> row of the shares matrix.
  useEffect(() => {
    if (sectionId === "graphs" && step === 2 && landed.current && !skipAnim) {
      setFly({ key: "row", from: landed.current, kind: "row" });
      landed.current = null;
    }
    if (sectionId !== "graphs") landed.current = null;
  }, [sectionId, step, skipAnim]);

  const stopwatch = useStopwatch(sectionId);

  const nav = useRef({});
  nav.current = { sectionId, step, count: cfg.steps.length };
  useEffect(() => {
    const onKey = (e) => {
      if (e.target.closest?.("input, select, textarea")) return;
      const { sectionId: id, step: st, count } = nav.current;
      const at = SECTIONS.findIndex((s) => s.id === id);
      if (e.key === "ArrowRight" || e.key === "PageDown") {
        if (st + 1 < count) go(id, st + 1);
        else if (at + 1 < SECTIONS.length) go(SECTIONS[at + 1].id, 0);
      } else if (e.key === "ArrowLeft" || e.key === "PageUp") {
        if (st > 0) go(id, st - 1);
        else if (at > 0) go(SECTIONS[at - 1].id, SECTIONS[at - 1].steps.length - 1);
      } else if (e.key === "n" && at + 1 < SECTIONS.length) go(SECTIONS[at + 1].id, 0);
      else if (e.key === "p" && at > 0) go(SECTIONS[at - 1].id, 0);
      else if (e.key === "h") setBarHidden((v) => !v);
      else if (e.key === "k") setSkipAnim((v) => !v);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const onBuild = (rect) => {
    if (!skipAnim && rect) {
      setFly({
        key: `node-${Date.now()}`,
        kind: "node",
        from: { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2, w: rect.width, h: rect.height },
      });
    }
    go("graphs", 0);
  };

  const getToNode = () => {
    const spot = locateRef.current?.(heroIdRef.current);
    return spot ? { x: spot.x, y: spot.y, w: spot.r * 2 + 8, h: spot.r * 2 + 8 } : null;
  };
  const getToRow = () => {
    const el = heroRowRef.current;
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return { x: r.left + 40, y: r.top + r.height / 2, w: 56, h: Math.max(14, r.height - 4) };
  };
  const flightDone = (kind) => {
    if (kind === "node") {
      const spot = locateRef.current?.(heroIdRef.current);
      landed.current = spot ? { x: spot.x, y: spot.y, w: spot.r * 2 + 8, h: spot.r * 2 + 8 } : null;
    }
    setFly(null);
  };

  const corpus = data?.corpus;
  const heroId = data?.heroId ?? 0;
  heroIdRef.current = heroId;
  const heroNote = `m1 = ${hero.names.join(" / ")} · shares ${hero.shares.map((d) => d).join(":")}`;
  const warn = stopwatch > 135000 ? "over" : stopwatch > 110000 ? "warn" : "";

  return (
    <div
      className={`explorer demo${cfg.left ? "" : " side-closed"}${cfg.right ? "" : " metrics-closed"}`}
      style={{
        "--side-width": cfg.left ? "292px" : "0px",
        "--metrics-width": cfg.right ? "320px" : "0px",
      }}
    >
      <Masthead current="explorer" />
      <Sidebar
        settings={settings}
        mixBy={mixBy}
        topics={corpus?.topics || []}
        contributors={corpus?.contributors || []}
        onSettings={setSettings}
        onMixBy={setMixBy}
      />
      <div className="splitter splitter-left" aria-hidden="true" />
      <main>
        <div className="demo-top">
          <div className="stage-switch" role="tablist" aria-label="Sections">
            {SECTIONS.map((s) => (
              <button
                key={s.id}
                type="button"
                role="tab"
                aria-selected={s.id === sectionId}
                className={s.id === sectionId ? "active" : undefined}
                onClick={() => go(s.id, 0)}
              >
                {s.label}
              </button>
            ))}
          </div>
          {barHidden ? null : (
            <div className="demo-bar" aria-label="Presenter controls">
              <div className="demo-steps" role="group" aria-label="Steps">
                {cfg.steps.map((label, i) => (
                  <button key={label} type="button" className={i === step ? "on" : undefined} onClick={() => go(sectionId, i)}>
                    {i + 1}. {label}
                  </button>
                ))}
              </div>
              <span className={`demo-clock ${warn}`} title="Segment stopwatch (1:50 target, 2:15 hard stop)">{clock(stopwatch)}</span>
              <span className="demo-keys">← → step · N next · H hide · K {skipAnim ? "animations off" : "animations on"}</span>
            </div>
          )}
        </div>

        <div className="demo-stage">
          {sectionId === "concept" ? <Concept builder={builder} setBuilder={setBuilder} onBuild={onBuild} /> : null}

          {sectionId === "graphs" && step === 0 ? (
            <div className="graph-step">
              <p className="graph-cap"><strong>Today.</strong> A citation is a count, every paper gets the same credit: m1 has 2 citations, like any paper with 2.</p>
              <CitationNetwork network={todayData?.network} topics={corpus?.topics || []} title="Citation network, as counted today" locateRef={locateRef} pinId={heroId} />
            </div>
          ) : null}
          {sectionId === "graphs" && step === 1 ? (
            <div className="graph-step">
              <p className="graph-cap"><strong>Liberata.</strong> Each citing paper has one unit to give, split across its references: m1’s two citations are worth 1 and .5, so w = 1.5. A long reference list makes thin arrows; a short one, a bold arrow.</p>
              <CitationNetwork network={liberataNetwork} topics={corpus?.topics || []} title="Citation network, weighted" locateRef={locateRef} pinId={heroId} />
            </div>
          ) : null}
          {sectionId === "graphs" && step === 2 ? (
            <SharesMatrix matrix={data?.sharesMatrix} heroId={heroId} mode="shares" rowRef={heroRowRef} />
          ) : null}
          {sectionId === "graphs" && step === 3 ? (
            <SharesMatrix matrix={data?.sharesMatrix} heroId={heroId} mode="capital" rowRef={heroRowRef} />
          ) : null}
          {sectionId === "graphs" && step === 4 ? (
            <div className="demo-pair">
              <CitationNetwork
                network={data?.authorNetwork}
                topics={corpus?.topics || []}
                title="Author citations"
                nodeNoun="scholars"
                linkNoun="citation links"
                showRetracted={false}
                compact
                sameFieldCite
              />
              <TwoStepHeatmap twoStep={data?.twoStep} />
            </div>
          ) : null}

          {sectionId === "market" && step === 1 ? (
            <Productivity
              stats={data?.fieldStats}
              correction={settings.correction}
              onCorrection={(correction) => setSettings((s) => ({ ...s, correction }))}
            />
          ) : null}
          {(sectionId === "market" && step === 0) || sectionId === "portfolio" ? <Figures data={data} mixBy={mixBy} /> : null}
          {sectionId === "outlook" ? <Outlook /> : null}
        </div>

        <footer className="demo-foot">
          Synthetic demo scenario, engineered features (not findings). {sectionId === "concept" || sectionId === "graphs" ? heroNote : ""}
        </footer>
      </main>
      <div className="splitter splitter-right" aria-hidden="true" />
      <Measures data={data} category={category} onCategory={setCategory} />

      {fly ? (
        <FlyingPaper
          key={fly.key}
          from={fly.from}
          getTo={fly.kind === "node" ? getToNode : getToRow}
          onDone={() => flightDone(fly.kind)}
          label="m1"
          segments={hero.shares}
        />
      ) : null}
    </div>
  );
}
