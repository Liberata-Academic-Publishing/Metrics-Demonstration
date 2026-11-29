import { useMemo } from "react";

const f = (v) => (Math.abs(v) < 1e-9 ? "" : v.toFixed(2).replace(/^0\./, "."));

/**
 * Papers × scholars. mode="shares": each paper's credit split (rows sum to 1 across all scholars).
 * mode="capital": the same row multiplied by w, the weighted citations that paper earned (paper eq. 3).
 * The hero paper m1 comes first and is highlighted; its row is the landing spot of the flying paper.
 */
export default function SharesMatrix({ matrix, heroId = 0, mode = "shares", rows = 8, cols = 9, rowRef }) {
  const view = useMemo(() => {
    if (!matrix) return null;
    const order = matrix.papers.map((_, i) => i);
    const heroIdx = matrix.papers.findIndex((p) => p.id === heroId);
    const picked = [...(heroIdx >= 0 ? [heroIdx] : []), ...order.filter((i) => i !== heroIdx)].slice(0, rows);
    // m1's own contributors come first, in scholar order (Author 1, 2, 3); then whoever shares the most rows.
    const heroRow = heroIdx >= 0 ? matrix.values[heroIdx] : [];
    const colScore = matrix.scholars.map((_, c) => (heroRow[c] > 0
      ? 1000 - c
      : picked.reduce((sum, r) => sum + (matrix.values[r][c] > 0 ? 1 : 0), 0)));
    const colIdx = matrix.scholars.map((_, c) => c).filter((c) => colScore[c] > 0).sort((a, b) => colScore[b] - colScore[a]).slice(0, cols);
    return { picked, colIdx, heroIdx };
  }, [matrix, heroId, rows, cols]);

  if (!matrix || !view) return null;
  const hero = view.heroIdx;
  return (
    <figure className="figure shares-matrix">
      <figcaption>
        <span className="fig-kicker">{mode === "shares" ? "Shares matrix" : "Capital matrix"}</span>
        <span className="fig-title">{mode === "shares" ? "Each row is one paper’s credit split" : "Each row × the citations the paper earned"}</span>
      </figcaption>
      <table className="sm-table">
        <thead>
          <tr>
            <th>paper</th>
            {view.colIdx.map((c) => <th key={c}>{matrix.scholars[c].label}</th>)}
            <th className="sm-w">{mode === "shares" ? "Σ" : "w"}</th>
          </tr>
        </thead>
        <tbody>
          {view.picked.map((r) => {
            const isHero = r === hero;
            const w = matrix.w[r];
            const sum = matrix.values[r].reduce((a, b) => a + b, 0);
            return (
              <tr key={r} className={isHero ? "sm-hero" : undefined} ref={isHero ? rowRef : undefined}>
                <th>{matrix.papers[r].label}</th>
                {view.colIdx.map((c) => {
                  const share = matrix.values[r][c];
                  return <td key={c} className={share > 0 ? "on" : undefined}>{f(mode === "shares" ? share : share * w)}</td>;
                })}
                <td className="sm-w">{mode === "shares" ? f(sum) : f(w)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {mode === "capital" && hero >= 0 ? (
        <p className="sm-note">
          m1: w = {matrix.w[hero].toFixed(2)}. Row × w gives {view.colIdx.slice(0, 3).map((c) => f(matrix.values[hero][c] * matrix.w[hero])).filter(Boolean).join(" / ")} for its contributors.
        </p>
      ) : null}
    </figure>
  );
}
