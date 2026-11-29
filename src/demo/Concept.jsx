import { useEffect, useMemo, useRef, useState } from "react";
import {
  bylineRanks, capitalSplit, GAME, payoffGrid, sharesFromDays, tradeWindow, weightedCitations,
} from "./shareMath";
import { TRAY_AUTHORS, TRAY_PAPERS } from "./sections";

const ORDINAL = ["1st", "2nd", "3rd", "4th", "5th", "6th"];
const fmt2 = (v) => (Math.abs(v) < 1e-9 ? "0" : v.toFixed(2).replace(/^0\./, "."));

/** Pointer-based drag: no library. Calls onDrop(payload, point) when released. */
function useDragger(onDrop) {
  const [ghost, setGhost] = useState(null);
  const start = (event, payload, label) => {
    if (event.button !== 0) return;
    event.preventDefault();
    setGhost({ x: event.clientX, y: event.clientY, label, kind: payload.kind });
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

const Avatar = ({ kind, label }) => <span className={`avatar avatar-${kind}`} aria-hidden="true">{label}</span>;

/** A few paper squares thrown up when a deal lands. Fires only on the change to "deal", not on first paint. */
function Burst({ fire }) {
  const bits = useMemo(() => Array.from({ length: 22 }, (_, i) => ({
    x: Math.round(Math.cos((i / 22) * Math.PI * 2) * (70 + (i % 5) * 24)),
    y: Math.round(Math.sin((i / 22) * Math.PI * 2) * (46 + (i % 4) * 20)) - 26,
    r: (i * 47) % 360,
    c: ["#000090", "#9a3412", "#3f6212", "#c9a400"][i % 4],
  })), []);
  if (!fire) return null;
  return (
    <div className="burst" aria-hidden="true">
      {bits.map((b, i) => <i key={i} style={{ "--x": `${b.x}px`, "--y": `${b.y}px`, "--r": `${b.r}deg`, background: b.c }} />)}
    </div>
  );
}

export default function Concept({ builder, setBuilder, onBuild }) {
  const { contributors, mode, citedBy, reviewer, offered } = builder;
  const reviewDays = builder.reviewDays ?? GAME.reviewDays;
  const uplift = builder.uplift ?? GAME.uplift;
  const review = builder.review || "careful";
  const sheetRef = useRef(null);
  const rowRefs = useRef({});
  const patch = (partial) => setBuilder((b) => ({ ...b, ...partial }));
  const [poked, setPoked] = useState(0);

  const insideSheet = (pt) => {
    const r = sheetRef.current?.getBoundingClientRect();
    return r && pt.x >= r.left && pt.x <= r.right && pt.y >= r.top && pt.y <= r.bottom;
  };

  const [ghost, startDrag] = useDragger((payload, pt) => {
    if (payload.kind === "reorder") {
      setBuilder((b) => {
        const from = b.contributors.findIndex((c) => c.id === payload.id);
        if (from < 0) return b;
        let to = b.contributors.length;
        for (let i = 0; i < b.contributors.length; i++) {
          const r = rowRefs.current[b.contributors[i].id]?.getBoundingClientRect();
          if (r && pt.y < r.top + r.height / 2) { to = i; break; }
        }
        const next = b.contributors.slice();
        const [moved] = next.splice(from, 1);
        next.splice(to > from ? to - 1 : to, 0, moved);
        return { ...b, contributors: next };
      });
      return;
    }
    if (!insideSheet(pt)) return;
    if (payload.kind === "author") {
      setBuilder((b) => (b.contributors.some((c) => c.id === payload.id)
        ? b
        : { ...b, contributors: [...b.contributors, { id: payload.id, name: payload.name, days: payload.days }] }));
    } else if (payload.kind === "paper") {
      setBuilder((b) => (b.citedBy.includes(payload.id) ? b : { ...b, citedBy: [...b.citedBy, payload.id] }));
    } else if (payload.kind === "reviewer") {
      patch({ reviewer: true });
    }
  });

  const authorShares = useMemo(() => sharesFromDays(contributors), [contributors]);
  const ranks = useMemo(() => bylineRanks(contributors), [contributors]);
  const refs = citedBy.map((id) => TRAY_PAPERS.find((p) => p.id === id)?.refs || 1);
  const w = weightedCitations(refs);

  const careful = review === "careful";
  const offering = reviewer && offered > 0.001;
  const shareOf = (id) => {
    const s = authorShares.find((x) => x.id === id)?.share || 0;
    return reviewer ? s * (1 - offered) : s;
  };
  const caps = capitalSplit(
    [...contributors.map((c) => ({ id: c.id, share: shareOf(c.id) })), ...(reviewer ? [{ id: "r1", share: offered }] : [])],
    w,
  );
  const capOf = (id) => caps.find((c) => c.id === id)?.capital || 0;
  const totalDays = contributors.reduce((a, c) => a + c.days, 0);
  // The game is played on this paper: the authors' total work, the reviewer's time, and the citations the paper has so far.
  // With a reviewer on board the authors give up `offered`, so everyone's share still sums to one.
  const gameParams = { ...GAME, uplift, authorWorkDays: totalDays || GAME.authorWorkDays, reviewDays, wBefore: w > 0 ? w : GAME.wBefore };
  const game = payoffGrid(offered, gameParams);
  const WINDOW = tradeWindow(gameParams);
  const shareSum = contributors.reduce((a, c) => a + shareOf(c.id), 0) + (reviewer ? offered : 0);
  const flipped = mode === "shares";

  const inWindow = offered > WINDOW[0] && offered < WINDOW[1];
  const deal = reviewer && inWindow && careful;

  // Quests and levels, all derived from what is on the page.
  const quests = [
    { id: "staff", label: "Staff the paper", done: contributors.length >= 3 },
    { id: "flip", label: "Flip to shares", done: flipped && contributors.length > 0 },
    { id: "cite", label: "Get cited", done: citedBy.length > 0 },
    { id: "hire", label: "Hire a reviewer", done: reviewer },
    { id: "deal", label: "Strike a deal", done: deal },
  ];
  const levels = [
    { n: 1, name: "Credit", done: quests[0].done && quests[1].done },
    { n: 2, name: "Cite", done: quests[2].done },
    { n: 3, name: "Trade", done: quests[3].done && quests[4].done },
  ];
  const activeLevel = (levels.find((l) => !l.done) || levels[2]).n;
  const stars = quests.filter((q) => q.done).length;

  const prevDeal = useRef(deal);
  const [burst, setBurst] = useState(0);
  useEffect(() => {
    if (deal && !prevDeal.current) {
      setBurst((n) => n + 1);
      const t = setTimeout(() => setBurst(0), 1700);
      prevDeal.current = deal;
      return () => clearTimeout(t);
    }
    prevDeal.current = deal;
    return undefined;
  }, [deal]);

  useEffect(() => {
    if (!poked) return undefined;
    const t = setTimeout(() => setPoked(0), 1100);
    return () => clearTimeout(t);
  }, [poked]);

  const setDays = (id, days) => {
    setPoked((n) => n + 1);
    setBuilder((b) => ({ ...b, contributors: b.contributors.map((c) => (c.id === id ? { ...c, days } : c)) }));
  };
  const nudge = (c, d) => setDays(c.id, Math.min(90, Math.max(0, c.days + d)));
  const remove = (kind, id) => setBuilder((b) => {
    if (kind === "author") return { ...b, contributors: b.contributors.filter((c) => c.id !== id) };
    if (kind === "paper") return { ...b, citedBy: b.citedBy.filter((p) => p !== id) };
    return { ...b, reviewer: false };
  });
  const pickCell = (offer, isCareful) => patch({ offered: offer ? (offered > 0.001 ? offered : 0.05) : 0, review: isCareful ? "careful" : "sloppy" });

  const used = new Set(contributors.map((c) => c.id));
  const hasPaper = contributors.length > 0;
  const isNE = (key) => game.equilibria.includes(key);
  const here = `${offering ? "O" : "K"}${careful ? "C" : "S"}`;

  return (
    <section className="concept game" aria-label="Concept: build a paper">
      <header className="hud">
        <ol className="levels" aria-label="Levels">
          {levels.map((l) => (
            <li key={l.n} className={`level${l.done ? " done" : ""}${l.n === activeLevel ? " now" : ""}`}>
              <span className="level-n">{l.done ? "✓" : l.n}</span>
              <span className="level-name">{l.name}</span>
            </li>
          ))}
        </ol>
        <ul className="quests" aria-label="Quests">
          {quests.map((q) => <li key={q.id} className={q.done ? "done" : ""}>{q.done ? "✓ " : ""}{q.label}</li>)}
        </ul>
        <div className="score" aria-live="polite">
          <span className="stars" title={`${stars} of 5 quests`}>{"★".repeat(stars)}<span>{"★".repeat(5 - stars)}</span></span>
          <span className={`meter${hasPaper && Math.abs(shareSum - 1) < 1e-6 ? " ok" : ""}`}>shares <b>{hasPaper ? fmt2(shareSum) : "0"}</b>/1</span>
          <span className="meter">capital <b key={w.toFixed(2)}>{fmt2(w)}</b> ◈</span>
        </div>
      </header>

      <div className="game-body">
        <aside className="deck" aria-label="Deck">
          <h3>Authors</h3>
          {TRAY_AUTHORS.map((a, i) => (
            <button
              key={a.id}
              type="button"
              className={`card card-author${used.has(a.id) ? " is-used" : ""}`}
              disabled={used.has(a.id)}
              onPointerDown={(e) => startDrag(e, { kind: "author", ...a }, a.name)}
            >
              <Avatar kind="author" label={i + 1} />
              <span className="card-text"><b>{a.name}</b><small>writes · {a.days} d</small></span>
            </button>
          ))}
          <h3>Reviewer</h3>
          <button
            type="button"
            className={`card card-reviewer${reviewer ? " is-used" : ""}`}
            disabled={reviewer}
            onPointerDown={(e) => startDrag(e, { kind: "reviewer" }, "Reviewer 1")}
          >
            <Avatar kind="reviewer" label="R" />
            <span className="card-text"><b>Reviewer 1</b><small>reviews · paid in shares</small></span>
          </button>
          <h3>Papers that cite</h3>
          {TRAY_PAPERS.map((p) => (
            <button
              key={p.id}
              type="button"
              className={`card card-paper${citedBy.includes(p.id) ? " is-used" : ""}`}
              disabled={citedBy.includes(p.id)}
              onPointerDown={(e) => startDrag(e, { kind: "paper", ...p }, p.name)}
            >
              <span className="refdots" aria-hidden="true">{Array.from({ length: Math.min(p.refs, 10) }, (_, i) => <i key={i} />)}</span>
              <span className="card-text"><b>{p.name}</b><small>{p.refs} reference{p.refs === 1 ? "" : "s"} · gives {fmt2(1 / p.refs)} each</small></span>
            </button>
          ))}
        </aside>

        <div className="table">
          <div className="pages" ref={sheetRef} data-sheet>
            {/* ───────── page 1: how it works today ───────── */}
            <article className="page page-today" aria-label="Today">
              <header className="page-head"><span className="tag tag-today">Today</span><span className="journal">Journal X · Vol. 1</span></header>
              <h4 className="paper-title">A Study of Something Useful</h4>
              {!hasPaper ? (
                <p className="byline byline-empty">Drag authors from the deck onto the paper.</p>
              ) : (
                <p className="byline" aria-label="Authors">
                  {contributors.map((c, i) => (
                    <span key={c.id} className="by-name">
                      {c.name}
                      {i < contributors.length - 2 ? ", " : i === contributors.length - 2 ? " and " : ""}
                    </span>
                  ))}
                </p>
              )}
              <div className="abstract" aria-hidden="true"><i /><i /><i className="short" /></div>
              {hasPaper ? <p className="byline-note">Listed {contributors.map((_, i) => ORDINAL[i]).join(", ")}. The order is all a byline records; contribution sizes are not.</p> : null}
              <dl className="facts">
                <div><dt>Citations</dt><dd key={citedBy.length}>{citedBy.length}<small> a count</small></dd></div>
                <div><dt>Reviewer</dt><dd>{reviewer ? <>acknowledged <small>in a footnote</small></> : <small>none yet</small>}</dd></div>
              </dl>
              <p className={`ignored${poked ? " on" : ""}`}>The times you set do not change this page.</p>
            </article>

            {/* ───────── page 2: the same paper in Liberata ───────── */}
            <article className={`page page-lib${flipped ? " is-open" : " is-locked"}`} aria-label="Liberata">
              <header className="page-head"><span className="tag tag-lib">Liberata</span><span className="journal">the same paper</span></header>
              <h4 className="paper-title">A Study of Something Useful</h4>
              <div className="abstract" aria-hidden="true"><i /><i /><i className="short" /></div>
              {hasPaper ? (
                <ul className="credits">
                  {contributors.map((c, i) => (
                    <li key={c.id}>
                      <Avatar kind="author" label={TRAY_AUTHORS.findIndex((a) => a.id === c.id) + 1} />
                      <span className="who">{c.name}</span>
                      <span className="share" key={`s${shareOf(c.id).toFixed(3)}`}>{fmt2(shareOf(c.id))}</span>
                      <span className={`cap${citedBy.length ? "" : " dim"}`} key={`c${capOf(c.id).toFixed(3)}`}>{fmt2(capOf(c.id))} ◈</span>
                      <span className="mini"><i className={`m${i % 4}`} style={{ width: `${Math.round(shareOf(c.id) * 100)}%` }} /></span>
                    </li>
                  ))}
                  {reviewer ? (
                    <li className="is-reviewer">
                      <Avatar kind="reviewer" label="R" />
                      <span className="who">Reviewer 1</span>
                      <span className="share">{fmt2(offered)}</span>
                      <span className="cap">{fmt2(capOf("r1"))} ◈</span>
                      <span className="mini"><i className="mr" style={{ width: `${Math.round(offered * 100)}%` }} /></span>
                    </li>
                  ) : null}
                </ul>
              ) : <p className="drop-hint">Shares appear here.</p>}
              {hasPaper ? (
                <div className="bar" role="img" aria-label="Shares, summing to one">
                  {contributors.map((c, i) => (
                    <span key={c.id} className={`seg-${i % 4}`} style={{ flex: shareOf(c.id) || 0.0001 }}>{fmt2(shareOf(c.id))}</span>
                  ))}
                  {reviewer ? <span className="seg-r" style={{ flex: offered || 0.0001 }}>{fmt2(offered)}</span> : null}
                </div>
              ) : null}
              <dl className="facts">
                <div><dt>Weighted citations</dt><dd key={w.toFixed(2)}>{fmt2(w)}<small> each citing paper gives 1 ÷ its references</small></dd></div>
              </dl>
              {!flipped ? (
                <div className="cover">
                  <span className="lock" aria-hidden="true">🔒</span>
                  <p>Same paper, a different record.</p>
                  <button type="button" className="flip" onClick={() => patch({ mode: "shares" })}>Flip to Liberata</button>
                </div>
              ) : null}
            </article>
          </div>

          <div className="desk">
            <section className="worklog" aria-label="Work log">
              <h3>Work log <small>working days each person spent (a few months of work) · Liberata uses them, today ignores them</small></h3>
              {!hasPaper ? <p className="drop-hint">Nobody on the paper yet.</p> : (
                <ol className="rows">
                  {contributors.map((c) => (
                    <li key={c.id} ref={(el) => { rowRefs.current[c.id] = el; }} className="row">
                      <span className="handle" title="Drag to reorder the byline" onPointerDown={(e) => startDrag(e, { kind: "reorder", id: c.id }, c.name)}>⋮⋮</span>
                      <Avatar kind="author" label={TRAY_AUTHORS.findIndex((a) => a.id === c.id) + 1} />
                      <span className="who">{c.name}</span>
                      <button type="button" className="step" aria-label={`Fewer days for ${c.name}`} onClick={() => nudge(c, -5)}>−</button>
                      <input type="range" min="0" max="90" step="1" value={c.days} aria-label={`Days spent by ${c.name}`} onChange={(e) => setDays(c.id, Number(e.target.value))} />
                      <button type="button" className="step" aria-label={`More days for ${c.name}`} onClick={() => nudge(c, 5)}>+</button>
                      <output>{c.days} d</output>
                      <button type="button" className="x" aria-label={`Remove ${c.name}`} onClick={() => remove("author", c.id)}>×</button>
                    </li>
                  ))}
                  {reviewer ? (
                    <li className="row row-reviewer">
                      <span className="handle" />
                      <Avatar kind="reviewer" label="R" />
                      <span className="who">Reviewer 1</span>
                      <button type="button" className="step" aria-label="Offer fewer shares" onClick={() => patch({ offered: Math.max(0, Math.round((offered - 0.01) * 1000) / 1000) })}>−</button>
                      <input type="range" min="0" max="0.2" step="0.005" value={offered} aria-label="Shares offered to the reviewer" onChange={(e) => patch({ offered: Number(e.target.value) })} />
                      <button type="button" className="step" aria-label="Offer more shares" onClick={() => patch({ offered: Math.min(0.2, Math.round((offered + 0.01) * 1000) / 1000) })}>+</button>
                      <output>{(offered * 100).toFixed(1)}%</output>
                      <button type="button" className="x" aria-label="Remove Reviewer 1" onClick={() => remove("reviewer")}>×</button>
                    </li>
                  ) : null}
                  {reviewer ? (
                    <li className="row row-reviewer-time">
                      <span className="handle" />
                      <span className="who who-sub">review time</span>
                      <button type="button" className="step" aria-label="Fewer review days" onClick={() => patch({ reviewDays: Math.max(0.5, reviewDays - 0.5) })}>−</button>
                      <input type="range" min="0.5" max="10" step="0.5" value={reviewDays} aria-label="Days a careful review takes" onChange={(e) => patch({ reviewDays: Number(e.target.value) })} />
                      <button type="button" className="step" aria-label="More review days" onClick={() => patch({ reviewDays: Math.min(10, reviewDays + 0.5) })}>+</button>
                      <output>{reviewDays} d</output>
                      <span className="x-gap" />
                    </li>
                  ) : null}
                </ol>
              )}
              {citedBy.length ? (
                <p className="cited-by">Cited by: {citedBy.map((id) => {
                  const p = TRAY_PAPERS.find((x) => x.id === id);
                  return <span key={id} className="pill">{p.name} <small>{p.refs} ref{p.refs === 1 ? "" : "s"}</small><button type="button" aria-label={`Remove ${p.name}`} onClick={() => remove("paper", id)}>×</button></span>;
                })}</p>
              ) : null}
              <small className="proxy">Shares from time spent is an illustration: in Liberata the authors agree shares at submission.</small>
            </section>

            {reviewer ? (
              <section className="board" aria-label="The trade as a game">
                <h3>The trade is a game <small>illustrative · capital, authors | reviewer · click a square</small></h3>
                <label className="uplift">
                  A careful review raises the paper’s capital by
                  <input type="range" min="0.05" max="0.3" step="0.05" value={uplift} aria-label="Quality gain from a careful review" onChange={(e) => patch({ uplift: Number(e.target.value) })} />
                  <b>{Math.round(uplift * 100)}%</b> <small>assumption</small>
                </label>
                <div className="grid2">
                  <span />
                  <span className="colhead">Reviewer is careful</span>
                  <span className="colhead">Reviewer is sloppy</span>
                  {[["O", "Authors offer shares"], ["K", "Authors keep them"]].map(([a, label]) => (
                    <FragmentRow key={a}>
                      <span className="rowhead">{label}</span>
                      {[["C", true], ["S", false]].map(([r, isC]) => {
                        const key = a + r;
                        const cell = game.cells[key];
                        const ne = isNE(key);
                        return (
                          <button
                            key={key}
                            type="button"
                            className={`cell${key === here ? " here" : ""}${ne ? " ne" : ""}`}
                            onClick={() => pickCell(a === "O", isC)}
                            aria-label={`${label}, reviewer ${isC ? "careful" : "sloppy"}`}
                          >
                            <span className={`pay${game.authorBR[r] === a ? " br" : ""}`}>{cell.authors.toFixed(2)}</span>
                            <span className="bar-sep">|</span>
                            <span className={`pay${game.reviewerBR[a] === r ? " br" : ""}`}>{cell.reviewer.toFixed(2)}</span>
                            {ne ? <em>stable</em> : null}
                            {key === here ? <i className="token" aria-hidden="true" /> : null}
                          </button>
                        );
                      })}
                    </FragmentRow>
                  ))}
                </div>
                <p className="board-note">
                  <u>Underlined</u> = best reply to the other side. Two outcomes are stable: <b>offer + careful</b> and <b>keep + sloppy</b>.
                  The share is paid only for a careful review. The reviewer needs a share of at least review time ÷ the authors’ time
                  (<b>{reviewDays} ÷ {gameParams.authorWorkDays} = {(WINDOW[0] * 100).toFixed(1)}%</b>), and the authors give at most <b>{(WINDOW[1] * 100).toFixed(1)}%</b>, because a
                  careful review is assumed to raise the paper’s capital by {Math.round(uplift * 100)}% (an assumption, not a finding). At <b>{(game.s * 100).toFixed(1)}%</b> the deal {game.equilibria.includes("OC") ? "holds" : "does not hold"}.
                </p>
                <p className={`verdict${deal ? " win" : ""}`} aria-live="polite">{deal ? "DEAL: both sides do better" : (offering ? (inWindow ? "A sloppy review is not paid. Switch to careful." : (offered <= WINDOW[0] ? "Too little: the review costs the reviewer more than the share pays." : "Too much: the authors would rather keep their shares.")) : "No deal: authors keep all the shares")}</p>
              </section>
            ) : null}
          </div>

          <div className="sheet-actions">
            <button type="button" className="build" onClick={() => onBuild(sheetRef.current?.getBoundingClientRect())}>
              Build the market ›
            </button>
          </div>
          {deal ? <div className="stamp" key={`st${burst}`} aria-hidden="true">DEAL!</div> : null}
          <Burst fire={burst > 0} key={`b${burst}`} />
        </div>
      </div>

      {ghost ? <div className={`ghost ghost-${ghost.kind}`} style={{ left: ghost.x, top: ghost.y }}>{ghost.label}</div> : null}
    </section>
  );
}

/** Renders its children without a wrapper box so they sit in the parent grid. */
function FragmentRow({ children }) {
  return <>{children}</>;
}
