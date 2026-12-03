// Shared loading visuals: button spinner, skeleton cards, skeleton table rows, full-page loader.

const LOGO = 'https://github.com/khey25/ALAM_System/blob/main/images/logo.png?raw=true';
const BG = "url('https://github.com/khey25/ALAM_System/blob/main/images/alamsystem_bg.jpg?raw=true')";

// Small spinning ring that takes the button's text color (use inside buttons while saving)
export function Spinner({ className = 'w-4 h-4' }) {
  return (
    <span
      className={`inline-block shrink-0 rounded-full border-2 border-current border-t-transparent animate-spin ${className}`}
      aria-hidden="true"
    />
  );
}

// Grey pulsing placeholder cards, same size and grid as the real item cards
export function CardSkeletonGrid({ count = 8 }) {
  return (
    <div
      className="w-full max-w-7xl mx-auto grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6"
      aria-busy="true"
      aria-label="Loading items"
    >
      {Array.from({ length: count }).map((_, i) => (
        <div
          key={i}
          className="bg-white/90 rounded-[2rem] shadow-2xl overflow-hidden animate-pulse"
          style={{ minHeight: '180px', animationDelay: `${i * 80}ms` }}
        >
          <div className="h-1.5 bg-gray-200" />
          <div className="p-6 space-y-4">
            <div className="flex items-start justify-between">
              <div className="w-11 h-11 rounded-2xl bg-gray-200" />
              <div className="w-14 h-5 rounded-full bg-gray-200" />
            </div>
            <div className="h-4 w-2/5 bg-gray-200 rounded-full" />
            <div className="h-5 w-3/4 bg-gray-300 rounded-full" />
            <div className="space-y-2">
              <div className="h-3 w-1/2 bg-gray-200 rounded-full" />
              <div className="h-3 w-2/3 bg-gray-200 rounded-full" />
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

// Grey pulsing placeholder rows for table pages (Reports, Logs, Archived)
export function TableSkeleton({ rows = 6, columns = 5 }) {
  return (
    <div aria-busy="true" aria-label="Loading">
      <div className="flex gap-6 px-5 py-4 bg-gray-50 border-b border-gray-200">
        {Array.from({ length: columns }).map((_, c) => (
          <div key={c} className={`h-3 bg-gray-200 rounded-full ${c === 0 ? 'flex-[2]' : 'flex-1'}`} />
        ))}
      </div>
      <div className="divide-y divide-gray-100">
        {Array.from({ length: rows }).map((_, r) => (
          <div key={r} className="flex items-center gap-6 px-5 py-5 animate-pulse" style={{ animationDelay: `${r * 100}ms` }}>
            {Array.from({ length: columns }).map((_, c) => (
              <div key={c} className={c === 0 ? 'flex-[2] space-y-2' : 'flex-1'}>
                <div className={`h-4 rounded-full ${c === 0 ? 'bg-gray-300 w-3/4' : 'bg-gray-200 w-2/3'}`} />
                {c === 0 && <div className="h-3 w-1/2 rounded-full bg-gray-200" />}
              </div>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

// Full-screen loader with the ALAM logo inside a spinning ring
export function FullPageLoader({ message = 'Loading...' }) {
  return (
    <div
      className="min-h-screen relative flex items-center justify-center bg-gray-900 bg-cover bg-center"
      style={{ backgroundImage: BG }}
      role="status"
      aria-live="polite"
    >
      <div className="absolute inset-0 bg-black/70 backdrop-blur-sm"></div>
      <div className="relative z-10 flex flex-col items-center gap-5 text-white">
        <div className="relative w-24 h-24 flex items-center justify-center">
          <span className="absolute inset-0 rounded-full border-4 border-white/15 border-t-[#AF0000] animate-spin" />
          <img
            src={LOGO}
            alt=""
            className="w-14 h-14 object-contain animate-pulse"
            onError={(e) => { e.currentTarget.style.display = 'none'; }}
          />
        </div>
        <p className="text-sm font-semibold tracking-[0.2em] uppercase text-white/90">{message}</p>
      </div>
    </div>
  );
}
