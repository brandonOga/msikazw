import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import { ArrowRight, Search } from 'lucide-react';

/** Sections of the admin dashboard, with the words people might type to find them. */
const SECTIONS: { tab: string; label: string; words: string }[] = [
  { tab: 'overview',      label: 'Overview',      words: 'home dashboard start today' },
  { tab: 'stores',        label: 'Sellers',       words: 'shops stores applications approve suspend' },
  { tab: 'products',      label: 'Products',      words: 'listings items stock sold out take down' },
  { tab: 'categories',    label: 'Categories',    words: 'groups sections hide add remove' },
  { tab: 'orders',        label: 'Orders',        words: 'sales escrow payments' },
  { tab: 'disputes',      label: 'Disputes',      words: 'refunds problems complaints' },
  { tab: 'payouts',       label: 'Payouts',       words: 'money zig exchange rate' },
  { tab: 'enquiries',     label: 'Enquiries',     words: 'messages contact support inbox' },
  { tab: 'users',         label: 'Users',         words: 'buyers accounts people customers' },
  { tab: 'notifications', label: 'Notifications', words: 'alerts' },
  { tab: 'settings',      label: 'Settings',      words: 'password maintenance fee auto approve admins team' },
];

/** What a search can look through, and the section it opens. */
const SCOPES: { tab: string; label: string }[] = [
  { tab: 'stores',    label: 'sellers' },
  { tab: 'users',     label: 'users' },
  { tab: 'products',  label: 'products' },
  { tab: 'enquiries', label: 'messages' },
];

export function AdminSearch() {
  const navigate = useNavigate();
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(false);
  const [at, setAt] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const box = useRef<HTMLDivElement>(null);

  // Ctrl K (or ⌘K) from anywhere in the dashboard
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); input.current?.focus(); setOpen(true); }
    };
    const onDown = (e: MouseEvent) => { if (box.current && !box.current.contains(e.target as Node)) setOpen(false); };
    window.addEventListener('keydown', onKey);
    document.addEventListener('mousedown', onDown);
    return () => { window.removeEventListener('keydown', onKey); document.removeEventListener('mousedown', onDown); };
  }, []);

  const term = q.trim();
  const options = useMemo(() => {
    const t = term.toLowerCase();
    const sections = SECTIONS.filter(s => !t || `${s.label} ${s.words}`.toLowerCase().includes(t))
      .map(s => ({ key: `go-${s.tab}`, group: 'Go to', label: <>{s.label}</>, url: `/admin-dashboard?tab=${s.tab}` }));
    const searches = term ? SCOPES.map(s => ({
      key: `find-${s.tab}`, group: 'Search', label: <>Search {s.label} for <b>“{term}”</b></>,
      url: `/admin-dashboard?tab=${s.tab}&q=${encodeURIComponent(term)}`,
    })) : [];
    return [...searches, ...sections.slice(0, term ? 4 : 11)];
  }, [term]);

  useEffect(() => setAt(0), [term]);

  const choose = (url: string) => {
    navigate(url);
    setOpen(false);
    setQ('');
    input.current?.blur();
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setOpen(true); setAt(i => Math.min(i + 1, options.length - 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setAt(i => Math.max(i - 1, 0)); }
    else if (e.key === 'Enter' && options[at]) { e.preventDefault(); choose(options[at].url); }
    else if (e.key === 'Escape') { setOpen(false); input.current?.blur(); }
  };

  return (
    <div className="ad-search hidden md:block" ref={box}>
      <label>
        <Search className="w-4 h-4" aria-hidden="true" />
        <input ref={input} value={q} placeholder="Search sellers, users, products, messages"
          onChange={e => { setQ(e.target.value); setOpen(true); }} onFocus={() => setOpen(true)} onKeyDown={onKeyDown}
          role="combobox" aria-expanded={open} aria-controls="ad-search-list" aria-autocomplete="list"
          aria-activedescendant={open && options[at] ? `ad-opt-${options[at].key}` : undefined} aria-label="Search the dashboard" />
        <kbd aria-hidden="true">Ctrl K</kbd>
      </label>
      {open && options.length > 0 && (
        <div className="ad-search-list" id="ad-search-list" role="listbox">
          {options.map((o, i) => (
            <div key={o.key}>
              {(i === 0 || options[i - 1].group !== o.group) && <p>{o.group}</p>}
              <button id={`ad-opt-${o.key}`} role="option" aria-selected={i === at} tabIndex={-1}
                onMouseEnter={() => setAt(i)} onClick={() => choose(o.url)}>
                {o.group === 'Search' ? <Search aria-hidden="true" /> : <ArrowRight aria-hidden="true" />}
                <span>{o.label}</span>
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
