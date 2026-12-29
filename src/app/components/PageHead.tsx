import React from 'react';

/**
 * The heading at the top of every dashboard page (buyer, seller and admin):
 * the title, a line saying what the page is for, and buttons on the right.
 * Styles in buyer.css (.by-head).
 */
export function PageHead({ title, sub, children }: { title: string; sub?: React.ReactNode; children?: React.ReactNode }) {
  return (
    <div className="by-head">
      <div><h1 className="pg-h2">{title}</h1>{sub && <p>{sub}</p>}</div>
      {children && <div className="by-head-end">{children}</div>}
    </div>
  );
}
