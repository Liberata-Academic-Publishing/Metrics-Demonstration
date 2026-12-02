import { createPortal } from "react-dom";
import { useEffect, useMemo, useRef, useState } from "react";
import "@fontsource-variable/figtree";
import "./skin.css";
import { CORPUS_DEFAULTS } from "../engine";
import { applyTheme } from "../theme";
import { evaluate } from "../App";
import wordmark from "../assets/liberata-wordmark.png";
import preprintQr from "../assets/preprint-qr.svg";
import Sidebar from "../components/Sidebar";
import Measures from "../components/Measures";
import Concept from "./Concept";
import FlyingPaper from "./FlyingPaper";
import GraphsStage from "./GraphsStage";
import { MarketView, PortfolioView } from "./Views";
import { SECTIONS, presetFor, sectionById, stepInto } from "./sections";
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

// The close, one point per arrow press, in the presenter's own words. Each point has a visual on the right.
const PREPRINT = "https://arxiv.org/abs/2605.02128";
const STI_PAGE = "https://www.uantwerpen.be/en/conferences/30th-annual-international-conference-on-science-and-technology-indicators/";
const OUTLOOK = [
  ["Thank you", "Thanks to the algorithms team for demonstrating how an incentive-aligned marketplace can work in theory, and the new quantities and metrics that can be computed - you can find details in the preprint, soon to be submitted on MetRoR"],
  ["Presented", "Parts of this work has been presented in multiple conferences, most notably, the Science and Technology Indicators (STI) - one of the premiere conferences on scientometrics"],
  ["Still going", "The team continues to build simulations for testing incentives in academic publishing, discovering new metrics, and finding interesting usecases for the metrics"],
  ["Next", "Next, we move on to the software team who will show us how all this theory can be operationalized with Liberata"],
];

const ICON = { fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round", strokeLinejoin: "round" };
function OutlookVisual({ i }) {
  if (i === 0) {
    return (
      <a className="ol-qr" href={PREPRINT} target="_blank" rel="noreferrer" aria-label="Scan to open the preprint on arXiv">
        <img src={preprintQr} alt={`QR code for ${PREPRINT}`} />
        <b>Scan for the preprint</b>
        <span>arXiv:2605.02128</span>
      </a>
    );
  }
  if (i === 1) {
    return (
      <a className="ol-badge" href={STI_PAGE} target="_blank" rel="noreferrer" aria-label="STI-ENID 2026, 30th Annual International Conference on Science and Technology Indicators">
        <b>STI-ENID <i>2026</i></b>
        <span>30th Annual International Conference on Science and Technology Indicators</span>
        <small>Antwerp · 9–11 September</small>
      </a>
    );
  }
  if (i === 2) {
    return (
      <div className="ol-chips">
        <div><svg viewBox="0 0 48 48" {...ICON}><path d="M6 40V8" /><path d="M6 40h36" /><path d="M10 32l9-10 8 6 13-16" /><circle cx="19" cy="22" r="2" /><circle cx="27" cy="28" r="2" /><circle cx="40" cy="12" r="2" /></svg><span>Simulations</span></div>
        <div><svg viewBox="0 0 48 48" {...ICON}><path d="M8 34a16 16 0 1 1 32 0" /><path d="M24 34l8-12" /><circle cx="24" cy="34" r="2.5" /><path d="M8 34h4M36 34h4M24 18v3" /></svg><span>New metrics</span></div>
        <div><svg viewBox="0 0 48 48" {...ICON}><path d="M17 33c-4-3-6-6-6-10a13 13 0 0 1 26 0c0 4-2 7-6 10v4H17z" /><path d="M18 42h12" /><path d="M21 28l3-5 3 5" /></svg><span>Use cases</span></div>
      </div>
    );
  }
  return (
    <div className="ol-handoff" aria-label="Next: the software team, Liberata">
      <svg viewBox="0 0 64 24" {...ICON} className="ol-arrow"><path d="M2 12h56M48 3l10 9-10 9" /></svg>
      <span className="ol-wordmark"><img src={wordmark} alt="Liberata" /></span>
    </div>
  );
}

function Outlook({ step = 0 }) {
  const box = useRef(null);
  // The newest point scrolls into view on screens too short to show all four.
  useEffect(() => { box.current?.querySelector(".ol-item.now")?.scrollIntoView({ block: "nearest", behavior: "smooth" }); }, [step]);
  return (
    <section className="outlook" aria-label="Outlook" ref={box}>
      <ol className="ol-list">
        {OUTLOOK.slice(0, step + 1).map(([head, body], i) => (
          <li key={i} className={`ol-item${i === step ? " now" : ""}${i === 3 ? " handoff" : ""}`}>
            <span className="ol-num">{i + 1}</span>
            <div className="ol-text"><h3>{head}</h3><p>{body}</p></div>
            <div className="ol-visual"><OutlookVisual i={i} /></div>
          </li>
        ))}
      </ol>
    </section>
  );
}

const BLURB = {
  concept: "Who gets credit for a piece of scholarly work, and how much?",
  graphs: "Citations, shares and capital, drawn on the same papers.",
  market: "Quality control has a price, and it differs by field.",
  portfolio: "Fairness, diversity and risk, for one scholar or a whole field.",
  outlook: "What the Algos team built, and what comes next.",
};

function NavIcon({ id }) {
  const common = { width: 24, height: 24, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.25, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true };
  if (id === "concept") return <svg {...common}><path d="M2 4h6a4 4 0 0 1 4 4v12a3 3 0 0 0-3-3H2z" /><path d="M22 4h-6a4 4 0 0 0-4 4v12a3 3 0 0 1 3-3h7z" /></svg>;
  if (id === "graphs") return <svg {...common}><circle cx="18" cy="5" r="3" /><circle cx="6" cy="12" r="3" /><circle cx="18" cy="19" r="3" /><path d="M8.6 13.5l6.8 4M15.4 6.5l-6.8 4" /></svg>;
  if (id === "market") return <svg {...common}><path d="M3 3v18h18" /><path d="M7 15l4-4 3 3 5-6" /></svg>;
  if (id === "portfolio") return <svg {...common}><path d="M21 12A9 9 0 1 1 12 3v9z" /><path d="M15 3.5A9 9 0 0 1 20.5 9H15z" /></svg>;
  return <svg {...common}><circle cx="12" cy="12" r="9" /><path d="M16 8l-2 6-6 2 2-6z" /></svg>;
}

/**
 * Big screens: the demo is laid out in a "virtual" 1920x1080 viewport and scaled up to fill the real one, so a 4K display
 * looks like the 1080p one, only sharper. Never scales below 1 (small screens keep real pixels and just lay out tighter).
 * Anything that mixes screen coordinates with layout (drag ghost, flights, heatmap hover) divides by this scale.
 */
function useScale() {
  const calc = () => {
    const k = Math.min(window.innerWidth / 1920, window.innerHeight / 1080);
    return k > 1.02 ? Math.round(k * 100) / 100 : 1;
  };
  const [scale, setScale] = useState(calc);
  const [vw, setVw] = useState(() => window.innerWidth / calc());
  useEffect(() => {
    const on = () => { const k = calc(); setScale(k); setVw(window.innerWidth / k); };
    window.addEventListener("resize", on);
    return () => window.removeEventListener("resize", on);
  }, []);
  return [scale, vw];
}

export default function DemoApp({ section: sectionId, step: stepRaw }) {
  const cfg = sectionById(sectionId);

  // The Scriptura look applies only while the demo is on screen.
  useEffect(() => {
    document.documentElement.dataset.skin = "scriptura";
    return () => { delete document.documentElement.dataset.skin; };
  }, []);

  // The demo is a light, projector-friendly look. A saved or system dark theme would flip the text tokens to light
  // while the shell and cards stay white (white on white), so hold the page at light while the demo is open.
  useEffect(() => {
    const root = document.documentElement;
    const hold = () => {
      if (root.dataset.theme === "light" && root.style.colorScheme === "light") return;
      root.dataset.theme = "light";
      root.style.colorScheme = "light";
      window.dispatchEvent(new Event("liberata-theme"));
    };
    hold();
    window.addEventListener("liberata-theme", hold);
    return () => {
      window.removeEventListener("liberata-theme", hold);
      applyTheme();
    };
  }, []);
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
  // Graphs -> Cluster, Compare: engineered extras for the comparison (an honest lab, a quiet ring).
  const [variant, setVariant] = useState({ lab: false, quiet: false });
  const [runKey, setRunKey] = useState(0);
  const [scale, vw] = useScale();
  // SVG plots are drawn in viewBox units; --k (screen px per unit) lets their text keep a real pixel size.
  useEffect(() => {
    const root = document.querySelector(".shell");
    if (!root) return undefined;
    const set = (svg) => {
      const vb = svg.viewBox?.baseVal;
      if (!vb || !vb.width) return;
      const w = svg.clientWidth || svg.getBoundingClientRect().width / scale;
      const h = svg.clientHeight || svg.getBoundingClientRect().height / scale;
      const k = Math.min(w / vb.width, h / vb.height) || 1;
      svg.style.setProperty("--k", k.toFixed(4));
    };
    const all = () => root.querySelectorAll("svg[viewBox]").forEach(set);
    const ro = new ResizeObserver(all);
    const watch = () => root.querySelectorAll("svg[viewBox]").forEach((svg) => ro.observe(svg));
    const mo = new MutationObserver(() => { watch(); all(); });
    mo.observe(root, { childList: true, subtree: true });
    watch(); all();
    window.addEventListener("resize", all);
    return () => { ro.disconnect(); mo.disconnect(); window.removeEventListener("resize", all); };
  }, [scale]);
  const landed = useRef(null);
  const sub = useRef(null);
  const locateRef = useRef(null);
  const heroRowRef = useRef(null);
  const heroIdRef = useRef(0);

  // The builder's paper becomes m1 in the live corpus.
  const hero = useMemo(() => {
    const authors = builder.contributors.filter((c) => c.days > 0);
    const reviewerShare = builder.reviewer && builder.offered > 0.001 ? builder.offered : 0;
    if (!authors.length) return { shares: [50, 30, 20], names: ["Author 1", "Author 2", "Author 3"], reviewerShare };
    return { shares: authors.map((c) => c.days), names: authors.map((c) => c.name), reviewerShare };
  }, [builder.contributors, builder.reviewer, builder.offered]);

  const evalKey = JSON.stringify({ settings, hero });
  const [data, setData] = useState(() => evaluate({ ...BASE, hero }));
  const variantOn = variant.lab || variant.quiet;
  const variantData = useMemo(
    () => (variantOn && sectionId === "graphs" && step === 4 ? evaluate({ ...settings, hero, lab: variant.lab, quiet: variant.quiet }) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [evalKey, variant.lab, variant.quiet, sectionId, step],
  );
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

  // Right panel follows the section.
  useEffect(() => {
    if (cfg.rightTab) setCategory(cfg.rightTab);
  }, [cfg.rightTab]);

  // The Concept page follows its step (and the citation the presenter drags in); keep the paper that becomes m1 in step.
  useEffect(() => {
    if (sectionId === "concept") setBuilder((b) => stepInto(b, step));
  }, [sectionId, step]);
  const cite = (name) => setBuilder((b) => (b.citedBy.includes(name) ? b : { ...b, citedBy: [...b.citedBy, name] }));

  // Second flight: node -> row of the shares matrix.
  useEffect(() => {
    if (sectionId === "graphs" && step === 1 && landed.current && !skipAnim) {
      setFly({ key: "row", from: landed.current, kind: "row" });
      landed.current = null;
    }
    if (sectionId !== "graphs") landed.current = null;
  }, [sectionId, step, skipAnim]);

  const nav = useRef({});
  nav.current = { sectionId, step, count: cfg.steps.length, flying: Boolean(fly) };

  // Back to a clean first run: default scenario and panels, Concept step 1.
  // The presenter's own choices (hidden bar, animations on/off) are kept.
  const reset = () => {
    setSettings(BASE);
    setMixBy("role");
    setCategory("portfolio");
    setBuilder(presetFor(0));
    setFly(null);
    setVariant({ lab: false, quiet: false });
    landed.current = null;
    setRunKey((k) => k + 1);
    go("concept", 0);
  };
  nav.current.reset = reset;
  nav.current.sub = sub;
  useEffect(() => {
    const onKey = (e) => {
      if (e.target.closest?.("input, select, textarea")) return;
      const { sectionId: id, step: st, count, flying } = nav.current;
      const at = SECTIONS.findIndex((s) => s.id === id);
      // Leaving Concept forward is the paper's flight into the graphs, the same as the Build button.
      const nextSection = () => (id === "concept" ? nav.current.build() : go(SECTIONS[at + 1].id, 0));
      if (e.key === "ArrowRight" || e.key === "PageDown") {
        if (flying) return; // let a flight land before the next step
        if (id === "graphs" && nav.current.sub.current?.next()) return; // counts -> weights, one paper at a time
        if (st + 1 < count) go(id, st + 1);
        else if (at + 1 < SECTIONS.length) nextSection();
      } else if (e.key === "ArrowLeft" || e.key === "PageUp") {
        if (id === "graphs" && nav.current.sub.current?.prev()) return;
        if (st > 0) go(id, st - 1);
        else if (at > 0) go(SECTIONS[at - 1].id, SECTIONS[at - 1].steps.length - 1);
      } else if (e.key === "n" && at + 1 < SECTIONS.length) { if (!flying) nextSection(); }
      else if (e.key === "p" && at > 0) go(SECTIONS[at - 1].id, 0);
      else if (e.key === "h") setBarHidden((v) => !v);
      else if (e.key === "k") setSkipAnim((v) => !v);
      else if (e.key === "R") nav.current.reset();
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
  nav.current.build = () => onBuild(document.querySelector("[data-sheet]")?.getBoundingClientRect());

  // A flight belongs to the Concept -> Graphs hand-off; leaving that pair of sections ends it.
  useEffect(() => {
    if (sectionId !== "graphs") setFly(null);
  }, [sectionId]);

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

  // Side panels give way as the screen narrows (browser zoom included): full width from 1500, slimmer to 1200, then the corpus panel, then the metrics panel, drop out.
  const leftW = vw >= 1500 ? 292 : 250;
  const rightW = vw >= 1500 ? 320 : vw >= 1200 ? 280 : 260;
  const showLeft = vw >= 1200;
  const showRight = vw >= 1000;
  const shellStyle = { "--vh": `${1 / scale}vh`, "--vw": `${1 / scale}vw` };
  if (scale > 1) Object.assign(shellStyle, { width: `calc(100vw / ${scale})`, height: `calc(100vh / ${scale})`, transform: `scale(${scale})`, transformOrigin: "0 0" });
  return (
    <div className="shell" style={shellStyle}>
      <header className="topbar">
        <img className="topbar-logo" src={wordmark} alt="Liberata" width="110" height="24" />
        <nav className="flow" aria-label="Demo sections">
          <ol>
            {SECTIONS.map((sec, i) => (
              <li key={sec.id} className={SECTIONS.findIndex((x) => x.id === sectionId) > i ? "past" : undefined}>
                <button type="button" className={sec.id === sectionId ? "on" : undefined} aria-current={sec.id === sectionId ? "page" : undefined} onClick={() => go(sec.id, 0)}>
                  <span className="flow-n">{i + 1}</span>
                  <NavIcon id={sec.id} />
                  <span className="flow-label">{sec.label}</span>
                </button>
                {i < SECTIONS.length - 1 ? <span className="flow-arrow" aria-hidden="true">→</span> : null}
              </li>
            ))}
          </ol>
        </nav>
        <div className="topbar-side">
          <span className="topbar-tag">Algos final demo · synthetic scenario</span>
          <button type="button" className="topbar-reset" onClick={reset} title="Reset the demo to a clean start (Shift+R)">↺ Reset</button>
        </div>
      </header>

      <div className="shell-main">
        {barHidden ? null : (
          <header className="banner">
            <div className="banner-text">
              <h1>{cfg.label}</h1>
              <p>{BLURB[sectionId]}</p>
            </div>
            <div className="banner-side">
              <div className="demo-steps" role="group" aria-label="Steps">
                {cfg.steps.map((label, i) => (
                  <button key={label} type="button" className={i === step ? "on" : undefined} onClick={() => go(sectionId, i)}>
                    {i + 1}. {label}
                  </button>
                ))}
              </div>
              <span className="demo-keys">← → step · N next · H hide · Shift+R reset · K {skipAnim ? "animations off" : "animations on"}</span>
            </div>
          </header>
        )}
        <div
          className={`explorer demo${cfg.left && showLeft ? "" : " side-closed"}${cfg.right && showRight ? "" : " metrics-closed"}`}
          style={{
            "--side-width": cfg.left && showLeft ? `${leftW}px` : "0px",
            "--metrics-width": cfg.right && showRight ? `${rightW}px` : "0px",
          }}
        >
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
        <div className="demo-stage" key={`stage${runKey}`}>
          {sectionId === "concept" ? <Concept step={step} citedBy={builder.citedBy} onCite={cite} onBuild={onBuild} /> : null}

          {sectionId === "graphs" ? (
            <GraphsStage key={`graphs${runKey}`} data={data} step={step} noAnim={skipAnim} subRef={sub} locateRef={locateRef} heroRowRef={heroRowRef} variant={variant} onVariant={setVariant} variantData={variantData} />
          ) : null}

          {sectionId === "market" ? <MarketView data={data} step={step} /> : null}
          {sectionId === "portfolio" ? (
            <PortfolioView data={data} step={step} settings={settings} onCorrection={(correction) => setSettings((x) => ({ ...x, correction }))} />
          ) : null}
          {sectionId === "outlook" ? <Outlook step={step} /> : null}
        </div>

        <footer className="demo-foot">
          Synthetic demo scenario, engineered features (not findings). {sectionId === "concept" || sectionId === "graphs" ? heroNote : ""}
        </footer>
      </main>
      <div className="splitter splitter-right" aria-hidden="true" />
      <Measures key={`measures${runKey}`} data={data} category={category} onCategory={setCategory} inline />

      {fly ? createPortal(
        <FlyingPaper
          key={fly.key}
          from={fly.from}
          getTo={fly.kind === "node" ? getToNode : getToRow}
          onDone={() => flightDone(fly.kind)}
          label="m1"
          segments={hero.shares}
        />,
        document.body) : null}
        </div>
      </div>
    </div>
  );
}
