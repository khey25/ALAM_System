import { useState, useEffect, useCallback, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../api';
import { MdSearch, MdFileDownload, MdExpandMore, MdFindInPage } from 'react-icons/md';
import ActionBadge, { ACTION_LABELS } from '../components/ActionBadge';
import { TableSkeleton, Spinner } from '../components/LoadingUI';
import EmptyState from '../components/EmptyState';

const PAGE_SIZE = 200;
const EXPORT_LIMITS = [500, 1000, 2000];
const ROLE_LABELS = { ADMIN: 'Admin', STUDENT: 'Student', STAFF: 'Staff', GUEST: 'Guest', SYSTEM: 'System' };

const formatDate = (value) => new Date(value).toLocaleDateString('en-GB');
const formatTime = (value) => new Date(value).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });

// Same naming rule as the backend (items/exports.py build_filename)
const buildFilename = (dateFrom, dateTo, extension) => {
  let span = 'all_dates';
  if (dateFrom && dateTo) span = `${dateFrom}_to_${dateTo}`;
  else if (dateFrom) span = `from_${dateFrom}`;
  else if (dateTo) span = `until_${dateTo}`;
  return `ALAM_Audit_Logs_${span}.${extension}`;
};

// Error responses to a file download arrive as a Blob; read the JSON message out of it.
const readExportError = async (err) => {
  const data = err.response?.data;
  try {
    const body = data instanceof Blob ? JSON.parse(await data.text()) : data;
    const first = body && Object.values(body)[0];
    if (first) return Array.isArray(first) ? first[0] : String(first);
  } catch {
    // fall through to the generic message
  }
  return 'Export failed. Please try again.';
};

export default function Logs() {
  const navigate = useNavigate();
  const [logs, setLogs] = useState([]);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);

  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [actionFilter, setActionFilter] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  const [exportOpen, setExportOpen] = useState(false);
  const [exportLimit, setExportLimit] = useState(500);
  const [exporting, setExporting] = useState('');
  const [exportError, setExportError] = useState('');
  const exportRef = useRef(null);

  const dateRangeInvalid = Boolean(dateFrom && dateTo && dateFrom > dateTo);

  // Wait until the admin stops typing before searching
  useEffect(() => {
    const timer = setTimeout(() => setSearch(searchInput.trim()), 400);
    return () => clearTimeout(timer);
  }, [searchInput]);

  // Close the export menu when clicking anywhere else
  useEffect(() => {
    if (!exportOpen) return undefined;
    const handleClick = (e) => {
      if (exportRef.current && !exportRef.current.contains(e.target)) setExportOpen(false);
    };
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, [exportOpen]);

  const filterParams = useCallback(() => {
    const params = {};
    if (search) params.search = search;
    if (actionFilter) params.action = actionFilter;
    if (roleFilter) params.role = roleFilter;
    if (dateFrom) params.date_from = dateFrom;
    if (dateTo) params.date_to = dateTo;
    return params;
  }, [search, actionFilter, roleFilter, dateFrom, dateTo]);

  const fetchLogs = useCallback(async (offset = 0) => {
    const params = { ...filterParams(), limit: PAGE_SIZE, offset };
    const response = await api.get('items/logs/', { params });
    return response.data;
  }, [filterParams]);

  useEffect(() => {
    if (dateRangeInvalid) return undefined; // the warning is shown instead of a request

    let isMounted = true;
    setLoading(true);
    setError('');

    fetchLogs(0)
      .then((data) => {
        if (!isMounted) return;
        setLogs(data.results);
        setHasMore(data.has_more);
      })
      .catch((err) => {
        if (!isMounted) return;
        if (err.response?.status === 403) navigate('/lost');
        else setError('Failed to load logs.');
      })
      .finally(() => {
        if (isMounted) setLoading(false);
      });

    return () => { isMounted = false; };
  }, [fetchLogs, navigate, dateRangeInvalid, reloadKey]);

  const handleLoadMore = async () => {
    setLoadingMore(true);
    try {
      const data = await fetchLogs(logs.length);
      setLogs((prev) => {
        const seen = new Set(prev.map((log) => log.id));
        return [...prev, ...data.results.filter((log) => !seen.has(log.id))];
      });
      setHasMore(data.has_more);
    } catch {
      setError('Failed to load more logs.');
    } finally {
      setLoadingMore(false);
    }
  };

  const handleExport = async (fileType) => {
    setExporting(fileType);
    setExportError('');
    try {
      const response = await api.get('items/logs/export/', {
        params: { ...filterParams(), file_type: fileType, limit: exportLimit },
        responseType: 'blob',
      });
      const url = URL.createObjectURL(response.data);
      const link = document.createElement('a');
      link.href = url;
      link.download = buildFilename(dateFrom, dateTo, fileType);
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      setExportOpen(false);
      setReloadKey((key) => key + 1); // the export itself is now in the log
    } catch (err) {
      setExportError(await readExportError(err));
    } finally {
      setExporting('');
    }
  };

  const clearDates = () => {
    setDateFrom('');
    setDateTo('');
  };

  const hasFilters = Boolean(searchInput || actionFilter || roleFilter || dateFrom || dateTo);
  const clearAllFilters = () => {
    setSearchInput('');
    setSearch('');
    setActionFilter('');
    setRoleFilter('');
    clearDates();
  };

  const inputClass = 'px-3 py-2 border border-gray-300 rounded-xl outline-none focus:ring-1 focus:ring-[#AF0000] focus:border-[#AF0000] text-sm bg-white';
  const canExport = !loading && !dateRangeInvalid && logs.length > 0;

  return (
    <div
      className="min-h-screen bg-fixed bg-cover bg-center relative pb-10"
      style={{ backgroundImage: "url('https://github.com/khey25/ALAM_System/blob/main/images/alamsystem_bg.jpg?raw=true')" }}
    >
      <div className="absolute inset-0 bg-black/50 backdrop-blur-sm"></div>

      <div className="relative z-10 w-full max-w-7xl mx-auto pt-24 px-6 md:px-12">
        <div className="mb-8">
          <h1 className="text-4xl font-extrabold text-white tracking-tight">Audit Logs</h1>
          <p className="text-gray-300 mt-2 font-light">Every recorded action across the ALAM System. Logs are read-only.</p>
        </div>

        <div className="bg-white rounded-2xl shadow-2xl">
          {/* Search & Filters */}
          <div className="p-5 bg-gray-50 border-b border-gray-200 rounded-t-2xl space-y-3">
            <div className="flex flex-col md:flex-row gap-3">
              <div className="relative flex-1">
                <MdSearch size={20} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                <input
                  type="text"
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  placeholder="Search by email or description..."
                  className="w-full pl-10 pr-3 py-2 border border-gray-300 rounded-xl outline-none focus:ring-1 focus:ring-[#AF0000] focus:border-[#AF0000] text-sm transition-colors"
                />
              </div>
              <select value={actionFilter} onChange={(e) => setActionFilter(e.target.value)} className={`${inputClass} cursor-pointer`}>
                <option value="">All actions</option>
                {Object.entries(ACTION_LABELS).map(([value, label]) => (
                  <option key={value} value={value}>{label}</option>
                ))}
              </select>
              <select value={roleFilter} onChange={(e) => setRoleFilter(e.target.value)} className={`${inputClass} cursor-pointer`}>
                <option value="">All users</option>
                <option value="ADMIN">Admin</option>
                <option value="STUDENT">Student</option>
                <option value="STAFF">Staff</option>
                <option value="SYSTEM">System (automatic)</option>
              </select>
            </div>

            <div className="flex flex-col md:flex-row md:items-center gap-3">
              <div className="flex flex-wrap items-center gap-2 text-sm text-gray-600">
                <label htmlFor="log-date-from" className="font-semibold">From</label>
                <input
                  id="log-date-from"
                  type="date"
                  value={dateFrom}
                  max={dateTo || undefined}
                  onChange={(e) => setDateFrom(e.target.value)}
                  className={inputClass}
                />
                <label htmlFor="log-date-to" className="font-semibold">To</label>
                <input
                  id="log-date-to"
                  type="date"
                  value={dateTo}
                  min={dateFrom || undefined}
                  onChange={(e) => setDateTo(e.target.value)}
                  className={inputClass}
                />
                {(dateFrom || dateTo) && (
                  <button type="button" onClick={clearDates} className="text-xs font-bold text-[#AF0000] hover:underline">
                    Clear dates
                  </button>
                )}
              </div>

              {/* Export */}
              <div className="relative md:ml-auto" ref={exportRef}>
                <button
                  type="button"
                  onClick={() => { setExportOpen((open) => !open); setExportError(''); }}
                  disabled={!canExport}
                  title={canExport ? 'Export the logs matching your filters' : 'No logs to export'}
                  className="flex items-center gap-2 px-5 py-2 bg-[#AF0000] text-white font-bold text-sm rounded-xl shadow-md hover:bg-[#8A0000] transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <MdFileDownload size={18} />
                  Export
                  <MdExpandMore size={18} className={`transition-transform ${exportOpen ? 'rotate-180' : ''}`} />
                </button>

                {exportOpen && (
                  <div className="absolute right-0 mt-2 w-80 bg-white border border-gray-200 rounded-2xl shadow-2xl p-4 z-20">
                    <p className="text-xs font-bold uppercase tracking-wider text-gray-500 mb-2">Entries to export</p>
                    <div className="grid grid-cols-3 gap-2 mb-3">
                      {EXPORT_LIMITS.map((limit) => (
                        <button
                          key={limit}
                          type="button"
                          onClick={() => setExportLimit(limit)}
                          className={`py-2 rounded-xl text-sm font-bold border transition-colors ${
                            exportLimit === limit
                              ? 'bg-[#AF0000] text-white border-[#AF0000]'
                              : 'bg-white text-gray-700 border-gray-300 hover:border-[#AF0000]'
                          }`}
                        >
                          {limit.toLocaleString()}
                        </button>
                      ))}
                    </div>
                    <p className="text-xs text-gray-500 leading-relaxed mb-4">
                      Exports the most recent {exportLimit.toLocaleString()} entries that match your current search, filters and dates.
                    </p>

                    {exportError && (
                      <div className="mb-3 p-2 bg-red-100 text-red-800 text-xs rounded-lg font-semibold">{exportError}</div>
                    )}

                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => handleExport('xlsx')}
                        disabled={Boolean(exporting)}
                        className="inline-flex items-center justify-center gap-2 py-2 rounded-xl text-sm font-bold bg-green-700 text-white hover:bg-green-800 transition-colors disabled:opacity-50"
                      >
                        {exporting === 'xlsx' ? <><Spinner /> Preparing...</> : 'Excel (.xlsx)'}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleExport('pdf')}
                        disabled={Boolean(exporting)}
                        className="inline-flex items-center justify-center gap-2 py-2 rounded-xl text-sm font-bold bg-gray-800 text-white hover:bg-gray-900 transition-colors disabled:opacity-50"
                      >
                        {exporting === 'pdf' ? <><Spinner /> Preparing...</> : 'PDF'}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>

          {dateRangeInvalid && (
            <div className="m-5 p-3 bg-yellow-100 text-yellow-800 text-sm rounded-xl text-center font-bold">
              The From date must be on or before the To date.
            </div>
          )}
          {error && <div className="m-5 p-3 bg-red-100 text-red-800 text-sm rounded-xl text-center font-bold">{error}</div>}

          {dateRangeInvalid ? null : loading ? (
            <TableSkeleton rows={8} columns={5} />
          ) : logs.length === 0 ? (
            <EmptyState
              icon={MdFindInPage}
              title={hasFilters ? 'No matching activity' : 'No activity yet'}
              message={hasFilters ? 'Try a different search, action, user or date range.' : 'Actions across the ALAM System will be recorded here.'}
              action={hasFilters && (
                <button
                  type="button"
                  onClick={clearAllFilters}
                  className="px-6 py-2 bg-[#AF0000] text-white font-bold text-xs rounded-full hover:bg-[#8A0000] transition-colors tracking-wider"
                >
                  CLEAR FILTERS
                </button>
              )}
            />
          ) : (
            <div className="overflow-auto max-h-[70vh]">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-gray-50 border-b border-gray-200 text-sm uppercase tracking-wider text-gray-500 font-bold">
                    <th className="sticky top-0 z-10 bg-gray-50 shadow-[inset_0_-1px_0_#e5e7eb] p-5">Email</th>
                    <th className="sticky top-0 z-10 bg-gray-50 shadow-[inset_0_-1px_0_#e5e7eb] p-5">Date</th>
                    <th className="sticky top-0 z-10 bg-gray-50 shadow-[inset_0_-1px_0_#e5e7eb] p-5">Time</th>
                    <th className="sticky top-0 z-10 bg-gray-50 shadow-[inset_0_-1px_0_#e5e7eb] p-5">User</th>
                    <th className="sticky top-0 z-10 bg-gray-50 shadow-[inset_0_-1px_0_#e5e7eb] p-5">Type / Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200">
                  {logs.map((log) => (
                    <tr key={log.id} className="hover:bg-red-50/60 transition-colors align-top">
                      <td className="p-5 text-sm font-medium text-gray-900 max-w-[220px] truncate" title={log.user_email}>
                        {log.user_email}
                      </td>
                      <td className="p-5 text-sm text-gray-700 whitespace-nowrap">{formatDate(log.timestamp)}</td>
                      <td className="p-5 text-sm text-gray-700 whitespace-nowrap">{formatTime(log.timestamp)}</td>
                      <td className="p-5 text-sm text-gray-700">{ROLE_LABELS[log.user_role] || log.user_role}</td>
                      <td className="p-5">
                        <ActionBadge actionType={log.action_type} />
                        <p className="text-xs text-gray-500 mt-1.5 leading-relaxed max-w-md">{log.description}</p>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {hasMore && !loading && !dateRangeInvalid && (
            <div className="p-5 flex justify-center border-t border-gray-200">
              <button
                onClick={handleLoadMore}
                disabled={loadingMore}
                className="inline-flex items-center justify-center gap-2 px-10 py-3 bg-[#AF0000] text-white font-bold text-xs rounded-full shadow-md hover:bg-[#8A0000] transition-colors disabled:opacity-50 tracking-wider"
              >
                {loadingMore ? <><Spinner /> LOADING...</> : 'LOAD MORE'}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
