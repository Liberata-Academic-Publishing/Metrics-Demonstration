import { useMemo, useState } from "react";
import { COMMUNITY_COLORS } from "./TwoStepHeatmap";

const W = 560;
const H = 500;

/**
 * The two-step capital graph drawn as a network: one dot per contributor, one arrow per author -> reviewer pair that
 * created capital together. Dots are grouped by the communities the spectral clustering found, in the same order
 * (and colours) as the blocks of the heatmap. `labels` maps a person id to the example's c-label.
 */
export default function TwoStepNetwork({ twoStep, labels = {}, showRing = false }) {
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
      return { x: W / 2 + 205 * Math.cos(ang), y: H / 2 + 170 * Math.sin(ang), r: 12 + 12 * Math.sqrt(size), ang };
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
      if (v > 0 && i !== j) { edges.push({ i, j, v }); if (v > max) max = v; }
    }));
    return { comm, pos, centres, edges, max: max || 1 };
  }, [scholars, values, sizes]);

  if (!scholars.length) return null;
  const { comm, pos, centres, edges, max } = layout;
  const ringIdx = showRing ? (twoStep.ring || []).map((id) => scholars.findIndex((s) => s.id === id)).filter((p) => p >= 0) : [];
  const hullC = ringIdx.length ? { x: ringIdx.reduce((a, p) => a + pos[p].x, 0) / ringIdx.length, y: ringIdx.reduce((a, p) => a + pos[p].y, 0) / ringIdx.length } : null;
  const hullR = hullC ? Math.max(...ringIdx.map((p) => Math.hypot(pos[p].x - hullC.x, pos[p].y - hullC.y))) + 14 : 0;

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
    <figure className="figure tsn">
      <figcaption>
        <span className="fig-kicker">Two-step capital graph</span>
        <span className="fig-title">The same graph as a network</span>
      </figcaption>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Network of authors and reviewers, grouped into communities" onMouseLeave={() => setHover(null)}>
        <defs>
          <marker id="tsn-arrow" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="5" markerHeight="5" orient="auto">
            <path d="M0,0 L8,4 L0,8 z" fill="#8a94b0" />
          </marker>
        </defs>
        {centres.map((c, k) => (
          <circle key={k} cx={c.x} cy={c.y} r={c.r + 16} fill={COMMUNITY_COLORS[k % COMMUNITY_COLORS.length]} opacity={0.07} />
        ))}
        {edges.map((e, n) => {
          const same = comm[e.i] === comm[e.j];
          const lit = hover == null || hover === e.i || hover === e.j;
          return (
            <path
              key={n}
              d={path(e)}
              fill="none"
              stroke={same ? COMMUNITY_COLORS[comm[e.i] % COMMUNITY_COLORS.length] : "#8a94b0"}
              strokeWidth={0.8 + 2.6 * Math.sqrt(e.v / max)}
              opacity={lit ? (same ? 0.62 : 0.4) : 0.06}
              markerEnd="url(#tsn-arrow)"
            />
          );
        })}
        {hullC ? <circle cx={hullC.x} cy={hullC.y} r={hullR} fill="rgba(201,164,0,0.08)" stroke="#c9a400" strokeWidth={2} strokeDasharray="5 4" /> : null}
        {scholars.map((s, i) => {
          const mark = labels[s.id];
          const inRing = ringIdx.includes(i);
          return (
            <g key={s.id} onMouseEnter={() => setHover(i)}>
              <circle cx={pos[i].x} cy={pos[i].y} r={mark ? 7 : 5.5} fill={COMMUNITY_COLORS[comm[i] % COMMUNITY_COLORS.length]} stroke={mark ? "#f1833e" : inRing ? "#c9a400" : "#fff"} strokeWidth={mark || inRing ? 3 : 1.5}>
                <title>{`${s.label} · community ${comm[i] + 1}`}</title>
              </circle>
              {mark ? <text x={pos[i].x} y={pos[i].y - 12} className="tsn-label">{mark}</text> : null}
            </g>
          );
        })}
        {centres.map((c, k) => (
          <g key={`n${k}`}>
            <circle cx={c.x + (c.r + 24) * Math.cos(c.ang)} cy={c.y + (c.r + 24) * Math.sin(c.ang)} r={10} fill={COMMUNITY_COLORS[k % COMMUNITY_COLORS.length]} />
            <text x={c.x + (c.r + 24) * Math.cos(c.ang)} y={c.y + (c.r + 24) * Math.sin(c.ang) + 4} className="tsn-num">{k + 1}</text>
          </g>
        ))}
      </svg>
      <p className="twostep-note tsn-note">
        Dot = contributor, arrow = author → reviewer, thicker = more capital created together. The numbered groups are the blocks of the heatmap, in the same order and colours. Orange outlines are the example’s contributors.
      </p>
    </figure>
  );
}
