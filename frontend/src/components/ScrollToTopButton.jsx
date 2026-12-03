import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { MdKeyboardArrowUp } from 'react-icons/md';

const SHOW_AFTER_PX = 400;

// Round "back to top" button, bottom-left, shown once the user scrolls down a long page
export default function ScrollToTopButton() {
  const { pathname } = useLocation();
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const handleScroll = () => setVisible(window.scrollY > SHOW_AFTER_PX);
    handleScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, [pathname]);

  if (pathname === '/' || pathname.startsWith('/set-password')) return null;

  const scrollUp = () => {
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    window.scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' });
  };

  return (
    <button
      type="button"
      onClick={scrollUp}
      className={`fixed bottom-8 left-6 sm:left-8 z-30 p-3 rounded-full bg-white text-[#AF0000] border border-gray-200 shadow-lg transition-all duration-300 hover:bg-red-50 hover:shadow-xl ${
        visible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4 pointer-events-none'
      }`}
      aria-label="Back to top"
      title="Back to top"
      tabIndex={visible ? 0 : -1}
      aria-hidden={!visible}
    >
      <MdKeyboardArrowUp size={26} />
    </button>
  );
}
