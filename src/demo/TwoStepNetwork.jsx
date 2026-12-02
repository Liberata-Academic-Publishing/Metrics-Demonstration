import { useMemo, useState } from "react";
import { COMMUNITY_COLORS } from "./TwoStepHeatmap";

const W = 560;
const H = 500;

/**
 * The two-step capital graph drawn as a network: one dot per contributor, one arrow per author -> reviewer pair that
 * created capital together. Dots are grouped by the communities the spectral clustering found, in the same order
 * (and colours) as the blocks of the heatmap. `labels` maps a person id to the example's c-label.
 * `plain` draws every dot and line in one neutral colour and hides the community bubbles and numbers; turning it off
 * colours the communities in (the colours fade, the dots stay put).
 */
export default function TwoStepNetwork({
  twoStep, labels = {}, showRing = false, labIds = [], directed = true, plain = false,
  kicker = "Two-step capital graph",
  title = "The same graph as a network",
  note = "Dot = contributor, arrow = author → reviewer, thicker = more capital created together. The numbered groups are the blocks of the heatmap, in the same order and colours. Orange outlines are the example’s contributors.",
}) {
  const [hover, setHover] = useState(null);
  const scholars = twoStep?.scholars || [];
  const values = twoStep?.values || [];
  const sizes = twoStep?.sizes || [];

  const layout = useMemo(() => {
    const k = sizes.length;
    const comm = [];
    scholars.forEach((_, i) => {
      let acc = 0;
      for (let c = 0; c < k; c++) { acc += sizes[c]; if (i < acc) { comm[i] = c; break; } }
    });
    const start = sizes.map((_, c) => sizes.slice(0, c).reduce((a, b) => a + b, 0));
    const pos = new Array(scholars.length);
    const centres = sizes.map((size, c) => {
      const ang = -Math.PI / 2 + (2 * Math.PI * c) / k;
      return { x: W / 2 + 205 * Math.cos(ang), y: H / 2 + 150 * Math.sin(ang), r: 12 + 12 * Math.sqrt(size), ang };
    });
    scholars.forEach((_, i) => {
      const c = comm[i];
      const local = i - start[c];
      const size = sizes[c];
      const cen = centres[c];
      const rr = size === 1 ? 0 : cen.r * Math.sqrt((local + 0.5) / size);
      const a = local * 2.39996 + c;
      pos[i] = { x: cen.x + rr * Math.cos(a), y: cen.y + rr * Math.sin(a) };
    });
    let max = 0;
    const edges = [];
    values.forEach((row, i) => row.forEach((v, j) => {
      if (i === j) return;
      const w = directed ? v : (j > i ? v + values[j][i] : 0);
      if (w > 0) { edges.push({ i, j, v: w }); if (w > max) max = w; }
    }));
    return { comm, pos, centres, edges, max: max || 1 };
  }, [scholars, values, sizes, directed]);

  if (!scholars.length) return null;
  const { comm, pos, centres, edges, max } = layout;
  const indices = (ids) => ids.map((id) => scholars.findIndex((s) => s.id === id)).filter((p) => p >= 0);
  const ringIdx = showRing ? indices(twoStep.ring || []) : [];
  const labIdx = indices(labIds);
  // A dashed circle round a group, centred on its members.
  const hull = (list) => {
    if (!list.length) return null;
    const c = { x: list.reduce((a, p) => a + pos[p].x, 0) / list.length, y: list.reduce((a, p) => a + pos[p].y, 0) / list.length };
    const r = Math.max(...list.map((p) => Math.hypot(pos[p].x - c.x, pos[p].y - c.y))) + 14;
    // Members spread over several communities have no sensible circle: leave them to their outlines.
    return r > 70 ? null : { ...c, r };
  };
  const hulls = [[hull(ringIdx), "#c9a400", "rgba(201,164,0,0.08)"], [hull(labIdx), "#1a9e63", "rgba(26,158,99,0.08)"]];

  const path = (e) => {
    const a = pos[e.i];
    const b = pos[e.j];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len = Math.hypot(dx, dy) || 1;
    const bend = Math.min(26, len * 0.18);
    const ex = b.x - (dx / len) * 6.5;
    const ey = b.y - (dy / len) * 6.5;
    return `M${a.x.toFixed(1)},${a.y.toFixed(1)} Q${((a.x + b.x) / 2 - (dy / len) * bend).toFixed(1)},${((a.y + b.y) / 2 + (dx / len) * bend).toFixed(1)} ${ex.toFixed(1)},${ey.toFixed(1)}`;
  };

  return (
    <figure className={`figure tsn${plain ? " plain" : ""}`}>
      <figcaption>
        <span className="fig-kicker">{kicker}</span>
        <span className="fig-title">{title}</span>
      </figcaption>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Network of authors and reviewers, grouped into communities" onMouseLeave={() => setHover(null)}>
        <defs>
          <marker id="tsn-arrow" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="5" markerHeight="5" orient="auto">
            <path d="M0,0 L8,4 L0,8 z" fill="#8a94b0" />
          </marker>
        </defs>
        {centres.map((c, k) => (
          <circle key={k} cx={c.x} cy={c.y} r={c.r + 16} className="tsn-bubble" style={{ fill: COMMUNITY_COLORS[k % COMMUNITY_COLORS.length] }} />
        ))}
        {edges.map((e, n) => {
          const same = comm[e.i] === comm[e.j];
          const lit = hover == null || hover === e.i || hover === e.j;
          return (
            <path
              key={n}
              d={path(e)}
              fill="none"
              style={{ stroke: same && !plain ? COMMUNITY_COLORS[comm[e.i] % COMMUNITY_COLORS.length] : "#8a94b0" }}
              className="tsn-edge"
              strokeWidth={0.8 + 2.6 * Math.sqrt(e.v / max)}
              opacity={lit ? (same ? 0.62 : 0.4) : 0.06}
              markerEnd={directed ? "url(#tsn-arrow)" : undefined}
            />
          );
        })}
        {hulls.map(([h, stroke, fill], k) => (h ? <circle key={k} cx={h.x} cy={h.y} r={h.r} fill={fill} stroke={stroke} strokeWidth={2} strokeDasharray="5 4" /> : null))}
        {scholars.map((s, i) => {
          const mark = labels[s.id];
          const inRing = ringIdx.includes(i);
          const inLab = labIdx.includes(i);
          return (
            <g key={s.id} onMouseEnter={() => setHover(i)}>
              <circle cx={pos[i].x} cy={pos[i].y} r={mark ? 7 : 5.5} className="tsn-dot" style={{ fill: plain ? "#8a94b0" : COMMUNITY_COLORS[comm[i] % COMMUNITY_COLORS.length] }} stroke={mark ? "#f1833e" : inRing ? "#c9a400" : inLab ? "#1a9e63" : "#fff"} strokeWidth={mark || inRing || inLab ? 3 : 1.5}>
                <title>{`${s.label} · community ${comm[i] + 1}`}</title>
              </circle>
              {mark ? <text x={pos[i].x} y={pos[i].y - 12} className="tsn-label">{mark}</text> : null}
            </g>
          );
        })}
        {centres.map((c, k) => {
          const bx = Math.min(W - 14, Math.max(14, c.x + (c.r + 24) * Math.cos(c.ang)));
          const by = Math.min(H - 14, Math.max(14, c.y + (c.r + 24) * Math.sin(c.ang)));
          return (
            <g key={`n${k}`} className="tsn-badge">
              <circle cx={bx} cy={by} r={10} fill={COMMUNITY_COLORS[k % COMMUNITY_COLORS.length]} />
              <text x={bx} y={by + 4} className="tsn-num">{k + 1}</text>
            </g>
          );
        })}
      </svg>
      {note ? <p className="twostep-note tsn-note">{note}</p> : null}
    </figure>
  );
}
