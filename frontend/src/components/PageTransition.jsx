import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';

/**
 * Fades each page in when the route changes and starts it at the top.
 * Opacity only (no movement): a transform here would break the pages'
 * fixed buttons and fixed backgrounds while the animation runs.
 */
export default function PageTransition({ children }) {
  const { pathname } = useLocation();

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);

  return (
    <div key={pathname} className="page-enter">
      {children}
    </div>
  );
}
