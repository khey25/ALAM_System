import { useState, useEffect } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import {
  MdMenu,
  MdArrowBack,
  MdSearch,
  MdOutlineFactCheck,
  MdChatBubbleOutline,
  MdPersonOutline,
  MdLogout,
  MdHistory,
  MdArchive,
  MdLogin
} from 'react-icons/md';
import api from '../api';
import { hasLiveSession } from './session';

const NOTICE_REFRESH_MS = 60000;
const LINK_BASE = 'relative flex items-center space-x-4 px-4 py-3 rounded-lg transition-colors text-lg tracking-wider text-left w-full';

// One menu row. `index` staggers the slide-in; `active` highlights the current page.
function NavItem({ to, onClick, icon: Icon, label, active = false, admin = false, index, animate, badge = 0 }) {
  const className = `${LINK_BASE} ${animate ? 'nav-item-enter' : ''} ${
    active ? 'bg-white/20 font-semibold' : 'hover:bg-white/10'
  } ${admin ? 'font-bold text-yellow-300' : active ? '' : 'font-light'}`;
  const style = animate ? { animationDelay: `${80 + index * 45}ms` } : undefined;

  const content = (
    <>
      {active && <span className="absolute left-0 top-2 bottom-2 w-1 rounded-r-full bg-yellow-300" aria-hidden="true" />}
      <Icon size={22} className="shrink-0" />
      <span>{label}</span>
      {badge > 0 && (
        <span className="!ml-auto px-2 py-0.5 rounded-full bg-yellow-300 text-black text-[11px] font-black tracking-normal">
          {badge} new
        </span>
      )}
    </>
  );

  if (to) {
    return (
      <Link to={to} className={className} style={style} aria-current={active ? 'page' : undefined}>
        {content}
      </Link>
    );
  }
  return (
    <button type="button" onClick={onClick} className={className} style={style}>
      {content}
    </button>
  );
}

export default function Navbar() {
  const [isOpen, setIsOpen] = useState(false);
  const [openCount, setOpenCount] = useState(0); // changes on every open so the links animate in again
  const [noticeCount, setNoticeCount] = useState(0);
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    setIsOpen(false);
  }, [location]);

  const token = localStorage.getItem('token');
  const role = localStorage.getItem('role');
  const guestName = localStorage.getItem('guestName');
  const isMember = role === 'STUDENT' || role === 'STAFF';

  // Unread notices for students/staff: refreshed on every page change and once a minute.
  // Skipped when the session has expired, so ProtectedRoute can show its own message.
  useEffect(() => {
    if (!isMember || !hasLiveSession()) {
      setNoticeCount(0);
      return undefined;
    }
    let alive = true;
    const load = () => {
      if (!hasLiveSession()) return;
      api.get('items/notices/')
        .then((res) => { if (alive) setNoticeCount(res.data.length); })
        .catch(() => {});
    };
    load();
    const timer = setInterval(load, NOTICE_REFRESH_MS);
    return () => {
      alive = false;
      clearInterval(timer);
    };
  }, [location.pathname, isMember]);

  // Keep the navbar hidden on auth pages or if no valid session/guest exists
  if (
    location.pathname === '/' ||
    location.pathname.startsWith('/set-password') ||
    (!token && !guestName)
  ) {
    return null;
  }

  const openMenu = () => {
    setOpenCount((count) => count + 1);
    setIsOpen(true);
  };

  const handleLogout = () => {
    localStorage.clear();
    navigate('/');
  };

  const isActive = (...paths) =>
    paths.some((p) => location.pathname === p || location.pathname.startsWith(`${p}/`));

  // Running index for the staggered slide-in
  let i = 0;
  const next = () => i++;

  return (
    <>
      <button
        onClick={openMenu}
        className="fixed top-6 left-6 z-40 p-3 bg-[#AF0000] text-white rounded-full shadow-lg hover:shadow-xl hover:bg-[#8A0000] hover:scale-105 transition-all"
        aria-label={noticeCount > 0 ? `Open menu (${noticeCount} new notices)` : 'Open menu'}
      >
        <MdMenu size={28} />
        {noticeCount > 0 && (
          <span
            key={noticeCount}
            className="badge-pop absolute -top-1 -right-1 min-w-[1.25rem] h-5 px-1 bg-yellow-300 text-black text-[10px] font-black rounded-full border-2 border-white flex items-center justify-center"
            aria-hidden="true"
          >
            {noticeCount > 9 ? '9+' : noticeCount}
          </span>
        )}
      </button>

      {isOpen && (
        <div
          className="fixed inset-0 bg-black/50 z-40 backdrop-blur-sm transition-opacity"
          onClick={() => setIsOpen(false)}
        ></div>
      )}

      <div
        className={`fixed top-0 left-0 h-full w-full sm:w-72 bg-[#AF0000]/95 backdrop-blur-md text-white z-50 transform transition-transform duration-300 ease-out shadow-2xl overflow-y-auto ${
          isOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex items-center p-6 mb-2">
          <button
            onClick={() => setIsOpen(false)}
            className="text-white hover:text-gray-300 hover:-translate-x-1 transition-all p-1 rounded-full border-2 border-transparent hover:border-white/20"
            aria-label="Close menu"
          >
            <MdArrowBack size={28} />
          </button>
        </div>

        <nav key={openCount} className="flex flex-col space-y-1 px-4 pb-8">
          <NavItem to="/lost" icon={MdSearch} label="LOST" active={isActive('/lost')} index={next()} animate={isOpen} />
          <NavItem to="/found" icon={MdOutlineFactCheck} label="FOUND" active={isActive('/found')} index={next()} animate={isOpen} />

          {/* Protected Links (Students, Staff, Admins) */}
          {token && (
            <NavItem to="/support" icon={MdChatBubbleOutline} label="SUPPORT" active={isActive('/support')} index={next()} animate={isOpen} />
          )}

          {/* Strictly Admin-Only Links */}
          {token && role === 'ADMIN' && (
            <div className="mt-4 border-t border-white/20 pt-4 space-y-1">
              <NavItem to="/reports" icon={MdOutlineFactCheck} label="REPORTS" admin active={isActive('/reports')} index={next()} animate={isOpen} />
              <NavItem to="/archived" icon={MdArchive} label="ARCHIVED" admin active={isActive('/archived')} index={next()} animate={isOpen} />
              <NavItem to="/logs" icon={MdHistory} label="LOGS" admin active={isActive('/logs')} index={next()} animate={isOpen} />
            </div>
          )}

          {/* Bottom Controls */}
          {token ? (
            <div className="mt-8 border-t border-white/20 pt-6 space-y-1">
              <NavItem
                to="/account"
                icon={MdPersonOutline}
                label="ACCOUNT"
                active={isActive('/account', '/my-reports', '/history')}
                badge={noticeCount}
                index={next()}
                animate={isOpen}
              />
              <NavItem onClick={handleLogout} icon={MdLogout} label="LOGOUT" index={next()} animate={isOpen} />
            </div>
          ) : (
            <div className="mt-8 border-t border-white/20 pt-6">
              <NavItem onClick={handleLogout} icon={MdLogin} label="EXIT GUEST" index={next()} animate={isOpen} />
            </div>
          )}
        </nav>
      </div>
    </>
  );
}
