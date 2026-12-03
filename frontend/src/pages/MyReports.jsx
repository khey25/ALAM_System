import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../api';
import { MdArrowBack, MdClose, MdEdit, MdCheck, MdAssignment } from 'react-icons/md';
import DescriptionField from '../components/DescriptionField';
import ConfirmDialog from '../components/ConfirmDialog';
import EmptyState from '../components/EmptyState';
import { Spinner } from '../components/LoadingUI';
import { useToast } from '../components/Toast';

const BG = "url('https://github.com/khey25/ALAM_System/blob/main/images/alamsystem_bg.jpg?raw=true')";

const statusInfo = (status) => {
  if (status === 'LOST_REPORTED') return { label: 'Pending Review', style: 'bg-yellow-100 text-yellow-800 border-yellow-200' };
  if (status === 'AVAILABLE_CSA') return { label: 'Found, available at CSA Office', style: 'bg-green-100 text-green-800 border-green-200' };
  if (status === 'AVAILABLE_MAIN') return { label: 'Found, available at Main Security Office', style: 'bg-green-100 text-green-800 border-green-200' };
  return { label: 'Claimed', style: 'bg-blue-100 text-blue-800 border-blue-200' };
};

// Progress tracker: Reported -> Approved (waiting at an office) -> Claimed
const STEPS = ['Reported', 'Approved', 'Claimed'];
const stepIndex = (status) => (status === 'LOST_REPORTED' ? 0 : status === 'CLAIMED' ? 2 : 1);

function ProgressTracker({ status }) {
  const current = stepIndex(status);
  const finished = current === STEPS.length - 1;
  return (
    <ol className="flex items-start mt-4 mb-2" aria-label={`Progress: step ${current + 1} of ${STEPS.length}, ${STEPS[current]}`}>
      {STEPS.map((label, i) => {
        const done = i < current || (finished && i === current);
        const active = i === current && !finished;
        return (
          <li key={label} className={`flex items-start ${i < STEPS.length - 1 ? 'flex-1' : ''}`}>
            <div className="flex flex-col items-center gap-1 w-16 shrink-0">
              <span
                className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold border-2 transition-colors ${
                  done
                    ? 'bg-green-600 border-green-600 text-white'
                    : active
                      ? 'bg-white border-[#AF0000] text-[#AF0000] ring-4 ring-red-100'
                      : 'bg-white border-gray-300 text-gray-400'
                }`}
                aria-current={active ? 'step' : undefined}
              >
                {done ? <MdCheck size={16} /> : i + 1}
              </span>
              <span className={`text-[10px] font-bold uppercase tracking-wider ${done ? 'text-green-700' : active ? 'text-[#AF0000]' : 'text-gray-400'}`}>
                {label}
              </span>
            </div>
            {i < STEPS.length - 1 && (
              <div className="flex-1 h-1 mt-3 -mx-3 rounded-full bg-gray-200 overflow-hidden" aria-hidden="true">
                {i < current && <div className="progress-fill h-full w-full bg-green-600 rounded-full" />}
              </div>
            )}
          </li>
        );
      })}
    </ol>
  );
}

const formatDateTime = (value) => (value ? new Date(value).toLocaleString('en-GB') : 'N/A');
const formatDate = (value) => (value ? new Date(value).toLocaleDateString('en-GB') : 'N/A');

function Row({ label, value }) {
  return (
    <div className="flex justify-between gap-4 py-1.5 border-b border-gray-100 last:border-b-0 text-sm">
      <span className="text-[11px] font-bold uppercase tracking-wider text-gray-400 shrink-0 pt-0.5">{label}</span>
      <span className="font-medium text-gray-900 text-right break-words">{value || 'Not recorded'}</span>
    </div>
  );
}

export default function MyReports() {
  const navigate = useNavigate();
  const toast = useToast();
  const [reports, setReports] = useState([]);
  const [notices, setNotices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(null); // { id, text } while a description is being edited
  const [saving, setSaving] = useState(false);
  const [cancelTarget, setCancelTarget] = useState(null); // report awaiting cancel confirmation
  const [cancelling, setCancelling] = useState(false);

  useEffect(() => {
    if (localStorage.getItem('role') === 'ADMIN') navigate('/lost');
  }, [navigate]);

  const load = useCallback(async () => {
    try {
      const [reportsRes, noticesRes] = await Promise.all([api.get('items/my-reports/'), api.get('items/notices/')]);
      setReports(reportsRes.data);
      setNotices(noticesRes.data);
    } catch (error) {
      if (error.response?.status === 403) navigate('/lost');
    } finally {
      setLoading(false);
    }
  }, [navigate]);

  // Cards update by themselves when an admin acts on a report.
  useEffect(() => {
    load();
    const timer = setInterval(load, 60000);
    return () => clearInterval(timer);
  }, [load]);

  const dismissNotice = async (id) => {
    setNotices((current) => current.filter((n) => n.id !== id));
    try {
      await api.post(`items/notices/${id}/dismiss/`);
    } catch {
      load(); // restore the notice if the server could not save the close
    }
  };

  const cancelReport = (report) => setCancelTarget(report);

  const confirmCancel = async () => {
    const report = cancelTarget;
    setCancelling(true);
    try {
      await api.delete(`items/my-reports/${report.id}/`);
      setCancelTarget(null);
      toast.success(`Your report for "${report.item_name}" was cancelled.`);
      load();
    } catch (error) {
      setCancelTarget(null);
      toast.error(error.response?.data?.detail || 'Could not cancel this report.');
      load();
    } finally {
      setCancelling(false);
    }
  };

  // Students can change the Description only while the report is still pending.
  const saveDescription = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.patch(`items/my-reports/${editing.id}/`, { item_description: editing.text.trim() });
      setEditing(null);
      toast.success('Description updated.');
      load();
    } catch (error) {
      const data = error.response?.data;
      toast.error(data?.item_description?.[0] || data?.detail || 'Could not save the description.');
      if (error.response?.status === 403) {
        setEditing(null);
        load();
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-h-screen bg-fixed bg-cover bg-center relative pb-10" style={{ backgroundImage: BG }}>
      <div className="absolute inset-0 bg-black/50 backdrop-blur-sm"></div>

      <div className="relative z-10 w-full max-w-4xl mx-auto pt-24 px-6 md:px-12">
        <button onClick={() => navigate('/account')} className="flex items-center gap-2 text-white/80 hover:text-white mb-4 transition-colors">
          <MdArrowBack size={22} /> <span className="text-sm font-semibold">Back to Account</span>
        </button>
        <h1 className="text-4xl font-extrabold text-white tracking-tight">My Reports</h1>
        <p className="text-gray-300 mt-2 mb-6 font-light">Track the lost items you reported. Cards update when an admin acts on them.</p>

        {notices.length > 0 && (
          <div className="space-y-2 mb-6">
            {notices.map((notice) => (
              <div key={notice.id} className="flex items-start justify-between gap-3 bg-yellow-100 border border-yellow-300 text-yellow-900 rounded-xl px-4 py-3 shadow">
                <div>
                  <p className="text-sm font-medium">{notice.message}</p>
                  <p className="text-[11px] text-yellow-700 mt-1">{formatDateTime(notice.created_at)}</p>
                </div>
                <button onClick={() => dismissNotice(notice.id)} className="shrink-0 p-1 text-yellow-800 hover:text-black" title="Close" aria-label="Close notice">
                  <MdClose size={20} />
                </button>
              </div>
            ))}
          </div>
        )}

        {loading ? (
          <div className="bg-white rounded-2xl p-10 text-center text-gray-500 font-medium shadow-2xl">Loading your reports...</div>
        ) : reports.length === 0 ? (
          <div className="bg-white rounded-2xl shadow-2xl">
            <EmptyState
              icon={MdAssignment}
              title="No active reports"
              message="Lost something? Report it from the Lost page and follow its progress here."
              action={
                <button
                  type="button"
                  onClick={() => navigate('/lost')}
                  className="px-6 py-2.5 bg-[#AF0000] text-white font-bold text-xs rounded-full hover:bg-[#8A0000] transition-colors tracking-wider"
                >
                  GO TO LOST PAGE
                </button>
              }
            />
          </div>
        ) : (
          <div className="grid gap-5 md:grid-cols-2">
            {reports.map((report) => {
              const info = statusInfo(report.status);
              const isPending = report.status === 'LOST_REPORTED';
              const isClaimed = report.status === 'CLAIMED';
              return (
                <div key={report.id} className="bg-white rounded-[1.5rem] p-6 shadow-2xl">
                  <span className={`inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-bold border ${info.style}`}>
                    {isPending && (
                      <span className="relative flex w-2 h-2" aria-hidden="true">
                        <span className="absolute inline-flex h-full w-full rounded-full bg-yellow-500 opacity-75 animate-ping" />
                        <span className="relative inline-flex w-2 h-2 rounded-full bg-yellow-500" />
                      </span>
                    )}
                    {info.label}
                  </span>
                  <h2 className="text-xl font-bold text-black mt-3 break-words">{report.item_name}</h2>
                  <ProgressTracker status={report.status} />

                  <div className="mb-3 mt-3">
                    <div className="flex items-center justify-between">
                      <p className="text-[10px] text-gray-400 font-bold uppercase tracking-wider">Description</p>
                      {isPending && editing?.id !== report.id && (
                        <button
                          onClick={() => setEditing({ id: report.id, text: report.item_description || '' })}
                          className="flex items-center gap-1 text-xs font-bold text-[#AF0000] hover:underline"
                        >
                          <MdEdit size={14} /> Edit
                        </button>
                      )}
                    </div>
                    {editing?.id === report.id ? (
                      <form onSubmit={saveDescription} className="mt-2 space-y-2">
                        <DescriptionField
                          label="Edit description"
                          value={editing.text}
                          onChange={(v) => setEditing({ ...editing, text: v })}
                          id={`edit-description-${report.id}`}
                          autoFocus
                        />
                        <div className="flex justify-end gap-2">
                          <button type="button" onClick={() => setEditing(null)} disabled={saving} className="px-4 py-1.5 rounded-xl text-xs font-bold text-gray-700 hover:bg-gray-100">
                            Cancel
                          </button>
                          <button type="submit" disabled={saving} className="inline-flex items-center justify-center gap-1.5 px-4 py-1.5 rounded-xl text-xs font-bold bg-[#AF0000] text-white hover:bg-[#8A0000] disabled:opacity-50">
                            {saving ? <><Spinner className="w-3 h-3" /> Saving...</> : 'Save'}
                          </button>
                        </div>
                      </form>
                    ) : (
                      <p className={`text-sm mt-1 whitespace-pre-wrap break-words ${report.item_description ? 'text-gray-900' : 'text-gray-400 italic'}`}>
                        {report.item_description || 'No description provided'}
                      </p>
                    )}
                  </div>

                  <Row label="Location" value={report.location_found} />
                  <Row label="Category" value={report.category_display} />
                  <Row label="Details" value={report.description} />
                  <Row label="Submitted" value={formatDateTime(report.date_logged)} />

                  {isClaimed && (
                    <div className="mt-3">
                      <p className="text-[10px] text-gray-400 font-bold uppercase tracking-wider mb-1">Claim Details</p>
                      <Row label="Claimer" value={report.claimed_by_name} />
                      <Row label="Claimer Email" value={report.claimed_by_email} />
                      <Row label="Retrieval Office" value={report.claimed_location} />
                      <Row label="Date Claimed" value={formatDate(report.claimed_date)} />
                      <Row label="Time Claimed" value={report.claimed_time} />
                    </div>
                  )}

                  <p className="text-[11px] text-gray-400 mt-3">
                    {isPending ? 'Auto-deletes if still pending on ' : 'Moves to the archive on '}
                    {formatDateTime(report.expires_at)}
                  </p>

                  {isPending && (
                    <button onClick={() => cancelReport(report)} className="mt-4 w-full py-2.5 bg-red-600 text-white font-bold rounded-2xl hover:bg-red-700 transition-colors text-sm">
                      CANCEL REPORT
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {cancelTarget && (
        <ConfirmDialog
          title="Cancel this report?"
          message={`Your report for "${cancelTarget.item_name}" will be deleted. This cannot be undone.`}
          confirmLabel="Cancel report"
          cancelLabel="Keep it"
          tone="danger"
          busy={cancelling}
          onConfirm={confirmCancel}
          onCancel={() => setCancelTarget(null)}
        />
      )}
    </div>
  );
}
