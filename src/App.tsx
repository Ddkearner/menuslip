import { lazy, Suspense, useCallback, useEffect, useState } from 'react';
import { RefreshCw, WifiOff } from 'lucide-react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { fetchCustomerBusiness } from './lib/catererStore';
import {
  clearCachedBusiness,
  readCachedBusiness,
  writeCachedBusiness,
} from './lib/slipCache';
import type { CatererBusiness } from './types/menuslip';

const LandingPage = lazy(() =>
  import('./components/LandingPage').then((m) => ({ default: m.LandingPage }))
);
const CustomerSlipView = lazy(() =>
  import('./components/CustomerSlipView').then((m) => ({
    default: m.CustomerSlipView,
  }))
);
const BusinessManagePortal = lazy(() =>
  import('./components/portal/BusinessManagePortal').then((m) => ({
    default: m.BusinessManagePortal,
  }))
);
const SuperadminApp = lazy(() =>
  import('./components/superadmin/SuperadminApp').then((m) => ({
    default: m.SuperadminApp,
  }))
);

const SECRET_SUPERADMIN_PATH = '/12452084';

function parseRoute(pathname: string, search: string): {
  isSuperadmin: boolean;
  isManagePortal: boolean;
  businessSlug: string | null;
} {
  const normalizedPath = pathname.replace(/\/+$/, '') || '/';
  if (normalizedPath === SECRET_SUPERADMIN_PATH) {
    return { isSuperadmin: true, isManagePortal: false, businessSlug: null };
  }

  const params = new URLSearchParams(search);
  const querySlug = params.get('c')?.trim() || null;
  if (querySlug) {
    return {
      isSuperadmin: false,
      isManagePortal: params.get('manage') === '1',
      businessSlug: querySlug,
    };
  }

  if (normalizedPath !== '/') {
    const segments = normalizedPath.slice(1).split('/').filter(Boolean);
    const seg = segments[0];
    if (seg) {
      const isManagePortal = segments[1] === 'manage';
      return { isSuperadmin: false, isManagePortal, businessSlug: seg };
    }
  }

  return { isSuperadmin: false, isManagePortal: false, businessSlug: null };
}

function SlipSkeleton() {
  return (
    <div
      aria-busy="true"
      aria-label="Loading catering slip"
      className="min-h-screen bg-[#F6F4EF]"
    >
      <div className="mx-auto min-h-screen w-full max-w-[480px] bg-[#F6F4EF] sm:border-x sm:border-[#E6E1D8]">
        {/* Header skeleton */}
        <div className="flex items-center justify-between gap-3 border-b border-[#E6E1D8] bg-white px-4 py-4">
          <div className="space-y-2 flex-1">
            <div className="h-5 w-44 rounded bg-[#ECE8DF] animate-pulse" />
            <div className="h-3 w-20 rounded bg-[#F2EFE8] animate-pulse" />
          </div>
          <div className="flex gap-2">
            <div className="h-[34px] w-16 rounded-[6px] bg-[#F2EFE8] animate-pulse" />
            <div className="h-[34px] w-12 rounded-[6px] bg-[#F2EFE8] animate-pulse" />
          </div>
        </div>

        {/* Guests & Diet card skeleton */}
        <div className="mx-3.5 mt-3.5 rounded-[8px] border border-[#E6E1D8] bg-white px-4 py-4 space-y-4">
          <div className="flex items-center justify-between">
            <div className="h-4 w-16 rounded bg-[#ECE8DF] animate-pulse" />
            <div className="h-9 w-36 rounded-[6px] bg-[#F2EFE8] animate-pulse" />
          </div>
          <div className="flex items-center justify-between border-t border-[#EFECE6] pt-3.5">
            <div className="h-4 w-12 rounded bg-[#ECE8DF] animate-pulse" />
            <div className="h-8 w-40 rounded-[6px] bg-[#F2EFE8] animate-pulse" />
          </div>
        </div>

        {/* Package cards skeleton */}
        <div className="mx-3.5 mt-5">
          <div className="mb-2 h-3.5 w-16 rounded bg-[#E6E1D8] animate-pulse" />
          <div className="grid grid-cols-2 gap-2.5">
            <div className="h-24 rounded-[8px] border border-[#E6E1D8] bg-white p-3.5 space-y-2.5">
              <div className="h-4 w-20 rounded bg-[#ECE8DF] animate-pulse" />
              <div className="h-4 w-24 rounded bg-[#F2EFE8] animate-pulse" />
              <div className="h-3 w-14 rounded bg-[#F2EFE8] animate-pulse" />
            </div>
            <div className="h-24 rounded-[8px] border border-[#E6E1D8] bg-white p-3.5 space-y-2.5">
              <div className="h-4 w-20 rounded bg-[#ECE8DF] animate-pulse" />
              <div className="h-4 w-24 rounded bg-[#F2EFE8] animate-pulse" />
              <div className="h-3 w-14 rounded bg-[#F2EFE8] animate-pulse" />
            </div>
          </div>
        </div>

        {/* Menu accordion skeleton */}
        <div className="mx-3.5 mt-5">
          <div className="mb-2 h-3.5 w-24 rounded bg-[#E6E1D8] animate-pulse" />
          <div className="rounded-[8px] border border-[#E6E1D8] bg-white divide-y divide-[#EFECE6]">
            {[1, 2, 3, 4].map((row) => (
              <div
                key={row}
                className="flex h-[54px] items-center justify-between px-4"
              >
                <div className="h-4 w-28 rounded bg-[#ECE8DF] animate-pulse" />
                <div className="h-3.5 w-10 rounded bg-[#F2EFE8] animate-pulse" />
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

function MinimalRouteFallback() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-[#F5F5F7] px-4 text-[#6E6E73]">
      <div className="h-5 w-5 rounded-full border-2 border-[#D2D2D7] border-t-[#0071E3] animate-spin" />
    </div>
  );
}

type CustomerLoadState =
  | { status: 'idle' }
  | { status: 'loading' }
  | { status: 'ready'; business: CatererBusiness; staleOffline: boolean }
  | { status: 'not-found' }
  | { status: 'error'; kind: 'offline' | 'quota'; message: string };

export default function App() {
  const [route, setRoute] = useState(() =>
    parseRoute(window.location.pathname, window.location.search)
  );
  const [retryNonce, setRetryNonce] = useState(0);
  const [customerState, setCustomerState] = useState<CustomerLoadState>(() => {
    const initial = parseRoute(window.location.pathname, window.location.search);
    if (!initial.isSuperadmin && !initial.isManagePortal && initial.businessSlug) {
      const cached = readCachedBusiness(initial.businessSlug);
      if (cached) {
        return { status: 'ready', business: cached, staleOffline: false };
      }
      return { status: 'loading' };
    }
    return { status: 'idle' };
  });

  useEffect(() => {
    const handlePopState = () => {
      setRoute(parseRoute(window.location.pathname, window.location.search));
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const triggerRetry = useCallback(() => {
    setRetryNonce((n) => n + 1);
  }, []);

  // Auto-retry if the device comes back online while on an offline error screen
  useEffect(() => {
    if (customerState.status !== 'error' || customerState.kind !== 'offline') {
      return;
    }
    const handleOnline = () => triggerRetry();
    window.addEventListener('online', handleOnline);
    return () => window.removeEventListener('online', handleOnline);
  }, [customerState, triggerRetry]);

  useEffect(() => {
    if (route.isSuperadmin) {
      document.title = 'Menuslip Superadmin';
      document.documentElement.style.backgroundColor = '#f5f5f7';
      setCustomerState({ status: 'idle' });
      return;
    }

    if (route.isManagePortal && route.businessSlug) {
      document.title = 'Business Portal — Menuslip';
      document.documentElement.style.backgroundColor = '#f5f5f7';
      setCustomerState({ status: 'idle' });
      return;
    }

    if (!route.businessSlug) {
      document.title = 'Menuslip — Mobile Order Slips for Caterers';
      document.documentElement.style.backgroundColor = '#F5F5F7';
      setCustomerState({ status: 'idle' });
      return;
    }

    const slug = route.businessSlug;
    let active = true;

    // Stale-While-Revalidate: show cached slip instantly (0ms) while refreshing in background
    const cached = readCachedBusiness(slug);
    if (cached) {
      setCustomerState({ status: 'ready', business: cached, staleOffline: false });
      document.title = `${cached.brandName} — Catering Menu`;
    } else {
      setCustomerState({ status: 'loading' });
    }

    fetchCustomerBusiness(slug).then((res) => {
      if (!active) return;

      if (res.status === 'ok') {
        writeCachedBusiness(slug, res.business);
        setCustomerState({
          status: 'ready',
          business: res.business,
          staleOffline: false,
        });
        document.title = `${res.business.brandName} — Catering Menu`;
        return;
      }

      if (res.status === 'not-found') {
        clearCachedBusiness(slug);
        setCustomerState({ status: 'not-found' });
        document.title = 'Slip Not Found — Menuslip';
        return;
      }

      // Offline or quota error: if we already have a cached copy, keep it usable!
      if (cached) {
        setCustomerState({
          status: 'ready',
          business: cached,
          staleOffline: true,
        });
        return;
      }

      setCustomerState({
        status: 'error',
        kind: res.status,
        message: res.message,
      });
      document.title =
        res.status === 'quota'
          ? 'Temporarily Busy — Menuslip'
          : 'Connection Error — Menuslip';
    });

    return () => {
      active = false;
    };
  }, [route.isSuperadmin, route.isManagePortal, route.businessSlug, retryNonce]);

  const handleNavigateToCustomerSlip = (slug: string) => {
    const targetPath = `/${slug}`;
    const win = window.open(targetPath, '_blank', 'noopener,noreferrer');
    if (!win) {
      window.history.pushState(null, '', targetPath);
      setRoute(parseRoute(targetPath, ''));
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
  };

  const handleNavigateHome = () => {
    window.history.pushState(null, '', '/');
    setRoute(parseRoute('/', ''));
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  const isLanding = !route.isSuperadmin && !route.isManagePortal && !route.businessSlug;

  return (
    <ErrorBoundary>
      {route.isSuperadmin ? (
        <Suspense fallback={<MinimalRouteFallback />}>
          <SuperadminApp
            onNavigateToCustomerSlip={handleNavigateToCustomerSlip}
          />
        </Suspense>
      ) : route.isManagePortal && route.businessSlug ? (
        <Suspense fallback={<MinimalRouteFallback />}>
          <BusinessManagePortal
            slug={route.businessSlug}
            onOpenCustomerSlip={handleNavigateToCustomerSlip}
          />
        </Suspense>
      ) : isLanding ? (
        <Suspense fallback={<MinimalRouteFallback />}>
          <LandingPage />
        </Suspense>
      ) : customerState.status === 'loading' || customerState.status === 'idle' ? (
        <SlipSkeleton />
      ) : customerState.status === 'error' ? (
        <div className="superadmin-theme flex min-h-screen items-center justify-center bg-[#F5F5F7] px-4 text-[#1D1D1F]">
          <div className="w-full max-w-[400px] rounded-[18px] border border-[#E5E5EA] bg-white p-6 text-center">
            <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-[#F5F5F7] text-[#1D1D1F]">
              <WifiOff className="h-5 w-5" aria-hidden="true" />
            </div>
            <h1 className="sa-display mt-3.5 text-[20px] font-semibold">
              {customerState.kind === 'quota'
                ? 'Menu temporarily busy'
                : 'Could not load menu'}
            </h1>
            <p className="mt-2 text-[14px] text-[#6E6E73]">
              {customerState.message}
            </p>
            <button
              type="button"
              onClick={triggerRetry}
              className="sa-press mt-5 inline-flex h-[42px] items-center justify-center gap-2 rounded-full bg-[#0071E3] px-5 text-[14px] font-medium text-white hover:bg-[#0077ED] cursor-pointer"
            >
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              <span>Retry</span>
            </button>
          </div>
        </div>
      ) : customerState.status === 'not-found' || !customerState.business ? (
        <div className="superadmin-theme flex min-h-screen items-center justify-center bg-[#F5F5F7] px-4 text-[#1D1D1F]">
          <div className="w-full max-w-[400px] rounded-[18px] border border-[#E5E5EA] bg-white p-6 text-center">
            <h1 className="sa-display text-[20px] font-semibold">
              Catering slip not found
            </h1>
            <p className="mt-2 text-[14px] text-[#6E6E73]">
              Check the direct link shared by your caterer.
            </p>
            <button
              type="button"
              onClick={handleNavigateHome}
              className="sa-press mt-5 inline-flex h-[40px] items-center justify-center rounded-full bg-[#0071E3] px-5 text-[14px] font-medium text-white hover:bg-[#0077ED] cursor-pointer"
            >
              Go to Menuslip
            </button>
          </div>
        </div>
      ) : (
        <Suspense fallback={<SlipSkeleton />}>
          <CustomerSlipView
            business={customerState.business}
            showingCachedOffline={customerState.staleOffline}
          />
        </Suspense>
      )}
    </ErrorBoundary>
  );
}
