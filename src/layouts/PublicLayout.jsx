import React, { useEffect } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import PublicNav from '../components/public/PublicNav';
import PublicFooter from '../components/public/PublicFooter';

export default function PublicLayout() {
  const { pathname } = useLocation();

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' in window ? 'instant' : 'auto' });
  }, [pathname]);

  return (
    <div className="public-site">
      <PublicNav />
      <main className="pub-main">
        <Outlet />
      </main>
      <PublicFooter />
    </div>
  );
}
