import { useEffect, useMemo, useState } from "react";
import { rgb } from "../theme";
import GraphScene, { NeighbourhoodMatrix } from "./GraphScene";
import TwoStepHeatmap, { Scree } from "./TwoStepHeatmap";
import TwoStepNetwork from "./TwoStepNetwork";

const f2 = (v) => (Math.abs(v) < 0.005 ? "" : v.toFixed(2).replace(/^0\./, "."));
const f3 = (v) => v.toFixed(3).replace(/^0\./, ".");

const CAPTIONS = [
  ["Today", " Today a citation is a count. Liberata weighs it, and the same papers then carry the people behind them."],
  ["Shares", " The people behind each paper, as lines sized by their share. Rows of the matrix are the same lines."],
  ["Capital", " Each line becomes share × w, the weighted citations the paper earned: that is the capital graph."],
  ["Two-step", " Pair every author with every reviewer of the same paper and multiply their capital; add up over the papers. That is the two-step graph."],
  ["Cluster", " The same recipe on the whole market. The people fall into communities: as a network in the middle, as blocks of the heatmap on the right. Orange marks the example’s contributors."],
];

/**
 * The two-step capital graph, author block by peer reviewer block (paper: S_A S_P):
 *   T[i][j] = sum over manuscripts m of  capital(author i on m) x capital(reviewer j on m)
 * `upTo` papers are added in; the cells the latest paper touched are outlined.
 */
function TwoStepResult({ scene, upTo, compact = false }) {
  const g = scene.grown;
  const n = g.contributors.length;
  const { T, last, max } = useMemo(() => {
    const T = Array.from({ length: n }, () => new Array(n).fill(0));
    const last = new Set();
    g.papers.forEach((_, m) => {
      if (m > upTo) return;
      for (let i = 0; i < n; i++) {
        for (let j = 0; j < n; j++) {
          const part = g.A[m][i] * g.P[m][j];
          if (part > 0) { T[i][j] += part; if (m === upTo) last.add(`${i}-${j}`); }
        }
      }
    });
    const finalMax = Math.max(...g.papers.flatMap((_, m) => g.contributors.flatMap((_, i) => g.contributors.map((__, j) => 0))), 0);
    let mx = 0;
    const full = Array.from({ length: n }, () => new Array(n).fill(0));
    g.papers.forEach((_, m) => { for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) full[i][j] += g.A[m][i] * g.P[m][j]; });
    full.forEach((r) => r.forEach((v) => { if (v > mx) mx = v; }));
    return { T, last, max: Math.max(mx, finalMax, 1e-9) };
  }, [g, n, upTo]);
  const [r, gg, b] = rgb("#1384ff");
  return (
    <figure className={`figure tsr${compact ? " compact" : ""}`}>
      <figcaption>
        <span className="fig-kicker">Two-step capital graph</span>
        <span className="fig-title">{compact ? "The example, all five papers" : "Authors (rows) × peer reviewers (columns)"}</span>
      </figcaption>
      <div className="nm-scroll">
        <table>
          <thead>
            <tr><th /><th colSpan={n} className="blk role-reviewer">Peer reviewers (P)</th></tr>
            <tr className="names"><th />{g.contributors.map((c) => <th key={c.person}>{c.label}</th>)}</tr>
          </thead>
          <tbody>
            {g.contributors.map((c, i) => (
              <tr key={c.person}>
                <th><span className="tsr-a">{c.label}</span></th>
                {T[i].map((v, j) => {
                  const a = v > 0 ? 0.12 + 0.88 * Math.sqrt(v / max) : 0;
                  return (
                    <td key={j} className={`nm-cell tsr-cell${last.has(`${i}-${j}`) ? " now" : ""}`} style={{ backgroundColor: v > 0 ? `rgba(${r},${gg},${b},${a})` : undefined, color: a > 0.55 ? "#fff" : undefined }}>
                      {v > 0 ? f2(v) || "·" : ""}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {!compact ? <p className="vnote tsr-side">Rows are the authors (A), columns are the peer reviewers (P). Empty cells: that author and reviewer never shared a paper.</p> : null}
    </figure>
  );
}

function Recipe({ scene, active, setActive, replay, playing }) {
  const g = scene.grown;
  const terms = [];
  g.contributors.forEach((ci, i) => {
    if (!(g.A[active][i] > 0)) return;
    g.contributors.forEach((cj, j) => {
      if (g.P[active][j] > 0) terms.push({ a: ci.label, av: g.A[active][i], p: cj.label, pv: g.P[active][j] });
    });
  });
  return (
    <div className="recipe">
      <div className="recipe-head">
        <b>T = Σ over manuscripts m of (author capital) × (reviewer capital)</b>
        <span className="recipe-chips" role="group" aria-label="Papers added to the two-step graph">
          {g.papers.map((p, m) => (
            <button key={p.id} type="button" className={`${m === active ? "on" : ""}${m < active ? " done" : ""}`} onClick={() => setActive(m)}>{p.label}</button>
          ))}
          <button type="button" className="replay" onClick={replay}>{playing ? "…" : "▶ Replay"}</button>
        </span>
      </div>
      <p className="recipe-terms" key={active}>
        <b>{g.papers[active].label}</b>:{" "}
        {terms.length ? terms.map((t, k) => (
          <span key={k} className="term">{t.a} <i>{f3(t.av)}</i> × {t.p} <i>{f3(t.pv)}</i> = <b>{f3(t.av * t.pv)}</b></span>
        )) : "no author and reviewer pair"}
      </p>
    </div>
  );
}

/** Graphs, all five steps. The left panel changes meaning; the matrix on the right stays put and re-labels itself. */
export default function GraphsStage({ data, step, noAnim, locateRef, heroRowRef }) {
  const scene = data?.scene;
  const last = scene ? scene.grown.papers.length - 1 : 0;
  const [active, setActive] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [ring, setRing] = useState(false);

  const play = () => {
    setActive(0);
    setPlaying(true);
  };
  useEffect(() => {
    if (step === 4) { setActive(last); setPlaying(false); return undefined; }
    if (step !== 3) { setPlaying(false); return undefined; }
    if (noAnim) { setActive(last); return undefined; }
    setActive(0);
    setPlaying(true);
    return undefined;
  }, [step, noAnim, last]);
  useEffect(() => {
    if (!playing) return undefined;
    if (active >= last) { setPlaying(false); return undefined; }
    const t = setTimeout(() => setActive((a) => a + 1), 1900);
    return () => clearTimeout(t);
  }, [playing, active, last]);

  if (!scene) return null;
  const [tag, text] = CAPTIONS[step] || CAPTIONS[0];
  const marks = scene.grown.contributors.map((c) => c.person);
  const labels = Object.fromEntries(scene.grown.contributors.map((c) => [c.person, c.label]));
  return (
    <div className={`graph-step${step >= 1 && step <= 3 ? " with-matrix" : ""}${step === 4 ? " with-cluster" : ""}`}>
      <p className="graph-cap"><span className="tag">{tag}</span>{text}</p>
      <div className="graph-body">
        {step <= 2 ? <GraphScene key="scene" scene={scene} stage={step} noAnim={noAnim} locateRef={locateRef} /> : null}
        {step === 3 ? <div key="ts" className="gfade"><TwoStepResult scene={scene} upTo={active} /></div> : null}
        {step === 4 ? (
          <div key="ts" className="gfade tsr-mini">
            <TwoStepResult scene={scene} upTo={last} compact />
            <figure className="figure tsr-scree">
              <figcaption><span className="fig-kicker">How many groups?</span></figcaption>
              <Scree values={data?.twoStep?.eigenvalues} k={data?.twoStep?.k} />
              <p className="twostep-note">The eigenvalues near zero count the groups that barely mix; the jump after them fixes k.</p>
            </figure>
          </div>
        ) : null}
        {step === 4 ? <div key="net" className="gfade"><TwoStepNetwork twoStep={data?.twoStep} labels={labels} showRing={ring} /></div> : null}
        {step >= 1 && step <= 3 ? <NeighbourhoodMatrix key="matrix" scene={scene} mode={step === 1 ? "shares" : "capital"} heroRowRef={heroRowRef} grown={step === 3} active={step === 3 ? active : -1} /> : null}
        {step === 4 ? <div key="hm" className="gfade"><TwoStepHeatmap twoStep={data?.twoStep} mark={marks} showRing={ring} onRing={setRing} showScree={false} /></div> : null}
      </div>
      {step === 3 ? <Recipe scene={scene} active={active} setActive={(m) => { setPlaying(false); setActive(m); }} replay={play} playing={playing} /> : null}
    </div>
  );
}
