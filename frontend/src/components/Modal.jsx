import { useEffect, useId, useRef } from 'react';

// Shared by every open popup, so Escape only closes the one on top
// and the page behind stays locked until the last popup closes.
const openStack = [];
let lockCount = 0;
let savedOverflow = '';
let savedPaddingRight = '';

function lockPageScroll() {
  if (lockCount === 0) {
    const body = document.body;
    savedOverflow = body.style.overflow;
    savedPaddingRight = body.style.paddingRight;
    // Keep the page from jumping sideways when the scrollbar disappears
    const scrollbar = window.innerWidth - document.documentElement.clientWidth;
    if (scrollbar > 0) body.style.paddingRight = `${scrollbar}px`;
    body.style.overflow = 'hidden';
  }
  lockCount += 1;
}

function unlockPageScroll() {
  lockCount = Math.max(0, lockCount - 1);
  if (lockCount === 0) {
    document.body.style.overflow = savedOverflow;
    document.body.style.paddingRight = savedPaddingRight;
  }
}

/**
 * Popup wrapper used by every dialog in the app.
 * - Fades in and zooms in on larger screens; slides up as a bottom sheet on phones.
 * - Closes with Escape or a click on the dark background (unless closeDisabled, e.g. while saving).
 *
 * size:    max width from sm screens up (phones always use the full width)
 * zIndex:  raise it for dialogs that open on top of another popup
 */
export default function Modal({
  onClose,
  children,
  size = 'sm:max-w-md',
  zIndex = 'z-50',
  closeDisabled = false,
  padding = 'p-6 sm:p-8',
  className = '',
  label,
}) {
  const id = useId();
  const panelRef = useRef(null);
  const pressStartedOnBackdrop = useRef(false);
  const onCloseRef = useRef(onClose);
  const closeDisabledRef = useRef(closeDisabled);

  useEffect(() => {
    onCloseRef.current = onClose;
    closeDisabledRef.current = closeDisabled;
  });

  useEffect(() => {
    openStack.push(id);
    lockPageScroll();

    const previouslyFocused = document.activeElement;
    // Move keyboard focus into the popup unless a field inside already took it (autoFocus)
    if (panelRef.current && !panelRef.current.contains(document.activeElement)) {
      panelRef.current.focus({ preventScroll: true });
    }

    const handleKeyDown = (e) => {
      const isTopmost = openStack[openStack.length - 1] === id;
      if (e.key === 'Escape' && isTopmost && !closeDisabledRef.current) {
        e.stopPropagation();
        onCloseRef.current?.();
      }
    };
    document.addEventListener('keydown', handleKeyDown);

    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      const index = openStack.lastIndexOf(id);
      if (index !== -1) openStack.splice(index, 1);
      unlockPageScroll();
      // Give focus back to whatever opened the popup (e.g. the card that was clicked)
      if (previouslyFocused && document.body.contains(previouslyFocused)) {
        previouslyFocused.focus?.({ preventScroll: true });
      }
    };
  }, [id]);

  // Only close when the press both started and ended on the dark background,
  // so selecting text inside a form and releasing outside does not close it.
  const handleMouseDown = (e) => {
    pressStartedOnBackdrop.current = e.target === e.currentTarget;
  };
  const handleClick = (e) => {
    if (e.target === e.currentTarget && pressStartedOnBackdrop.current && !closeDisabled) {
      onClose?.();
    }
    pressStartedOnBackdrop.current = false;
  };

  return (
    <div
      className={`modal-overlay fixed inset-0 ${zIndex} flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-sm sm:p-4`}
      onMouseDown={handleMouseDown}
      onClick={handleClick}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label={label}
        tabIndex={-1}
        className={`modal-panel relative bg-white w-full ${size} rounded-t-[2rem] sm:rounded-[2rem] shadow-2xl max-h-[92vh] overflow-y-auto outline-none ${padding} ${className}`}
      >
        {/* Grab handle, phones only */}
        <div className="sm:hidden mx-auto -mt-2 mb-3 h-1.5 w-12 rounded-full bg-gray-300" aria-hidden="true" />
        {children}
      </div>
    </div>
  );
}
