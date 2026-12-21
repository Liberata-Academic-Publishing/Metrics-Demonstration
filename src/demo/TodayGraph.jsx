import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { todayScene } from "./todayScene";
import "./todayGraph.css";

/**
 * The Graphs "Today" and "Shares" steps, one picture that stays on screen.
 *  Today:  a web of papers. Counted: every arrow is 1. Weighted: each paper splits 1 over its references, w is the sum.
 *  Shares: the web shrinks, every paper but m1, X and Y fades and blurs, and their contributors grow out of them with
 *          their share. The next arrow press (`matrix`) slides the picture left and brings in the shares
 *          matrix, which holds the same numbers.
 *  Capital (stage 2): the same picture and matrix. Everything but the three paper nodes blurs out, each node gets its
 *          w, then each w flies from its node to its row of the matrix and sweeps along it, turning every entry into
 *          share x w. Then the people come back with their capital.
 *          The next press (`full`) shows the whole capital matrix (the paper's eq. 26): rows and columns are papers, then
 *          authors, reviewers, replicators. The condensed matrix moves into its top-right block, the zero blocks appear,
 *          and a copy folds across the main diagonal into the bottom-left: its transpose.
 */
const W = 800;
const H = 500;
// A web around m1: the three citing papers sit around it, and each one's other references sit beyond it, so every arrow
// points into open space and no two lines cross. `lab` says which side of the circle the name goes on, away from the lines.
const SPOTS = {
  m1: { x: 400, y: 240, lab: "below" },
  X: { x: 400, y: 75, lab: "above" },
  Y: { x: 200, y: 150, lab: "left" },
  W: { x: 620, y: 130, lab: "right" },
  Z: { x: 600, y: 320, lab: "right" },
  T: { x: 170, y: 350, lab: "left" },
  U: { x: 280, y: 440, lab: "below" },
  V: { x: 680, y: 430, lab: "below" },
};
const SHARE_LAB = { m1: "left", X: "below", Y: "right" };
const f2 = (v) => (Math.abs(v) < 0.005 ? "" : v.toFixed(2).replace(/^0\./, "."));
const pt = (x, y) => `${x.toFixed(1)},${y.toFixed(1)}`;
const pct = (v) => `${Math.round(v * 100)}%`;
const ROLES = [["author", "Authors", "A"], ["reviewer", "Peer reviewers", "P"], ["replicator", "Replicators", "R"]];

/** Each focus paper's people fan out from it, pointing away from the middle of the three focus papers. */
function placePeople(scene) {
  const pink = scene.focus;
  const cx = pink.reduce((a, id) => a + SPOTS[id].x, 0) / pink.length;
  const cy = pink.reduce((a, id) => a + SPOTS[id].y, 0) / pink.length;
  return scene.people.map((person, i) => {
    const mine = scene.people.filter((q) => q.paper === person.paper);
    const k = mine.indexOf(person);
    const { x: px, y: py } = SPOTS[person.paper];
    const a = Math.atan2(py - cy, px - cx) + (k - (mine.length - 1) / 2) * 0.55;
    const r = 120;
    return { ...person, i, x: px + r * Math.cos(a), y: py + r * Math.sin(a), ux: Math.cos(a), uy: Math.sin(a) };
  });
}

/**
 * The shares matrix in the original's form and styling (GraphScene's NeighbourhoodMatrix: rows m1, X, Y; every
 * contributor under every role, empty columns included). With `capital` on, each row's w floats along the row and turns
 * every share into share x w; the last column becomes w.
 */
function TgMatrix({ scene, capital }) {
  const rows = scene.focus.map((id) => scene.papers.find((p) => p.id === id));
  const cols = ROLES.flatMap(([role]) => scene.contributors.map((c) => ({ role, label: c.label, key: `${role}-${c.person}`, person: c.person })));
  const val = (p, c) => scene.people.filter((x) => x.paper === p.id && x.person === c.person && x.role === c.role).reduce((a, x) => a + x.share, 0);
  const cells = rows.map((p) => cols.map((c) => val(p, c)));
  const maxS = Math.max(...cells.flat());
  const maxC = Math.max(...rows.flatMap((p, i) => cells[i].map((v) => v * p.w)));
  const n = scene.contributors.length;
  return (
    <figure className={`figure nmatrix tg-matrix${capital ? " capital" : ""}`}>
      <figcaption>
        <span className="fig-kicker">{capital ? "Reduced capital matrix" : "Shares matrix"}</span>
        <span className="fig-title">{capital ? "Reduced capital matrix G′: each row × the paper’s weighted citations, w" : "Rows are manuscripts, columns are contributors in each role; every row sums to 1"}</span>
      </figcaption>
      <div className="nm-scroll">
        <table style={{ "--n": cols.length }}>
          <thead>
            <tr>
              <th />
              {ROLES.map(([r, label, sym]) => <th key={r} colSpan={n} className={`blk role-${r}`}>{label} ({sym})</th>)}
              <th className="sum"><span className="v-s">Σ</span><span className="v-c">w</span></th>
            </tr>
            <tr className="names">
              <th />
              {cols.map((c) => <th key={c.key} className={`col role-${c.role}`}>{c.label}</th>)}
              <th />
            </tr>
          </thead>
          <tbody>
            {rows.map((p, i) => (
              <tr key={p.id} className={p.id === scene.hero ? "hero" : undefined} style={{ "--r": i }}>
                <th>
                  {p.label}
                </th>
                {cells[i].map((v, j) => {
                  const c = cols[j];
                  const a = v > 0 ? 0.14 + 0.86 * Math.sqrt((capital ? v * p.w / maxC : v / maxS)) : 0;
                  return (
                    <td key={c.key} className={`nm-cell role-${c.role}${v > 0 ? " on" : ""}`}
                      style={{ "--j": j, ...(v > 0 ? { "--a": a, color: a > 0.55 ? "#fff" : undefined } : {}) }}>
                      {v > 0 ? <><span className="v-s">{f2(v)}</span><span className="v-c">{f2(v * p.w)}</span></> : null}
                    </td>
                  );
                })}
                <td className="sum"><span className="v-s">1.00</span><span className="v-c">{f2(p.w)}</span></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </figure>
  );
}

/**
 * The full capital matrix G = [0 G'; G'^T 0]. Only the two blocks that hold numbers are drawn cell by cell; the zero
 * blocks are plain areas. Sizes are in units of one cell (--s): papers take 3, each role block 9 (one per contributor).
 */
function FullMatrix({ scene, play }) {
  const papers = scene.focus.map((id) => scene.papers.find((p) => p.id === id));
  const nP = papers.length;
  const nC = scene.contributors.length;
  const cols = ROLES.flatMap(([role]) => scene.contributors.map((c) => ({ role, person: c.person })));
  const cap = papers.map((p) => cols.map((c) => scene.people.filter((x) => x.paper === p.id && x.person === c.person && x.role === c.role).reduce((a, x) => a + x.share * p.w, 0)));
  const max = Math.max(...cap.flat());
  const N = nP + cols.length;
  const shade = (v) => (v > 0 ? 0.14 + 0.86 * Math.sqrt(v / max) : 0);
  const cell = (v, role, key, num = true) => (
    <i key={key} className={`tgf-c role-${role}${v > 0 ? " on" : ""}`} style={v > 0 ? { "--a": shade(v), color: shade(v) > 0.55 ? "#fff" : undefined } : undefined}>
      {num && v > 0 ? f2(v) : ""}
    </i>
  );
  const box = (x, y, w, h) => ({ left: `calc(var(--s) * ${x})`, top: `calc(var(--s) * ${y})`, width: `calc(var(--s) * ${w})`, height: `calc(var(--s) * ${h})` });
  const top = papers.flatMap((p, m) => cols.map((c, j) => cell(cap[m][j], c.role, `${m}-${j}`)));
  const blocks = [["M", "Papers"], ...ROLES.map(([r, label, sym]) => [sym, label, r])];
  const sizes = [nP, nC, nC, nC];
  const offs = sizes.map((_, k) => sizes.slice(0, k).reduce((a, b) => a + b, 0));
  return (
    <figure className={`figure tgf${play ? " play" : ""}`} style={{ "--N": N }}>
      <figcaption>
        <span className="fig-kicker">Capital matrix</span>
        <span className="fig-title">Capital matrix: the reduced matrix G′ sits top-right, its transpose G′ᵀ bottom-left; every other block is 0.</span>
      </figcaption>
      <div className="tgf-frame">
        <div className="tgf-cl">
          {blocks.map(([sym, label, r], k) => (
            <span key={sym} className={`tgf-bl${r ? ` role-${r}` : ""}`} style={{ left: `calc(var(--s) * ${offs[k]})`, width: `calc(var(--s) * ${sizes[k]})` }}>{label} ({sym})</span>
          ))}
        </div>
        <div className="tgf-rl">
          {blocks.map(([sym, label, r], k) => (
            <span key={sym} className={`tgf-bl${r ? ` role-${r}` : ""}`} style={{ top: `calc(var(--s) * ${offs[k]})`, height: `calc(var(--s) * ${sizes[k]})` }}>
              {k === 0 ? papers.map((p) => <b key={p.id}>{p.label.replace("Paper ", "")}</b>) : sym}
            </span>
          ))}
        </div>
        <div className="tgf-grid">
          <div className="tgf-zero" style={box(0, 0, nP, nP)}>0</div>
          {[0, 1, 2].flatMap((i) => [0, 1, 2].map((j) => <div key={`z${i}${j}`} className="tgf-zero" style={box(nP + i * nC, nP + j * nC, nC, nC)}>0</div>))}
          <div className="tgf-blk tgf-g" style={{ ...box(nP, 0, cols.length, nP), "--cols": cols.length }}>
            {top}
            <span className="tgf-tag">G′</span>
          </div>
          <div className="tgf-blk tgf-ghost" style={{ ...box(nP, 0, cols.length, nP), "--cols": cols.length }} aria-hidden="true">
            {papers.flatMap((p, m) => cols.map((c, j) => cell(cap[m][j], c.role, `g${m}-${j}`, false)))}
          </div>
          <div className="tgf-blk tgf-gt" style={{ ...box(0, nP, nP, cols.length), "--cols": nP }}>
            {cols.flatMap((c, j) => papers.map((p, m) => cell(cap[m][j], c.role, `t${j}-${m}`)))}
            <span className="tgf-tag">G′ᵀ</span>
          </div>
        </div>
      </div>
    </figure>
  );
}

// Where along an arrow its number sits (0 = start, 1 = head), for the few arrows whose middle is crossed by another line.
const LABEL_AT = { "X-m1": 0.78, "Y-W": 0.78 };

function arrowPaths(from, to, r1, r2, sw, at = 0.5) {
  const [x1, y1] = from;
  const [x2, y2] = to;
  const d = Math.hypot(x2 - x1, y2 - y1) || 1;
  const ux = (x2 - x1) / d;
  const uy = (y2 - y1) / d;
  const head = 10 + 1.5 * sw;
  const half = 5 + 0.9 * sw;
  const sx = x1 + ux * (r1 + 3);
  const sy = y1 + uy * (r1 + 3);
  const tx = x2 - ux * (r2 + 4);
  const ty = y2 - uy * (r2 + 4);
  const bx = tx - ux * head;
  const by = ty - uy * head;
  return {
    line: `M${pt(sx, sy)} L${pt(bx + ux, by + uy)}`,
    head: `M${pt(tx, ty)} L${pt(bx - uy * half, by + ux * half)} L${pt(bx + uy * half, by - ux * half)} Z`,
    label: { x: sx + (bx - sx) * at - uy * 16, y: sy + (by - sy) * at + ux * 16 + 5 },
  };
}

export default function TodayGraph({ weighted, onWeighted, noAnim, locateRef, stage = 0, matrix = false, full = false }) {
  const scene = useMemo(() => todayScene(), []);
  const heroNode = useRef(null);
  useEffect(() => {
    if (!locateRef) return undefined;
    locateRef.current = () => {
      const el = heroNode.current;
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return { x: r.left + r.width / 2, y: r.top + r.height / 2, r: r.width / 2 };
    };
    return () => { locateRef.current = null; };
  }, [locateRef]);

  // Capital: each paper's w flies from its node to the start of its matrix row, then sweeps right along the row.
  // Timed to match the CSS: row r leaves its node at 900 + 350r ms and sweeps from 1800 + 350r for 1200 ms.
  const root = useRef(null);
  const [flying, setFlying] = useState(false);
  // Only on the way in from Shares: arriving straight at Capital (e.g. back from Two-step) shows the result without it.
  const prevStage = useRef(stage);
  const capitalOn = stage >= 2 && !noAnim;
  useEffect(() => {
    const from = prevStage.current;
    prevStage.current = stage;
    if (!capitalOn || from >= 2) { if (!capitalOn) setFlying(false); return undefined; }
    setFlying(true);
    let anims = [];
    const t = setTimeout(() => {
      const box = root.current?.getBoundingClientRect();
      if (!box) return;
      const rows = root.current.querySelectorAll(".tg-matrix tbody tr");
      anims = [...root.current.querySelectorAll(".tg-fly")].map((chip, r) => {
        const node = root.current.querySelector(`.tg-paper[data-id="${chip.dataset.id}"] .tg-node`)?.getBoundingClientRect();
        const row = rows[r];
        if (!node || !row) return null;
        const first = row.cells[1].getBoundingClientRect();
        const sum = row.cells[row.cells.length - 1].getBoundingClientRect();
        const x0 = node.left + node.width / 2 - box.left;
        const y0 = node.top + node.height / 2 - box.top;
        const x1 = first.left + first.width / 2 - box.left;
        const x2 = sum.left + sum.width / 2 - box.left;
        const y1 = first.top + first.height / 2 - box.top;
        const at = (x, y, sc = 1) => `translate(${x}px, ${y}px) translate(-50%, -50%) scale(${sc})`;
        return chip.animate([
          { offset: 0, transform: at(x0, y0, 0.6), opacity: 0 },
          { offset: 200 / 2300, transform: at(x0, y0, 1.15), opacity: 1, easing: "ease-in-out" },
          { offset: 900 / 2300, transform: at(x1, y1), opacity: 1, easing: "linear" },
          { offset: 2100 / 2300, transform: at(x2, y1), opacity: 1 },
          { offset: 1, transform: at(x2, y1, 0.8), opacity: 0 },
        ], { duration: 2300, delay: r * 350, fill: "both" });
      });
    }, 900);
    return () => { clearTimeout(t); anims.forEach((a) => a?.cancel()); };
  }, [capitalOn, stage]);

  // Full matrix: remember where the condensed matrix's cells sit, so its block can move from there into the top-right of
  // the full matrix (FLIP: measure both, then animate from the old place to the new one).
  const lastMx = useRef(null);
  const wasFull = useRef(full);
  const [fullPlay, setFullPlay] = useState(false);
  useLayoutEffect(() => {
    if (full || !root.current) return;
    const rows = root.current.querySelectorAll(".tg-matrix tbody tr");
    if (!rows.length) return;
    const a = rows[0].cells[1].getBoundingClientRect();
    const last = rows[rows.length - 1];
    const b = last.cells[last.cells.length - 2].getBoundingClientRect();
    lastMx.current = { left: a.left, top: a.top, width: b.right - a.left, height: b.bottom - a.top };
  });
  useLayoutEffect(() => {
    const before = wasFull.current;
    wasFull.current = full;
    if (!full) { setFullPlay(false); return undefined; }
    if (before || noAnim) return undefined;
    setFullPlay(true);
    const blk = root.current?.querySelector(".tgf-g");
    const src = lastMx.current;
    if (!blk || !src) return undefined;
    const t = blk.getBoundingClientRect();
    const anim = blk.animate([
      { transformOrigin: "0 0", transform: `translate(${src.left - t.left}px, ${src.top - t.top}px) scale(${src.width / t.width}, ${src.height / t.height})` },
      { transformOrigin: "0 0", transform: "none" },
    ], { duration: 900, easing: "ease-in-out" });
    return () => anim.cancel();
  }, [full, noAnim]);

  const counts = !weighted;
  const radius = (p) => (counts ? 24 + 5 * Math.sqrt(p.count) : 24 + 8 * Math.sqrt(p.w));
  const rOf = new Map(scene.papers.map((p) => [p.id, radius(p)]));
  const people = useMemo(() => placePeople(scene), [scene]);
  const inFocus = (p) => scene.focus.includes(p.id);
  const shares = stage >= 1;
  const capital = stage >= 2;
  const wOf = new Map(scene.papers.map((p) => [p.id, p.w]));
  const maxCap = Math.max(...scene.people.map((q) => q.share * wOf.get(q.paper)));
  const paperNode = (p) => {
    const { x, y } = SPOTS[p.id];
    // On Shares the people fan out where the name was, so a focus paper's name moves to the side facing the middle.
    const lab = shares && SHARE_LAB[p.id] ? SHARE_LAB[p.id] : SPOTS[p.id].lab;
    const r = rOf.get(p.id);
    const hero = p.id === scene.hero;
    const place = {
      above: { x: 0, y: -r - 12, anchor: "middle" },
      below: { x: 0, y: r + 24, anchor: "middle" },
      left: { x: -r - 12, y: 6, anchor: "end" },
      right: { x: r + 12, y: 6, anchor: "start" },
    }[lab];
    return (
      <g key={p.id} data-id={p.id} className={`tg-paper tone-${p.tone}${hero ? " hero" : ""}`} transform={`translate(${x},${y})`}>
        <circle ref={hero ? heroNode : null} r={r} className="tg-node" />
        <text x={place.x} y={place.y} textAnchor={place.anchor} className="tg-plabel">{p.label}</text>
        <text y={6} textAnchor="middle" className="tg-pval">{counts ? p.count : f2(p.w) || "0"}</text>
        {scene.focus.includes(p.id) ? <text y={6} textAnchor="middle" className="tg-pw">{f2(p.w)}</text> : null}
      </g>
    );
  };

  return (
    <div ref={root} className={`tg${shares ? " tg-shares" : ""}${shares && (matrix || capital) ? " tg-split" : ""}${capital ? " tg-capital" : ""}${full ? " tg-full" : ""}${noAnim ? " no-anim" : ""}`}>
      <div className="gscene tg-panel">
        <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={shares ? "m1, Paper X and Paper Y and the shares their contributors hold" : "Papers and their citations, counted or weighted"}>
          <g className="tg-world">
            <g className="tg-fade">
              {scene.links.map((l) => {
                const sw = counts ? 2.2 : 1.5 + 7 * l.weight;
                const s = SPOTS[l.source];
                const e = SPOTS[l.target];
                const a = arrowPaths([s.x, s.y], [e.x, e.y], rOf.get(l.source), rOf.get(l.target), sw, LABEL_AT[`${l.source}-${l.target}`]);
                return (
                  <g key={`${l.source}-${l.target}`} className="tg-cite" style={{ opacity: counts ? 0.6 : 0.35 + 0.55 * l.weight }}>
                    <path d={a.line} style={{ d: `path("${a.line}")`, strokeWidth: sw }} className="tg-line" />
                    <path d={a.head} style={{ d: `path("${a.head}")` }} className="tg-head" />
                    <text x={a.label.x} y={a.label.y} textAnchor="middle" className="tg-wlabel">{counts ? "1" : f2(l.weight)}</text>
                  </g>
                );
              })}
              {scene.papers.filter((p) => !(shares && inFocus(p))).map(paperNode)}
            </g>
            {/* Shares: lines from m1, X and Y out to its people, drawn in one after another */}
            {people.map((q) => {
              const { x, y } = SPOTS[q.paper];
              return (
                <line key={`l${q.label}`} x1={x} y1={y} x2={q.x} y2={q.y} pathLength="1"
                  className={`tg-share role-${q.role}`} style={{ strokeWidth: capital ? 2 + 14 * q.share * wOf.get(q.paper) / maxCap : 2 + 14 * q.share, "--i": q.i }} />
              );
            })}
            {shares ? scene.papers.filter(inFocus).map(paperNode) : null}
            {people.map((q) => {
              const anchor = q.ux < -0.35 ? "end" : q.ux > 0.35 ? "start" : "middle";
              const tx = q.ux * 20;
              const ty = q.uy * 20 + (q.uy < -0.35 ? -10 : q.uy > 0.35 ? 12 : 0);
              return (
                <g key={`p${q.label}`} className={`tg-person role-${q.role}`} style={{ "--i": q.i }} transform={`translate(${q.x},${q.y})`}>
                  <circle r={9} className="tg-pnode" />
                  <text x={tx} y={ty - 2} textAnchor={anchor} className="tg-pname">{q.label}</text>
                  <text x={tx} y={ty + 16} textAnchor={anchor} className="tg-pshare">{pct(q.share)}</text>
                  <text x={tx} y={ty + 16} textAnchor={anchor} className="tg-pcap">{f2(q.share * wOf.get(q.paper))}</text>
                </g>
              );
            })}
          </g>
        </svg>

        {shares ? (
          <ul className="gs-legend" aria-label="Legend">
            {ROLES.map(([r, label]) => <li key={r}><i className={`sw role-${r}`} />{label}</li>)}
          </ul>
        ) : (
          <ul className="gs-legend" aria-label="Legend">
            <li><button type="button" className={counts ? "on" : undefined} onClick={() => onWeighted(false)}>Counted today</button></li>
            <li><button type="button" className={counts ? undefined : "on"} onClick={() => onWeighted(true)}>Weighted by Liberata</button></li>
            <li className="gs-note">{counts
              ? "Every citation counts 1, whoever gives it. A paper’s number is how many arrows point at it."
              : "Each paper has 1 to give, split evenly over its references: 2 references give .50 each, 3 give .33, 5 give .20. A paper’s number is the sum, w."}</li>
          </ul>
        )}
      </div>
      <div className="tg-mxwrap" aria-hidden={!(shares && (matrix || capital))}>
        {shares ? <TgMatrix scene={scene} capital={capital} /> : null}
      </div>
      {full ? <div className="tg-fullwrap"><FullMatrix scene={scene} play={fullPlay} /></div> : null}
      {flying ? scene.focus.map((id) => <span key={id} data-id={id} className="tg-fly">× {f2(wOf.get(id))}</span>) : null}
    </div>
  );
}
