import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../api';
import { MdDeleteOutline, MdRestore, MdArchive } from 'react-icons/md';
import DeleteReasonModal from '../components/DeleteReasonModal';
import ConfirmDialog from '../components/ConfirmDialog';
import EmptyState from '../components/EmptyState';
import { TableSkeleton } from '../components/LoadingUI';
import { useToast } from '../components/Toast';

const BG = "url('https://github.com/khey25/ALAM_System/blob/main/images/alamsystem_bg.jpg?raw=true')";

const officeLabel = (status) =>
  status === 'AVAILABLE_CSA' ? 'CSA Office' : status === 'AVAILABLE_MAIN' ? 'Main Security Office' : null;

const formatDateTime = (value) => (value ? new Date(value).toLocaleString('en-GB') : 'N/A');

export default function Archived() {
  const navigate = useNavigate();
  const toast = useToast();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedIds, setSelectedIds] = useState([]);
  const [deleteTargets, setDeleteTargets] = useState(null); // array of items awaiting delete confirmation
  const [deleting, setDeleting] = useState(false);
  const [restoreTarget, setRestoreTarget] = useState(null); // item awaiting restore confirmation
  const [restoring, setRestoring] = useState(false);

  useEffect(() => {
    if (localStorage.getItem('role') !== 'ADMIN') navigate('/lost');
  }, [navigate]);

  const fetchItems = async () => {
    try {
      const response = await api.get('items/?archived=true');
      setItems(response.data);
      setSelectedIds((current) => current.filter((id) => response.data.some((i) => i.id === id)));
    } catch (error) {
      if (error.response?.status === 401) {
        localStorage.clear();
        navigate('/');
      } else if (error.response?.status === 403) {
        navigate('/lost');
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchItems();
  }, []);

  const errorText = (error, fallback) =>
    error.response?.data?.detail || error.response?.data?.error || error.response?.data?.[0] || fallback;

  const toggle = (id) =>
    setSelectedIds((current) => (current.includes(id) ? current.filter((x) => x !== id) : [...current, id]));

  const allSelected = items.length > 0 && selectedIds.length === items.length;
  const toggleAll = () => setSelectedIds(allSelected ? [] : items.map((i) => i.id));

  const handleRestore = (item) => setRestoreTarget(item);

  const confirmRestore = async () => {
    const item = restoreTarget;
    setRestoring(true);
    try {
      await api.post(`items/${item.id}/restore/`);
      setRestoreTarget(null);
      toast.success(`"${item.item_name}" was restored to the Lost page.`);
      fetchItems();
    } catch (error) {
      toast.error(errorText(error, 'Could not restore this item.'));
    } finally {
      setRestoring(false);
    }
  };

  const confirmDelete = async (reason) => {
    setDeleting(true);
    const count = deleteTargets.length;
    try {
      // The bulk endpoint handles one or many, and asks for the reason only if needed.
      await api.post('items/bulk-delete/', { item_ids: deleteTargets.map((i) => i.id), reason });
      setDeleteTargets(null);
      setSelectedIds([]);
      toast.success(`${count} archived ${count === 1 ? 'item was' : 'items were'} deleted.`);
      fetchItems();
    } catch (error) {
      toast.error(errorText(error, 'Failed to delete.'));
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="min-h-screen bg-fixed bg-cover bg-center relative pb-10" style={{ backgroundImage: BG }}>
      <div className="absolute inset-0 bg-black/50 backdrop-blur-sm"></div>

      <div className="relative z-10 w-full max-w-7xl mx-auto pt-24 px-6 md:px-12">
        <div className="flex flex-wrap justify-between items-end gap-4 mb-8">
          <div>
            <h1 className="text-4xl font-extrabold text-white tracking-tight">Archived</h1>
            <p className="text-gray-300 mt-2 font-light">Items move here 30 days after landing on the Lost or Found page. This page is view-only.</p>
          </div>
          {selectedIds.length > 0 && (
            <button
              onClick={() => setDeleteTargets(items.filter((i) => selectedIds.includes(i.id)))}
              className="px-4 py-2 bg-red-600 text-white rounded-lg font-bold hover:bg-red-700 transition-colors"
            >
              Delete {selectedIds.length} selected
            </button>
          )}
        </div>

        <div className="bg-white rounded-2xl shadow-2xl overflow-hidden">
          {loading ? (
            <TableSkeleton rows={5} columns={6} />
          ) : items.length === 0 ? (
            <EmptyState icon={MdArchive} title="The archive is empty" message="Items move here automatically 30 days after landing on the Lost or Found page." />
          ) : (
            <div className="overflow-auto max-h-[70vh]">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-gray-50 border-b border-gray-200 text-sm uppercase tracking-wider text-gray-500 font-bold">
                    <th className="sticky top-0 z-10 bg-gray-50 shadow-[inset_0_-1px_0_#e5e7eb] p-5 w-10">
                      <input type="checkbox" checked={allSelected} onChange={toggleAll} aria-label="Select all" />
                    </th>
                    <th className="sticky top-0 z-10 bg-gray-50 shadow-[inset_0_-1px_0_#e5e7eb] p-5">Item</th>
                    <th className="sticky top-0 z-10 bg-gray-50 shadow-[inset_0_-1px_0_#e5e7eb] p-5">Location</th>
                    <th className="sticky top-0 z-10 bg-gray-50 shadow-[inset_0_-1px_0_#e5e7eb] p-5">State</th>
                    <th className="sticky top-0 z-10 bg-gray-50 shadow-[inset_0_-1px_0_#e5e7eb] p-5">Source</th>
                    <th className="sticky top-0 z-10 bg-gray-50 shadow-[inset_0_-1px_0_#e5e7eb] p-5">Archived</th>
                    <th className="sticky top-0 z-10 bg-gray-50 shadow-[inset_0_-1px_0_#e5e7eb] p-5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200">
                  {items.map((item) => {
                    const claimed = item.status === 'CLAIMED';
                    return (
                      <tr key={item.id} className={`transition-colors ${selectedIds.includes(item.id) ? 'bg-red-50' : 'hover:bg-red-50/60'}`}>
                        <td className="p-5">
                          <input type="checkbox" checked={selectedIds.includes(item.id)} onChange={() => toggle(item.id)} aria-label={`Select ${item.item_name}`} />
                        </td>
                        <td className="p-5 font-medium text-gray-900">
                          {item.item_name}
                          <p className={`text-xs font-normal mt-1 max-w-xs whitespace-pre-wrap break-words ${item.item_description ? 'text-gray-500' : 'text-gray-400 italic'}`}>
                            {item.item_description || 'No description provided'}
                          </p>
                        </td>
                        <td className="p-5 text-gray-700">{item.location_found}</td>
                        <td className="p-5">
                          {claimed ? (
                            <span className="px-3 py-1 rounded-full text-xs font-bold border bg-blue-100 text-blue-800 border-blue-200">Claimed</span>
                          ) : (
                            <span className="px-3 py-1 rounded-full text-xs font-bold border bg-yellow-100 text-yellow-800 border-yellow-200">
                              Unclaimed ({officeLabel(item.status)})
                            </span>
                          )}
                        </td>
                        <td className="p-5 text-sm text-gray-700">{item.from_report ? item.reporter_email : 'Walk-in'}</td>
                        <td className="p-5 text-sm text-gray-700">{formatDateTime(item.archived_at)}</td>
                        <td className="p-5 text-right space-x-2 whitespace-nowrap">
                          {!claimed && (
                            <button onClick={() => handleRestore(item)} className="p-2 text-gray-400 hover:text-green-700 hover:bg-green-50 rounded-lg transition-colors" title="Restore to Lost">
                              <MdRestore size={22} />
                            </button>
                          )}
                          <button onClick={() => setDeleteTargets([item])} className="p-2 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors" title="Delete">
                            <MdDeleteOutline size={22} />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {restoreTarget && (
        <ConfirmDialog
          title="Restore this item?"
          message={`"${restoreTarget.item_name}" will go back to the Lost page with a fresh 30 days.`}
          confirmLabel="Restore"
          tone="success"
          busy={restoring}
          onConfirm={confirmRestore}
          onCancel={() => setRestoreTarget(null)}
        />
      )}

      {deleteTargets && (
        <DeleteReasonModal
          title={deleteTargets.length === 1 ? 'Delete this item?' : `Delete ${deleteTargets.length} items?`}
          message="Deleted items are removed for good. This cannot be undone."
          requireReason={deleteTargets.some((i) => i.from_report)}
          busy={deleting}
          onCancel={() => setDeleteTargets(null)}
          onConfirm={confirmDelete}
        />
      )}
    </div>
  );
}
