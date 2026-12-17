import { ChevronDown } from 'lucide-react';

export function FilterDropdown({
  value, onChange, options, label, minWidth,
}: {
  value: string; onChange: (v: string) => void; options: { label: string; value: string }[]; label: string; minWidth?: string;
}) {
  return (
    <div className="relative">
      <select value={value} onChange={e => onChange(e.target.value)} aria-label={label} className="pg-select" style={{ minWidth }}>
        {options.map(opt => <option key={opt.value} value={opt.value}>{opt.label}</option>)}
      </select>
      <ChevronDown className="absolute right-3.5 top-1/2 -translate-y-1/2 w-4 h-4 pointer-events-none" aria-hidden="true" />
    </div>
  );
}
