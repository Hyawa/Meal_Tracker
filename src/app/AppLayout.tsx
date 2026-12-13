import { useEffect } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { BottomTabs } from '@/app/BottomTabs';

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, [pathname]);
  return null;
}

export function AppLayout() {
  return (
    <div className="mx-auto min-h-dvh w-full max-w-lg pb-[calc(6rem+env(safe-area-inset-bottom))] md:max-w-2xl">
      <ScrollToTop />
      <main className="pt-safe">
        <Outlet />
      </main>
      <BottomTabs />
    </div>
  );
}
