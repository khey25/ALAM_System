import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { MdCheckCircle, MdErrorOutline, MdInfoOutline, MdClose } from 'react-icons/md';

const DEFAULT_DURATION = 4500;
const LEAVE_MS = 200;
const MAX_VISIBLE = 4;

const STYLES = {
  success: { Icon: MdCheckCircle, icon: 'text-green-600', bar: 'bg-green-600' },
  error: { Icon: MdErrorOutline, icon: 'text-[#AF0000]', bar: 'bg-[#AF0000]' },
  info: { Icon: MdInfoOutline, icon: 'text-sky-600', bar: 'bg-sky-600' },
};

const ToastContext = createContext(null);

// If a page is ever rendered outside the provider, fall back to plain alerts instead of crashing.
const alertFallback = {
  success: (message) => window.alert(message),
  error: (message) => window.alert(message),
  info: (message) => window.alert(message),
};

/** Use inside any page: const toast = useToast(); toast.success('Saved!'); */
export function useToast() {
  return useContext(ToastContext) || alertFallback;
}

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const timers = useRef(new Set());

  const later = useCallback((fn, ms) => {
    const timer = setTimeout(() => {
      timers.current.delete(timer);
      fn();
    }, ms);
    timers.current.add(timer);
  }, []);

  useEffect(() => {
    const pending = timers.current;
    return () => pending.forEach(clearTimeout);
  }, []);

  const dismiss = useCallback((id) => {
    setToasts((current) => current.map((t) => (t.id === id ? { ...t, leaving: true } : t)));
    later(() => setToasts((current) => current.filter((t) => t.id !== id)), LEAVE_MS);
  }, [later]);

  const show = useCallback((type, message, duration = DEFAULT_DURATION) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
    setToasts((current) => [...current.slice(-(MAX_VISIBLE - 1)), { id, type, message, duration }]);
    later(() => dismiss(id), duration);
    return id;
  }, [dismiss, later]);

  const api = useMemo(() => ({
    success: (message, duration) => show('success', message, duration),
    error: (message, duration) => show('error', message, duration ?? 6000),
    info: (message, duration) => show('info', message, duration),
  }), [show]);

  return (
    <ToastContext.Provider value={api}>
      {children}
      <div
        className="fixed top-24 right-4 sm:right-6 z-[80] flex flex-col gap-3 w-[calc(100vw-2rem)] sm:w-96 pointer-events-none"
        aria-live="polite"
      >
        {toasts.map((t) => {
          const style = STYLES[t.type] || STYLES.info;
          const { Icon } = style;
          return (
            <div
              key={t.id}
              role={t.type === 'error' ? 'alert' : 'status'}
              className={`pointer-events-auto relative overflow-hidden bg-white rounded-2xl shadow-2xl border border-gray-100 pl-4 pr-2 py-3 flex items-start gap-3 ${
                t.leaving ? 'toast-leave' : 'toast-enter'
              }`}
            >
              <Icon size={22} className={`${style.icon} shrink-0 mt-0.5`} />
              <p className="flex-1 text-sm font-medium text-gray-800 leading-snug break-words pt-0.5">{t.message}</p>
              <button
                type="button"
                onClick={() => dismiss(t.id)}
                className="shrink-0 p-1 rounded-full text-gray-400 hover:text-gray-700 hover:bg-gray-100 transition-colors"
                aria-label="Close notification"
              >
                <MdClose size={18} />
              </button>
              <span
                className={`toast-progress absolute left-0 bottom-0 h-1 ${style.bar}`}
                style={{ animationDuration: `${t.duration}ms` }}
              />
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}
