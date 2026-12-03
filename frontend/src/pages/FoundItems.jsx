import { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../api';
import { MdArrowBack, MdDeleteOutline, MdCheckCircle, MdSearch } from 'react-icons/md';
import DescriptionField from '../components/DescriptionField';
import ItemDetailModal from '../components/ItemDetailModal';
import DeleteReasonModal from '../components/DeleteReasonModal';
import ItemSearchBar, { matchesSearch } from '../components/ItemSearchBar';
import ItemCard from '../components/ItemCard';
import { CardSkeletonGrid, Spinner } from '../components/LoadingUI';
import Modal from '../components/Modal';
import SuccessDialog from '../components/SuccessDialog';
import { useToast } from '../components/Toast';
import EmptyState from '../components/EmptyState';
import FloatingActionButton from '../components/FloatingActionButton';


export default function FoundItems() {
  const navigate = useNavigate();
  const toast = useToast();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [detailItem, setDetailItem] = useState(null);
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const [showBulkDialog, setShowBulkDialog] = useState(false);
  const [deleting, setDeleting] = useState(false);
  // True while the add/report form is being sent, so it can't be submitted twice
  const [submitting, setSubmitting] = useState(false);
  // Success popup after a student submits a report: { title, message }
  const [success, setSuccess] = useState(null);

  const role = localStorage.getItem('role');

  // Bulk Delete States
  const [isSelectionMode, setIsSelectionMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState([]);
  const [search, setSearch] = useState('');
  const [sortOrder, setSortOrder] = useState('newest');
  const [officeFilter, setOfficeFilter] = useState('ALL');

  const [studentForm, setStudentForm] = useState({ name: '', itemLost: '', itemDescription: '', lastSeen: '', dateLost: '', timeLost: '' });
  const [adminForm, setAdminForm] = useState({ name: '', itemFound: '', itemDescription: '', locationFound: '', currentOffice: '', dateFound: '', timeFound: '' });

  const fetchItems = async () => {
    try {
      const response = await api.get('items/?found=true');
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

  // --- SEARCH, OFFICE FILTER & SORT (by claim date) ---
  const visibleItems = useMemo(() => {
    const officeName = { CSA: 'CSA Office', MAIN: 'Main Security Office' };
    const claimTimestamp = (item) =>
      item.claimed_date
        ? new Date(`${item.claimed_date}T${item.claimed_time || '00:00'}`).getTime()
        : null;

    const filtered = items.filter((item) =>
      matchesSearch(item, search) &&
      (officeFilter === 'ALL' || item.claimed_location === officeName[officeFilter])
    );

    return filtered.sort((a, b) => {
      const ta = claimTimestamp(a);
      const tb = claimTimestamp(b);
      if (ta === null && tb === null) return new Date(b.date_logged) - new Date(a.date_logged);
      if (ta === null) return 1;   // items without a claim date always go last
      if (tb === null) return -1;
      return sortOrder === 'newest' ? tb - ta : ta - tb;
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

  // --- SINGLE DELETE (Admin) ---
  const errorText = (error, fallback) =>
    error.response?.data?.detail || error.response?.data?.error || error.response?.data?.reason || fallback;

  const confirmSingleDelete = async (reason) => {
    if (!detailItem) return;
    setDeleting(true);
    const name = detailItem.item_name;
    try {
      await api.delete(`items/${detailItem.id}/`, { data: { reason } });
      setShowDeleteDialog(false);
      setDetailItem(null);
      toast.success(`"${name}" was removed.`);
      fetchItems();
    } catch (error) {
      toast.error(errorText(error, "Failed to remove item."));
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
      setShowModal(false);
      setSuccess({
        title: 'Report submitted!',
        message: `Your report for "${payload.item_name}" was sent. An admin will review it, and you can follow its progress in My Reports.`,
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
      setShowModal(false);
      setAdminForm({ name: '', itemFound: '', itemDescription: '', locationFound: '', currentOffice: '', dateFound: '', timeFound: '' });
      toast.success(`"${payload.item_name}" was added. It is now visible on the Lost page.`);
      fetchItems();
    } catch (error) {
      toast.error(errorText(error, "Failed to log the item."));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-fixed bg-cover bg-center relative" style={{ backgroundImage: "url('https://github.com/khey25/ALAM_System/blob/main/images/alamsystem_bg.jpg?raw=true')" }}>
      <div className="absolute inset-0 bg-black/20 backdrop-blur-[2px]"></div>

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
                icon={MdCheckCircle}
                title="No claimed items yet"
                message="Items show up here once their owners pick them up from the CSA or Main Security office."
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
      {role && !detailItem && !isSelectionMode && (
        <div className={`fixed bottom-8 right-8 flex flex-col items-end gap-4 ${showModal ? 'z-[55] hidden sm:flex' : 'z-40'}`}>
          {role === 'ADMIN' && !showModal && (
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
            open={showModal}
            disabled={submitting}
            onClick={() => setShowModal((open) => !open)}
          />
        </div>
      )}

      {showDeleteDialog && detailItem && (
        <DeleteReasonModal
          title="Remove this item?"
          message={`"${detailItem.item_name}" will be removed for good. This cannot be undone.`}
          requireReason={!!detailItem.from_report}
          busy={deleting}
          onCancel={() => setShowDeleteDialog(false)}
          onConfirm={confirmSingleDelete}
        />
      )}

      {showBulkDialog && (
        <DeleteReasonModal
          title={`Delete ${selectedIds.length} items?`}
          message="The selected claimed items will be removed for good. This cannot be undone."
          requireReason={bulkNeedsReason}
          busy={deleting}
          onCancel={() => setShowBulkDialog(false)}
          onConfirm={confirmBulkDelete}
        />
      )}

      {/* ITEM DETAILS MODAL */}
      {detailItem && (
        <ItemDetailModal item={detailItem} onClose={() => setDetailItem(null)}>
          {role === 'ADMIN' && (
            <button
              onClick={() => setShowDeleteDialog(true)}
              className="w-full py-3 bg-red-600 text-white font-bold rounded-2xl hover:bg-red-700 transition-colors"
            >
              REMOVE
            </button>
          )}
        </ItemDetailModal>
      )}

      {/* SMART MODAL */}
      {showModal && (
        <Modal onClose={() => setShowModal(false)} closeDisabled={submitting} label={role === 'ADMIN' ? 'Turn in a found item' : 'Report a lost item'}>
            <button onClick={() => setShowModal(false)} disabled={submitting} className="absolute top-6 left-6 text-black hover:text-gray-600 transition-colors" aria-label="Close">
              <MdArrowBack size={28} />
            </button>
            <div className="h-8"></div>

            {role === 'ADMIN' ? (
              <form onSubmit={handleAdminSubmit} className="space-y-4">
                <div>
                  <label className="block text-sm text-gray-900 mb-1">Name (Finder)</label>
                  <input type="text" required value={adminForm.name} onChange={(e) => setAdminForm({...adminForm, name: e.target.value})} className="w-full border border-black rounded px-3 py-2 outline-none focus:ring-1 focus:ring-[#AF0000] focus:border-[#AF0000] transition-colors" />
                </div>
                <div>
                  <label className="block text-sm text-gray-900 mb-1">Item Found</label>
                  <input type="text" required value={adminForm.itemFound} onChange={(e) => setAdminForm({...adminForm, itemFound: e.target.value})} className="w-full border border-black rounded px-3 py-2 outline-none focus:ring-1 focus:ring-[#AF0000] focus:border-[#AF0000] transition-colors" />
                </div>
                <DescriptionField value={adminForm.itemDescription} onChange={(v) => setAdminForm({...adminForm, itemDescription: v})} id="admin-item-description" />
                <div>
                  <label className="block text-sm text-gray-900 mb-1">Where did you find it?</label>
                  <input type="text" required value={adminForm.locationFound} onChange={(e) => setAdminForm({...adminForm, locationFound: e.target.value})} className="w-full border border-black rounded px-3 py-2 outline-none focus:ring-1 focus:ring-[#AF0000] focus:border-[#AF0000] transition-colors" />
                </div>
                <div>
                  <label className="block text-sm text-gray-900 mb-1">Current Holding Office</label>
                  <select required value={adminForm.currentOffice} onChange={(e) => setAdminForm({...adminForm, currentOffice: e.target.value})} className="w-full border border-black rounded px-3 py-2 outline-none focus:ring-1 focus:ring-[#AF0000] focus:border-[#AF0000] transition-colors bg-white cursor-pointer">
                    <option value="" disabled>Select holding office...</option>
                    <option value="CSA Office">CSA Office</option>
                    <option value="Main Security Office">Main Security Office</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm text-gray-900 mb-1">Date found</label>
                  <input type="date" required value={adminForm.dateFound} onChange={(e) => setAdminForm({...adminForm, dateFound: e.target.value})} className="w-full border border-black rounded px-3 py-2 outline-none focus:ring-1 focus:ring-[#AF0000] focus:border-[#AF0000] transition-colors" />
                </div>
                <div>
                  <label className="block text-sm text-gray-900 mb-1">Estimated Time you found it</label>
                  <input type="time" required value={adminForm.timeFound} onChange={(e) => setAdminForm({...adminForm, timeFound: e.target.value})} className="w-full border border-black rounded px-3 py-2 outline-none focus:ring-1 focus:ring-[#AF0000] focus:border-[#AF0000] transition-colors" />
                </div>
                <div className="pt-4 flex justify-center">
                  <button type="submit" disabled={submitting} className="inline-flex items-center justify-center gap-2 px-10 py-3 bg-[#AF0000] text-white font-bold text-xl rounded-2xl shadow-md hover:shadow-lg hover:bg-[#8A0000] transition-all disabled:opacity-60 disabled:cursor-not-allowed">
                    {submitting ? <><Spinner className="w-5 h-5" /> SAVING...</> : 'TURN IN'}
                  </button>
                </div>
              </form>
            ) : (
              <form onSubmit={handleStudentSubmit} className="space-y-4">
                <div>
                  <label className="block text-sm text-gray-900 mb-1">Name</label>
                  <input type="text" required value={studentForm.name} onChange={(e) => setStudentForm({...studentForm, name: e.target.value})} className="w-full border border-black rounded px-3 py-2 outline-none focus:ring-1 focus:ring-[#AF0000] focus:border-[#AF0000] transition-colors" />
                </div>
                <div>
                  <label className="block text-sm text-gray-900 mb-1">Item Lost</label>
                  <input type="text" required value={studentForm.itemLost} onChange={(e) => setStudentForm({...studentForm, itemLost: e.target.value})} className="w-full border border-black rounded px-3 py-2 outline-none focus:ring-1 focus:ring-[#AF0000] focus:border-[#AF0000] transition-colors" />
                </div>
                <DescriptionField value={studentForm.itemDescription} onChange={(v) => setStudentForm({...studentForm, itemDescription: v})} id="student-item-description" />
                <div>
                  <label className="block text-sm text-gray-900 mb-1">Item last seen (Give more details)</label>
                  <input type="text" required value={studentForm.lastSeen} onChange={(e) => setStudentForm({...studentForm, lastSeen: e.target.value})} className="w-full border border-black rounded px-3 py-2 outline-none focus:ring-1 focus:ring-[#AF0000] focus:border-[#AF0000] transition-colors" />
                </div>
                <div>
                  <label className="block text-sm text-gray-900 mb-1">Date lost</label>
                  <input type="date" required value={studentForm.dateLost} onChange={(e) => setStudentForm({...studentForm, dateLost: e.target.value})} className="w-full border border-black rounded px-3 py-2 outline-none focus:ring-1 focus:ring-[#AF0000] focus:border-[#AF0000] transition-colors" />
                </div>
                <div>
                  <label className="block text-sm text-gray-900 mb-1">Estimated Time you lost it</label>
                  <input type="time" required value={studentForm.timeLost} onChange={(e) => setStudentForm({...studentForm, timeLost: e.target.value})} className="w-full border border-black rounded px-3 py-2 outline-none focus:ring-1 focus:ring-[#AF0000] focus:border-[#AF0000] transition-colors" />
                </div>
                <div className="pt-4 flex justify-center">
                  <button type="submit" disabled={submitting} className="inline-flex items-center justify-center gap-2 px-10 py-3 bg-[#AF0000] text-white font-bold text-xl rounded-2xl shadow-md hover:shadow-lg hover:bg-[#8A0000] transition-all disabled:opacity-60 disabled:cursor-not-allowed">
                    {submitting ? <><Spinner className="w-5 h-5" /> SUBMITTING...</> : 'SUBMIT REPORT'}
                  </button>
                </div>
              </form>
            )}
        </Modal>
      )}

      {/* SUCCESS POPUP (animated check mark) */}
      {success && (
        <SuccessDialog title={success.title} message={success.message} onClose={() => setSuccess(null)}>
          <button
            type="button"
            onClick={() => { setSuccess(null); navigate('/my-reports'); }}
            className="w-full py-3 border-2 border-[#AF0000] text-[#AF0000] font-bold rounded-2xl hover:bg-red-50 transition-colors"
          >
            VIEW MY REPORTS
          </button>
        </SuccessDialog>
      )}
    </div>
  );
}
