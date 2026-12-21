import { useEffect, useRef, useState } from "react";
import { rgb, themeColors } from "../theme";
import useThemeColors from "../useTheme";

const PAD_L = 70;
const PAD_T = 56;

/** One colour per community, shared by the heatmap bands and the network view. */
export const COMMUNITY_COLORS = ["#1384ff", "#ff69a2", "#050599", "#0fa5a0", "#8b5cf6", "#84cc16", "#64748b"];

/** Eigenvalues of the normalised Laplacian, smallest first. The jump after the k-th bar is the "eigengap": it sets k. */
export function Scree({ values = [], k }) {
  if (!values.length) return null;
  const W = 190;
  const H = 62;
  const max = Math.max(0.5, ...values);
  const bw = W / values.length;
  return (
    <svg className="scree" viewBox={`0 0 ${W} ${H + 16}`} role="img" aria-label={`Eigenvalue spectrum: ${k} groups`}>
      {values.map((v, i) => {
        const h = Math.max(1.5, (v / max) * H);
        return <rect key={i} x={i * bw + 2} y={H - h} width={bw - 4} height={h} className={i < k ? "scree-low" : "scree-high"} />;
      })}
      <line x1={k * bw} x2={k * bw} y1={0} y2={H} className="scree-gap" />
      <text x={Math.min(k * bw + 4, W - 60)} y={10} className="scree-label">gap → k = {k}</text>
      <text x={0} y={H + 12} className="scree-label">eigenvalues of the graph Laplacian</text>
    </svg>
  );
}

/**
 * Two-step capital graph, author × reviewer block (paper §5.3): cell (i, j) is the capital that author i and
 * reviewer j created together on shared papers. Scholars are ordered by community, so a group that keeps
 * reviewing each other shows up as one dense block. A flag to investigate, not a verdict (pair with risk).
 */
export default function TwoStepHeatmap({
  twoStep, mark = [], labMark = [], showRing: ringProp, onRing, showScree = true, ringButton = true,
  kicker = "Two-step capital graph", title = "Capital authors and reviewers created together",
  colLabel = "Reviewers (columns), grouped into communities", rowLabel = "Authors (rows)",
  note = "A dense block is a group that keeps reviewing each other’s work: a flag to investigate, not a verdict. Read it with risk.",
  cellTip = (a, r, v) => ({ head: `${a} × ${r}`, body: `author × reviewer capital ${v > 0 ? v.toFixed(3) : "0"}` }),
}) {
  const wrapRef = useRef(null);
  const canvasRef = useRef(null);
  const geom = useRef({ cell: 1, x0: 0, y0: 0 });
  const [ringState, setRingState] = useState(false);
  const showRing = ringProp ?? ringState;
  const setShowRing = onRing ? (fn) => onRing(fn(showRing)) : setRingState;
  const [tip, setTip] = useState(null);
  const colors = useThemeColors();
  const scholars = twoStep?.scholars || [];
  const values = twoStep?.values || [];
  const n = scholars.length;

  useEffect(() => {
    const canvas = canvasRef.current;
    const wrap = wrapRef.current;
    if (!canvas || !wrap || !n) return undefined;
    const paint = () => {
      const rect = wrap.getBoundingClientRect();
      // layout size (the demo may be scaled up on a big screen), bitmap at screen resolution
      const k = rect.width && wrap.offsetWidth ? rect.width / wrap.offsetWidth : 1;
      const width = Math.max(1, wrap.offsetWidth);
      const height = Math.max(1, wrap.offsetHeight);
      const dpr = (window.devicePixelRatio || 1) * k;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      const ctx = canvas.getContext("2d");
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const theme = themeColors();
      ctx.fillStyle = theme.sheet;
      ctx.fillRect(0, 0, width, height);
      const side = Math.min(width - PAD_L - 12, height - PAD_T - 12);
      const cell = side / n;
      const x0 = PAD_L + (width - PAD_L - 12 - side) / 2;
      const y0 = PAD_T;
      geom.current = { cell, x0, y0 };
      let max = 0;
      values.forEach((row) => row.forEach((v) => { if (v > max) max = v; }));
      const [r, g, b] = rgb(theme.brand);
      ctx.fillStyle = theme.empty;
      ctx.fillRect(x0, y0, side, side);
      values.forEach((row, i) => row.forEach((v, j) => {
        if (v <= 0) return;
        ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${Math.min(1, Math.sqrt(v / max)) * 0.95 + 0.05})`;
        ctx.fillRect(x0 + j * cell, y0 + i * cell, Math.ceil(cell), Math.ceil(cell));
      }));
      // community separators
      ctx.strokeStyle = theme.rule;
      ctx.lineWidth = 1;
      let acc = 0;
      (twoStep.sizes || []).forEach((size) => {
        acc += size;
        if (acc >= n) return;
        ctx.beginPath(); ctx.moveTo(x0 + acc * cell, y0); ctx.lineTo(x0 + acc * cell, y0 + side); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(x0, y0 + acc * cell); ctx.lineTo(x0 + side, y0 + acc * cell); ctx.stroke();
      });
      ctx.strokeStyle = theme.ink;
      ctx.strokeRect(x0, y0, side, side);
      // A group of people: every cell between two of its members is outlined, and a tick marks each on the top and left edge.
      const outline = (ids, color) => {
        const pos = ids.map((id) => scholars.findIndex((s) => s.id === id)).filter((p) => p >= 0);
        ctx.strokeStyle = color;
        ctx.fillStyle = color;
        ctx.lineWidth = Math.max(1.5, Math.min(2.5, cell / 5));
        pos.forEach((i) => pos.forEach((j) => {
          if (i !== j) ctx.strokeRect(x0 + j * cell + 0.5, y0 + i * cell + 0.5, Math.max(2, cell - 1), Math.max(2, cell - 1));
        }));
        pos.forEach((p) => {
          ctx.fillRect(x0 + side + 4, y0 + p * cell, 5, Math.max(2.5, cell));
          ctx.fillRect(x0 + p * cell, y0 + side + 4, Math.max(2.5, cell), 5);
        });
      };
      if (showRing && twoStep.ring?.length) outline(twoStep.ring, "#c9a400");
      if (labMark.length) outline(labMark, "#1a9e63");
      // Community colour bands outside the axes: the same colours as the network view.
      let from = 0;
      (twoStep.sizes || []).forEach((size, c) => {
        ctx.fillStyle = COMMUNITY_COLORS[c % COMMUNITY_COLORS.length];
        ctx.fillRect(x0 + from * cell, y0 - 17, size * cell - 1, 4);
        ctx.fillRect(x0 - 17, y0 + from * cell, 4, size * cell - 1);
        from += size;
      });
      // Contributors of the worked example: orange ticks along the axes, and a faint frame around their cells.
      if (mark.length) {
        const idx = mark.map((id) => scholars.findIndex((s) => s.id === id)).filter((p) => p >= 0);
        ctx.fillStyle = "#f1833e";
        idx.forEach((p) => {
          ctx.fillRect(x0 - 9, y0 + p * cell, 6, Math.max(2.5, cell));
          ctx.fillRect(x0 + p * cell, y0 - 9, Math.max(2.5, cell), 6);
        });
      }
      ctx.fillStyle = theme.ink;
      ctx.font = "600 12px Figtree, Helvetica, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(colLabel, x0 + side / 2, 18);
      ctx.save();
      ctx.translate(18, y0 + side / 2);
      ctx.rotate(-Math.PI / 2);
      ctx.fillText(rowLabel, 0, 0);
      ctx.restore();
    };
    paint();
    const observer = new ResizeObserver(paint);
    observer.observe(wrap);
    return () => observer.disconnect();
  }, [twoStep, n, values, scholars, showRing, colors, mark, labMark, colLabel, rowLabel]);

  const onMove = (event) => {
    const rect = canvasRef.current.getBoundingClientRect();
    const k = rect.width && canvasRef.current.offsetWidth ? rect.width / canvasRef.current.offsetWidth : 1;
    const px = (event.clientX - rect.left) / k;
    const py = (event.clientY - rect.top) / k;
    const { cell, x0, y0 } = geom.current;
    const j = Math.floor((px - x0) / cell);
    const i = Math.floor((py - y0) / cell);
    if (i < 0 || j < 0 || i >= n || j >= n) { setTip(null); return; }
    setTip({ x: px + 12, y: py + 12, ...cellTip(scholars[i].label, scholars[j].label, values[i][j]) });
  };

  if (!n) return null;
  return (
    <figure className="figure twostep">
      <figcaption>
        <span className="fig-kicker">{kicker}</span>
        <span className="fig-title">{title}</span>
        {ringButton ? (
          <button type="button" className={`ring-btn${showRing ? " on" : ""}`} onClick={() => setShowRing((v) => !v)}>
            {showRing ? "Hide" : "Mark"} the planted ring
          </button>
        ) : null}
      </figcaption>
      <div className="twostep-wrap" ref={wrapRef}>
        <canvas ref={canvasRef} role="img" aria-label="Author by reviewer capital, clustered" onMouseMove={onMove} onMouseLeave={() => setTip(null)} />
        {tip ? (
          <div className="network-tip" style={{ left: tip.x, top: tip.y }}>
            <strong>{tip.head}</strong>
            {tip.body}
          </div>
        ) : null}
      </div>
      {showScree ? (
        <div className="twostep-foot">
          <Scree values={twoStep.eigenvalues} k={twoStep.k} />
          <p className="twostep-note">Spectral clustering: the eigenvalues near zero count the groups that barely mix, and the jump after them fixes k.</p>
        </div>
      ) : null}
      {note ? <p className="twostep-note">{note}</p> : null}
    </figure>
  );
}
