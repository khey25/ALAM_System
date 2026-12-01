import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../api';
import { MdDeleteOutline, MdAdd, MdArrowBack } from 'react-icons/md';
import DeleteReasonModal from '../components/DeleteReasonModal';
import DescriptionField from '../components/DescriptionField';

export default function Reports() {
  const navigate = useNavigate();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  // Shown for a few seconds after approving so a mistaken approval can be undone right away.
  const [undoInfo, setUndoInfo] = useState(null);
  const undoTimer = useRef(null);

  // Approving opens a small form so the admin can keep or adjust the student's Description.
  const [approveTarget, setApproveTarget] = useState(null); // { item, status, text }
  const [approving, setApproving] = useState(false);

  const [showModal, setShowModal] = useState(false);
  const [formData, setFormData] = useState({
    surrenderedBy: '',
    itemName: '',
    itemDescription: '',
    locationFound: '',
    currentOffice: '',
    dateFound: '',
    timeFound: ''
  });

  useEffect(() => {
    const role = localStorage.getItem('role');
    if (role !== 'ADMIN') {
      navigate('/lost');
    }
  }, [navigate]);

  const fetchItems = async () => {
    try {
      // THE FIX: Asks Django specifically for the inbox, excluding Admin walk-ins
      const response = await api.get('items/?reports=true'); 
      setItems(response.data);
      setLoading(false);
    } catch (error) {
      if (error.response && error.response.status === 401) {
        localStorage.clear();
        navigate('/');
      } else if (error.response && error.response.status === 403) {
  navigate('/lost');
    
      }
    }
  };

  useEffect(() => {
    fetchItems();
  }, []);

  const formatDate = (dateString) => {
    if (!dateString) return 'N/A';
    return new Date(dateString).toLocaleDateString('en-GB');
  };

  const errorText = (error, fallback) =>
    error.response?.data?.detail || error.response?.data?.error || error.response?.data?.reason || fallback;

  // The only action on this page is approving: the report becomes a Found card on the Lost page
  // and leaves this list. Claims are processed later from the Lost page (they need claimer details).
  const handleStatusChange = (item, newStatus) => {
    setApproveTarget({ item, status: newStatus, text: item.item_description || '' });
  };

  const confirmApprove = async (e) => {
    e.preventDefault();
    const { item, status: newStatus, text } = approveTarget;
    setApproving(true);
    try {
      await api.patch(`items/${item.id}/`, { status: newStatus, item_description: text.trim() });
      setApproveTarget(null);
      clearTimeout(undoTimer.current);
      setUndoInfo({ id: item.id, name: item.item_name });
      undoTimer.current = setTimeout(() => setUndoInfo(null), 10000);
      fetchItems();
    } catch (error) {
      const data = error.response?.data;
      alert(data?.item_description?.[0] || errorText(error, "Failed to approve the report."));
    } finally {
      setApproving(false);
    }
  };

  const handleUndo = async () => {
    if (!undoInfo) return;
    try {
      await api.post(`items/${undoInfo.id}/return-to-reports/`);
      clearTimeout(undoTimer.current);
      setUndoInfo(null);
      fetchItems();
    } catch (error) {
      alert(errorText(error, "Could not undo the approval."));
    }
  };

  useEffect(() => () => clearTimeout(undoTimer.current), []);

  // Every report on this page came from a student, so a reason is always required.
  const confirmDelete = async (reason) => {
    setDeleting(true);
    try {
      await api.delete(`items/${deleteTarget.id}/`, { data: { reason } });
      setDeleteTarget(null);
      fetchItems();
    } catch (error) {
      alert(errorText(error, "Failed to delete the report."));
    } finally {
      setDeleting(false);
    }
  };

  const handleAdminSubmit = async (e) => {
    e.preventDefault();
    const compiledDescription = `Surrendered by: ${formData.surrenderedBy} | Holding Office: ${formData.currentOffice} | Date: ${formData.dateFound} | Time: ${formData.timeFound}`;

    const correctStatus = formData.currentOffice === 'CSA Office' ? 'AVAILABLE_CSA' : 'AVAILABLE_MAIN';

    const payload = {
      item_name: formData.itemName,
      item_description: formData.itemDescription.trim(),
      location_found: formData.locationFound,
      description: compiledDescription,
      category: 'OTHER', 
      status: correctStatus
    };

    try {
      await api.post('items/', payload);
      setShowModal(false);
      setFormData({ surrenderedBy: '', itemName: '', itemDescription: '', locationFound: '', currentOffice: '', dateFound: '', timeFound: '' });
      fetchItems(); 
    } catch (error) {
      alert("Failed to log the item. Please try again.");
    }
  };

  return (
    <div 
      className="min-h-screen bg-fixed bg-cover bg-center relative pb-10"
      style={{ backgroundImage: "url('https://github.com/khey25/ALAM_System/blob/main/images/alamsystem_bg.jpg?raw=true')" }}
    >
      <div className="absolute inset-0 bg-black/50 backdrop-blur-sm"></div>

      <div className="relative z-10 w-full max-w-7xl mx-auto pt-24 px-6 md:px-12">
        
        <div className="flex justify-between items-end mb-8">
          <div>
            <h1 className="text-4xl font-extrabold text-white tracking-tight">Admin Reports</h1>
            <p className="text-gray-300 mt-2 font-light">Pending student reports. Approve a report to publish it on the Lost page.</p>
          </div>
        </div>

        <div className="bg-white rounded-2xl shadow-2xl overflow-hidden">
          {loading ? (
            <div className="p-10 text-center text-gray-500 font-medium">Loading reports...</div>
          ) : items.length === 0 ? (
            <div className="p-10 text-center text-gray-500 font-medium">No pending reports right now.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-gray-50 border-b border-gray-200 text-sm uppercase tracking-wider text-gray-500 font-bold">
                    <th className="p-5">Item Name</th>
                    <th className="p-5">Location</th>
                    <th className="p-5">Date Logged</th>
                    <th className="p-5">Status</th>
                    <th className="p-5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200">
                  {items.map((item) => (
                    <tr key={item.id} className="hover:bg-gray-50 transition-colors">
                      <td className="p-5 font-medium text-gray-900">
                        <div className="flex flex-col items-start gap-1">
                          <span className="text-base">{item.item_name}</span>
                          
                          {/* Cryptographically verified email badge */}
                          {item.reporter_email && (
                            <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-blue-100 text-blue-800 border border-blue-200 tracking-wide uppercase">
                              ID: {item.reporter_email}
                            </span>
                          )}
                        </div>
                        
                        <p className={`text-sm font-normal mt-2 max-w-sm whitespace-pre-wrap break-words ${item.item_description ? 'text-gray-700' : 'text-gray-400 italic'}`}>
                          {item.item_description || 'No description provided'}
                        </p>
                        <div className="text-xs text-gray-500 font-normal mt-1 max-w-xs truncate" title={item.description}>
                          {item.description}
                        </div>
                      </td>
                      <td className="p-5 text-gray-700">{item.location_found}</td>
                      <td className="p-5 text-gray-700">{formatDate(item.date_logged)}</td>
                      <td className="p-5">
                        <select 
                          value={item.status}
                          onChange={(e) => handleStatusChange(item, e.target.value)}
                          className="text-xs font-bold px-3 py-1.5 rounded-full border outline-none cursor-pointer transition-colors bg-red-100 text-red-800 border-red-200"
                        >
                          <option value="LOST_REPORTED" disabled>Missing Report (Private)</option>
                          <option value="AVAILABLE_CSA">Found (At CSA)</option>
                          <option value="AVAILABLE_MAIN">Found (At Main Security)</option>
                        </select>
                      </td>
                      <td className="p-5 text-right space-x-2">
                        <button 
                          onClick={() => setDeleteTarget(item)}
                          className="p-2 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                          title="Delete Ticket"
                        >
                          <MdDeleteOutline size={22} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {deleteTarget && (
        <DeleteReasonModal
          title="Delete this report?"
          message={`"${deleteTarget.item_name}" will be removed for good. This cannot be undone.`}
          requireReason
          busy={deleting}
          onCancel={() => setDeleteTarget(null)}
          onConfirm={confirmDelete}
        />
      )}

      {approveTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <form onSubmit={confirmApprove} className="bg-white w-full max-w-md rounded-[2rem] p-8 shadow-2xl space-y-4">
            <div>
              <p className="text-sm font-bold text-[#AF0000] uppercase tracking-wide border-b pb-1">Approve Report</p>
              <h2 className="text-xl font-bold text-black mt-3 break-words">{approveTarget.item.item_name}</h2>
              <p className="text-sm text-gray-600 mt-1">
                Publish to the Lost page as{' '}
                <span className="font-semibold">{approveTarget.status === 'AVAILABLE_CSA' ? 'Found (At CSA)' : 'Found (At Main Security)'}</span>.
              </p>
            </div>
            <DescriptionField
              label="Description (edit if needed)"
              value={approveTarget.text}
              onChange={(v) => setApproveTarget({ ...approveTarget, text: v })}
              id="approve-item-description"
            />
            <p className="text-xs text-gray-500">
              If you change the description, the change is recorded in the Audit Logs and the student sees the new text in their notice.
            </p>
            <div className="flex justify-end gap-3 pt-2">
              <button type="button" onClick={() => setApproveTarget(null)} disabled={approving} className="px-5 py-2 rounded-xl text-sm font-bold text-gray-700 hover:bg-gray-100">
                Cancel
              </button>
              <button type="submit" disabled={approving} className="px-6 py-2 rounded-xl text-sm font-bold bg-[#AF0000] text-white hover:bg-[#8A0000] disabled:opacity-50">
                {approving ? 'Approving...' : 'Approve'}
              </button>
            </div>
          </form>
        </div>
      )}

      {undoInfo && (
        <div className="fixed bottom-8 left-1/2 -translate-x-1/2 z-50 bg-gray-900 text-white rounded-2xl shadow-2xl px-5 py-3 flex items-center gap-4">
          <span className="text-sm">Approved "{undoInfo.name}" and moved it to the Lost page.</span>
          <button onClick={handleUndo} className="text-sm font-bold text-yellow-300 hover:text-yellow-200">UNDO</button>
        </div>
      )}

      {/* Floating Action Button (+) for Admins */}
      {!showModal && (
        <button 
          onClick={() => setShowModal(true)}
          className="fixed bottom-8 right-8 z-40 p-4 bg-[#AF0000] text-white rounded-full shadow-[0_4px_15px_rgba(0,0,0,0.5)] hover:bg-[#8A0000] hover:scale-110 transition-all flex items-center justify-center"
          title="Log Walk-In Item"
        >
          <MdAdd size={32} />
        </button>
      )}

      {/* ADMIN LOG ITEM MODAL */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 transition-opacity">
          <div className="bg-white w-full max-w-md rounded-[2rem] p-8 relative shadow-2xl transform transition-all">
            <button 
              onClick={() => setShowModal(false)}
              className="absolute top-6 left-6 text-black hover:text-gray-600 transition-colors"
            >
              <MdArrowBack size={28} />
            </button>
            <div className="h-8"></div>

            <form onSubmit={handleAdminSubmit} className="space-y-4">
              <div>
                <label className="block text-sm font-bold text-[#AF0000] mb-2 uppercase tracking-wide border-b pb-1">
                  Log Office Walk-In
                </label>
              </div>

              <div>
                <label className="block text-sm text-gray-900 mb-1">Name (Finder/Surrenderer)</label>
                <input type="text" required value={formData.surrenderedBy} onChange={(e) => setFormData({...formData, surrenderedBy: e.target.value})} className="w-full border border-black rounded px-3 py-2 outline-none focus:ring-1 focus:ring-[#AF0000] focus:border-[#AF0000] transition-colors" />
              </div>

              <div>
                <label className="block text-sm text-gray-900 mb-1">Item Surrendered</label>
                <input type="text" required value={formData.itemName} onChange={(e) => setFormData({...formData, itemName: e.target.value})} className="w-full border border-black rounded px-3 py-2 outline-none focus:ring-1 focus:ring-[#AF0000] focus:border-[#AF0000] transition-colors" />
              </div>

              <DescriptionField value={formData.itemDescription} onChange={(v) => setFormData({...formData, itemDescription: v})} id="walkin-item-description" />

              <div>
                <label className="block text-sm text-gray-900 mb-1">Where was it found?</label>
                <input type="text" required value={formData.locationFound} onChange={(e) => setFormData({...formData, locationFound: e.target.value})} className="w-full border border-black rounded px-3 py-2 outline-none focus:ring-1 focus:ring-[#AF0000] focus:border-[#AF0000] transition-colors" />
              </div>

              <div>
                <label className="block text-sm text-gray-900 mb-1">Current Holding Office</label>
                <select required value={formData.currentOffice} onChange={(e) => setFormData({...formData, currentOffice: e.target.value})} className="w-full border border-black rounded px-3 py-2 outline-none focus:ring-1 focus:ring-[#AF0000] focus:border-[#AF0000] transition-colors bg-white cursor-pointer">
                  <option value="" disabled>Select holding office...</option>
                  <option value="CSA Office">CSA Office</option>
                  <option value="Main Security Office">Main Security Office</option>
                </select>
              </div>

              <div className="flex gap-4">
                <div className="w-1/2">
                  <label className="block text-sm text-gray-900 mb-1">Date Found</label>
                  <input type="date" required value={formData.dateFound} onChange={(e) => setFormData({...formData, dateFound: e.target.value})} className="w-full border border-black rounded px-3 py-2 outline-none focus:ring-1 focus:ring-[#AF0000] focus:border-[#AF0000] transition-colors" />
                </div>
                <div className="w-1/2">
                  <label className="block text-sm text-gray-900 mb-1">Time Found</label>
                  <input type="time" required value={formData.timeFound} onChange={(e) => setFormData({...formData, timeFound: e.target.value})} className="w-full border border-black rounded px-3 py-2 outline-none focus:ring-1 focus:ring-[#AF0000] focus:border-[#AF0000] transition-colors" />
                </div>
              </div>

              <div className="pt-4 flex justify-center">
                <button type="submit" className="px-10 py-3 bg-[#AF0000] text-white font-bold text-xl rounded-2xl shadow-md hover:shadow-lg hover:bg-[#8A0000] transition-all">ADD TO SYSTEM</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}