import { useState, useEffect, useRef } from 'react';
import { MdSearch, MdClose } from 'react-icons/md';

// Matches only fields every role can see, so guests and admins get the same results.
export const matchesSearch = (item, query) => {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  return [item.item_name, item.location_found, item.item_description].some((value) => (value || '').toLowerCase().includes(q));
};

const PHONE_QUERY = '(max-width: 639px)'; // matches Tailwind's "below sm"

// Tracks whether the screen is phone-sized so labels can shorten (no extra packages)
function useIsPhone() {
  const [isPhone, setIsPhone] = useState(() => window.matchMedia(PHONE_QUERY).matches);
  useEffect(() => {
    const mq = window.matchMedia(PHONE_QUERY);
    const handleChange = (e) => setIsPhone(e.matches);
    mq.addEventListener('change', handleChange);
    return () => mq.removeEventListener('change', handleChange);
  }, []);
  return isPhone;
}

export default function ItemSearchBar({
  search, onSearchChange,
  sortOrder, onSortChange,
  office, onOfficeChange,
  resultCount,
}) {
  const [expanded, setExpanded] = useState(false);
  const inputRef = useRef(null);
  const isPhone = useIsPhone();

  const hasActiveFilters = search.trim() !== '' || office !== 'ALL' || sortOrder !== 'newest';

  // Put the cursor in the search box once the bar has opened
  useEffect(() => {
    if (!expanded) return;
    const timer = setTimeout(() => inputRef.current?.focus(), 250);
    return () => clearTimeout(timer);
  }, [expanded]);

  const selectClass =
    'shrink-0 text-xs font-bold text-gray-700 bg-gray-100 rounded-full px-2 sm:px-3 py-1.5 outline-none cursor-pointer focus:ring-1 focus:ring-[#AF0000]';

  return (
    <div className="fixed top-6 left-24 z-30">
      {/* Animated shell: red circle (collapsed) -> white bar (expanded) */}
      <div
        className={`relative h-[52px] rounded-full shadow-lg overflow-hidden transition-all duration-300 ease-out ${
          expanded
            ? 'w-[calc(100vw-7.5rem)] bg-white'
            : 'w-[52px] bg-[#AF0000] hover:bg-[#8A0000] hover:scale-105'
        }`}
      >
        {/* Collapsed: search icon button (same look as the menu button) */}
        <button
          onClick={() => setExpanded(true)}
          className={`absolute inset-0 flex items-center justify-center text-white transition-opacity duration-150 ${
            expanded ? 'opacity-0 pointer-events-none' : 'opacity-100'
          }`}
          title={hasActiveFilters ? 'Search (filters active)' : 'Search'}
          aria-label="Open search"
        >
          <MdSearch size={28} />
        </button>

        {/* Expanded: full bar, kept at its final width so nothing squishes while it opens */}
        <div
          className={`w-[calc(100vw-7.5rem)] h-full flex items-center gap-1.5 sm:gap-2 pl-4 pr-2 transition-opacity duration-200 ${
            expanded ? 'opacity-100 delay-150' : 'opacity-0 pointer-events-none'
          }`}
        >
          {!isPhone && <MdSearch size={20} className="text-gray-400 shrink-0" />}
          <input
            ref={inputRef}
            type="text"
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder={isPhone ? 'Search...' : 'Search item or location...'}
            className="flex-1 min-w-0 py-1.5 text-sm outline-none bg-transparent"
            tabIndex={expanded ? 0 : -1}
          />

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0 sm:border-l sm:border-gray-200 sm:pl-3">
            <select
              value={sortOrder}
              onChange={(e) => onSortChange(e.target.value)}
              className={selectClass}
              tabIndex={expanded ? 0 : -1}
            >
              <option value="newest">{isPhone ? 'New' : 'Newest first'}</option>
              <option value="oldest">{isPhone ? 'Old' : 'Oldest first'}</option>
            </select>
            <select
              value={office}
              onChange={(e) => onOfficeChange(e.target.value)}
              className={selectClass}
              tabIndex={expanded ? 0 : -1}
            >
              <option value="ALL">{isPhone ? 'All' : 'All offices'}</option>
              <option value="CSA">{isPhone ? 'CSA' : 'CSA Office'}</option>
              <option value="MAIN">{isPhone ? 'Main' : 'Main Security'}</option>
            </select>
            {!isPhone && (
              <span className="text-[11px] text-gray-400 font-medium whitespace-nowrap">
                {resultCount} {resultCount === 1 ? 'item' : 'items'}
              </span>
            )}
          </div>

          <button
            onClick={() => setExpanded(false)}
            className="shrink-0 p-1 text-gray-400 hover:text-[#AF0000] transition-colors"
            title="Close search"
            aria-label="Close search"
            tabIndex={expanded ? 0 : -1}
          >
            <MdClose size={20} />
          </button>
        </div>
      </div>

      {/* Active-filter dot, shown only while collapsed */}
      {!expanded && hasActiveFilters && (
        <span
          className="absolute -top-0.5 -right-0.5 w-3.5 h-3.5 bg-yellow-300 rounded-full border-2 border-white shadow pointer-events-none"
          title="Filters active"
        />
      )}
    </div>
  );
}