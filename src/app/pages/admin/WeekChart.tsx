import { useState } from 'react';

/** A gridline step of 1, 2 or 5 × 10ⁿ (never below 1), so every line lands on a whole, plain number. */
function niceStep(n: number) {
  if (n <= 1) return 1;
  const p = 10 ** Math.floor(Math.log10(n));
  const f = n / p;
  return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10) * p;
}

/**
 * This week against last week, one point a day. This week is the solid green line,
 * last week the dashed grey one. Hovering or tabbing to a day shows both values.
 */
export function WeekChart({ cur, prev, labels, format, name }: {
  cur: number[]; prev: number[]; labels: string[]; format: (n: number) => string; name: string;
}) {
  const [at, setAt] = useState<number | null>(null);
  const step = niceStep(Math.max(...cur, ...prev) / 4);
  const max = step * 4;
  const ticks = [4, 3, 2, 1, 0].map(k => k * step);
  const x = (i: number) => (i / (cur.length - 1)) * 100;
  const y = (v: number) => 100 - (v / max) * 100;
  const path = (a: number[]) => a.map((v, i) => `${i ? 'L' : 'M'}${x(i)},${y(v)}`).join(' ');
  const empty = cur.every(v => v === 0) && prev.every(v => v === 0);

  return (
    <div className="ad-chart">
      <div className="ad-chart-legend" aria-hidden="true">
        <span><i className="is-cur" />This week</span>
        <span><i className="is-prev" />Last week</span>
      </div>

      <div className="ad-chart-body">
        <div className="ad-chart-y" aria-hidden="true">
          {ticks.map(t => <span key={t}>{format(t)}</span>)}
        </div>

        <div className="ad-chart-plot" onMouseLeave={() => setAt(null)}>
          {ticks.map(t => <div key={t} className="ad-chart-grid" style={{ top: `${y(t)}%` }} />)}
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
            <path d={path(prev)} className="ad-line-prev" vectorEffect="non-scaling-stroke" />
            <path d={path(cur)} className="ad-line-cur" vectorEffect="non-scaling-stroke" />
          </svg>
          {cur.map((v, i) => (
            <span key={i} className="ad-chart-dot" style={{ left: `${x(i)}%`, top: `${y(v)}%` }} aria-hidden="true" />
          ))}
          {at !== null && <div className="ad-chart-cross" style={{ left: `${x(at)}%` }} aria-hidden="true" />}

          {/* Hit areas: one column per day, wider than the line itself */}
          <div className="ad-chart-hits">
            {cur.map((v, i) => (
              <button key={i} type="button" onMouseEnter={() => setAt(i)} onFocus={() => setAt(i)} onBlur={() => setAt(null)}
                aria-label={`${labels[i]}: ${format(v)} this week, ${format(prev[i])} the same day last week`} />
            ))}
          </div>

          {at !== null && (
            <div className={`ad-chart-tip${at > 3 ? ' is-left' : ''}`} style={{ left: `${x(at)}%` }} role="status">
              <p>{labels[at]}</p>
              <div><i className="is-cur" /><b>{format(cur[at])}</b> this week</div>
              <div><i className="is-prev" /><b>{format(prev[at])}</b> last week</div>
            </div>
          )}

          {empty && <p className="ad-chart-empty">Nothing in the last two weeks yet.</p>}
        </div>
      </div>

      <div className="ad-chart-x" aria-hidden="true">
        {labels.map(l => <span key={l}>{l}</span>)}
      </div>

      <div className="sr-only"><table>
        <caption>{name}, each day this week and the same day last week</caption>
        <thead><tr><th>Day</th><th>This week</th><th>Last week</th></tr></thead>
        <tbody>{labels.map((l, i) => <tr key={l}><td>{l}</td><td>{format(cur[i])}</td><td>{format(prev[i])}</td></tr>)}</tbody>
      </table></div>
    </div>
  );
}
