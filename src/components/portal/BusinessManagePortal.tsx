import { useEffect, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import {
  Check,
  Copy,
  ExternalLink,
  Image,
  Link2,
  Lock,
  LogOut,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import {
  checkCanManageBusiness,
  fetchBusinessForManager,
  formatFriendlyError,
  saveBusinessForManager,
} from '../../lib/catererStore';
import { auth, googleProvider } from '../../lib/firebaseAuth';
import type { CatererBusiness } from '../../types/menuslip';
import { BusinessEditor, type EditorStep } from '../superadmin/BusinessEditor';
import { MenuslipLogo } from '../MenuslipLogo';
import { StaffPrefillBuilder } from './StaffPrefillBuilder';

interface BusinessManagePortalProps {
  slug: string;
  onOpenCustomerSlip: (slug: string) => void;
}

type PortalTab = 'prefill' | 'editor' | 'photos';

export function BusinessManagePortal({
  slug,
  onOpenCustomerSlip,
}: BusinessManagePortalProps) {
  const [user, setUser] = useState<User | null>(auth.currentUser);
  const [authReady, setAuthReady] = useState(false);
  const [checkingAccess, setCheckingAccess] = useState(true);
  const [authorized, setAuthorized] = useState(false);
  const [signingIn, setSigningIn] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [business, setBusiness] = useState<CatererBusiness | null>(null);
  const [loadingBusiness, setLoadingBusiness] = useState(false);
  const [activeTab, setActiveTab] = useState<PortalTab>('prefill');
  const [editorStepRequest, setEditorStepRequest] = useState<{
    step: EditorStep;
    nonce: number;
  }>({ step: 1, nonce: 0 });
  const [editorDirty, setEditorDirty] = useState(false);
  const [pendingTab, setPendingTab] = useState<PortalTab | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveFeedback, setSaveFeedback] = useState<string | null>(null);
  const [copiedMainLink, setCopiedMainLink] = useState(false);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
      setAuthReady(true);
    });
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    if (!authReady) return;
    let active = true;

    if (!user) {
      setAuthorized(false);
      setBusiness(null);
      setCheckingAccess(false);
      return;
    }

    setCheckingAccess(true);
    setError(null);
    checkCanManageBusiness(slug, user)
      .then(({ allowed }) => {
        if (!active) return;
        setAuthorized(allowed);
        if (!allowed) {
          setBusiness(null);
          setError(
            'This Google account does not have access to manage this business. Ask your Menuslip admin to add your email.'
          );
        }
      })
      .catch(() => {
        if (!active) return;
        setAuthorized(false);
      })
      .finally(() => {
        if (active) setCheckingAccess(false);
      });

    return () => {
      active = false;
    };
  }, [authReady, user, slug]);

  useEffect(() => {
    if (!authorized || !user) return;
    let active = true;
    setLoadingBusiness(true);
    setError(null);

    fetchBusinessForManager(slug, user)
      .then((biz) => {
        if (!active) return;
        setBusiness(biz);
        if (!biz) {
          setError('Business not found.');
        }
      })
      .catch((err) => {
        if (!active) return;
        setError(formatFriendlyError(err, 'Could not load business details.'));
      })
      .finally(() => {
        if (active) setLoadingBusiness(false);
      });

    return () => {
      active = false;
    };
  }, [authorized, user, slug]);

  const handleGoogleSignIn = async () => {
    setError(null);
    setSigningIn(true);
    try {
      const result = await signInWithPopup(auth, googleProvider);
      const { allowed } = await checkCanManageBusiness(slug, result.user);
      if (!allowed) {
        setError(
          'This Google account does not have access to manage this business. Ask your Menuslip admin to add your email.'
        );
      }
    } catch (err) {
      setError(formatFriendlyError(err, 'Google sign-in failed.'));
    } finally {
      setSigningIn(false);
    }
  };

  const handleSignOut = async () => {
    setError(null);
    setBusiness(null);
    await signOut(auth);
  };

  const handleCopyMainLink = async () => {
    const url = `${window.location.origin}/${slug}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedMainLink(true);
      window.setTimeout(() => setCopiedMainLink(false), 1800);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = url;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
      setCopiedMainLink(true);
      window.setTimeout(() => setCopiedMainLink(false), 1800);
    }
  };

  const handleSave = async (updated: CatererBusiness): Promise<boolean> => {
    if (!user || !authorized) return false;
    setSaving(true);
    setError(null);
    try {
      const saved = await saveBusinessForManager(updated, user);
      setBusiness(saved);
      setSaveFeedback('Saved');
      window.setTimeout(() => setSaveFeedback(null), 2200);
      return true;
    } catch (err) {
      setError(formatFriendlyError(err, 'Save failed. Please try again.'));
      return false;
    } finally {
      setSaving(false);
    }
  };

  const isEditorVisible = activeTab === 'editor' || activeTab === 'photos';

  const switchTab = (next: PortalTab) => {
    if (next === 'prefill' && isEditorVisible && editorDirty) {
      setPendingTab('prefill');
      return;
    }
    setPendingTab(null);
    setActiveTab(next);
    if (next === 'photos') {
      setEditorStepRequest((prev) => ({ step: 6, nonce: prev.nonce + 1 }));
    } else if (next === 'editor' && activeTab === 'photos') {
      setEditorStepRequest((prev) => ({ step: 1, nonce: prev.nonce + 1 }));
    }
  };

  if (!authReady || checkingAccess || !authorized) {
    return (
      <div className="superadmin-theme min-h-screen bg-[#f5f5f7] text-[#1d1d1f] flex flex-col">
        <header className="h-[44px] bg-black text-white">
          <div className="mx-auto flex h-full max-w-[1160px] items-center justify-between px-4 text-[13px]">
            <MenuslipLogo size="sm" tone="dark" />
            <span className="text-[12px] text-[#a1a1a6] truncate">
              /{slug}/manage
            </span>
          </div>
        </header>

        <main className="flex flex-1 items-center justify-center px-4 py-8">
          <div className="w-full max-w-[390px] rounded-[18px] border border-[#e0e0e0] bg-white px-6 py-8 text-center">
            <div className="mx-auto flex h-[44px] w-[44px] items-center justify-center rounded-full bg-[#f5f5f7] text-[#1d1d1f]">
              <Lock className="h-4 w-4" aria-hidden="true" />
            </div>

            <h1 className="sa-display mt-3.5 text-[23px] leading-[1.15] font-semibold tracking-[-0.015em] text-[#1d1d1f]">
              Business Portal
            </h1>

            <p className="mt-2 text-[14px] text-[#6e6e73]">
              Sign in with your authorized Google account to manage{' '}
              <span className="font-medium text-[#1d1d1f]">/{slug}</span>.
            </p>

            {!authReady || checkingAccess ? (
              <p className="mt-6 text-[14px] text-[#7a7a7a]">
                Checking access...
              </p>
            ) : (
              <div className="mt-6 space-y-3">
                <button
                  type="button"
                  disabled={signingIn}
                  onClick={() => void handleGoogleSignIn()}
                  className="sa-press inline-flex h-[44px] w-full items-center justify-center gap-2 rounded-full bg-[#0071e3] px-5 text-[15px] font-medium text-white hover:bg-[#0077ed] cursor-pointer disabled:opacity-60"
                >
                  {signingIn ? 'Signing in...' : 'Continue with Google'}
                </button>

                {user?.email && (
                  <button
                    type="button"
                    onClick={() => void handleSignOut()}
                    className="inline-flex h-[38px] items-center justify-center gap-1.5 text-[13px] text-[#6e6e73] hover:text-[#1d1d1f] cursor-pointer"
                  >
                    <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Sign out ({user.email})</span>
                  </button>
                )}
              </div>
            )}

            {error && (
              <p
                role="alert"
                className="mt-4 rounded-[10px] border border-[#ffd2d2] bg-[#fff5f5] px-3 py-2 text-[13px] text-[#b42318]"
              >
                {error}
              </p>
            )}
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="superadmin-theme min-h-screen bg-[#f5f5f7] text-[#1d1d1f]">
      {/* Top Bar */}
      <header className="h-[44px] bg-black text-white">
        <div className="mx-auto flex h-full max-w-[1160px] items-center justify-between gap-2 px-4 text-[13px]">
          <div className="flex min-w-0 items-center gap-2">
            <MenuslipLogo size="sm" tone="dark" />
            {business && (
              <>
                <span className="text-white/30" aria-hidden="true">
                  ·
                </span>
                <span className="truncate text-[#d2d2d7]">
                  {business.brandName}
                </span>
              </>
            )}
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={() => void handleCopyMainLink()}
              className="inline-flex h-[28px] items-center gap-1 rounded-[6px] bg-white/10 px-2.5 text-[12px] text-white hover:bg-white/20 whitespace-nowrap cursor-pointer"
            >
              {copiedMainLink ? (
                <>
                  <Check className="h-3 w-3 text-[#6ee7b7]" aria-hidden="true" />
                  <span>Copied</span>
                </>
              ) : (
                <>
                  <Copy className="h-3 w-3" aria-hidden="true" />
                  <span className="hidden min-[400px]:inline">Copy Link</span>
                </>
              )}
            </button>
            <button
              type="button"
              onClick={() => onOpenCustomerSlip(slug)}
              aria-label="View customer slip"
              className="inline-flex items-center gap-1 text-[12px] text-[#2997ff] hover:underline whitespace-nowrap cursor-pointer"
            >
              <span className="hidden sm:inline">View Slip</span>
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => void handleSignOut()}
              aria-label="Sign out"
              title={user?.email ?? 'Sign out'}
              className="inline-flex h-[28px] items-center gap-1 rounded-[6px] bg-white/10 px-2 text-[12px] text-white hover:bg-white/20 cursor-pointer"
            >
              <LogOut className="h-3 w-3" aria-hidden="true" />
              <span className="hidden sm:inline">Sign out</span>
            </button>
          </div>
        </div>
      </header>

      {/* Portal Mode Switcher: 3 direct tasks (Pre-fill, Menu & Prices, Photos) */}
      <div className="border-b border-black/[0.08] bg-white">
        <div className="mx-auto flex h-[48px] max-w-[1160px] items-center gap-1.5 overflow-x-auto no-scrollbar px-4">
          <button
            type="button"
            onClick={() => switchTab('prefill')}
            className={`inline-flex h-[34px] shrink-0 items-center gap-1.5 rounded-full px-3.5 text-[13px] whitespace-nowrap cursor-pointer transition-colors ${
              activeTab === 'prefill'
                ? 'bg-[#1d1d1f] font-medium text-white'
                : 'text-[#6e6e73] hover:bg-[#f5f5f7] hover:text-[#1d1d1f]'
            }`}
          >
            <Link2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Pre-fill Link</span>
          </button>

          <button
            type="button"
            onClick={() => switchTab('editor')}
            className={`inline-flex h-[34px] shrink-0 items-center gap-1.5 rounded-full px-3.5 text-[13px] whitespace-nowrap cursor-pointer transition-colors ${
              activeTab === 'editor'
                ? 'bg-[#1d1d1f] font-medium text-white'
                : 'text-[#6e6e73] hover:bg-[#f5f5f7] hover:text-[#1d1d1f]'
            }`}
          >
            <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Menu &amp; Prices{editorDirty && activeTab !== 'photos' ? '*' : ''}</span>
          </button>

          <button
            type="button"
            onClick={() => switchTab('photos')}
            className={`inline-flex h-[34px] shrink-0 items-center gap-1.5 rounded-full px-3.5 text-[13px] whitespace-nowrap cursor-pointer transition-colors ${
              activeTab === 'photos'
                ? 'bg-[#1d1d1f] font-medium text-white'
                : 'text-[#6e6e73] hover:bg-[#f5f5f7] hover:text-[#1d1d1f]'
            }`}
          >
            <Image className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Photos{editorDirty && activeTab === 'photos' ? '*' : ''}</span>
          </button>
        </div>

        {pendingTab && (
          <div
            role="alert"
            className="border-t border-[#f5d0a9] bg-[#fff8eb] px-4 py-2.5"
          >
            <div className="mx-auto flex max-w-[1160px] flex-wrap items-center justify-between gap-2 text-[13px] text-[#7c4a03]">
              <span>You have unsaved menu or photo changes. Discard them?</span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setPendingTab(null)}
                  className="h-[30px] rounded-full border border-[#e0c49f] bg-white px-3 text-[12px] font-medium text-[#1d1d1f] cursor-pointer"
                >
                  Stay
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const target = pendingTab;
                    setPendingTab(null);
                    setEditorDirty(false);
                    setActiveTab(target);
                  }}
                  className="h-[30px] rounded-full bg-[#b42318] px-3 text-[12px] font-medium text-white cursor-pointer"
                >
                  Discard &amp; Switch
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {error && (
        <div
          role="alert"
          className="flex items-center justify-center gap-3 border-b border-[#ffd2d2] bg-[#fff5f5] px-4 py-2.5 text-center text-[13px] text-[#b42318]"
        >
          <span>{error}</span>
          <button
            type="button"
            onClick={() => setError(null)}
            aria-label="Dismiss error"
            className="text-[#b42318]/70 hover:text-[#b42318] cursor-pointer"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      )}

      {loadingBusiness || !business ? (
        <div className="flex min-h-[50vh] items-center justify-center px-4 text-[14px] text-[#6e6e73]">
          {loadingBusiness ? 'Loading business...' : 'Business unavailable.'}
        </div>
      ) : activeTab === 'prefill' ? (
        <StaffPrefillBuilder business={business} />
      ) : (
        <BusinessEditor
          key={business.slug}
          business={business}
          saving={saving}
          saveFeedback={saveFeedback}
          isSuperadmin={false}
          hideBackButton={true}
          compactHeader={true}
          requestedStep={editorStepRequest}
          onStepChange={(nextStep) => {
            setActiveTab(nextStep === 6 ? 'photos' : 'editor');
          }}
          onDirtyChange={setEditorDirty}
          onSave={handleSave}
          onOpenCustomerPreview={onOpenCustomerSlip}
        />
      )}
    </div>
  );
}
