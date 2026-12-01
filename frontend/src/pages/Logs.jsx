import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../api';
import { MdSearch } from 'react-icons/md';
import ActionBadge, { ACTION_LABELS } from '../components/ActionBadge';

const PAGE_SIZE = 200;
const ROLE_LABELS = { ADMIN: 'Admin', STUDENT: 'Student', STAFF: 'Staff', GUEST: 'Guest', SYSTEM: 'System' };

const formatDate = (value) => new Date(value).toLocaleDateString('en-GB');
const formatTime = (value) => new Date(value).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });

export default function Logs() {
  const navigate = useNavigate();
  const [logs, setLogs] = useState([]);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState('');

  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [actionFilter, setActionFilter] = useState('');
  const [roleFilter, setRoleFilter] = useState('');

  // Wait until the admin stops typing before searching
  useEffect(() => {
    const timer = setTimeout(() => setSearch(searchInput.trim()), 400);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const fetchLogs = useCallback(async (offset = 0) => {
    const params = { limit: PAGE_SIZE, offset };
    if (search) params.search = search;
    if (actionFilter) params.action = actionFilter;
    if (roleFilter) params.role = roleFilter;
    const response = await api.get('items/logs/', { params });
    return response.data;
  }, [search, actionFilter, roleFilter]);

  useEffect(() => {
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
  }, [fetchLogs, navigate]);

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

        <div className="bg-white rounded-2xl shadow-2xl overflow-hidden">
          {/* Search & Filters */}
          <div className="p-5 bg-gray-50 border-b border-gray-200 flex flex-col md:flex-row gap-3">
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
            <select
              value={actionFilter}
              onChange={(e) => setActionFilter(e.target.value)}
              className="px-3 py-2 border border-gray-300 rounded-xl outline-none focus:ring-1 focus:ring-[#AF0000] focus:border-[#AF0000] text-sm bg-white cursor-pointer"
            >
              <option value="">All actions</option>
              {Object.entries(ACTION_LABELS).map(([value, label]) => (
                <option key={value} value={value}>{label}</option>
              ))}
            </select>
            <select
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value)}
              className="px-3 py-2 border border-gray-300 rounded-xl outline-none focus:ring-1 focus:ring-[#AF0000] focus:border-[#AF0000] text-sm bg-white cursor-pointer"
            >
              <option value="">All users</option>
              <option value="ADMIN">Admin</option>
              <option value="STUDENT">Student</option>
              <option value="STAFF">Staff</option>
              <option value="SYSTEM">System (automatic)</option>
            </select>
          </div>

          {error && <div className="m-5 p-3 bg-red-100 text-red-800 text-sm rounded-xl text-center font-bold">{error}</div>}

          {loading ? (
            <div className="p-10 text-center text-gray-500 font-medium">Loading logs...</div>
          ) : logs.length === 0 ? (
            <div className="p-10 text-center text-gray-500 font-medium">No activity matches your search.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-gray-50 border-b border-gray-200 text-sm uppercase tracking-wider text-gray-500 font-bold">
                    <th className="p-5">Email</th>
                    <th className="p-5">Date</th>
                    <th className="p-5">Time</th>
                    <th className="p-5">User</th>
                    <th className="p-5">Type / Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200">
                  {logs.map((log) => (
                    <tr key={log.id} className="hover:bg-gray-50 transition-colors align-top">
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

          {hasMore && !loading && (
            <div className="p-5 flex justify-center border-t border-gray-200">
              <button
                onClick={handleLoadMore}
                disabled={loadingMore}
                className="px-10 py-3 bg-[#AF0000] text-white font-bold text-xs rounded-full shadow-md hover:bg-[#8A0000] transition-colors disabled:opacity-50 tracking-wider"
              >
                {loadingMore ? 'LOADING...' : 'LOAD MORE'}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}