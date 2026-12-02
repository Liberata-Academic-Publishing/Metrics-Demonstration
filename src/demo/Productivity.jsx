const MODES = [
  ["counts", "Counts"],
  ["weighted", "Weighted"],
  ["rate", "+ publication rate"],
];

const f3 = (v) => v.toFixed(3);

/**
 * Eva's live moment. Capital created per scholar per year, by field, under three citation corrections.
 * "Weighted" is Liberata's default (each citing paper gives one unit); "+ publication rate" divides a citing
 * paper's weight by its field's publication rate (paper eq. 7). External impact = share of a field's capital
 * that comes from papers outside the field.
 */
export default function Productivity({ stats, correction, onCorrection }) {
  if (!stats?.length) return null;
  const max = Math.max(...stats.map((s) => s.mintedPerScholarYear), 1e-9);
  const a = stats[0];
  const b = stats[1];
  return (
    <section className="prod" aria-label="Fairness across fields">
      <div className="unit-banner capital"><b>CAPITAL</b><span>created per scholar per year</span></div>
      <header className="prod-head">
        <h2>Is capital created fairly across fields?</h2>
        <div className="seg" role="group" aria-label="Citation correction factor">
          {MODES.map(([id, label]) => (
            <button key={id} type="button" className={correction === id ? "on" : ""} onClick={() => onCorrection(id)}>{label}</button>
          ))}
        </div>
      </header>

      <div className="prod-bars">
        {stats.map((s, i) => (
          <div key={s.name} className="prod-row">
            <span className="prod-name">{s.name}</span>
            <span className="prod-track">
              <span className={`prod-bar seg-${[0, 1, 2][i % 3]}`} style={{ width: `${(100 * s.mintedPerScholarYear) / max}%` }} />
            </span>
            <span className="prod-val">{f3(s.mintedPerScholarYear)}</span>
            <span className="prod-meta">
              <span className="prod-pub">{f3(s.rho)} papers per scholar per year</span>
              <span className={`prod-ext${s.externalShare === 0 ? " zero" : ""}`}>
                external impact <strong>{Math.round(100 * s.externalShare)}%</strong>
              </span>
            </span>
          </div>
        ))}
      </div>

      <p className="prod-note">
        {correction === "rate"
          ? <>With the correction, B ÷ A = <strong>{(b.mintedPerScholarYear / a.mintedPerScholarYear).toFixed(2)}</strong>: the fields come out level. This rests on the paper’s assumption that fields are equally productive on average (eq. 7).</>
          : correction === "weighted"
            ? <>Liberata’s default. B ÷ A = <strong>{(b.mintedPerScholarYear / a.mintedPerScholarYear).toFixed(2)}</strong>: B looks far less productive only because its people publish less often.</>
            : <>Raw counts: long reference lists and frequent publishing inflate a field. This is the view Liberata moves away from.</>}
        {" "}Field C is cited only from inside itself, so its external impact stays 0% in every state.
      </p>
    </section>
  );
}
