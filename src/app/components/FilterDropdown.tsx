import { ChevronDown } from 'lucide-react';

export function FilterDropdown({
  value, onChange, options, label,
}: {
  value: string; onChange: (v: string) => void; options: { label: string; value: string }[]; label: string;
}) {
  return (
    <label className="pg-sort">
      {label}
      <select value={value} onChange={e => onChange(e.target.value)}>
        {options.map(opt => <option key={opt.value} value={opt.value}>{opt.label}</option>)}
      </select>
      <ChevronDown aria-hidden="true" />
    </label>
  );
}
