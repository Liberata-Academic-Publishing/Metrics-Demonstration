import { useEffect, useMemo, useRef } from "react";
import { portfolioStats } from "./stats";
import Productivity from "./Productivity";

const FIELD_VAR = ["var(--c1)", "var(--c2)", "var(--c3)"];
const f2 = (v) => (Number.isFinite(v) ? v.toFixed(2) : "–");
const f3 = (v) => (Number.isFinite(v) ? v.toFixed(3) : "–");
const pct = (v) => `${Math.round(100 * v)}%`;

function Card({ kicker, title, note, children, wide }) {
  return (
    <figure className={`figure vcard${wide ? " wide" : ""}`}>
      <figcaption>
        <span className="fig-kicker">{kicker}</span>
        <span className="fig-title">{title}</span>
        {note ? <span className="fig-note">{note}</span> : null}
      </figcaption>
      {children}
    </figure>
  );
}

function Kpi({ label, value, text, tone }) {
  return (
    <div className={`kpi${tone ? ` ${tone}` : ""}`}>
      <span className="kpi-label">{label}</span>
      <span className="kpi-value">{value}</span>
      <span className="kpi-text">{text}</span>
    </div>
  );
}

/** Two bars per row (reviewer, replicator), rows are fields. */
function PairBars({ labels, a, b, aName, bName, fmt = f3 }) {
  const max = Math.max(...a, ...b, 1e-9);
  return (
    <div className="pairbars">
      <ul className="vlegend"><li><i className="sw role-reviewer" />{aName}</li><li><i className="sw role-replicator" />{bName}</li></ul>
      {labels.map((name, i) => (
        <div key={name} className="pb-row">
          <span className="pb-name">{name}</span>
          <span className="pb-bars">
            <span className="pb-track"><span className="pb-bar role-reviewer" style={{ width: `${(100 * a[i]) / max}%` }} /><em>{fmt(a[i])}</em></span>
            <span className="pb-track"><span className="pb-bar role-replicator" style={{ width: `${(100 * b[i]) / max}%` }} /><em>{fmt(b[i])}</em></span>
          </span>
        </div>
      ))}
    </div>
  );
}

function RoleBar({ author, reviewer, replicator, label }) {
  const t = author + reviewer + replicator || 1;
  const seg = [["author", author], ["reviewer", reviewer], ["replicator", replicator]];
  return (
    <div className="rolebar">
      {label ? <span className="rb-name">{label}</span> : null}
      <span className="rb-track">
        {seg.map(([r, v]) => (
          <span key={r} className={`rb-seg role-${r}`} style={{ width: `${(100 * v) / t}%` }}>{v / t > 0.07 ? pct(v / t) : ""}</span>
        ))}
      </span>
    </div>
  );
}

/**
 * Distribution behind an average: one value per paper. A bar for the papers that earn nothing, then ten bins up to the
 * 95th percentile (the last bin collects the tail), stacked by field. A line marks the average the KPI reports.
 */
function DistCard({ kicker, title, values, mean, meanLabel, what, fields, digits = 3 }) {
  const v = values.filter((d) => Number.isFinite(d.value));
  const zeros = v.filter((d) => d.value <= 1e-9);
  const pos = v.filter((d) => d.value > 1e-9).sort((a, b) => a.value - b.value);
  const hi = pos.length ? pos[Math.min(pos.length - 1, Math.floor(0.95 * (pos.length - 1)))].value || pos.at(-1).value : 1;
  const NB = 10;
  const bins = Array.from({ length: NB }, () => fields.map(() => 0));
  pos.forEach((d) => {
    const b = Math.min(NB - 1, Math.floor((d.value / hi) * NB));
    bins[b][Math.max(0, fields.indexOf(d.field))] += 1;
  });
  const bars = [fields.map((f) => zeros.filter((d) => d.field === f).length), ...bins];
  const maxH = Math.max(...bars.map((b) => b.reduce((a, c) => a + c, 0)), 1);
  const sorted = v.map((d) => d.value).sort((a, b) => a - b);
  const median = sorted.length ? sorted[Math.floor((sorted.length - 1) / 2)] : 0;
  const W = 330, H = 78, L = 6, B = 20;
  const bw = (W - L * 2) / bars.length;
  const mx = L + bw + (Math.min(mean, hi) / hi) * bw * NB;
  return (
    <figure className="figure vcard dist">
      <figcaption>
        <span className="fig-kicker">{kicker}</span>
        <span className="fig-title">{title}</span>
      </figcaption>
      <div className="dist-body">
        <div className="dist-num">
          <span className="kpi-value">{mean.toFixed(digits)}</span>
          <span className="kpi-label">{meanLabel}</span>
          <span className="kpi-text">median {median.toFixed(digits)} · {zeros.length} of {v.length} papers at zero</span>
        </div>
        <svg viewBox={`0 0 ${W} ${H + B}`} className="dist-svg" role="img" aria-label={`${title}: distribution over ${v.length} papers`}>
          {bars.map((stack, i) => {
            let y = H;
            return (
              <g key={i}>
                {stack.map((count, k) => {
                  const h = (count / maxH) * (H - 8);
                  y -= h;
                  return h > 0 ? <rect key={k} x={L + i * bw + 1.5} y={y} width={bw - 3} height={h} rx="2" fill={FIELD_VAR[k % 3]} opacity={i === 0 ? 0.55 : 0.9} /> : null;
                })}
              </g>
            );
          })}
          <line x1={L + bw - 0.5} x2={L + bw - 0.5} y1={4} y2={H} className="dist-split" />
          <line x1={mx} x2={mx} y1={0} y2={H} className="dist-mean" />
          <text x={Math.min(mx + 4, W - 40)} y={11} className="dist-tag">mean</text>
          <text x={L + bw / 2} y={H + 15} textAnchor="middle" className="tick">0</text>
          <text x={L + bw * 1.5} y={H + 15} textAnchor="middle" className="tick">{"> 0"}</text>
          <text x={W - L} y={H + 15} textAnchor="end" className="tick">{hi.toFixed(digits === 3 ? 2 : 2)}+</text>
        </svg>
      </div>
      <p className="vnote">{what}</p>
    </figure>
  );
}


/**
 * All steps of a section live on one scrollable page. A step does not swap the page, it scrolls to its block, so the
 * audience always sees content above and below. The scroll container is the page itself (arrows, wheel and drag all work).
 */
function Pages({ step, names, children }) {
  const box = useRef(null);
  const first = useRef(true);
  useEffect(() => {
    const el = box.current?.querySelector(`[data-vstep="${step}"]`);
    if (!el) return;
    const quiet = first.current || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    first.current = false;
    box.current.scrollTo({ top: Math.max(0, el.offsetTop - 4), behavior: quiet ? "auto" : "smooth" });
  }, [step]);
  return (
    <div className="vpages" ref={box}>
      {children.map((child, i) => (
        <section key={i} className={`vpage${i === step ? " on" : ""}`} data-vstep={i}>
          <h3 className="vpage-tag"><span>{i + 1}</span>{names[i]}</h3>
          {child}
        </section>
      ))}
    </div>
  );
}

/* ───────────── Market (Eva) ───────────── */
export function MarketView({ data, step }) {
  const m = data?.market;
  if (!m) return null;
  const fmp = m.charts.fmp;
  const dist = m.charts.dist;
  const fields = fmp.labels;
  const avg = (list) => (list.length ? list.reduce((a, d) => a + d.value, 0) / list.length : 0);
  const prem = m.charts.premium;
  const roleSplit = data.portfolio;
  const byField = data.portfolio.charts.mix_tag;
  const sum = byField.values.reduce((a, b) => a + b, 0) || 1;
  const roles = data.portfolio.charts.mix_role.values;
  const rolesSum = roles.reduce((a, b) => a + b, 0) || 1;
  const notAuthors = (roles[1] + roles[2]) / rolesSum;
  return (
    <Pages step={step} names={["Prices", "Roles"]}>
      {[
      (
      <div className="vgrid">
        <Card kicker="Price" title="What is a review or a replication worth?" note="capital per paper">
          <PairBars labels={fmp.labels} a={fmp.reviewer} b={fmp.replicator} aName="Peer review" bName="Replication" />
          <p className="vnote">The fair market price (FMP) is the average capital a review or a replication earns on a paper in a field. A citation count has no price at all.</p>
        </Card>
        <Card kicker="Risk" title="Is it worth the risk?" note="capital above the price">
          <PairBars labels={prem.labels} a={prem.reviewer} b={prem.replicator} aName="Peer review" bName="Replication" fmt={f2} />
          <p className="vnote">The premium is the return above the risk-free rate for each unit of risk taken. Field B pays reviewers most; replication pays most in Field C.</p>
        </Card>
        <ul className="vlegend wide dist-legend"><li>Distributions, one value per paper, coloured by field:</li>{fields.map((f, i) => <li key={f}><i className="sw" style={{ background: FIELD_VAR[i % 3] }} />{f}</li>)}</ul>
        <DistCard kicker="Price" title="Review price, paper by paper" values={dist.reviewer} fields={fields} mean={avg(dist.reviewer)} meanLabel="average per paper"
          what="Most papers earn their reviewers little; a few earn a lot. The average is carried by the tail." />
        <DistCard kicker="Price" title="Replication price, paper by paper" values={dist.replicator} fields={fields} mean={avg(dist.replicator)} meanLabel="average per paper"
          what="Replication is rarer still: about half the papers have never been replicated." />
        <DistCard kicker="Quality control" title="What quality control adds to a paper" values={dist.quality} fields={fields} mean={m.impact_of_quality_control.value} meanLabel="average over papers"
          what="A paper’s capital change in the year after it appears, divided by its field’s. Zero means nothing moved." />
        <DistCard kicker="Performance" title="How a paper performs against its field" values={dist.relative} fields={fields} mean={m.relative_performance.value} meanLabel="capital-weighted average"
          what="Each paper’s return divided by its field’s return. Above 1 beats the field." />
      </div>
      ),
      (
      <div className="vgrid">
      <Card kicker="Roles" title="Who is rewarded for what?" note="share of all capital">
        <RoleBar author={roles[0]} reviewer={roles[1]} replicator={roles[2]} />
        <ul className="vlegend big"><li><i className="sw role-author" />Authors {pct(roles[0] / rolesSum)}</li><li><i className="sw role-reviewer" />Peer reviewers {pct(roles[1] / rolesSum)}</li><li><i className="sw role-replicator" />Replicators {pct(roles[2] / rolesSum)}</li></ul>
        <p className="vnote"><b>{pct(notAuthors)}</b> of the capital goes to people a byline never credits. Citation counts are blind to reviewers and replicators.</p>
      </Card>
      <Card kicker="Fields" title="Where does the capital sit?" note="capital by field">
        <div className="fieldbars">
          {byField.labels.map((name, i) => (
            <div key={name} className="fb-row">
              <span className="fb-name">{name}</span>
              <span className="fb-track"><span className="fb-bar" style={{ width: `${(100 * byField.values[i]) / Math.max(...byField.values)}%`, background: FIELD_VAR[i % 3] }} /></span>
              <span className="fb-val">{pct(byField.values[i] / sum)}</span>
            </div>
          ))}
        </div>
        <p className="vnote">Capital is created when a paper cites; a field that publishes more mints more. That is the fairness question the Portfolio tab takes up.</p>
      </Card>
    </div>
      ),
      ]}
    </Pages>
  );
}

/* ───────────── Portfolio (Mandy) ───────────── */
function Lorenz({ fields }) {
  const W = 420, H = 320, L = 62, B = 40, T = 12, R = 16;
  const x = (v) => L + v * (W - L - R);
  const y = (v) => H - B - v * (H - B - T);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="vsvg" role="img" aria-label="Lorenz curves of capital by field">
      {[0, 0.25, 0.5, 0.75, 1].map((t) => (
        <g key={t}><line x1={L} x2={W - R} y1={y(t)} y2={y(t)} className="grid" /><text x={L - 6} y={y(t) + 4} textAnchor="end" className="tick">{pct(t)}</text><text x={x(t)} y={H - B + 16} textAnchor="middle" className="tick">{pct(t)}</text></g>
      ))}
      <line x1={x(0)} y1={y(0)} x2={x(1)} y2={y(1)} className="equal" />
      {fields.map((f, i) => (
        <polyline key={f.name} fill="none" stroke={FIELD_VAR[i % 3]} strokeWidth="2.5" points={f.lorenz.map(([a, b]) => `${x(a)},${y(b)}`).join(" ")} />
      ))}
      <text x={W / 2} y={H - 4} textAnchor="middle" className="tick">share of scholars, poorest first</text>
      <text x={14} y={H / 2} transform={`rotate(-90 14 ${H / 2})`} textAnchor="middle" className="tick">share of capital</text>
    </svg>
  );
}

function Slope({ scholars }) {
  const n = scholars.length;
  const W = 420, H = 360, T = 30;
  const y = (r) => T + ((r - 1) / Math.max(1, n - 1)) * (H - T - 10);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="vsvg" role="img" aria-label="Rank by citations against rank by capital">
      <text x={70} y={16} textAnchor="middle" className="tick bold">by citations</text>
      <text x={215} y={16} textAnchor="middle" className="tick bold">by capital</text>
      {scholars.map((s) => (
        <line key={s.id} x1={70} x2={215} y1={y(s.citeRank)} y2={y(s.capRank)} className={s.middle ? "slope mid" : "slope"} />
      ))}
      {scholars.filter((s) => s.middle).map((s, k) => (
        <g key={`l${s.id}`}>
          <circle cx={70} cy={y(s.citeRank)} r="4.5" className="slope-dot" /><circle cx={215} cy={y(s.capRank)} r="4.5" className="slope-dot" />
          <text x={60} y={y(s.citeRank) + 4} textAnchor="end" className="tick bold">#{s.citeRank}</text>
          <text x={226} y={y(s.capRank) + 4} className="tick bold">#{s.capRank} middle author {k + 1}</text>
        </g>
      ))}
    </svg>
  );
}

function Scatter({ scholars }) {
  const pts = scholars.filter((s) => s.capital > 0 && s.vol > 0);
  const W = 560, H = 340, L = 52, B = 40, T = 14, R = 16;
  const xmax = Math.max(...pts.map((p) => p.vol), 1);
  const ymax = Math.max(...pts.map((p) => p.ret), 1);
  const xs = (v) => L + (Math.sqrt(v) / Math.sqrt(xmax)) * (W - L - R);
  const ys = (v) => H - B - (v / ymax) * (H - B - T);
  const cmax = Math.max(...pts.map((p) => p.capital), 1);
  const ticksX = [0, 0.25, 1, 4, 9].filter((t) => t <= xmax);
  const ticksY = [0, 0.25, 0.5, 0.75, 1].map((t) => t * ymax);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="vsvg" role="img" aria-label="Return against volatility, per scholar">
      {ticksY.map((t) => <g key={`y${t}`}><line x1={L} x2={W - R} y1={ys(t)} y2={ys(t)} className="grid" /><text x={L - 6} y={ys(t) + 4} textAnchor="end" className="tick">{t.toFixed(1)}</text></g>)}
      {ticksX.map((t) => <text key={`x${t}`} x={xs(t)} y={H - B + 16} textAnchor="middle" className="tick">{t}</text>)}
      {pts.map((p) => (
        <circle key={p.id} cx={xs(p.vol)} cy={ys(p.ret)} r={4 + 9 * Math.sqrt(p.capital / cmax)} fill={FIELD_VAR[["Field A", "Field B", "Field C"].indexOf(p.field) % 3]} fillOpacity="0.72" stroke="#fff" strokeWidth="1.5" />
      ))}
      <text x={(L + W) / 2} y={H - 4} textAnchor="middle" className="tick">volatility of returns (square-root scale)</text>
      <text x={12} y={H / 2} transform={`rotate(-90 12 ${H / 2})`} textAnchor="middle" className="tick">expected return</text>
    </svg>
  );
}

function Strip({ scholars }) {
  const W = 380, H = 200, L = 70, R = 14;
  const names = ["Field A", "Field B", "Field C"];
  const x = (v) => L + v * (W - L - R);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="vsvg" role="img" aria-label="How evenly each scholar's capital is spread over their papers">
      {names.map((name, i) => {
        const rows = scholars.filter((s) => s.field === name && s.capital > 0);
        const med = rows.length ? [...rows].map((r) => r.entropy).sort((a, b) => a - b)[Math.floor(rows.length / 2)] : 0;
        const cy = 34 + i * 54;
        return (
          <g key={name}>
            <text x={L - 10} y={cy + 4} textAnchor="end" className="tick bold">{name}</text>
            <line x1={x(0)} x2={x(1)} y1={cy} y2={cy} className="grid" />
            {rows.map((r) => <circle key={r.id} cx={x(r.entropy)} cy={cy + ((r.id * 7) % 11) - 5} r="5" fill={FIELD_VAR[i]} fillOpacity="0.7" />)}
            <line x1={x(med)} x2={x(med)} y1={cy - 18} y2={cy + 18} className="median" />
          </g>
        );
      })}
      {[0, 0.5, 1].map((t) => <text key={t} x={x(t)} y={H - 6} textAnchor="middle" className="tick">{t}</text>)}
    </svg>
  );
}

export function PortfolioView({ data, step, settings, onCorrection }) {
  const stats = useMemo(() => (data?.raw ? portfolioStats(data.raw) : null), [data?.raw]);
  if (!stats) return null;
  const { fields, scholars } = stats;
  return (
    <Pages step={step} names={["Fairness", "Diversity", "Risk"]}>
      {[
      (
      <div className="vgrid">
        <Card kicker="Fairness" title="Is capital spread evenly?" note="Lorenz curve by field">
          <Lorenz fields={fields} />
          <ul className="vlegend big">{fields.map((f, i) => <li key={f.name}><i className="sw" style={{ background: FIELD_VAR[i % 3] }} />{f.name} · Gini {f.gini.toFixed(2)}</li>)}</ul>
          <p className="vnote">The further a curve bows from the diagonal, the more a few scholars hold. Field B is the most unequal.</p>
        </Card>
        <Card kicker="Fairness" title="Does credit follow the work?" note="rank by citations, rank by capital">
          <Slope scholars={scholars} />
          <p className="vnote">Two scholars (engineered for the demo) are middle authors on very cited papers with 3% shares: high by citations, low by capital. Across everyone, the rank correlation is {stats.spearman.toFixed(2)}.</p>
        </Card>
        <div className="wide"><Productivity stats={data?.fieldStats} correction={settings.correction} onCorrection={onCorrection} /></div>
      </div>
      ),
      (
      <div className="vgrid">
        <Card kicker="Diversity" title="Who is rewarded for what, by field?" note="role mix of each field's capital">
          <div className="rolebars">{fields.map((f) => <RoleBar key={f.name} label={f.name} author={f.author} reviewer={f.reviewer} replicator={f.replicator} />)}</div>
          <ul className="vlegend big"><li><i className="sw role-author" />Authors</li><li><i className="sw role-reviewer" />Peer reviewers</li><li><i className="sw role-replicator" />Replicators</li></ul>
          <p className="vnote">Field C pays reviewers only {pct(fields[2].reviewer)} of its capital, Field B {pct(fields[1].reviewer)}.</p>
        </Card>
        <Card kicker="Diversity" title="Does a scholar rely on one paper?" note="paper entropy per scholar (1 = evenly spread)">
          <Strip scholars={scholars} />
          <p className="vnote">Each dot is a scholar; the bar is the field’s median. A low value means most of a scholar’s capital sits on a single paper.</p>
        </Card>
      </div>
      ),
      (
    <div className="vgrid">
      <Card kicker="Risk" title="Who carries risk for their return?" note="per scholar; size is capital, colour is field" wide>
        <Scatter scholars={scholars} />
        <ul className="vlegend big">{fields.map((f, i) => <li key={f.name}><i className="sw" style={{ background: FIELD_VAR[i % 3] }} />{f.name}</li>)}</ul>
      </Card>
      <div className="kpis wide">
        <Kpi label="Authors lose" value={pct(stats.loss.author)} text="of their capital sits on retracted papers" />
        <Kpi label="Reviewers lose" value={pct(stats.loss.reviewer)} text="of theirs" />
        <Kpi label="Replicators lose" value={pct(stats.loss.replicator)} text="of theirs" />
      </div>
    </div>
      ),
      ]}
    </Pages>
  );
}
