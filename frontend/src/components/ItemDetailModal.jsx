import { MdArrowBack } from 'react-icons/md';

const STATUS_LABELS = {
  AVAILABLE_CSA: 'Available at CSA',
  AVAILABLE_MAIN: 'Available at Main Security',
  LOST_REPORTED: 'Reported Missing',
};

// "2026-11-26" -> "26/11/2026"; full timestamps use the browser's local date
const formatDate = (value) => {
  if (!value) return null;
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    const [y, m, d] = value.split('-');
    return `${d}/${m}/${y}`;
  }
  return new Date(value).toLocaleDateString('en-GB');
};

// "14:30" or "14:30:00" -> "2:30 PM"
const formatTime = (value) => {
  if (!value) return null;
  const [h, m] = value.split(':').map(Number);
  if (Number.isNaN(h) || Number.isNaN(m)) return value;
  const period = h >= 12 ? 'PM' : 'AM';
  return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${period}`;
};

// Pretty-print a raw value from the admin description
const formatRawValue = (value) => {
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return formatDate(value);
  if (/^\d{1,2}:\d{2}$/.test(value)) return formatTime(value);
  return value;
};

// "Surrendered by: Juan | Holding Office: CSA Office" -> [{label, value}, ...]
const parseDescription = (description) =>
  (description || '')
    .split('|')
    .map((part) => part.trim())
    .filter(Boolean)
    .map((part) => {
      const idx = part.indexOf(':');
      if (idx === -1) return { label: 'Note', value: part };
      return {
        label: part.slice(0, idx).trim(),
        value: formatRawValue(part.slice(idx + 1).trim()),
      };
    });

function DetailRow({ label, value }) {
  return (
    <div className="flex justify-between gap-4 py-2 border-b border-gray-100 last:border-b-0">
      <span className="text-[11px] font-bold uppercase tracking-wider text-gray-400 shrink-0 pt-0.5">{label}</span>
      <span className="text-sm font-medium text-gray-900 text-right break-words">{value || 'Not recorded'}</span>
    </div>
  );
}

function Section({ title, children }) {
  return (
    <div className="mb-5">
      <p className="text-[10px] text-gray-400 font-bold uppercase tracking-wider mb-1">{title}</p>
      <div>{children}</div>
    </div>
  );
}

/**
 * Shows only the fields present in the API response, so the backend's
 * role rules (admin / student / guest) decide what appears here.
 * Action buttons are passed in as children by each page.
 */
export default function ItemDetailModal({ item, onClose, children }) {
  if (!item) return null;

  const isClaimed = item.status === 'CLAIMED';
  const showDescription = 'description' in item; // admin-only field

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 transition-opacity overflow-y-auto pt-10 pb-10">
      <div className="bg-white w-full max-w-md rounded-[2rem] p-8 relative shadow-2xl my-auto mx-4">
        <button onClick={onClose} className="absolute top-6 left-6 text-black hover:text-gray-600 transition-colors">
          <MdArrowBack size={28} />
        </button>

        {/* Header */}
        <div className="text-center mt-8 mb-6">
          {isClaimed ? (
            <p className="text-green-600 font-black tracking-widest uppercase text-sm">RETRIEVED</p>
          ) : (
            <p className="text-[#AF0000] font-bold text-sm">
              Status: {STATUS_LABELS[item.status] || item.status_display}
            </p>
          )}
          <h2 className="text-2xl font-bold text-black mt-2 break-words">{item.item_name}</h2>
        </div>

        {/* Description: logged-in users only (guests don't receive this field) */}
        {'item_description' in item && (
          <Section title="Description">
            <p className={`text-sm whitespace-pre-wrap break-words ${item.item_description ? 'text-gray-900' : 'text-gray-400 italic'}`}>
              {item.item_description || 'No description provided'}
            </p>
          </Section>
        )}

        {/* Item details: every role */}
        <Section title="Item Details">
          <DetailRow label="Location Found" value={item.location_found} />
          <DetailRow label="Date Found" value={formatDate(item.found_date)} />
          <DetailRow label="Time Found" value={formatTime(item.found_time)} />
          <DetailRow label="Date Logged" value={formatDate(item.date_logged)} />
        </Section>

        {/* Claim details: Found page, fields filtered by role on the backend */}
        {isClaimed && (
          <Section title="Claim Details">
            <DetailRow label="Retrieval Office" value={item.claimed_location} />
            <DetailRow label="Date Claimed" value={formatDate(item.claimed_date)} />
            <DetailRow label="Time Claimed" value={formatTime(item.claimed_time)} />
            {'claimed_by_name' in item && <DetailRow label="Claimer Name" value={item.claimed_by_name} />}
            {'claimed_by_email' in item && <DetailRow label="Claimer Email" value={item.claimed_by_email} />}
          </Section>
        )}

        {/* Full record: admins only */}
        {showDescription && (
          <Section title="Full Record (Admin Only)">
            {parseDescription(item.description).map((line, i) => (
              <DetailRow key={i} label={line.label} value={line.value} />
            ))}
            {item.reporter_email && <DetailRow label="Logged By" value={item.reporter_email} />}
          </Section>
        )}

        {children && <div className="pt-2 flex flex-col gap-3">{children}</div>}
      </div>
    </div>
  );
}