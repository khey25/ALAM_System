import { MdAdd } from 'react-icons/md';

/**
 * Round floating button (bottom-right) with a label that slides out on hover or keyboard focus.
 * icon:  defaults to +.  morph: the + spins on hover and turns into × while `open` is true.
 */
export default function FloatingActionButton({ icon: Icon = MdAdd, iconSize = 32, label, onClick, open = false, morph = false, disabled = false }) {
  const shownLabel = open ? 'Close' : label;

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={shownLabel}
      aria-expanded={morph ? open : undefined}
      className="group relative w-16 h-16 bg-[#AF0000] text-white rounded-full shadow-lg hover:shadow-xl hover:bg-[#8A0000] hover:scale-110 transition-all flex items-center justify-center disabled:opacity-60 disabled:hover:scale-100"
    >
      <Icon
        size={iconSize}
        className={`transition-transform duration-300 ease-out ${morph ? (open ? 'rotate-45' : 'group-hover:rotate-90') : ''}`}
      />
      <span
        className="pointer-events-none absolute right-full mr-3 whitespace-nowrap rounded-full bg-gray-900/90 text-white text-sm font-bold px-3 py-1.5 shadow-lg opacity-0 translate-x-2 transition-all duration-200 group-hover:opacity-100 group-hover:translate-x-0 group-focus-visible:opacity-100 group-focus-visible:translate-x-0"
        aria-hidden="true"
      >
        {shownLabel}
      </span>
    </button>
  );
}
