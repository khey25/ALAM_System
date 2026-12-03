import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../api';
import { MdArrowBack, MdHistory } from 'react-icons/md';
import ActionBadge from '../components/ActionBadge';
import EmptyState from '../components/EmptyState';
import { Spinner } from '../components/LoadingUI';

// One timeline card that slides in from its side the first time it scrolls into view.
// Cards alternate sides on wider screens; on phones they all sit right of the line.
function TimelineCard({ index, children }) {
  const ref = useRef(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    if (!('IntersectionObserver' in window)) {
      setVisible(true);
      return undefined;
    }
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { threshold: 0.15 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // In this layout the 1st, 3rd, 5th... cards sit on the right on wider screens
  const fromMd = index % 2 === 0 ? 1 : -1;

  return (
    <div
      ref={ref}
      className={`timeline-card w-[calc(100%-4rem)] md:w-[calc(50%-2.5rem)] p-4 rounded-2xl shadow border border-gray-100 bg-white hover:shadow-lg ${visible ? 'is-visible' : ''}`}
      style={{ '--from-md': fromMd, transitionDelay: visible ? `${Math.min(index, 4) * 60}ms` : '0ms' }}
    >
      {children}
    </div>
  );
}

export default function History() {
  const navigate = useNavigate();
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchHistory = async () => {
      try {
        const response = await api.get('items/activity-history/');
        setLogs(response.data);
        setLoading(false);
      } catch (error) {
        if (error.response?.status === 403) {
          navigate('/lost');
        }
        console.error("Failed to load history:", error);
        setLoading(false);
      }
    };

    fetchHistory();
  }, []);

  const formatTimestamp = (dateString) => {
    const options = { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' };
    return new Date(dateString).toLocaleDateString('en-GB', options);
  };

  return (
    <div
      className="min-h-screen bg-fixed bg-cover bg-center relative flex justify-center items-start pt-24 pb-10 px-4 sm:px-8"
      style={{ backgroundImage: "url('https://github.com/khey25/ALAM_System/blob/main/images/alamsystem_bg.jpg?raw=true')" }}
    >
      <div className="absolute inset-0 bg-black/50 backdrop-blur-sm"></div>

      <div className="relative z-10 w-full max-w-4xl bg-white rounded-[2rem] shadow-2xl overflow-hidden flex flex-col h-[80vh]">

        {/* Header */}
        <div className="bg-gray-50 border-b border-gray-200 p-6 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-4">
            <button
              onClick={() => navigate('/account')}
              className="p-2 text-gray-400 hover:text-black hover:bg-gray-200 rounded-full transition-colors"
              aria-label="Back to Account"
            >
              <MdArrowBack size={24} />
            </button>
            <div className="flex items-center gap-2 text-xl font-extrabold text-black tracking-wide">
              <MdHistory size={28} className="text-[#AF0000]" />
              <h2>ACCOUNT HISTORY</h2>
            </div>
          </div>
        </div>

        {/* Scrollable Timeline Content */}
        <div className="flex-1 overflow-y-auto overflow-x-hidden p-6 sm:p-10 bg-white">
          {loading ? (
            <div className="flex items-center justify-center gap-3 font-bold text-gray-400 py-10">
              <Spinner className="w-5 h-5" /> Loading timeline...
            </div>
          ) : logs.length === 0 ? (
            <EmptyState
              icon={MdHistory}
              title="No activity yet"
              message="Your actions, like reports you submit or profile changes, will show up here."
            />
          ) : (
            <div className="space-y-6 relative before:absolute before:inset-0 before:ml-5 before:-translate-x-px md:before:mx-auto md:before:translate-x-0 before:h-full before:w-0.5 before:bg-gradient-to-b before:from-transparent before:via-gray-300 before:to-transparent">

              {logs.map((log, index) => (
                <div key={log.id} className="relative flex items-center justify-between md:justify-normal md:odd:flex-row-reverse group is-active">

                  {/* Timeline Node */}
                  <div className="flex items-center justify-center w-10 h-10 rounded-full border border-white bg-[#AF0000] text-slate-500 shadow shrink-0 md:order-1 md:group-odd:-translate-x-1/2 md:group-even:translate-x-1/2 z-10">
                    <div className="w-3 h-3 bg-white rounded-full"></div>
                  </div>

                  {/* Card */}
                  <TimelineCard index={index}>
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <ActionBadge actionType={log.action_type} />
                      <time className="text-xs font-medium text-gray-400 text-right">{formatTimestamp(log.timestamp)}</time>
                    </div>
                    <p className="text-sm text-gray-700 mt-2 font-medium leading-relaxed">{log.description}</p>
                  </TimelineCard>

                </div>
              ))}

            </div>
          )}
        </div>
      </div>
    </div>
  );
}
