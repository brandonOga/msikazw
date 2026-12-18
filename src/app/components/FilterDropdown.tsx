import { useState } from 'react';
import { ChevronDown } from 'lucide-react';

/* Browsers that support :open flip the arrow in CSS. Others get a close stand-in:
   the arrow flips on press and turns back once an option is chosen or focus leaves. */
const supportsOpen = typeof CSS !== 'undefined' && CSS.supports?.('selector(:open)');

export function FilterDropdown({
  value, onChange, options, label,
}: {
  value: string; onChange: (v: string) => void; options: { label: string; value: string }[]; label: string;
}) {
  const [open, setOpen] = useState(false);
  // Set by mouse and touch so the keyboard-only focus style stays hidden for them
  const [pointer, setPointer] = useState(false);

  return (
    <label className="pg-sort" data-open={!supportsOpen && open ? '' : undefined} data-pointer={pointer ? '' : undefined}>
      {label}
      <select
        value={value}
        onPointerDown={() => { setPointer(true); setOpen(o => !o); }}
        onKeyDown={e => { setPointer(false); if (e.key === 'Escape' || e.key === 'Enter') setOpen(false); }}
        onChange={e => { setOpen(false); onChange(e.target.value); }}
        onBlur={() => { setOpen(false); setPointer(false); }}
      >
        {options.map(opt => <option key={opt.value} value={opt.value}>{opt.label}</option>)}
      </select>
      <ChevronDown aria-hidden="true" />
    </label>
  );
}
