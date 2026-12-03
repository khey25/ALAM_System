import { useMemo } from 'react';
import Modal from './Modal';

const CONFETTI_COLORS = ['#AF0000', '#FDE047', '#16A34A', '#0EA5E9', '#F97316', '#FFFFFF'];

// A one-time burst of paper pieces from the middle of the screen (CSS only, no packages)
export function ConfettiBurst({ pieces = 36 }) {
  const parts = useMemo(
    () =>
      Array.from({ length: pieces }).map((_, i) => {
        const angle = (Math.PI * 2 * i) / pieces + (Math.random() - 0.5) * 0.5;
        const distance = 140 + Math.random() * 200;
        return {
          x: `${Math.round(Math.cos(angle) * distance)}px`,
          y: `${Math.round(Math.sin(angle) * distance * 0.8 - 80)}px`,
          r: `${Math.round(Math.random() * 720 - 360)}deg`,
          color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
          duration: `${1100 + Math.round(Math.random() * 600)}ms`,
          delay: `${Math.round(Math.random() * 120)}ms`,
          wide: i % 3 === 0,
        };
      }),
    [pieces]
  );

  return (
    <div className="confetti-layer fixed inset-0 z-[65] pointer-events-none overflow-hidden" aria-hidden="true">
      {parts.map((p, i) => (
        <span
          key={i}
          className={`confetti-piece absolute left-1/2 top-[42%] rounded-sm ${p.wide ? 'w-3 h-1.5' : 'w-2 h-3'}`}
          style={{
            backgroundColor: p.color,
            '--x': p.x,
            '--y': p.y,
            '--r': p.r,
            animationDuration: p.duration,
            animationDelay: p.delay,
          }}
        />
      ))}
    </div>
  );
}

// Green circle that draws itself, then the check mark
export function AnimatedCheck() {
  return (
    <svg viewBox="0 0 52 52" className="success-check w-20 h-20 mx-auto" aria-hidden="true">
      <circle className="success-check-circle" cx="26" cy="26" r="24" fill="none" />
      <path className="success-check-mark" fill="none" d="M15 27l7 7 15-15" />
    </svg>
  );
}

/**
 * Success popup with the animated check mark.
 * children: extra buttons shown above DONE (e.g. "View my reports").
 */
export default function SuccessDialog({ title, message, onClose, confetti = false, children }) {
  return (
    <>
      <Modal onClose={onClose} size="sm:max-w-sm" zIndex="z-[60]" className="text-center" label={title}>
        <div className="pt-2">
          <AnimatedCheck />
          <h2 className="text-xl font-bold text-black mt-4 break-words">{title}</h2>
          {message && <p className="text-sm text-gray-600 mt-2 leading-relaxed break-words">{message}</p>}
          <div className="mt-6 flex flex-col gap-3">
            {children}
            <button
              type="button"
              onClick={onClose}
              className="w-full py-3 bg-[#AF0000] text-white font-bold rounded-2xl hover:bg-[#8A0000] transition-colors"
            >
              DONE
            </button>
          </div>
        </div>
      </Modal>
      {confetti && <ConfettiBurst />}
    </>
  );
}
