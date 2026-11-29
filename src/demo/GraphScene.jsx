import { useEffect, useMemo, useRef, useState } from "react";

/**
 * One picture for the whole argument. The same few papers stay where they are while the meaning of the picture changes:
 *   counts  -> every citation is worth 1 (today)
 *   weights -> arrows carry the weight each citing paper gives (each citing paper has one unit to split)
 *   shares  -> the people behind each paper appear, lines sized by share, coloured by role
 *   capital -> the same lines sized by share x w, people sized by capital
 * Positions never move, so every change is a restyle of what is already on screen (CSS transitions).
 */

const W = 760;
const H = 520;
const SPOTS = {
  family: [[200, 262], [440, 150], [440, 380]], // m1, Paper X, Paper Y
  extra: [[620, 262], [690, 112], [700, 424], [560, 492]], // Paper Z first, then the papers around it
};
// The paper's role nodes: every contributor c has an author node a, a peer reviewer node p and a replicator node r.
const ROLES = [
  ["author", "Authors", "A"],
  ["reviewer", "Peer reviewers", "P"],
  ["replicator", "Replicators", "R"],
];
const nodeKey = (x) => `${x.person}-${x.role}`;
const f2 = (v) => (Math.abs(v) < 0.005 ? "" : v.toFixed(2).replace(/^0\./, "."));

function layout(scene) {
  const pos = new Map();
  let e = 0;
  scene.papers.forEach((p, i) => {
    pos.set(p.id, p.family ? SPOTS.family[i] : SPOTS.extra[e++] || [380, 500]);
  });
  // People sit on an arc around their (first) paper, facing away from the middle of the picture.
  const placed = new Map();
  const people = [];
  scene.papers.filter((p) => p.family).forEach((p) => {
    const mine = scene.people.filter((x) => x.paper === p.id && !placed.has(nodeKey(x)));
    const [px, py] = pos.get(p.id);
    const away = Math.atan2(py - 262, px - 400);
    mine.forEach((x, k) => {
      const spread = (k - (mine.length - 1) / 2) * 0.62;
      const a = away + spread;
      const r = 92 + (k % 2) * 14;
      const node = { ...x, x: px + r * Math.cos(a), y: py + r * Math.sin(a) };
      placed.set(nodeKey(x), node);
      people.push(node);
    });
  });
  const edges = scene.people.map((x) => ({ ...x, from: pos.get(x.paper), to: placed.get(nodeKey(x)) }));
  return { pos, people, edges };
}

export default function GraphScene({ scene, stage, noAnim, locateRef, matrixRef }) {
  const heroNode = useRef(null);
  const lay = useMemo(() => (scene ? layout(scene) : null), [scene]);
  const [weighted, setWeighted] = useState(false);

  // Stage 0 opens as today's counts and re-weights itself in place after a moment.
  useEffect(() => {
    if (stage !== 0) { setWeighted(true); return undefined; }
    setWeighted(false);
    const t = setTimeout(() => setWeighted(true), noAnim ? 1200 : 2600);
    return () => clearTimeout(t);
  }, [stage, noAnim]);

  useEffect(() => {
    if (!locateRef) return undefined;
    locateRef.current = () => {
      const el = heroNode.current;
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return { x: r.left + r.width / 2, y: r.top + r.height / 2, r: r.width / 2 };
    };
    return () => { locateRef.current = null; };
  }, [locateRef, scene]);

  if (!scene || !lay) return null;
  const view = stage >= 2 ? "capital" : stage === 1 ? "shares" : weighted ? "weights" : "counts";
  const people = stage >= 1;
  const maxW = Math.max(...scene.links.map((l) => l.weight), 1e-9);
  const wOf = new Map(scene.papers.map((p) => [p.id, p.w]));
  const radius = (p) => (view === "counts" ? 8 + 3.4 * Math.sqrt(p.count) : 8 + 4.4 * Math.sqrt(p.w));
  const end = 24;

  const arrow = (l) => {
    const [x1, y1] = lay.pos.get(l.source);
    const [x2, y2] = lay.pos.get(l.target);
    const d = Math.hypot(x2 - x1, y2 - y1) || 1;
    const ux = (x2 - x1) / d;
    const uy = (y2 - y1) / d;
    return { x1: x1 + ux * 14, y1: y1 + uy * 14, x2: x2 - ux * end, y2: y2 - uy * end };
  };

  return (
    <div className={`gscene${noAnim ? " no-anim" : ""}`}>
      <svg viewBox={`0 0 ${W} ${H + 24}`} role="img" aria-label="Papers, their citations, and the people who share their credit">
        <defs>
          <marker id="gs-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="9" markerHeight="9" markerUnits="userSpaceOnUse" orient="auto-start-reverse">
            <path d="M0,0 L10,5 L0,10 z" className="gs-headpath" />
          </marker>
        </defs>

        {/* citations */}
        {scene.links.map((l) => {
          const a = arrow(l);
          const n = l.weight / maxW;
          const counts = view === "counts";
          const style = people
            ? { strokeWidth: 1.4, opacity: 0.16 }
            : { strokeWidth: counts ? 2.2 : 1 + 8 * n, opacity: counts ? 0.55 : 0.18 + 0.78 * n };
          return (
            <g key={`${l.source}-${l.target}`}>
              <line x1={a.x1} y1={a.y1} x2={a.x2} y2={a.y2} className="gs-cite" style={style} markerEnd="url(#gs-head)" />
              {!people && view === "weights" && (l.source === scene.papers[1].id || l.source === scene.papers[2].id) && l.target === scene.hero ? (
                <text x={(a.x1 + a.x2) / 2} y={(a.y1 + a.y2) / 2 - 8} className="gs-wlabel" textAnchor="middle">{f2(l.weight)}</text>
              ) : null}
            </g>
          );
        })}

        {/* shares / capital: lines from papers to the people behind them */}
        {lay.edges.map((e, k) => {
          const value = view === "capital" ? e.capital : e.share;
          const thick = view === "capital" ? 1 + 5 * e.capital : 1 + 15 * e.share;
          const heroEdge = e.paper === scene.hero;
          return (
            <line
              key={`e${k}`}
              x1={e.from[0]} y1={e.from[1]} x2={e.to.x} y2={e.to.y}
              pathLength="1"
              className={`gs-line role-${e.role}${people ? " on" : ""}`}
              style={{ strokeWidth: thick, strokeOpacity: people ? (heroEdge ? 0.95 : 0.55) : 0, transitionDelay: people && !noAnim ? `${120 + k * 35}ms` : "0ms" }}
              data-v={value}
            />
          );
        })}

        {/* papers */}
        {scene.papers.map((p) => {
          const [x, y] = lay.pos.get(p.id);
          const dim = people && !p.family;
          const hero = p.id === scene.hero;
          return (
            <g key={p.id} className={`gs-paper${hero ? " hero" : ""}${dim ? " dim" : ""}`} transform={`translate(${x},${y})`}>
              <circle ref={hero ? heroNode : null} r={radius(p)} className={`gs-node field-${p.field.slice(-1)}`} />
              <text y={radius(p) + 15} textAnchor="middle" className="gs-plabel">{p.label}</text>
              {!people ? (
                <text y={4} textAnchor="middle" className="gs-pval">{view === "counts" ? p.count : f2(p.w) || "0"}</text>
              ) : null}
            </g>
          );
        })}

        {/* people */}
        {lay.people.map((x) => {
          const mine = scene.people.filter((r) => nodeKey(r) === nodeKey(x));
          const value = mine.reduce((sum, r) => sum + (view === "capital" ? r.capital : r.share), 0);
          const cap = mine.reduce((sum, r) => sum + r.capital, 0);
          const hero = x.paper === scene.hero;
          return (
            <g key={nodeKey(x)} className={`gs-person role-${x.role}${people ? " on" : ""}`} style={{ transform: `translate(${x.x}px,${x.y}px)` }}>
              <circle r={view === "capital" ? 5 + 5 * Math.sqrt(cap) : 6 + (hero ? 1 : 0)} className="gs-pnode" />
              <text y={-11} textAnchor="middle" className={`gs-name${hero ? " hero" : ""}`}>{x.label}</text>
              <text y={21} textAnchor="middle" className="gs-val">{f2(value)}</text>
            </g>
          );
        })}
      </svg>

      <ul className="gs-legend" aria-label="Legend">
        {stage === 0 ? (
          <>
            <li><button type="button" className={!weighted ? "on" : undefined} onClick={() => setWeighted(false)}>Counted today</button></li>
            <li><button type="button" className={weighted ? "on" : undefined} onClick={() => setWeighted(true)}>Weighted by Liberata</button></li>
            <li className="gs-note">{weighted ? "Each citing paper has one unit to give, split across its references: a long list means a thin arrow." : "Every citation counts 1, whoever gives it."}</li>
          </>
        ) : (
          <>
            {ROLES.map(([r, label, sym]) => <li key={r}><i className={`sw role-${r}`} />{label} ({sym})</li>)}
            <li className="gs-note">{stage === 1 ? "A line is a share: thicker means a bigger share. Each paper’s lines sum to 1." : "A line is share × the paper’s weighted citations, w. Bigger person = more capital."}</li>
          </>
        )}
      </ul>
      <span ref={matrixRef} hidden />
    </div>
  );
}

/**
 * G_S as a matrix, in the paper's form: rows are manuscripts m, and the columns are the contributors c, repeated in role
 * blocks (authors A, peer reviewers P, replicators R). Every block lists the same contributors, because a contributor is
 * one person with an author node, a reviewer node and a replicator node. Most cells are zero (G_S is sparse).
 * `grown` swaps in the larger example used for the two-step graph (author and reviewer blocks only).
 */
export function NeighbourhoodMatrix({ scene, mode = "shares", heroRowRef, grown = false, active = -1 }) {
  const view = useMemo(() => {
    if (!scene) return null;
    if (grown) {
      const g = scene.grown;
      const roles = ROLES.filter(([r]) => r !== "replicator");
      const cols = roles.flatMap(([role]) => g.contributors.map((c) => ({ role, label: c.label, key: `${role}-${c.person}` })));
      const mat = { author: g.A, reviewer: g.P };
      const cells = g.papers.map((_, m) => roles.flatMap(([role]) => g.contributors.map((_, k) => mat[role][m][k])));
      return { rows: g.papers.map((p, m) => ({ ...p, hero: m === 0 })), cols, cells, n: g.contributors.length, roles, max: Math.max(...cells.flat(), 1e-9), sums: g.papers.map((p) => p.w) };
    }
    const family = scene.papers.filter((p) => p.family);
    const cols = ROLES.flatMap(([role]) => scene.contributors.map((c) => ({ role, label: c.label, key: `${role}-${c.person}`, person: c.person })));
    const val = (paper, col) => scene.people
      .filter((x) => x.paper === paper.id && x.person === col.person && x.role === col.role)
      .reduce((sum, x) => sum + (mode === "capital" ? x.capital : x.share), 0);
    const cells = family.map((p) => cols.map((c) => val(p, c)));
    return { rows: family.map((p) => ({ ...p, hero: p.id === scene.hero })), cols, cells, n: scene.contributors.length, roles: ROLES, max: Math.max(...cells.flat(), 1e-9), sums: null, family };
  }, [scene, mode, grown]);
  if (!view) return null;
  const capital = mode === "capital" || grown;
  return (
    <figure className="figure nmatrix">
      <figcaption>
        <span className="fig-kicker">{capital ? "Capital matrix" : "Shares matrix"}</span>
        <span className="fig-title">
          {grown ? "A slightly larger example: the author and peer reviewer blocks are all the two-step graph needs"
            : capital ? "Each row × the paper’s weighted citations, w"
              : "Rows are manuscripts, columns are contributors in each role; every row sums to 1"}
        </span>
      </figcaption>
      <div className="nm-scroll">
        <table>
          <thead>
            <tr>
              <th />
              {view.roles.map(([r, label, sym]) => <th key={r} colSpan={view.n} className={`blk role-${r}`}>{label} ({sym})</th>)}
              <th className="sum">{capital ? "w" : "Σ"}</th>
            </tr>
            <tr className="names">
              <th />
              {view.cols.map((c) => <th key={c.key} className={`col role-${c.role}`}>{c.label}</th>)}
              <th />
            </tr>
          </thead>
          <tbody>
            {view.rows.map((p, i) => {
              const sum = view.cells[i].reduce((a, b) => a + b, 0);
              return (
                <tr key={p.id} className={`${p.hero ? "hero" : ""}${grown && i === active ? " now" : ""}`.trim() || undefined} ref={p.hero && !grown ? heroRowRef : undefined}>
                  <th>{p.label}</th>
                  {view.cells[i].map((v, j) => {
                    const c = view.cols[j];
                    const a = v > 0 ? 0.14 + 0.86 * Math.sqrt(v / view.max) : 0;
                    return (
                      <td key={c.key} className={`nm-cell role-${c.role}${v > 0 ? " on" : ""}`} style={v > 0 ? { "--a": a, color: a > 0.55 ? "#fff" : undefined } : undefined}>
                        {v > 0 ? f2(v) : ""}
                      </td>
                    );
                  })}
                  <td className="sum">{capital ? f2(p.w) : f2(sum)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </figure>
  );
}
