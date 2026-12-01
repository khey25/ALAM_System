// The item's Description (max 500 characters), used on every add/report/approve/edit form.
export const DESCRIPTION_MAX = 500;

export default function DescriptionField({ value, onChange, label = 'Description', id = 'item-description', autoFocus = false }) {
  const length = (value || '').length;
  return (
    <div>
      <label htmlFor={id} className="block text-sm text-gray-900 mb-1">{label}</label>
      <textarea
        id={id}
        required
        rows={3}
        maxLength={DESCRIPTION_MAX}
        autoFocus={autoFocus}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder="e.g. Blue Hydro Flask, 32oz, dent on the bottom"
        className="w-full border border-black rounded px-3 py-2 outline-none focus:ring-1 focus:ring-[#AF0000] focus:border-[#AF0000] transition-colors resize-y text-sm"
      />
      <div className="flex justify-between gap-3 mt-1">
        <p className="text-[11px] text-gray-500 leading-snug">
          Describe the item: color, brand, size, condition. Don&apos;t include details only the owner would know
          (contents, passcodes, hidden marks); staff use those to verify claims.
        </p>
        <span className={`text-[11px] font-semibold shrink-0 ${length >= DESCRIPTION_MAX ? 'text-[#AF0000]' : 'text-gray-400'}`}>
          {length} / {DESCRIPTION_MAX}
        </span>
      </div>
    </div>
  );
}
