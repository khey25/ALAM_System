import { useState } from 'react';

/**
 * Confirmation dialog for deletions.
 * When `requireReason` is true (the item came from a student report), the admin must type
 * a reason; it is saved in the logs and shown to the student in a notice.
 */
export default function DeleteReasonModal({ title, message, requireReason, busy, onCancel, onConfirm }) {
  const [reason, setReason] = useState('');
  const canConfirm = !busy && (!requireReason || reason.trim().length > 0);

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
      <div className="bg-white w-full max-w-md rounded-[2rem] p-8 shadow-2xl">
        <h3 className="text-xl font-bold text-black mb-2">{title}</h3>
        <p className="text-sm text-gray-600 mb-4">{message}</p>

        {requireReason && (
          <div className="mb-4">
            <label className="block text-sm font-bold text-[#AF0000] mb-1">Reason for deletion (required)</label>
            <textarea
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              rows={3}
              maxLength={300}
              placeholder="e.g. Duplicate report"
              className="w-full border border-black rounded px-3 py-2 outline-none focus:ring-1 focus:ring-[#AF0000] focus:border-[#AF0000]"
            />
            <p className="text-xs text-gray-500 mt-1">The student will see this reason in their notice.</p>
          </div>
        )}

        <div className="flex justify-end gap-3 pt-2">
          <button onClick={onCancel} disabled={busy} className="px-5 py-2 rounded-xl border border-gray-300 text-gray-700 font-semibold hover:bg-gray-100 transition-colors">
            Cancel
          </button>
          <button
            onClick={() => onConfirm(reason.trim())}
            disabled={!canConfirm}
            className="px-5 py-2 rounded-xl bg-[#AF0000] text-white font-bold hover:bg-[#8A0000] transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {busy ? 'Deleting...' : 'Delete'}
          </button>
        </div>
      </div>
    </div>
  );
}