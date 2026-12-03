import { useEffect, useRef, useState } from 'react';

const TONES = {
  amber: { border: 'border-amber-400', icon: 'bg-amber-100 text-amber-700' },
  sky: { border: 'border-sky-500', icon: 'bg-sky-100 text-sky-700' },
  green: { border: 'border-green-600', icon: 'bg-green-100 text-green-700' },
  gray: { border: 'border-gray-400', icon: 'bg-gray-100 text-gray-700' },
};

// Counts from the last shown number up (or down) to `target`. Instant if the user prefers less motion.
function useCountUp(target, duration = 900) {
  const [value, setValue] = useState(0);
  const shownRef = useRef(0);

  useEffect(() => {
    if (target === null || target === undefined) return undefined;
    const from = shownRef.current;
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduceMotion || from === target) {
      shownRef.current = target;
      setValue(target);
      return undefined;
    }
    let frame;
    const start = performance.now();
    const tick = (now) => {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      const next = Math.round(from + (target - from) * eased);
      shownRef.current = next;
      setValue(next);
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [target, duration]);

  return value;
}

/**
 * Number tile for the admin dashboard row.
 * value: null while loading (shows a placeholder), then a number that counts up.
 * onClick: optional, makes the tile a button (e.g. jump to that page).
 */
export default function StatTile({ label, value, icon: Icon, tone = 'gray', onClick, hint, index = 0 }) {
  const shown = useCountUp(value);
  const style = TONES[tone] || TONES.gray;
  const Tag = onClick ? 'button' : 'div';

  return (
    <Tag
      type={onClick ? 'button' : undefined}
      onClick={onClick}
      title={hint}
      className={`stat-enter w-full text-left bg-white rounded-2xl shadow-xl p-4 sm:p-5 flex items-center gap-3 sm:gap-4 border-l-4 ${style.border} ${
        onClick ? 'cursor-pointer transition-all duration-200 hover:-translate-y-1 hover:shadow-2xl' : ''
      }`}
      style={{ animationDelay: `${index * 70}ms` }}
    >
      <div className={`w-11 h-11 sm:w-12 sm:h-12 rounded-xl flex items-center justify-center shrink-0 ${style.icon}`}>
        <Icon size={26} />
      </div>
      <div className="min-w-0">
        <p className="text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-gray-500 leading-tight">{label}</p>
        {value === null || value === undefined ? (
          <div className="h-8 w-12 mt-1 rounded-lg bg-gray-200 animate-pulse" aria-label="Loading" />
        ) : (
          <p className="text-3xl font-extrabold text-gray-900 tabular-nums leading-tight" aria-live="polite">{shown}</p>
        )}
      </div>
    </Tag>
  );
}
