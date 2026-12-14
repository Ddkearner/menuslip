import { useEffect, useState } from 'react';
import { CustomerSlipView } from './components/CustomerSlipView';
import { ErrorBoundary } from './components/ErrorBoundary';
import { LandingPage } from './components/LandingPage';
import { BusinessManagePortal } from './components/portal/BusinessManagePortal';
import { SuperadminApp } from './components/superadmin/SuperadminApp';
import {
  fetchCustomerBusiness,
  getDefaultBusiness,
} from './lib/catererStore';
import type { CatererBusiness } from './types/menuslip';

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

export default function App() {
  const [route, setRoute] = useState(() =>
    parseRoute(window.location.pathname, window.location.search)
  );
  const [customerBusiness, setCustomerBusiness] = useState<CatererBusiness>(() =>
    getDefaultBusiness()
  );
  const [loadingCustomer, setLoadingCustomer] = useState(
    !route.isSuperadmin && !route.isManagePortal && Boolean(route.businessSlug)
  );
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    const handlePopState = () => {
      setRoute(parseRoute(window.location.pathname, window.location.search));
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  useEffect(() => {
    if (route.isSuperadmin) {
      document.title = 'Menuslip Superadmin';
      document.documentElement.style.backgroundColor = '#f5f5f7';
      return;
    }

    if (route.isManagePortal && route.businessSlug) {
      document.title = 'Business Portal — Menuslip';
      document.documentElement.style.backgroundColor = '#f5f5f7';
      setLoadingCustomer(false);
      setNotFound(false);
      return;
    }

    if (!route.businessSlug) {
      document.title = 'Menuslip — Mobile Order Slips for Caterers';
      document.documentElement.style.backgroundColor = '#F5F5F7';
      setLoadingCustomer(false);
      setNotFound(false);
      return;
    }

    let active = true;
    setLoadingCustomer(true);
    setNotFound(false);

    fetchCustomerBusiness(route.businessSlug)
      .then((res) => {
        if (!active) return;
        setCustomerBusiness(res.business);
        setNotFound(res.notFound);
        document.title = res.notFound
          ? 'Slip Not Found — Menuslip'
          : `${res.business.brandName} — Menuslip`;
      })
      .catch(() => {
        if (!active) return;
        setNotFound(true);
        document.title = 'Slip Not Found — Menuslip';
      })
      .finally(() => {
        if (active) setLoadingCustomer(false);
      });

    return () => {
      active = false;
    };
  }, [route.isSuperadmin, route.isManagePortal, route.businessSlug]);

  const handleNavigateToCustomerSlip = (slug: string) => {
    const targetPath = `/${slug}`;
    window.history.pushState(null, '', targetPath);
    setRoute(parseRoute(targetPath, ''));
    window.scrollTo({ top: 0, behavior: 'auto' });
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
        <SuperadminApp
          onNavigateToCustomerSlip={handleNavigateToCustomerSlip}
        />
      ) : route.isManagePortal && route.businessSlug ? (
        <BusinessManagePortal
          slug={route.businessSlug}
          onOpenCustomerSlip={handleNavigateToCustomerSlip}
        />
      ) : isLanding ? (
        <LandingPage />
      ) : loadingCustomer ? (
        <div className="flex min-h-screen items-center justify-center bg-[#F5F5F7] px-4 text-[#6E6E73]">
          <p className="text-[14px]">Loading catering slip...</p>
        </div>
      ) : notFound ? (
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
        <CustomerSlipView business={customerBusiness} />
      )}
    </ErrorBoundary>
  );
}
