/**
 * Friendly "nothing here" message with an icon.
 * variant "light": inside a white card or table.  variant "dark": on the photo background (Lost/Found).
 * action: optional button(s) shown underneath.
 */
export default function EmptyState({ icon: Icon, title, message, action, variant = 'light' }) {
  const dark = variant === 'dark';

  return (
    <div
      className={`empty-enter flex flex-col items-center text-center px-6 py-12 ${
        dark ? 'max-w-md mx-auto bg-black/60 backdrop-blur-md border border-white/10 rounded-2xl shadow-2xl' : ''
      }`}
    >
      <div
        className={`w-16 h-16 rounded-2xl flex items-center justify-center mb-4 ${
          dark ? 'bg-white/10 text-white' : 'bg-red-50 text-[#AF0000]'
        }`}
        aria-hidden="true"
      >
        <Icon size={34} />
      </div>
      <p className={`text-lg font-bold ${dark ? 'text-white' : 'text-gray-900'}`}>{title}</p>
      {message && (
        <p className={`text-sm mt-1.5 max-w-sm leading-relaxed ${dark ? 'text-white/75' : 'text-gray-500'}`}>{message}</p>
      )}
      {action && <div className="mt-5 flex flex-wrap justify-center gap-3">{action}</div>}
    </div>
  );
}
