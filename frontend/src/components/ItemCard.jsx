import {
  MdCheck, MdSchedule, MdCategory, MdHeadset, MdLaptop, MdTablet, MdPhoneIphone, MdPower, MdUsb,
  MdMouse, MdKeyboard, MdCameraAlt, MdWatch, MdVpnKey, MdAccountBalanceWallet, MdCreditCard,
  MdAttachMoney, MdLocalDrink, MdBeachAccess, MdShoppingBag, MdMenuBook, MdEdit,
} from 'react-icons/md';

const DAY_MS = 24 * 60 * 60 * 1000;
const RETENTION_DAYS = 30; // same as items/maintenance.py

// Checked in order, so more specific words come first ("headphones" before "phone", "keyboard" before "key")
const ITEM_ICONS = [
  [/\b(head ?phones?|ear ?phones?|ear ?buds?|air ?pods?|headsets?)\b/, MdHeadset],
  [/\b(laptops?|macbook|chromebook)\b/, MdLaptop],
  [/\b(tablets?|ipad)\b/, MdTablet],
  [/\b(phones?|iphone|android|cellphone|smartphone|samsung|oppo|vivo|realme|xiaomi)\b/, MdPhoneIphone],
  [/\b(chargers?|cables?|power ?banks?|adapters?|cords?)\b/, MdPower],
  [/\b(usb|flash ?drives?)\b/, MdUsb],
  [/\bmouse\b/, MdMouse],
  [/\bkeyboards?\b/, MdKeyboard],
  [/\bcameras?\b/, MdCameraAlt],
  [/\b(watch(es)?|smartwatch)\b/, MdWatch],
  [/\b(keys?|keychains?|key ?rings?)\b/, MdVpnKey],
  [/\b(wallets?|purses?)\b/, MdAccountBalanceWallet],
  [/\b(id|ids|lanyards?|cards?|atm|license)\b/, MdCreditCard],
  [/\b(cash|money|pesos?)\b/, MdAttachMoney],
  [/\b(bottles?|tumblers?|flasks?|hydro ?flask|aqua ?flask|jugs?|mugs?|cups?)\b/, MdLocalDrink],
  [/\bumbrellas?\b/, MdBeachAccess],
  [/\b(bags?|backpacks?|totes?|pouch(es)?|handbags?)\b/, MdShoppingBag],
  [/\b(books?|notebooks?|planners?|journals?|binders?|folders?)\b/, MdMenuBook],
  [/\b(pens?|pencils?|markers?|calculators?)\b/, MdEdit],
];

export const iconForItem = (name) => {
  const text = (name || '').toLowerCase();
  const match = ITEM_ICONS.find(([pattern]) => pattern.test(text));
  return match ? match[1] : MdCategory;
};

const OFFICE_STYLES = {
  CSA: { strip: 'bg-sky-500', pill: 'bg-sky-100 text-sky-800 border-sky-200', name: 'CSA' },
  MAIN: { strip: 'bg-amber-500', pill: 'bg-amber-100 text-amber-800 border-amber-200', name: 'Main Security' },
};

// Which office holds (or released) the item
const officeOf = (item) => {
  if (item.status === 'AVAILABLE_CSA') return 'CSA';
  if (item.status === 'AVAILABLE_MAIN') return 'MAIN';
  if (item.claimed_location === 'CSA Office') return 'CSA';
  if (item.claimed_location === 'Main Security Office') return 'MAIN';
  return null;
};

const claimTime = (item) =>
  item.claimed_date ? new Date(`${item.claimed_date}T${item.claimed_time || '00:00'}`).getTime() : null;

const isWithinLastDay = (time) => time !== null && !Number.isNaN(time) && Math.abs(Date.now() - time) < DAY_MS;

// page_entered_at is only sent to admins, so this returns null for everyone else
const daysUntilArchive = (item) => {
  if (!item.page_entered_at) return null;
  const archiveAt = new Date(item.page_entered_at).getTime() + RETENTION_DAYS * DAY_MS;
  return Math.ceil((archiveAt - Date.now()) / DAY_MS);
};

const formatDate = (value) => (value ? new Date(value).toLocaleDateString('en-GB') : 'N/A');

/**
 * One item card for the Lost and Found pages.
 * index: position in the grid, used to stagger the entrance animation.
 * selectable / selected: admin bulk-delete mode.
 */
export default function ItemCard({ item, index = 0, onClick, selectable = false, selected = false }) {
  const claimed = item.status === 'CLAIMED';
  const office = officeOf(item);
  const officeStyle = office ? OFFICE_STYLES[office] : null;
  const Icon = iconForItem(item.item_name);

  const isNew = isWithinLastDay(claimed ? claimTime(item) : new Date(item.date_logged).getTime());
  const daysLeft = daysUntilArchive(item);

  let officeLabel = 'Retrieved';
  if (officeStyle) officeLabel = claimed ? `Claimed at ${officeStyle.name}` : `Available at ${officeStyle.name}`;

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      onClick?.();
    }
  };

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={onClick}
      onKeyDown={handleKeyDown}
      aria-pressed={selectable ? selected : undefined}
      className={`card-enter relative rounded-[2rem] shadow-2xl overflow-hidden w-full cursor-pointer outline-none
        transition-all duration-300 ease-out hover:-translate-y-1.5 hover:shadow-[0_18px_45px_rgba(175,0,0,0.35)]
        focus-visible:ring-4 focus-visible:ring-yellow-300
        ${claimed ? 'bg-gray-50' : 'bg-white'}
        ${selected ? 'ring-4 ring-[#AF0000] -translate-y-1.5' : 'hover:ring-2 hover:ring-red-500/40'}`}
      style={{ minHeight: '180px', animationDelay: `${Math.min(index, 12) * 60}ms` }}
    >
      {/* Office color strip */}
      <div className={`h-1.5 w-full ${officeStyle ? officeStyle.strip : 'bg-gray-300'}`} />

      {selected && <div className="absolute inset-0 bg-[#AF0000]/5 pointer-events-none" />}

      <div className={`p-6 flex flex-col gap-3 ${claimed ? 'pb-14' : ''}`}>
        <div className="flex items-start justify-between gap-3">
          <div
            className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 ${
              claimed ? 'bg-green-50 text-green-700' : 'bg-red-50 text-[#AF0000]'
            }`}
          >
            <Icon size={24} />
          </div>

          <div className="flex flex-wrap justify-end items-center gap-1.5">
            {selectable ? (
              <span
                className={`w-7 h-7 rounded-full border-2 flex items-center justify-center transition-all duration-200 ${
                  selected ? 'bg-[#AF0000] border-[#AF0000] text-white scale-110' : 'bg-white border-gray-300 text-transparent'
                }`}
                aria-hidden="true"
              >
                <MdCheck size={18} />
              </span>
            ) : (
              <>
                {isNew && (
                  <span
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#AF0000] text-white text-[10px] font-black tracking-wider"
                    title={claimed ? 'Claimed in the last 24 hours' : 'Logged in the last 24 hours'}
                  >
                    <span className="relative flex w-1.5 h-1.5">
                      <span className="absolute inline-flex h-full w-full rounded-full bg-white opacity-75 animate-ping" />
                      <span className="relative inline-flex w-1.5 h-1.5 rounded-full bg-white" />
                    </span>
                    NEW
                  </span>
                )}
                {daysLeft !== null && (
                  <span
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-[10px] font-bold ${
                      daysLeft <= 5 ? 'bg-red-100 text-red-800 border-red-200' : 'bg-gray-100 text-gray-600 border-gray-200'
                    }`}
                    title={`Moves to the archive after ${RETENTION_DAYS} days on this page`}
                  >
                    <MdSchedule size={12} />
                    {daysLeft <= 0 ? 'Archiving soon' : `${daysLeft} ${daysLeft === 1 ? 'day' : 'days'} left`}
                  </span>
                )}
              </>
            )}
          </div>
        </div>

        <div>
          <span
            className={`inline-block px-2.5 py-0.5 rounded-full border text-[11px] font-bold ${
              officeStyle ? officeStyle.pill : 'bg-gray-100 text-gray-700 border-gray-200'
            }`}
          >
            {officeLabel}
          </span>
          <p className="text-lg font-bold text-gray-900 mt-2 leading-snug break-words">{item.item_name}</p>
        </div>

        <div className="text-xs text-gray-600 space-y-1">
          <p>Date logged: {formatDate(item.date_logged)}</p>
          <p className="break-words">Location: {item.location_found}</p>
        </div>
      </div>

      {claimed && (
        <div className="retrieved-stamp pointer-events-none absolute bottom-4 right-5 border-[3px] border-green-600 text-green-600 bg-white/70 rounded-lg px-3 py-1 font-black text-xs tracking-[0.2em] uppercase">
          Retrieved
        </div>
      )}
    </div>
  );
}
