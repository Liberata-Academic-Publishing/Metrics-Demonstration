import { createPortal } from "react-dom";
import { useRef, useState } from "react";
import { citingWeight, GAME, sharesFromDays, tradeWindow } from "./shareMath";
import { AUTHOR_POOL, CITING_EXAMPLES, MAX_DAYS, MAX_OFFER, MAX_REVIEWERS } from "./sections";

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

export default function Concept({ step, builder, setBuilder, onCite, onBuild }) {
  const sheetRef = useRef(null);
  const docRef = useRef(null);
  const authors = builder.contributors;
  const nRev = builder.reviewers;
  const offered = builder.offered;
  const revNames = Array.from({ length: nRev }, (_, i) => `Reviewer ${i + 1}`);
  const offer = nRev * offered;
  const patch = (partial) => setBuilder((b) => ({ ...b, ...partial }));
  // Who is on the paper: the pool keeps Author 1..5 in order, so the byline order follows the numbers.
  const toggleAuthor = (a) => setBuilder((b) => {
    const on = b.contributors.some((c) => c.id === a.id);
    if (on && b.contributors.length === 1) return b;
    const next = on ? b.contributors.filter((c) => c.id !== a.id) : [...b.contributors, { ...a }];
    return { ...b, contributors: AUTHOR_POOL.map((x) => next.find((c) => c.id === x.id)).filter(Boolean) };
  });
  const setDays = (id, days) => setBuilder((b) => ({ ...b, contributors: b.contributors.map((c) => (c.id === id ? { ...c, days } : c)) }));
  const toggleReviewer = (i) => patch({ reviewers: nRev === i + 1 ? i : i + 1, auto: false });
  const baseShares = sharesFromDays(authors);
  const holders = [
    ...authors.map((a, i) => ({ id: a.id, name: a.name, tone: `cs-s${AUTHOR_POOL.findIndex((x) => x.id === a.id)}`, share: baseShares[i].share * (1 - offer) })),
    ...revNames.map((name, i) => ({ id: `r${i + 1}`, name, tone: i === 0 ? "cs-sr" : "cs-sr2", share: offered })),
  ];
  const showShares = step >= 2;
  const showCredit = step >= 3;
  const names = authors.map((a) => a.name);
  // The papers dragged in so far. Each gives one academic credit split over its own reference list (Paper X cites only
  // this paper, so it gives a full 1.00), and each counts as one citation for every author today.
  const citedBy = builder.citedBy;
  const citing = citedBy.map((name) => CITING_EXAMPLES.find((p) => p.name === name)).filter(Boolean);
  const cited = citing.length > 0;
  const count = citing.length;
  const received = citing.reduce((sum, p) => sum + citingWeight(p.refs), 0);
  const citers = joinNames(citing.map((p) => p.name));
  // The deal (paper section 2.4): the reviewer's time must be worth less than the share offered, and the authors give at most what a careful review adds.
  const totalDays = authors.reduce((sum, a) => sum + a.days, 0);
  const [needs, gives] = tradeWindow({ ...GAME, authorWorkDays: Math.max(1, totalDays), reviewDays: builder.reviewDays });
  const deal = offered > needs && offered < gives;
  // Papers to drag in: only Paper X, in a tray under the pages on Citations. Paper Y and Z are dragged from the
  // Weighting card's own tiles.
  const tray = step === 1 ? CITING_EXAMPLES.slice(0, 1).filter((p) => !citedBy.includes(p.name)) : [];

  const [ghost, startDrag] = useDragger((p, pt) => {
    const r = sheetRef.current?.getBoundingClientRect();
    if (r && pt.x >= r.left && pt.x <= r.right && pt.y >= r.top && pt.y <= r.bottom) onCite(p.name);
  });

  return (
    <section className={`concept cs${step >= 4 ? " cs-fill" : ""}`} aria-label="Concept">
      {/* Who is on the example paper: set up here, outside both systems, so neither page looks like it owns the choice. */}
      <div className="cs-setup" role="group" aria-label="Set up the example paper">
        <div className="cs-pick" role="group" aria-label="Authors on the paper">
          <span>Authors</span>
          {AUTHOR_POOL.map((a) => {
            const on = authors.some((c) => c.id === a.id);
            return <button key={a.id} type="button" className={`cs-chip${on ? " on" : ""}`} aria-pressed={on} onClick={() => toggleAuthor(a)}>{a.name.replace("Author ", "A")}</button>;
          })}
        </div>
        <div className="cs-pick" role="group" aria-label="Reviewers on the paper">
          <span>Reviewers</span>
          {Array.from({ length: MAX_REVIEWERS }, (_, i) => (
            <button key={i} type="button" className={`cs-chip${nRev > i ? " on" : ""}`} aria-pressed={nRev > i} onClick={() => toggleReviewer(i)}>{`R${i + 1}`}</button>
          ))}
        </div>
      </div>
      {/* Each system shows two things: the paper as it actually looks (a document with only its title and byline), and,
          outside it, what stands behind that byline. */}
      <div className={`cs-stage${ghost ? " is-dropping" : ""}`} ref={sheetRef}>
        {/* ───────── how it works today ───────── */}
        <section className="cs-col cs-today" aria-label="Today">
          <header className="cs-colname"><span className="tag tag-today">Today</span></header>
          <article className="cs-doc" aria-label="The paper today">
            <div className="cs-sheet">
              <span className="cs-running">Journal X · Vol. 1</span>
              <h4 className="paper-title">A Study of Something Useful</h4>
              <p className="byline">{joinNames(names)}</p>
              <span className="cs-text" aria-hidden="true" />
            </div>
          </article>
          <div className="cs-facts">
            <div className="cs-table">
              <div className="cs-item cs-colhead" aria-hidden="true">
                <span>Order</span><span /><span>Days of work</span><span /><span>{cited ? "Reward" : ""}</span>
              </div>
              <ol className="cs-list">
                {authors.map((a, i) => (
                  <li key={a.id} className="cs-item">
                    <span className="cs-pos">{ORDINAL[i]}</span>
                    <span className="cs-name">{a.name}</span>
                    <input className="cs-range" type="range" min="1" max={MAX_DAYS} step="1" value={a.days} aria-label={`${a.name}: days of work`}
                      style={{ "--p": `${(a.days / MAX_DAYS) * 100}%` }} onChange={(e) => setDays(a.id, Number(e.target.value))} />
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
            {nRev ? <p className="cs-note cs-footnote cs-appear">{joinNames(revNames)}: <b>unpaid, and no reward.</b></p> : null}
          </div>
        </section>

        {/* ───────── the same paper in Liberata ───────── */}
        <section className="cs-col cs-lib" aria-label="Liberata">
          <header className="cs-colname"><span className="tag tag-lib">Liberata</span><span className="journal">the same paper</span></header>
          <article className="cs-doc" aria-label="The paper in Liberata" ref={docRef} data-sheet>
            <div className="cs-sheet">
              <span className="cs-running">Liberata</span>
              <h4 className="paper-title">A Study of Something Useful</h4>
              {/* The Liberata byline: only the authors, each with their share (a decimal) as a superscript (as in the paper's own author line).
                  Reviewers hold shares too, but they are not on the byline. */}
              {showShares ? (
                <p className="byline byline-lib cs-appear" aria-label={`Byline with shares: ${holders.slice(0, authors.length).map((h) => `${h.name} ${credit(h.share)}`).join(", ")}`}>
                  {authors.map((a, i) => (
                    <span key={a.id}>
                      {i > 0 ? (i === authors.length - 1 ? " and " : ", ") : ""}
                      <span className="by-name">{a.name}<sup key={holders[i].share}>{credit(holders[i].share)}</sup></span>
                    </span>
                  ))}
                </p>
              ) : null}
              <span className="cs-text" aria-hidden="true" />
            </div>
          </article>
          <div className="cs-facts">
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
          </div>
        </section>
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
          {nRev ? (
            <>
              <div className="cs-offer">
                <label className="cs-slider">
                  <span>Offer to each reviewer: <b>{pct(offered)} of the paper</b></span>
                  <input className="cs-range" type="range" min="0" max={MAX_OFFER * 100} step="0.5" value={offered * 100}
                    style={{ "--p": `${(offered / MAX_OFFER) * 100}%` }} onChange={(e) => patch({ offered: Number(e.target.value) / 100 })} />
                </label>
                <label className="cs-slider">
                  <span>Review effort: <b>{builder.reviewDays} day{builder.reviewDays === 1 ? "" : "s"}</b></span>
                  <input className="cs-range" type="range" min="1" max="20" step="1" value={builder.reviewDays}
                    style={{ "--p": `${((builder.reviewDays - 1) / 19) * 100}%` }} onChange={(e) => patch({ reviewDays: Number(e.target.value) })} />
                </label>
                {deal ? <span className="cs-accepted">✓ Accepted</span> : <span className="cs-accepted no">✗ No deal</span>}
              </div>
              <p>
                {deal
                  ? <>Each author gives up {pct(offered)} of their own share, so the shares still add up to 100%. The same offer works for replication studies.</>
                  : offered <= needs
                    ? <>Too little: a {builder.reviewDays}-day review of {totalDays} days of work is worth {pct(needs)}, so the reviewer says no.</>
                    : <>Too much: authors give up to {pct(gives)}, the most a careful review is expected to add.</>}
              </p>
            </>
          ) : <p>Add a reviewer (R1 or R2) on the Liberata page to offer a share.</p>}
        </section>
      ) : null}

      <div className="sheet-actions">
        <button type="button" className="build" onClick={() => onBuild(docRef.current?.getBoundingClientRect())}>
          Build the market ›
        </button>
      </div>

      {ghost ? createPortal(<div className="ghost ghost-paper" style={{ left: ghost.x, top: ghost.y }}>{ghost.label}</div>, document.body) : null}
    </section>
  );
}
