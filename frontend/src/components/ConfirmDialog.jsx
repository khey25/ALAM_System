import Modal from './Modal';
import { Spinner } from './LoadingUI';

const TONES = {
  danger: 'bg-red-600 hover:bg-red-700 text-white',
  warning: 'bg-yellow-500 hover:bg-yellow-400 text-black',
  success: 'bg-green-700 hover:bg-green-800 text-white',
  primary: 'bg-[#AF0000] hover:bg-[#8A0000] text-white',
};

/** Yes/no popup that replaces the browser's confirm() box. */
export default function ConfirmDialog({
  title,
  message,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  tone = 'primary',
  busy = false,
  onConfirm,
  onCancel,
}) {
  return (
    <Modal onClose={onCancel} size="sm:max-w-sm" zIndex="z-[60]" closeDisabled={busy} label={title}>
      <h3 className="text-xl font-bold text-black mb-2 break-words">{title}</h3>
      {message && <p className="text-sm text-gray-600 mb-6 leading-relaxed break-words">{message}</p>}
      <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-3">
        <button
          type="button"
          onClick={onCancel}
          disabled={busy}
          className="px-5 py-2.5 rounded-xl border border-gray-300 text-gray-700 font-semibold hover:bg-gray-100 transition-colors"
        >
          {cancelLabel}
        </button>
        <button
          type="button"
          onClick={onConfirm}
          disabled={busy}
          className={`inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl font-bold transition-colors disabled:opacity-60 ${TONES[tone] || TONES.primary}`}
        >
          {busy ? <><Spinner /> Please wait...</> : confirmLabel}
        </button>
      </div>
    </Modal>
  );
}
