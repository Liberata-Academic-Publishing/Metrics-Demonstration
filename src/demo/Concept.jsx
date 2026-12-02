import { createPortal } from "react-dom";
import { useRef, useState } from "react";
import { citingWeight, sharesFromDays } from "./shareMath";
import { CITING_EXAMPLES, presetFor } from "./sections";

// The Concept page follows the presenter's script one idea per step. The clicker (or the step buttons) moves it on;
// the one thing the presenter does by hand is drag the citing paper onto the paper on the Citations step.
//  0 Byline · 1 Citations · 2 Shares · 3 Credit · 4 Weighting · 5 Review

const ORDINAL = ["1st", "2nd", "3rd", "4th", "5th"];
const pct = (v) => `${Number((v * 100).toFixed(1))}%`;
/** 0.5 -> "0.50", 0.475 -> "0.475", 1 -> "1.00": two decimals, three when the third is not zero. */
/** ["Paper X"] -> "Paper X"; two -> "Paper X and Paper Y"; three -> "Paper X, Paper Y and Paper Z". */
const joinNames = (names) => (names.length < 2 ? names.join("") : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`);
const credit = (v) => (Math.round(v * 1000) / 1000).toFixed(3).replace(/0$/, "");

/** Pointer-based drag, no library. Calls onDrop(payload, point) when the card is let go. */
function useDragger(onDrop) {
  const [ghost, setGhost] = useState(null);
  const start = (event, payload) => {
    if (event.button !== 0) return;
    event.preventDefault();
    setGhost({ x: event.clientX, y: event.clientY, label: payload.name });
    const move = (ev) => setGhost((g) => (g ? { ...g, x: ev.clientX, y: ev.clientY } : g));
    const up = (ev) => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
      setGhost(null);
      if (ev.type === "pointerup") onDrop(payload, { x: ev.clientX, y: ev.clientY });
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
  };
  return [ghost, start];
}

/** The shares as a pie: one slice per holder, clockwise from twelve o'clock, a 2px surface gap between slices. */
function SharePie({ slices, size = 200 }) {
  const c = size / 2;
  const r = c - 2;
  const at = (a) => `${(c + r * Math.cos(a)).toFixed(2)},${(c + r * Math.sin(a)).toFixed(2)}`;
  let from = -Math.PI / 2;
  return (
    <svg className="cs-pie" viewBox={`0 0 ${size} ${size}`} role="img"
      aria-label={`Shares of the paper: ${slices.map((s) => `${s.name} ${pct(s.share)}`).join(", ")}`}>
      {slices.map((s) => {
        const to = from + s.share * 2 * Math.PI;
        const d = s.share > 0.9999
          ? `M${c},${c - r} A${r},${r} 0 1 1 ${c - 0.01},${c - r} Z`
          : `M${c},${c} L${at(from)} A${r},${r} 0 ${to - from > Math.PI ? 1 : 0} 1 ${at(to)} Z`;
        from = to;
        return <path key={s.id} d={d} className={s.tone}><title>{`${s.name}: ${pct(s.share)}`}</title></path>;
      })}
    </svg>
  );
}

export default function Concept({ step, citedBy, onCite, onBuild }) {
  const sheetRef = useRef(null);
  const paper = presetFor(step);
  const authors = paper.contributors;
  const offer = paper.reviewer ? paper.offered : 0;
  const baseShares = sharesFromDays(authors);
  const holders = [
    ...authors.map((a, i) => ({ id: a.id, name: a.name, tone: `cs-s${i}`, share: baseShares[i].share * (1 - offer) })),
    ...(paper.reviewer ? [{ id: "r1", name: "Reviewer 1", tone: "cs-sr", share: offer }] : []),
  ];
  const maxDays = Math.max(...authors.map((a) => a.days));
  const showShares = step >= 2;
  const showCredit = step >= 3;
  // The papers dragged in so far. Each gives one academic credit split over its own reference list (Paper X cites only
  // this paper, so it gives a full 1.00), and each counts as one citation for every author today.
  const citing = citedBy.map((name) => CITING_EXAMPLES.find((p) => p.name === name)).filter(Boolean);
  const cited = citing.length > 0;
  const count = citing.length;
  const received = citing.reduce((sum, p) => sum + citingWeight(p.refs), 0);
  const citers = joinNames(citing.map((p) => p.name));
  // Papers to drag in: only Paper X, in a tray under the pages on Citations. Paper Y and Z are dragged from the
  // Weighting card's own tiles.
  const tray = step === 1 ? CITING_EXAMPLES.slice(0, 1).filter((p) => !citedBy.includes(p.name)) : [];

  const [ghost, startDrag] = useDragger((p, pt) => {
    const r = sheetRef.current?.getBoundingClientRect();
    if (r && pt.x >= r.left && pt.x <= r.right && pt.y >= r.top && pt.y <= r.bottom) onCite(p.name);
  });

  return (
    <section className={`concept cs${step >= 4 ? " cs-fill" : ""}`} aria-label="Concept">
      <div className={`pages${ghost ? " is-dropping" : ""}`} ref={sheetRef} data-sheet>
        {/* ───────── page 1: how it works today ───────── */}
        <article className="page page-today cs-today" aria-label="Today">
          <header className="page-head"><span className="tag tag-today">Today</span><span className="journal">Journal X · Vol. 1</span></header>
          <h4 className="paper-title">A Study of Something Useful</h4>
          <p className="byline">Author 1, Author 2 and Author 3</p>
          <div className="cs-table">
          <div className="cs-item cs-colhead" aria-hidden="true">
            <span>Order</span><span /><span>Days of work</span><span /><span>{cited ? "Reward" : ""}</span>
          </div>
          <ol className="cs-list">
            {authors.map((a, i) => (
              <li key={a.id} className="cs-item">
                <span className="cs-pos">{ORDINAL[i]}</span>
                <span className="cs-name">{a.name}</span>
                <span className="cs-days"><i style={{ width: `${(a.days / maxDays) * 100}%` }} /></span>
                <span className="cs-num">{a.days} days</span>
                <span key={`n${count}`} className={`cs-cite${cited ? "" : " is-off"}`}>{count === 1 ? "1 citation" : `${count} citations`}</span>
              </li>
            ))}
          </ol>
          </div>
          <p className="cs-note">
            {cited
              ? <>Cited by {citers}. <b>Every author gets the same reward: {count === 1 ? "one citation" : `${count} citations`}.</b></>
              : <>The byline keeps the order of the names. It does not record how much each author did.</>}
          </p>
          {paper.reviewer ? <p className="cs-note cs-footnote cs-appear">Reviewer 1: <b>unpaid, and no reward.</b></p> : null}
        </article>

        {/* ───────── page 2: the same paper in Liberata ───────── */}
        <article className="page page-lib cs-lib" aria-label="Liberata">
          <header className="page-head"><span className="tag tag-lib">Liberata</span><span className="journal">the same paper</span></header>
          <h4 className="paper-title">A Study of Something Useful</h4>
          {showShares ? (
            <>
              <div className="cs-split">
                <div className="cs-table">
                  <div className="cs-item cs-colhead" aria-hidden="true">
                    <span /><span /><span>Share</span><span>{showCredit ? "Credit" : ""}</span>
                  </div>
                  <ul className="cs-list">
                    {holders.map((h) => (
                      <li key={h.id} className="cs-item cs-appear">
                        <span className={`cs-dot ${h.tone}`} />
                        <span className="cs-name">{h.name}</span>
                        <span className="cs-share" key={`s${h.share}`}>{pct(h.share)}</span>
                        <span className="cs-credit" key={`c${showCredit}${h.share}${received}`}>{showCredit ? credit(h.share * received) : ""}</span>
                      </li>
                    ))}
                  </ul>
                </div>
                <SharePie slices={holders} />
              </div>
              <p className="cs-note">
                {showCredit
                  ? count === 1
                    ? <>Cited by {citers}: <b>{received === 1 ? "1" : credit(received)} academic credit</b>, split by the shares.</>
                    : <>Cited by {citers}: <b>{credit(received)} academic credit</b> ({citing.map((p) => credit(citingWeight(p.refs))).join(" + ")}), split by the shares.</>
                  : <>Shares add up to 100%, like ownership of a company.</>}
              </p>
            </>
          ) : (
            <div className="cs-locked">Same paper, a different record.</div>
          )}
        </article>
      </div>

      {tray.length ? (
        <div className="cs-tray">
          {tray.map((p) => (
            <button key={p.name} type="button" className="card card-paper" onPointerDown={(e) => startDrag(e, p)}>
              <span className="refdots" aria-hidden="true">{Array.from({ length: p.refs }, (_, i) => <i key={i} />)}</span>
              <span className="card-text"><b>{p.name}</b><small>cites {p.refs} paper{p.refs === 1 ? "" : "s"}</small></span>
            </button>
          ))}
          <span className="cs-hint">Drag {tray[0].name} onto the paper to cite it.</span>
        </div>
      ) : null}

      {step === 4 ? (
        <section className="cs-card" aria-label="What one citation is worth">
          <h3>What one citation is worth</h3>
          <p>
            Each citing paper gives out one academic credit, split evenly across the papers it cites.
            {CITING_EXAMPLES.some((p) => !citedBy.includes(p.name)) ? " Drag a paper onto ours to cite it." : ""}
          </p>
          <div className="cs-examples">
            {CITING_EXAMPLES.map((p) => {
              const isCited = citedBy.includes(p.name);
              const body = (
                <>
                  <span className="cs-refs" aria-hidden="true">
                    {Array.from({ length: p.refs }, (_, i) => <i key={i} className={i === 0 ? "is-us" : ""} />)}
                  </span>
                  <span><b>{p.name}</b><small>{isCited ? "✓ cites ours" : `cites ${p.refs} paper${p.refs === 1 ? "" : "s"}`}</small></span>
                  <span className="cs-gives">{credit(citingWeight(p.refs))}</span>
                </>
              );
              // A paper not yet citing ours can be dragged straight from here onto the paper.
              return isCited
                ? <div key={p.name} className="cs-example is-cited">{body}</div>
                : <button key={p.name} type="button" className="cs-example is-free" onPointerDown={(e) => startDrag(e, p)}>{body}</button>;
            })}
          </div>
        </section>
      ) : null}

      {step >= 5 ? (
        <section className="cs-card" aria-label="Peer review">
          <h3>Peer review</h3>
          <div className="cs-offer">
            <span className="cs-dot cs-dot-lg cs-sr" aria-hidden="true" />
            <span className="cs-offer-text">Offer to Reviewer 1: <b>{pct(paper.offered)} of the paper</b></span>
            <span className="cs-accepted">✓ Accepted</span>
          </div>
          <p>Each author gives up {pct(paper.offered)} of their own share, so the shares still add up to 100%. The same offer works for replication studies.</p>
        </section>
      ) : null}

      <div className="sheet-actions">
        <button type="button" className="build" onClick={() => onBuild(sheetRef.current?.getBoundingClientRect())}>
          Build the market ›
        </button>
      </div>

      {ghost ? createPortal(<div className="ghost ghost-paper" style={{ left: ghost.x, top: ghost.y }}>{ghost.label}</div>, document.body) : null}
    </section>
  );
}
