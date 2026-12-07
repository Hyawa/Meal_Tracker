import { lazy, Suspense } from 'react';
import { HashRouter, Navigate, Route, Routes } from 'react-router-dom';
import { useApp } from '@/app/AppProvider';
import { AppLayout } from '@/app/AppLayout';
import { BrandMark } from '@/components/brand-mark';
import { Button } from '@/components/ui/button';
import { RegisterPage } from '@/features/register/RegisterPage';

const DashboardPage = lazy(() =>
  import('@/features/dashboard/DashboardPage').then((module) => ({
    default: module.DashboardPage,
  })),
);
const SettingsPage = lazy(() =>
  import('@/features/settings/SettingsPage').then((module) => ({
    default: module.SettingsPage,
  })),
);

function PageFallback() {
  return (
    <div className="grid min-h-[60dvh] place-items-center">
      <span
        className="size-5 animate-spin rounded-full border-2 border-border border-t-primary"
        aria-label="Carregando"
      />
    </div>
  );
}

function Splash() {
  return (
    <div className="grid min-h-dvh place-items-center px-6">
      <div className="flex flex-col items-center gap-4 text-center">
        <BrandMark className="size-14 rounded-3xl" />
        <div>
          <p className="text-lg font-semibold tracking-tight">Registrador de Refeições</p>
          <p className="mt-1 text-[13px] text-muted-foreground">Preparando sua rotina…</p>
        </div>
        <span
          className="mt-1 size-5 animate-spin rounded-full border-2 border-border border-t-primary"
          aria-label="Carregando"
        />
      </div>
    </div>
  );
}

function LoadError({ message }: { message: string }) {
  return (
    <div className="grid min-h-dvh place-items-center px-6">
      <div className="flex max-w-sm flex-col items-center gap-4 text-center">
        <BrandMark className="size-14 rounded-3xl" />
        <div>
          <p className="text-lg font-semibold tracking-tight">Não foi possível abrir o app</p>
          <p className="mt-1 text-[13px] leading-relaxed text-muted-foreground">{message}</p>
        </div>
        <Button onClick={() => window.location.reload()}>Tentar novamente</Button>
      </div>
    </div>
  );
}

export function App() {
  const { ready, error } = useApp();

  if (!ready) return <Splash />;
  if (error) return <LoadError message={error} />;

  return (
    <HashRouter>
      <Suspense fallback={<PageFallback />}>
        <Routes>
          <Route element={<AppLayout />}>
            <Route index element={<RegisterPage />} />
            <Route path="historico" element={<DashboardPage />} />
            <Route path="ajustes" element={<SettingsPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>
        </Routes>
      </Suspense>
    </HashRouter>
  );
}
