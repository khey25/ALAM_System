export const ACTION_LABELS = {
  ADD_ITEM: 'Add Item',
  SUBMIT_REPORT: 'Submit Report',
  APPROVE_REPORT: 'Approve Report',
  CANCEL_REPORT: 'Cancel Report',
  DELETE_REPORT: 'Delete Report',
  CLAIM_ITEM: 'Claim Item',
  UPDATE_STATUS: 'Update Status',
  DELETE_ITEM: 'Delete Item',
  RETURN_REPORT: 'Return to Reports',
  RESTORE_ITEM: 'Restore Item',
  AUTO_DELETE_REPORT: 'Auto-Deleted Report',
  AUTO_ARCHIVE: 'Auto-Archived',
  BULK_DELETE: 'Bulk Delete',
  SEND_SUPPORT: 'Support Message',
  SUBMIT_TICKET: 'Support Ticket',
  EDIT_PROFILE: 'Edit Profile',
  ACTIVATE_ACCOUNT: 'Account Activated',
  RESET_PASSWORD: 'Password Reset',
  EXPORT_LOGS: 'Export Logs',
  EDIT_REPORT: 'Edit Report',
  EDIT_DESCRIPTION: 'Edit Description',
};

const ACTION_STYLES = {
  ADD_ITEM: 'bg-green-100 text-green-800 border-green-200',
  CLAIM_ITEM: 'bg-green-100 text-green-800 border-green-200',
  APPROVE_REPORT: 'bg-green-100 text-green-800 border-green-200',
  SUBMIT_REPORT: 'bg-purple-100 text-purple-800 border-purple-200',
  CANCEL_REPORT: 'bg-purple-100 text-purple-800 border-purple-200',
  DELETE_REPORT: 'bg-red-100 text-red-800 border-red-200',
  DELETE_ITEM: 'bg-red-100 text-red-800 border-red-200',
  BULK_DELETE: 'bg-red-100 text-red-800 border-red-200',
  UPDATE_STATUS: 'bg-orange-100 text-orange-800 border-orange-200',
  RETURN_REPORT: 'bg-orange-100 text-orange-800 border-orange-200',
  RESTORE_ITEM: 'bg-green-100 text-green-800 border-green-200',
  AUTO_DELETE_REPORT: 'bg-red-100 text-red-800 border-red-200',
  AUTO_ARCHIVE: 'bg-gray-100 text-gray-800 border-gray-200',
  SEND_SUPPORT: 'bg-blue-100 text-blue-800 border-blue-200',
  SUBMIT_TICKET: 'bg-blue-100 text-blue-800 border-blue-200',
  EDIT_PROFILE: 'bg-yellow-100 text-yellow-800 border-yellow-200',
  ACTIVATE_ACCOUNT: 'bg-gray-100 text-gray-800 border-gray-200',
  RESET_PASSWORD: 'bg-gray-100 text-gray-800 border-gray-200',
  EXPORT_LOGS: 'bg-blue-100 text-blue-800 border-blue-200',
  EDIT_REPORT: 'bg-amber-100 text-amber-800 border-amber-200',
  EDIT_DESCRIPTION: 'bg-amber-100 text-amber-800 border-amber-200',
};

export default function ActionBadge({ actionType }) {
  return (
    <span
      className={`inline-block px-2 py-0.5 rounded text-[10px] font-bold border tracking-wide uppercase whitespace-nowrap ${
        ACTION_STYLES[actionType] || 'bg-gray-100 text-gray-800 border-gray-200'
      }`}
    >
      {ACTION_LABELS[actionType] || actionType.replaceAll('_', ' ')}
    </span>
  );
}