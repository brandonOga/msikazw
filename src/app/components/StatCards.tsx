import React from 'react';

/** One key number. Give it `onClick` to make the whole card open the section it counts. */
export type Stat = {
  label: string;
  value: React.ReactNode;
  sub?: React.ReactNode;
  Icon: React.ElementType;
  /** A line under a divider, such as how this week compares with last. */
  foot?: React.ReactNode;
  onClick?: () => void;
};

/**
 * The row of key numbers at the top of an overview: the same card on the buyer,
 * seller and admin dashboards (styles in buyer.css, .by-kpi).
 */
export function StatCards({ stats, className = '' }: { stats: Stat[]; className?: string }) {
  return (
    <div className={`by-kpis${stats.length === 5 ? ' is-five' : stats.length === 3 ? ' is-three' : ''} ${className}`.trim()}>
      {stats.map(({ label, value, sub, Icon, foot, onClick }) => {
        const body = (
          <>
            <span className="by-kpi-icon"><Icon aria-hidden="true" /></span>
            <span className="by-kpi-label">{label}</span>
            <span className="by-kpi-value">{value}</span>
            {sub && <span className="by-kpi-sub">{sub}</span>}
            {foot && <span className="by-kpi-foot">{foot}</span>}
          </>
        );
        return onClick
          ? <button key={label} type="button" className="by-kpi" onClick={onClick}>{body}</button>
          : <div key={label} className="by-kpi">{body}</div>;
      })}
    </div>
  );
}
