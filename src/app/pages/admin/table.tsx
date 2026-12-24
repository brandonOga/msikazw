import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router';
import { ArrowDown, ArrowUp, ChevronLeft, ChevronRight, X } from 'lucide-react';

/* ──────────────────────────────────────────────────────────────────────────
   The admin tables: click a row (or its name) to open its details in a panel
   that slides in from the right. The open row lives in the address (?open=),
   so a link, a notification or another panel can open it directly.
   ────────────────────────────────────────────────────────────────────────── */

/** Which row is open, kept in ?open= next to ?tab=. */
export function useOpenRow(): [string | null, (id: string | null) => void] {
  const [params, setParams] = useSearchParams();
  const open = params.get('open');
  const set = (id: string | null) => {
    const next = new URLSearchParams(params);
    if (id) next.set('open', id); else next.delete('open');
    setParams(next, { replace: true });
  };
  return [open, set];
}

export interface Column<T> {
  id: string;
  label: string;
  cell: (row: T) => React.ReactNode;
  /** Makes the column sortable by this value */
  sort?: (row: T) => string | number;
  /** The row's name: it becomes the button that opens the row */
  primary?: boolean;
  align?: 'end';
  /** Left out of the phone card */
  hideSm?: boolean;
  width?: string;
}

type Sort = { id: string; dir: 1 | -1 } | null;

export function DataTable<T>({ label, rows, columns, rowKey, onOpen, openKey, empty, pageSize = 25, defaultSort, rowTone }: {
  label: string;
  rows: T[];
  columns: Column<T>[];
  rowKey: (row: T) => string;
  onOpen: (row: T) => void;
  openKey?: string | null;
  empty: React.ReactNode;
  pageSize?: number;
  defaultSort?: Sort;
  /** Draws attention to a row, e.g. one waiting for review */
  rowTone?: (row: T) => 'attention' | undefined;
}) {
  const [sort, setSort] = useState<Sort>(defaultSort ?? null);
  const [shown, setShown] = useState(pageSize);
  useEffect(() => setShown(pageSize), [rows.length, pageSize]);

  const sorted = useMemo(() => {
    const col = sort && columns.find(c => c.id === sort.id);
    if (!col?.sort) return rows;
    const by = col.sort;
    return [...rows].sort((a, b) => {
      const x = by(a), y = by(b);
      return (typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y))) * sort!.dir;
    });
  }, [rows, sort, columns]);

  const flip = (c: Column<T>) => setSort(s => s?.id === c.id ? { id: c.id, dir: s.dir === 1 ? -1 : 1 } : { id: c.id, dir: typeof c.sort!(rows[0]) === 'number' ? -1 : 1 });

  if (rows.length === 0) return <div className="pg-card ad-table">{empty}</div>;

  return (
    <div className="ad-dt-box">
      <div className="pg-card ad-dt-wrap">
        <table className="ad-dt" aria-label={label}>
          <thead>
            <tr>
              {columns.map(c => (
                <th key={c.id} scope="col" style={c.width ? { width: c.width } : undefined}
                  className={`${c.align === 'end' ? 'is-end' : ''}${c.hideSm ? ' ad-dt-hide-sm' : ''}`}
                  aria-sort={sort?.id === c.id ? (sort.dir === 1 ? 'ascending' : 'descending') : undefined}>
                  {c.sort ? (
                    <button type="button" onClick={() => flip(c)}>
                      {c.label}
                      {sort?.id === c.id && (sort.dir === 1 ? <ArrowUp aria-hidden="true" /> : <ArrowDown aria-hidden="true" />)}
                    </button>
                  ) : c.label}
                </th>
              ))}
              <th scope="col" className="ad-dt-go"><span className="sr-only">Open</span></th>
            </tr>
          </thead>
          <tbody>
            {sorted.slice(0, shown).map(r => {
              const key = rowKey(r);
              return (
                <tr key={key} onClick={() => onOpen(r)} className={`${openKey === key ? 'is-open' : ''}${rowTone?.(r) === 'attention' ? ' is-attention' : ''}`}>
                  {columns.map(c => (
                    <td key={c.id} data-label={c.label}
                      className={`${c.align === 'end' ? 'is-end' : ''}${c.hideSm ? ' ad-dt-hide-sm' : ''}${c.primary ? ' ad-dt-primary' : ''}`}>
                      {c.primary
                        ? <button type="button" className="ad-dt-open" onClick={e => { e.stopPropagation(); onOpen(r); }}>{c.cell(r)}</button>
                        : c.cell(r)}
                    </td>
                  ))}
                  <td className="ad-dt-go" aria-hidden="true"><ChevronRight /></td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <div className="ad-dt-foot">
        <span>Showing {Math.min(shown, sorted.length)} of {sorted.length}</span>
        {sorted.length > shown && <button className="pg-btn pg-btn-line pg-btn-sm" onClick={() => setShown(s => s + pageSize)}>Show more</button>}
      </div>
    </div>
  );
}

/** A picture or initial, then a bold line and a quiet line under it. */
export function Who({ picture, name, sub, square }: { picture?: string; name: string; sub?: React.ReactNode; square?: boolean }) {
  return (
    <span className="ad-who">
      {picture
        ? <img src={picture} alt="" className={square ? 'is-square' : ''} loading="lazy" />
        : <i aria-hidden="true" className={square ? 'is-square' : ''}>{name.trim().charAt(0).toUpperCase() || '?'}</i>}
      <span><b>{name}</b>{sub && <small>{sub}</small>}</span>
    </span>
  );
}

/** Two lines in one cell: a value and a quiet note under it. */
export const Two = ({ top, sub }: { top: React.ReactNode; sub?: React.ReactNode }) => (
  <span className="ad-two"><b>{top}</b>{sub && <small>{sub}</small>}</span>
);

/** The details panel. Escape or the scrim closes it; arrows step through the list. */
export function Panel({ title, sub, picture, status, onClose, onPrev, onNext, position, children, footer, contact }: {
  title: string; sub?: React.ReactNode; picture?: React.ReactNode; status?: React.ReactNode;
  onClose: () => void; onPrev?: () => void; onNext?: () => void; position?: string;
  children: React.ReactNode; footer?: React.ReactNode; contact?: React.ReactNode;
}) {
  const box = useRef<HTMLDivElement>(null);
  // The latest handlers, so the key listener is added once, when the panel opens
  const keys = useRef({ onClose, onPrev, onNext });
  keys.current = { onClose, onPrev, onNext };
  useEffect(() => {
    const back = document.activeElement as HTMLElement | null;
    box.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      const typing = (e.target as HTMLElement)?.closest('input, textarea, select');
      const k = keys.current;
      if (e.key === 'Escape') k.onClose();
      else if (!typing && e.key === 'ArrowUp' && k.onPrev) { e.preventDefault(); k.onPrev(); }
      else if (!typing && e.key === 'ArrowDown' && k.onNext) { e.preventDefault(); k.onNext(); }
    };
    window.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => { window.removeEventListener('keydown', onKey); document.body.style.overflow = ''; back?.focus?.(); };
  }, []);
  // A new row: start at the top
  useEffect(() => { box.current?.querySelector('.ad-panel-body')?.scrollTo({ top: 0 }); }, [title]);

  return (
    <div className="ad-panel-wrap">
      <div className="ad-panel-scrim" onClick={onClose} />
      <div ref={box} tabIndex={-1} className="ad-panel" role="dialog" aria-modal="true" aria-label={title}>
        <div className="ad-panel-nav">
          {(onPrev || onNext) && (
            <div className="ad-panel-step">
              <button type="button" onClick={onPrev} disabled={!onPrev} aria-label="Previous"><ChevronLeft /></button>
              <button type="button" onClick={onNext} disabled={!onNext} aria-label="Next"><ChevronRight /></button>
              {position && <span>{position}</span>}
            </div>
          )}
          <button type="button" className="ad-panel-x" onClick={onClose} aria-label="Close"><X /></button>
        </div>
        <div className="ad-panel-body">
          <div className="ad-panel-head">
            {picture}
            <div className="min-w-0">
              <h2 className="pg-h3">{title}</h2>
              {sub && <p>{sub}</p>}
              {status && <div className="ad-panel-status">{status}</div>}
            </div>
          </div>
          {contact && <div className="ad-panel-contact">{contact}</div>}
          {children}
        </div>
        {footer && <div className="ad-panel-foot">{footer}</div>}
      </div>
    </div>
  );
}

/** Steps through the rows in the order the table shows them. */
export function usePanelSteps<T>(rows: T[], key: (r: T) => string, openId: string | null, open: (id: string) => void) {
  const i = openId ? rows.findIndex(r => key(r) === openId) : -1;
  return {
    position: i >= 0 ? `${i + 1} of ${rows.length}` : undefined,
    onPrev: i > 0 ? () => open(key(rows[i - 1])) : undefined,
    onNext: i >= 0 && i < rows.length - 1 ? () => open(key(rows[i + 1])) : undefined,
  };
}

export const PanelSection = ({ title, action, children }: { title: string; action?: React.ReactNode; children: React.ReactNode }) => (
  <section className="ad-panel-sec">
    <div className="ad-panel-sec-head"><h3>{title}</h3>{action}</div>
    {children}
  </section>
);

/** Label and value pairs, with an icon each. */
export function Facts({ items }: { items: { Icon: React.ElementType; label: string; value?: React.ReactNode }[] }) {
  return (
    <dl className="ad-facts">
      {items.map(f => (
        <div key={f.label}>
          <dt><f.Icon aria-hidden="true" />{f.label}</dt>
          <dd>{f.value || <span className="ad-dim">Not given</span>}</dd>
        </div>
      ))}
    </dl>
  );
}

/** Small numbers across the top of a panel. */
export const Stats = ({ items }: { items: { label: string; value: React.ReactNode; sub?: string }[] }) => (
  <div className="ad-stats">
    {items.map(s => <div key={s.label}><span>{s.label}</span><b>{s.value}</b>{s.sub && <small>{s.sub}</small>}</div>)}
  </div>
);

/** A contact button in a panel's header. */
export const ContactLink = ({ href, Icon, label, external }: { href: string; Icon: React.ElementType; label: string; external?: boolean }) => (
  <a href={href} {...(external && { target: '_blank', rel: 'noreferrer' })}><Icon aria-hidden="true" />{label}</a>
);

export const money = (n: number) => `$${n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export const daysSince = (iso?: string) => {
  if (!iso) return undefined;
  const t = new Date(iso).getTime();
  return isNaN(t) ? undefined : Math.max(0, Math.floor((Date.now() - t) / 86_400_000));
};

export const whatsappLink = (n: string) => `https://wa.me/${n.replace(/\D/g, '').replace(/^0/, '263')}`;
