import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../api';
import { MdDeleteOutline, MdRestore } from 'react-icons/md';
import DeleteReasonModal from '../components/DeleteReasonModal';

const BG = "url('https://github.com/khey25/ALAM_System/blob/main/images/alamsystem_bg.jpg?raw=true')";

const officeLabel = (status) =>
  status === 'AVAILABLE_CSA' ? 'CSA Office' : status === 'AVAILABLE_MAIN' ? 'Main Security Office' : null;

const formatDateTime = (value) => (value ? new Date(value).toLocaleString('en-GB') : 'N/A');

export default function Archived() {
  const navigate = useNavigate();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedIds, setSelectedIds] = useState([]);
  const [deleteTargets, setDeleteTargets] = useState(null); // array of items awaiting delete confirmation
  const [deleting, setDeleting] = useState(false);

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

  const handleRestore = async (item) => {
    if (!window.confirm(`Restore "${item.item_name}" to the Lost page? It will get a fresh 30 days.`)) return;
    try {
      await api.post(`items/${item.id}/restore/`);
      fetchItems();
    } catch (error) {
      alert(errorText(error, 'Could not restore this item.'));
    }
  };

  const confirmDelete = async (reason) => {
    setDeleting(true);
    try {
      // The bulk endpoint handles one or many, and asks for the reason only if needed.
      await api.post('items/bulk-delete/', { item_ids: deleteTargets.map((i) => i.id), reason });
      setDeleteTargets(null);
      setSelectedIds([]);
      fetchItems();
    } catch (error) {
      alert(errorText(error, 'Failed to delete.'));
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
            <div className="p-10 text-center text-gray-500 font-medium">Loading archive...</div>
          ) : items.length === 0 ? (
            <div className="p-10 text-center text-gray-500 font-medium">Nothing has been archived yet.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-gray-50 border-b border-gray-200 text-sm uppercase tracking-wider text-gray-500 font-bold">
                    <th className="p-5 w-10">
                      <input type="checkbox" checked={allSelected} onChange={toggleAll} aria-label="Select all" />
                    </th>
                    <th className="p-5">Item</th>
                    <th className="p-5">Location</th>
                    <th className="p-5">State</th>
                    <th className="p-5">Source</th>
                    <th className="p-5">Archived</th>
                    <th className="p-5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200">
                  {items.map((item) => {
                    const claimed = item.status === 'CLAIMED';
                    return (
                      <tr key={item.id} className="hover:bg-gray-50 transition-colors">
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
