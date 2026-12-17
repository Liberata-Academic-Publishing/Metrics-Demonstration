import { useEffect, useRef } from "react";
import { rgb, themeColors } from "../theme";
import useThemeColors from "../useTheme";
import { COMMUNITY_COLORS } from "./TwoStepHeatmap";
import "./clusterPanels.css";

const ROLE_COLORS = { author: "#e0803a", reviewer: "#2fa77a", replicator: "#7a6cf0" };

/** Light-to-dark blue, the heat map's one colour scale. t in [0, 1]. */
function heat(t) {
  const stops = [[244, 247, 252], [190, 220, 252], [85, 160, 245], [19, 100, 220], [8, 40, 120]];
  const x = Math.max(0, Math.min(1, t)) * (stops.length - 1);
  const i = Math.min(stops.length - 2, Math.floor(x));
  const f = x - i;
  const c = stops[i].map((v, k) => Math.round(v + (stops[i + 1][k] - v) * f));
  return `rgb(${c[0]}, ${c[1]}, ${c[2]})`;
}

/**
 * The capital matrix of the whole dataset as a heat map, in the paper's condensed form G' = [A P R]: one row per paper,
 * one column per contributor in each role, darker = more capital. Contributors are put in community order (`graph`, the
 * overall capital graph) and papers are grouped by the community of the contributor who holds most of them, so each
 * community shows up as a block. Coloured bands on the edges say which community a row or column belongs to.
 */
export function CapitalHeatmap({ matrix, graph }) {
  const wrapRef = useRef(null);
  const canvasRef = useRef(null);
  const colors = useThemeColors();

  useEffect(() => {
    const canvas = canvasRef.current;
    const wrap = wrapRef.current;
    if (!canvas || !wrap || !matrix?.values?.length) return undefined;
    const paint = () => {
      const rect = wrap.getBoundingClientRect();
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

      const nS = matrix.scholars.length;
      const B = matrix.blocks.length;
      // Columns: contributors in community order, then anyone outside every community.
      const pos = new Map(matrix.scholars.map((sc, i) => [sc.id, i]));
      const commOf = new Map();
      let acc = 0;
      (graph?.sizes || []).forEach((size, c) => { graph.scholars.slice(acc, acc + size).forEach((sc) => commOf.set(pos.get(sc.id), c)); acc += size; });
      // Everyone who holds capital in at least one role (in community order, then the rest); people with nothing would
      // only add empty crosses.
      const holds = matrix.scholars.map((_, sc) => matrix.values.some((row) => { for (let b = 0; b < B; b++) if (row[b * nS + sc] > 0) return true; return false; }));
      const cols = (graph?.scholars || []).map((sc) => pos.get(sc.id)).filter((i) => i != null && holds[i]);
      const seen = new Set(cols);
      matrix.scholars.forEach((_, i) => { if (!seen.has(i) && holds[i]) cols.push(i); });
      const colAt = new Map(cols.map((sc, c) => [sc, c]));
      // Rows: each paper goes with the community of whoever holds the most capital on it.
      const total = (row, sc) => { let t = 0; for (let b = 0; b < B; b++) t += row[b * nS + sc]; return t; };
      const rows = matrix.values.map((row, i) => {
        let best = 0;
        let who = -1;
        for (let sc = 0; sc < nS; sc++) { const t = total(row, sc); if (t > best) { best = t; who = sc; } }
        return { i, comm: who >= 0 && commOf.has(who) ? commOf.get(who) : 99, at: who >= 0 ? colAt.get(who) : nS };
      }).filter((r) => matrix.values[r.i].some((v) => v > 0)).sort((p, q) => p.comm - q.comm || p.at - q.at || p.i - q.i);

      const nC = cols.length;
      let max = 0;
      rows.forEach((r) => cols.forEach((sc) => { for (let b = 0; b < B; b++) { const v = matrix.values[r.i][b * nS + sc]; if (v > max) max = v; } }));
      // The full capital matrix GS = [0 G'; G'^T 0], as in the Capital step: papers first, then every contributor as an
      // author, a reviewer and a replicator. G' fills the top-right, its transpose the bottom-left, the rest is zero.
      const nP = rows.length;
      const N = nP + B * nC;
      const lab = 92;
      const cell = Math.max(0.5, Math.min((width - lab - 8) / N, (height - lab - 8) / N));
      const size = N * cell;
      const x0 = Math.max(lab, (width - size + lab) / 2);
      const y0 = lab;
      const at = (b) => (nP + b * nC) * cell; // offset of role block b
      const roleRGB = matrix.blocks.map((block) => rgb(theme[block.key] || ROLE_COLORS[block.key] || "#0d1b54"));
      ctx.fillStyle = "#fbfcfe";
      ctx.fillRect(x0, y0, size, size);
      rows.forEach((row, y) => {
        const vals = matrix.values[row.i];
        for (let b = 0; b < B; b++) {
          const [r, g, bl] = roleRGB[b];
          cols.forEach((sc, c) => {
            const v = vals[b * nS + sc];
            if (!(v > 0)) return;
            ctx.fillStyle = `rgba(${r}, ${g}, ${bl}, ${(0.3 + 0.7 * Math.sqrt(v / max)).toFixed(3)})`;
            const d = Math.max(2, cell);
            ctx.fillRect(x0 + at(b) + c * cell, y0 + y * cell, d, d); // G'
            ctx.fillRect(x0 + y * cell, y0 + at(b) + c * cell, d, d); // G'^T
          });
        }
      });
      // block lines and frame
      ctx.strokeStyle = "rgba(13, 27, 84, 0.35)";
      ctx.lineWidth = 1;
      for (let b = 0; b < B; b++) {
        const o = at(b);
        ctx.beginPath(); ctx.moveTo(x0 + o, y0); ctx.lineTo(x0 + o, y0 + size); ctx.moveTo(x0, y0 + o); ctx.lineTo(x0 + size, y0 + o); ctx.stroke();
      }
      ctx.strokeStyle = theme.ink;
      ctx.strokeRect(x0, y0, size, size);
      // labels along the top and the left, tinted like the Capital step
      const groups = [{ label: "Papers", o: 0, n: nP, c: [13, 27, 84] }, ...matrix.blocks.map((block, b) => ({ label: `${block.label} (${block.label[0]})`, o: at(b), n: nC, c: roleRGB[b] }))];
      ctx.font = "700 12px Figtree, Helvetica, sans-serif";
      ctx.textAlign = "center";
      groups.forEach(({ label, o, n, c: [r, g, bl] }) => {
        const len = n * cell;
        ctx.fillStyle = `rgba(${r}, ${g}, ${bl}, 0.13)`;
        ctx.fillRect(x0 + o, y0 - 24, len, 20);
        ctx.fillRect(x0 - 24, y0 + o, 20, len);
        ctx.fillStyle = `rgb(${r}, ${g}, ${bl})`;
        ctx.fillRect(x0 + o, y0 - 4, len, 3);
        ctx.fillRect(x0 - 4, y0 + o, 3, len);
        ctx.fillText(label, x0 + o + len / 2, y0 - 10);
        ctx.save();
        ctx.translate(x0 - 10, y0 + o + len / 2);
        ctx.rotate(-Math.PI / 2);
        ctx.fillText(label, 0, 0);
        ctx.restore();
      });
      // block names
      ctx.fillStyle = theme.ink;
      ctx.font = "italic 700 22px 'Times New Roman', serif";
      const mid = (o, n) => o + (n * cell) / 2;
      const gx = nP * cell + (B * nC * cell) / 2;
      ctx.fillText("G′", x0 + gx, y0 + mid(0, nP) + 8);
      ctx.fillText("G′ᵀ", x0 + mid(0, nP), y0 + gx + 8);
      ctx.fillStyle = "rgba(13, 27, 84, 0.3)";
      ctx.fillText("0", x0 + mid(0, nP), y0 + mid(0, nP) + 8);
      ctx.fillText("0", x0 + gx, y0 + gx + 8);
      ctx.fillStyle = theme.muted || theme.ink;
      ctx.font = "500 12px Figtree, Helvetica, sans-serif";
      ctx.textAlign = "left";
      ctx.fillText(`${nP} papers + ${nC} contributors in each role = ${N} × ${N} (papers and people with no capital left out)`, x0, y0 - 40);
    };
    paint();
    const observer = new ResizeObserver(paint);
    observer.observe(wrap);
    return () => observer.disconnect();
  }, [matrix, graph, colors]);

  if (!matrix?.values?.length) return null;
  return (
    <figure className="figure cl-panel">
      <figcaption>
        <span className="fig-title">Capital matrix</span>
      </figcaption>
      <div className="cl-wrap" ref={wrapRef}>
        <canvas ref={canvasRef} role="img" aria-label="Capital matrix of the whole dataset as a heat map" />
      </div>
    </figure>
  );
}

/** The smallest eigenvalues of the graph Laplacian. One near zero per community that barely mixes; the jump after them gives k. */
export function EigenChart({ values = [], k }) {
  if (!values.length) return null;
  const W = 560;
  const H = 400;
  const padL = 48;
  const padB = 44;
  const padT = 34;
  const max = Math.max(0.5, ...values) * 1.08;
  const bw = (W - padL - 12) / values.length;
  const y = (v) => padT + (H - padT - padB) * (1 - v / max);
  const ticks = [0, max / 2, max].map((t) => Number(t.toFixed(2)));
  return (
    <figure className="figure cl-panel">
      <figcaption>
        <span className="fig-kicker">Graph Laplacian</span>
        <span className="fig-title">Eigenvalues: one near zero for each community</span>
      </figcaption>
      <svg className="cl-eig" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Eigenvalues of the graph Laplacian: ${k} near zero, so ${k} communities`}>
        {ticks.map((t) => (
          <g key={t}>
            <line x1={padL} x2={W - 12} y1={y(t)} y2={y(t)} className="cl-grid" />
            <text x={padL - 8} y={y(t) + 4} className="cl-tick" textAnchor="end">{t}</text>
          </g>
        ))}
        {values.map((v, i) => {
          const top = Math.min(y(v), H - padB - 3);
          return (
            <g key={i} className="cl-bar" style={{ "--i": i }}>
              <rect x={padL + i * bw + bw * 0.14} y={top} width={bw * 0.72} height={H - padB - top}
                fill={i < k ? COMMUNITY_COLORS[i % COMMUNITY_COLORS.length] : "#b8c0d0"} rx={4} />
              <text x={padL + i * bw + bw / 2} y={H - padB + 18} className="cl-tick" textAnchor="middle">λ{i + 1}</text>
            </g>
          );
        })}
        <line x1={padL + k * bw} x2={padL + k * bw} y1={padT - 10} y2={H - padB} className="cl-gap" />
        <text x={padL + k * bw - 8} y={padT - 14} className="cl-gaplabel" textAnchor="end">{k} near zero → {k} communities</text>
        <text x={padL + k * bw + 8} y={padT + 8} className="cl-tick">gap</text>
      </svg>
      <p className="cl-how">Decompose the capital matrix (who shares capital with whom): <b>{k} eigenvalues near zero = {k} groups</b>.</p>
    </figure>
  );
}
