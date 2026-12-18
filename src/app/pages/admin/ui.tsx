import React, { createContext, useContext, useEffect } from 'react';
import { X } from 'lucide-react';

/** The menu group the open section sits in ("Marketplace", "Sales"…), shown above its title. */
export const EyebrowContext = createContext('');

/** Every admin section opens the same way: where it is, what it is, what it's for, and its main action. */
export function SectionHead({ title, sub, action, eyebrow }: { title: string; sub: string; action?: React.ReactNode; eyebrow?: string }) {
  const group = useContext(EyebrowContext);
  const over = eyebrow ?? group;
  return (
    <div className="ad-head">
      <div>
        {over && <p className="ad-eyebrow">{over}</p>}
        <h2 className="pg-h2">{title}</h2>
        <p>{sub}</p>
      </div>
      {action}
    </div>
  );
}

export type PillTone = 'green' | 'yellow' | 'red' | 'grey' | 'blue';
export function Pill({ tone = 'grey', children }: { tone?: PillTone; children: React.ReactNode }) {
  return <span className={`ad-pill ad-pill-${tone}`}><i aria-hidden="true" />{children}</span>;
}

/** Filter tabs with a count on each. */
export function Tabs<T extends string>({ value, onChange, items }: {
  value: T; onChange: (v: T) => void; items: { id: T; label: string; count?: number }[];
}) {
  return (
    <div className="ad-tabs" role="tablist">
      {items.map(t => (
        <button key={t.id} role="tab" aria-selected={value === t.id} onClick={() => onChange(t.id)}>
          {t.label}{t.count !== undefined && <span>{t.count}</span>}
        </button>
      ))}
    </div>
  );
}

export function Empty({ icon: Icon, title, children }: { icon: React.ElementType; title: string; children?: React.ReactNode }) {
  return (
    <div className="ad-empty">
      <Icon aria-hidden="true" />
      <p className="ad-empty-title">{title}</p>
      {children && <p>{children}</p>}
    </div>
  );
}

/** A centred dialog. Escape or a click outside closes it. */
export function Dialog({ title, onClose, children, footer, wide }: {
  title: string; onClose: () => void; children: React.ReactNode; footer?: React.ReactNode; wide?: boolean;
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  return (
    <div className="ad-overlay" onClick={onClose}>
      <div className={`ad-dialog${wide ? ' ad-dialog-wide' : ''}`} role="dialog" aria-modal="true" aria-label={title} onClick={e => e.stopPropagation()}>
        <div className="ad-dialog-head">
          <h3 className="pg-h4">{title}</h3>
          <button onClick={onClose} aria-label="Close"><X /></button>
        </div>
        <div className="ad-dialog-body">{children}</div>
        {footer && <div className="ad-dialog-foot">{footer}</div>}
      </div>
    </div>
  );
}

export const fmtDate = (iso: string) => {
  const d = new Date(iso);
  return isNaN(d.getTime()) ? iso : d.toLocaleDateString('en-ZW', { day: 'numeric', month: 'short', year: 'numeric' });
};
