import { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../api';
import { MdArrowBack, MdDeleteOutline, MdCategory, MdSearch } from 'react-icons/md';
import DescriptionField from '../components/DescriptionField';
import ItemDetailModal from '../components/ItemDetailModal';
import ItemSearchBar, { matchesSearch } from '../components/ItemSearchBar';
import DeleteReasonModal from '../components/DeleteReasonModal';
import ItemCard from '../components/ItemCard';
import { CardSkeletonGrid, Spinner } from '../components/LoadingUI';
import Modal from '../components/Modal';
import SuccessDialog from '../components/SuccessDialog';
import ConfirmDialog from '../components/ConfirmDialog';
import { useToast } from '../components/Toast';
import EmptyState from '../components/EmptyState';
import FloatingActionButton from '../components/FloatingActionButton';


export default function LostItems() {
  const navigate = useNavigate();
  const toast = useToast();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);

  const role = localStorage.getItem('role');

  // Modal States
  const [showAddModal, setShowAddModal] = useState(false);
  const [actionItem, setActionItem] = useState(null);
  const [showClaimModal, setShowClaimModal] = useState(false);
  const [detailItem, setDetailItem] = useState(null);

  // Delete dialogs (a reason is required when the item came from a student report)
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const [showBulkDialog, setShowBulkDialog] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [confirmReturn, setConfirmReturn] = useState(false);
  const [returning, setReturning] = useState(false);

  // True while a form (add, report or claim) is being sent, so it can't be submitted twice
  const [submitting, setSubmitting] = useState(false);

  // Success popup with the animated check mark: { title, message, confetti, showMyReports }
  const [success, setSuccess] = useState(null);

  // Bulk Delete States
  const [isSelectionMode, setIsSelectionMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState([]);
  const [search, setSearch] = useState('');
  const [sortOrder, setSortOrder] = useState('newest');
  const [officeFilter, setOfficeFilter] = useState('ALL');

  // Forms
  const [studentForm, setStudentForm] = useState({ name: '', itemLost: '', itemDescription: '', lastSeen: '', dateLost: '', timeLost: '' });
  const [adminForm, setAdminForm] = useState({ name: '', itemFound: '', itemDescription: '', locationFound: '', currentOffice: '', dateFound: '', timeFound: '' });
  const [claimForm, setClaimForm] = useState({ name: '', email: '', date: '', time: '', location: '' });

  const fetchItems = async () => {
    try {
      const response = await api.get('items/?public=true');
      setItems(response.data);
    } catch (error) {
      if (error.response && error.response.status === 401) {
        localStorage.clear();
        navigate('/');
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchItems();
  }, [navigate]);

  // --- SEARCH, OFFICE FILTER & SORT ---
  const visibleItems = useMemo(() => {
    const officeStatus = { CSA: 'AVAILABLE_CSA', MAIN: 'AVAILABLE_MAIN' };
    const filtered = items.filter((item) =>
      matchesSearch(item, search) &&
      (officeFilter === 'ALL' || item.status === officeStatus[officeFilter])
    );
    return filtered.sort((a, b) => {
      const diff = new Date(b.date_logged) - new Date(a.date_logged);
      return sortOrder === 'newest' ? diff : -diff;
    });
  }, [items, search, sortOrder, officeFilter]);

  const clearFilters = () => {
    setSearch('');
    setSortOrder('newest');
    setOfficeFilter('ALL');
  };

    // --- CARD CLICK LOGIC ---
  const handleCardClick = (item) => {
    if (role === 'ADMIN' && isSelectionMode) {
      if (selectedIds.includes(item.id)) {
        setSelectedIds(selectedIds.filter(id => id !== item.id));
      } else {
        setSelectedIds([...selectedIds, item.id]);
      }
      return;
    }
    setDetailItem(item);
  };

  const errorText = (error, fallback) =>
    error.response?.data?.detail || error.response?.data?.error || error.response?.data?.reason || fallback;

  // --- SINGLE DELETE ---
  const confirmSingleDelete = async (reason) => {
    if (!actionItem) return;
    setDeleting(true);
    const name = actionItem.item_name;
    try {
      await api.delete(`items/${actionItem.id}/`, { data: { reason } });
      setShowDeleteDialog(false);
      setActionItem(null);
      toast.success(`"${name}" was removed.`);
      fetchItems();
    } catch (error) {
      toast.error(errorText(error, "Failed to delete item."));
    } finally {
      setDeleting(false);
    }
  };

  // --- BULK DELETE ---
  const bulkNeedsReason = items.some((i) => selectedIds.includes(i.id) && i.from_report);
  const confirmBulkDelete = async (reason) => {
    if (selectedIds.length === 0) return;
    setDeleting(true);
    const count = selectedIds.length;
    try {
      await api.post('items/bulk-delete/', { item_ids: selectedIds, reason });
      setShowBulkDialog(false);
      setSelectedIds([]);
      setIsSelectionMode(false);
      toast.success(`${count} ${count === 1 ? 'item was' : 'items were'} removed.`);
      fetchItems();
    } catch (error) {
      toast.error(errorText(error, "Failed to delete items."));
    } finally {
      setDeleting(false);
    }
  };

  // --- UNDO APPROVAL (student-report items only) ---
  const handleReturnToReports = async () => {
    if (!actionItem) return;
    const name = actionItem.item_name;
    setReturning(true);
    try {
      await api.post(`items/${actionItem.id}/return-to-reports/`);
      setConfirmReturn(false);
      setActionItem(null);
      toast.info(`"${name}" is back in the Reports queue.`);
      fetchItems();
    } catch (error) {
      toast.error(errorText(error, "Could not return the item to Reports."));
    } finally {
      setReturning(false);
    }
  };

  // --- SUBMIT CLAIM ---
  const handleClaimSubmit = async (e) => {
    e.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    try {
      await api.patch(`items/${actionItem.id}/`, {
        status: 'CLAIMED',
        claimed_by_name: claimForm.name,
        claimed_by_email: claimForm.email,
        claimed_date: claimForm.date,
        claimed_time: claimForm.time,
        claimed_location: claimForm.location
      });
      setSuccess({
        title: 'Claim recorded!',
        message: `"${actionItem.item_name}" was released to ${claimForm.name} at the ${claimForm.location}. It now appears on the Found page.`,
        confetti: true,
      });
      setShowClaimModal(false);
      setActionItem(null);
      setClaimForm({ name: '', email: '', date: '', time: '', location: '' });
      fetchItems();
    } catch (error) {
      toast.error(errorText(error, "Failed to process the claim."));
    } finally {
      setSubmitting(false);
    }
  };

  // --- ORIGINAL ADD LOGIC ---
  const handleStudentSubmit = async (e) => {
    e.preventDefault();
    if (submitting) return;
    const compiledDescription = `Reported by: ${studentForm.name} | Date Lost: ${studentForm.dateLost} | Time: ${studentForm.timeLost}`;
    const payload = {
      item_name: studentForm.itemLost,
      item_description: studentForm.itemDescription.trim(),
      location_found: studentForm.lastSeen,
      description: compiledDescription,
      category: 'OTHER',
      status: 'LOST_REPORTED'
    };

    setSubmitting(true);
    try {
      await api.post('items/', payload);
      setShowAddModal(false);
      setSuccess({
        title: 'Report submitted!',
        message: `Your report for "${payload.item_name}" was sent. An admin will review it, and you can follow its progress in My Reports.`,
        showMyReports: true,
      });
      setStudentForm({ name: '', itemLost: '', itemDescription: '', lastSeen: '', dateLost: '', timeLost: '' });
      fetchItems();
    } catch (error) {
      toast.error(errorText(error, "Failed to submit the report."));
    } finally {
      setSubmitting(false);
    }
  };

  const handleAdminSubmit = async (e) => {
    e.preventDefault();
    if (submitting) return;
    const compiledDescription = `Surrendered by: ${adminForm.name} | Holding Office: ${adminForm.currentOffice} | Date: ${adminForm.dateFound} | Time: ${adminForm.timeFound}`;
    const correctStatus = adminForm.currentOffice === 'CSA Office' ? 'AVAILABLE_CSA' : 'AVAILABLE_MAIN';

    const payload = {
      item_name: adminForm.itemFound,
      item_description: adminForm.itemDescription.trim(),
      location_found: adminForm.locationFound,
      description: compiledDescription,
      category: 'OTHER',
      status: correctStatus
    };

    setSubmitting(true);
    try {
      await api.post('items/', payload);
      setShowAddModal(false);
      setAdminForm({ name: '', itemFound: '', itemDescription: '', locationFound: '', currentOffice: '', dateFound: '', timeFound: '' });
      toast.success(`"${payload.item_name}" was added to the Lost page.`);
      fetchItems();
    } catch (error) {
      toast.error(errorText(error, "Failed to log the item."));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-fixed bg-cover bg-center relative" style={{ backgroundImage: "url('https://github.com/khey25/ALAM_System/blob/main/images/alamsystem_bg.jpg?raw=true')" }}>
      <div className="absolute inset-0 bg-black/40 backdrop-blur-[2px]"></div>

      <div className="relative z-10 w-full min-h-screen flex flex-col justify-center pt-24 pb-24 px-4 sm:px-8">

        {/* Search & Filters (hidden while selecting items to delete) */}
        {!loading && !isSelectionMode && items.length > 0 && (
          <ItemSearchBar
            search={search} onSearchChange={setSearch}
            sortOrder={sortOrder} onSortChange={setSortOrder}
            office={officeFilter} onOfficeChange={setOfficeFilter}
            resultCount={visibleItems.length}
          />
        )}

        {/* Bulk Delete Toolbar */}
        {isSelectionMode && (
          <div className="absolute top-24 left-0 right-0 flex justify-center z-20 fade-in px-4">
            <div className="bg-white px-6 py-3 rounded-full shadow-2xl flex items-center gap-4">
              <span className="font-bold text-gray-700">{selectedIds.length} Selected</span>
              <button onClick={() => setShowBulkDialog(true)} className="px-4 py-2 bg-red-600 text-white rounded-lg font-bold hover:bg-red-700 transition-colors text-sm sm:text-base">
                DELETE SELECTED
              </button>
              <button onClick={() => { setIsSelectionMode(false); setSelectedIds([]); }} className="px-4 py-2 bg-gray-200 text-gray-700 rounded-lg font-bold hover:bg-gray-300 text-sm sm:text-base">
                CANCEL
              </button>
            </div>
          </div>
        )}

        {loading ? (
          <CardSkeletonGrid count={8} />
        ) : (
          <div className="w-full max-w-7xl mx-auto">
            {items.length === 0 ? (
              <EmptyState
                variant="dark"
                icon={MdCategory}
                title="No lost items right now"
                message={
                  role === 'ADMIN'
                    ? 'Nothing is waiting to be claimed. Use the + button to turn in a found item.'
                    : role
                      ? 'Nothing has been turned in yet. Lost something? Use the + button to report it.'
                      : 'Nothing has been turned in yet. Check back later or visit the CSA or Main Security office.'
                }
              />
            ) : visibleItems.length === 0 ? (
              <EmptyState
                variant="dark"
                icon={MdSearch}
                title="No matching items"
                message="Try a different word, another office, or clear the filters."
                action={
                  <button
                    onClick={clearFilters}
                    className="px-6 py-2 bg-[#AF0000] text-white font-bold text-xs rounded-full hover:bg-[#8A0000] transition-colors tracking-wider"
                  >
                    CLEAR FILTERS
                  </button>
                }
              />
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
                {visibleItems.map((item, index) => (
                  <ItemCard
                    key={item.id}
                    item={item}
                    index={index}
                    onClick={() => handleCardClick(item)}
                    selectable={role === 'ADMIN' && isSelectionMode}
                    selected={selectedIds.includes(item.id)}
                  />
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Floating Action Buttons: labels slide out on hover; + turns into × while the form is open (larger screens) */}
      {role && !actionItem && !detailItem && !isSelectionMode && (
        <div className={`fixed bottom-8 right-8 flex flex-col items-end gap-4 ${showAddModal ? 'z-[55] hidden sm:flex' : 'z-40'}`}>
          {role === 'ADMIN' && !showAddModal && (
            <FloatingActionButton
              icon={MdDeleteOutline}
              iconSize={28}
              label="Select items to delete"
              onClick={() => setIsSelectionMode(true)}
            />
          )}
          <FloatingActionButton
            label={role === 'ADMIN' ? 'Turn in a found item' : 'Report a lost item'}
            morph
            open={showAddModal}
            disabled={submitting}
            onClick={() => setShowAddModal((open) => !open)}
          />
        </div>
      )}

      {/* ITEM DETAILS MODAL */}
      {detailItem && (
        <ItemDetailModal item={detailItem} onClose={() => setDetailItem(null)}>
          {role === 'ADMIN' && (
            <button
              onClick={() => { setActionItem(detailItem); setDetailItem(null); }}
              className="w-full py-3 bg-[#AF0000] text-white font-bold rounded-2xl hover:bg-[#8A0000] transition-colors"
            >
              MANAGE
            </button>
          )}
        </ItemDetailModal>
      )}

      {/* ACTION MODAL: To Be Claimed vs Remove */}
      {actionItem && !showClaimModal && (
        <Modal onClose={() => setActionItem(null)} size="sm:max-w-sm" className="text-center" label="Manage item">
            <h2 className="text-xl font-bold text-black mb-6">Manage Item</h2>
            <p className="text-gray-600 mb-8 font-medium">{actionItem.item_name}</p>

            <div className="flex flex-col gap-4">
              <button onClick={() => { setShowClaimModal(true); }} className="w-full py-3 bg-green-700 text-white font-bold rounded-2xl hover:bg-green-800 transition-colors">
                TO BE CLAIMED
              </button>
              {actionItem.from_report && (
                <button onClick={() => setConfirmReturn(true)} className="w-full py-3 bg-yellow-500 text-black font-bold rounded-2xl hover:bg-yellow-400 transition-colors">
                  RETURN TO REPORTS
                </button>
              )}
              <button onClick={() => setShowDeleteDialog(true)} className="w-full py-3 bg-red-600 text-white font-bold rounded-2xl hover:bg-red-700 transition-colors">
                REMOVE
              </button>
              <button onClick={() => setActionItem(null)} className="w-full py-3 bg-gray-200 text-gray-800 font-bold rounded-2xl hover:bg-gray-300 transition-colors mt-2">
                CANCEL
              </button>
            </div>
        </Modal>
      )}

      {confirmReturn && actionItem && (
        <ConfirmDialog
          title="Return to Reports?"
          message={`"${actionItem.item_name}" will leave the Lost page and go back to the Reports queue as pending. The student will be notified.`}
          confirmLabel="Return to Reports"
          tone="warning"
          busy={returning}
          onConfirm={handleReturnToReports}
          onCancel={() => setConfirmReturn(false)}
        />
      )}

      {showDeleteDialog && actionItem && (
        <DeleteReasonModal
          title="Remove this item?"
          message={`"${actionItem.item_name}" will be removed for good. This cannot be undone.`}
          requireReason={!!actionItem.from_report}
          busy={deleting}
          onCancel={() => setShowDeleteDialog(false)}
          onConfirm={confirmSingleDelete}
        />
      )}

      {showBulkDialog && (
        <DeleteReasonModal
          title={`Delete ${selectedIds.length} items?`}
          message="The selected items will be removed for good. This cannot be undone."
          requireReason={bulkNeedsReason}
          busy={deleting}
          onCancel={() => setShowBulkDialog(false)}
          onConfirm={confirmBulkDelete}
        />
      )}

      {/* CLAIM RECEIPT MODAL */}
      {showClaimModal && (
        <Modal onClose={() => { setShowClaimModal(false); setActionItem(null); }} closeDisabled={submitting} label="Claim receipt">
            <button onClick={() => { setShowClaimModal(false); setActionItem(null); }} disabled={submitting} className="absolute top-6 left-6 text-black hover:text-gray-600 transition-colors" aria-label="Close">
              <MdArrowBack size={28} />
            </button>

            <h2 className="text-center text-xl font-bold text-green-700 mb-6 mt-2">CLAIM RECEIPT</h2>

            <form onSubmit={handleClaimSubmit} className="space-y-4">
              <div>
                <label className="block text-sm text-gray-900 mb-1">Claimer Name</label>
                <input type="text" required value={claimForm.name} onChange={(e) => setClaimForm({...claimForm, name: e.target.value})} className="w-full border border-black rounded px-3 py-2 outline-none focus:ring-1 focus:ring-green-700 focus:border-green-700" />
              </div>
              <div>
                <label className="block text-sm text-gray-900 mb-1">Claimer Email</label>
                <input type="email" required value={claimForm.email} onChange={(e) => setClaimForm({...claimForm, email: e.target.value})} className="w-full border border-black rounded px-3 py-2 outline-none focus:ring-1 focus:ring-green-700 focus:border-green-700" />
              </div>
              <div>
                <label className="block text-sm text-gray-900 mb-1">Retrieval Office</label>
                <select required value={claimForm.location} onChange={(e) => setClaimForm({...claimForm, location: e.target.value})} className="w-full border border-black rounded px-3 py-2 outline-none focus:ring-1 focus:ring-green-700 focus:border-green-700 bg-white">
                  <option value="" disabled>Select office...</option>
                  <option value="CSA Office">CSA Office</option>
                  <option value="Main Security Office">Main Security Office</option>
                </select>
              </div>
              <div className="flex gap-4">
                <div className="w-1/2">
                  <label className="block text-sm text-gray-900 mb-1">Date</label>
                  <input type="date" required value={claimForm.date} onChange={(e) => setClaimForm({...claimForm, date: e.target.value})} className="w-full border border-black rounded px-3 py-2 outline-none focus:ring-1 focus:ring-green-700 focus:border-green-700" />
                </div>
                <div className="w-1/2">
                  <label className="block text-sm text-gray-900 mb-1">Time</label>
                  <input type="time" required value={claimForm.time} onChange={(e) => setClaimForm({...claimForm, time: e.target.value})} className="w-full border border-black rounded px-3 py-2 outline-none focus:ring-1 focus:ring-green-700 focus:border-green-700" />
                </div>
              </div>
              <div className="pt-4 flex justify-center">
                <button type="submit" disabled={submitting} className="inline-flex items-center justify-center gap-2 px-10 py-3 bg-green-700 text-white font-bold text-lg rounded-2xl hover:bg-green-800 transition-all disabled:opacity-60 disabled:cursor-not-allowed">
                  {submitting ? <><Spinner className="w-5 h-5" /> SAVING...</> : 'FINALIZE CLAIM'}
                </button>
              </div>
            </form>
        </Modal>
      )}

      {/* STANDARD ADD MODAL */}
      {showAddModal && (
        <Modal onClose={() => setShowAddModal(false)} closeDisabled={submitting} label={role === 'ADMIN' ? 'Turn in a found item' : 'Report a lost item'}>
            <button onClick={() => setShowAddModal(false)} disabled={submitting} className="absolute top-6 left-6 text-black hover:text-gray-600 transition-colors" aria-label="Close">
              <MdArrowBack size={28} />
            </button>
            <div className="h-8"></div>

            {role === 'ADMIN' ? (
              <form onSubmit={handleAdminSubmit} className="space-y-4">
                <div>
                  <label className="block text-sm text-gray-900 mb-1">Name (Finder)</label>
                  <input type="text" required value={adminForm.name} onChange={(e) => setAdminForm({...adminForm, name: e.target.value})} className="w-full border border-black rounded px-3 py-2 outline-none focus:ring-1 focus:ring-[#AF0000]" />
                </div>
                <div>
                  <label className="block text-sm text-gray-900 mb-1">Item Found</label>
                  <input type="text" required value={adminForm.itemFound} onChange={(e) => setAdminForm({...adminForm, itemFound: e.target.value})} className="w-full border border-black rounded px-3 py-2 outline-none focus:ring-1 focus:ring-[#AF0000]" />
                </div>
                <DescriptionField value={adminForm.itemDescription} onChange={(v) => setAdminForm({...adminForm, itemDescription: v})} id="admin-item-description" />
                <div>
                  <label className="block text-sm text-gray-900 mb-1">Where did you find it?</label>
                  <input type="text" required value={adminForm.locationFound} onChange={(e) => setAdminForm({...adminForm, locationFound: e.target.value})} className="w-full border border-black rounded px-3 py-2 outline-none focus:ring-1 focus:ring-[#AF0000]" />
                </div>
                <div>
                  <label className="block text-sm text-gray-900 mb-1">Current Holding Office</label>
                  <select required value={adminForm.currentOffice} onChange={(e) => setAdminForm({...adminForm, currentOffice: e.target.value})} className="w-full border border-black rounded px-3 py-2 outline-none focus:ring-1 focus:ring-[#AF0000] bg-white">
                    <option value="" disabled>Select office...</option>
                    <option value="CSA Office">CSA Office</option>
                    <option value="Main Security Office">Main Security Office</option>
                  </select>
                </div>
                <div className="flex gap-4">
                  <div className="w-1/2">
                    <label className="block text-sm text-gray-900 mb-1">Date</label>
                    <input type="date" required value={adminForm.dateFound} onChange={(e) => setAdminForm({...adminForm, dateFound: e.target.value})} className="w-full border border-black rounded px-3 py-2 outline-none focus:ring-1 focus:ring-[#AF0000]" />
                  </div>
                  <div className="w-1/2">
                    <label className="block text-sm text-gray-900 mb-1">Time</label>
                    <input type="time" required value={adminForm.timeFound} onChange={(e) => setAdminForm({...adminForm, timeFound: e.target.value})} className="w-full border border-black rounded px-3 py-2 outline-none focus:ring-1 focus:ring-[#AF0000]" />
                  </div>
                </div>
                <div className="pt-4 flex justify-center">
                  <button type="submit" disabled={submitting} className="inline-flex items-center justify-center gap-2 px-10 py-3 bg-[#AF0000] text-white font-bold text-xl rounded-2xl hover:bg-[#8A0000] transition-all disabled:opacity-60 disabled:cursor-not-allowed">
                    {submitting ? <><Spinner className="w-5 h-5" /> SAVING...</> : 'TURN IN'}
                  </button>
                </div>
              </form>
            ) : (
              <form onSubmit={handleStudentSubmit} className="space-y-4">
                <div>
                  <label className="block text-sm text-gray-900 mb-1">Name</label>
                  <input type="text" required value={studentForm.name} onChange={(e) => setStudentForm({...studentForm, name: e.target.value})} className="w-full border border-black rounded px-3 py-2 outline-none focus:ring-1 focus:ring-[#AF0000]" />
                </div>
                <div>
                  <label className="block text-sm text-gray-900 mb-1">Item Lost</label>
                  <input type="text" required value={studentForm.itemLost} onChange={(e) => setStudentForm({...studentForm, itemLost: e.target.value})} className="w-full border border-black rounded px-3 py-2 outline-none focus:ring-1 focus:ring-[#AF0000]" />
                </div>
                <DescriptionField value={studentForm.itemDescription} onChange={(v) => setStudentForm({...studentForm, itemDescription: v})} id="student-item-description" />
                <div>
                  <label className="block text-sm text-gray-900 mb-1">Last Seen</label>
                  <input type="text" required value={studentForm.lastSeen} onChange={(e) => setStudentForm({...studentForm, lastSeen: e.target.value})} className="w-full border border-black rounded px-3 py-2 outline-none focus:ring-1 focus:ring-[#AF0000]" />
                </div>
                <div className="flex gap-4">
                  <div className="w-1/2">
                    <label className="block text-sm text-gray-900 mb-1">Date lost</label>
                    <input type="date" required value={studentForm.dateLost} onChange={(e) => setStudentForm({...studentForm, dateLost: e.target.value})} className="w-full border border-black rounded px-3 py-2 outline-none focus:ring-1 focus:ring-[#AF0000]" />
                  </div>
                  <div className="w-1/2">
                    <label className="block text-sm text-gray-900 mb-1">Time lost</label>
                    <input type="time" required value={studentForm.timeLost} onChange={(e) => setStudentForm({...studentForm, timeLost: e.target.value})} className="w-full border border-black rounded px-3 py-2 outline-none focus:ring-1 focus:ring-[#AF0000]" />
                  </div>
                </div>
                <div className="pt-4 flex justify-center">
                  <button type="submit" disabled={submitting} className="inline-flex items-center justify-center gap-2 px-10 py-3 bg-[#AF0000] text-white font-bold text-xl rounded-2xl hover:bg-[#8A0000] transition-all disabled:opacity-60 disabled:cursor-not-allowed">
                    {submitting ? <><Spinner className="w-5 h-5" /> SUBMITTING...</> : 'SUBMIT REPORT'}
                  </button>
                </div>
              </form>
            )}
        </Modal>
      )}

      {/* SUCCESS POPUP (animated check mark; confetti after a claim) */}
      {success && (
        <SuccessDialog
          title={success.title}
          message={success.message}
          confetti={success.confetti}
          onClose={() => setSuccess(null)}
        >
          {success.showMyReports && (
            <button
              type="button"
              onClick={() => { setSuccess(null); navigate('/my-reports'); }}
              className="w-full py-3 border-2 border-[#AF0000] text-[#AF0000] font-bold rounded-2xl hover:bg-red-50 transition-colors"
            >
              VIEW MY REPORTS
            </button>
          )}
        </SuccessDialog>
      )}
    </div>
  );
}
