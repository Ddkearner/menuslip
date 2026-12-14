import { useEffect, useState, type CSSProperties } from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  Check,
  Cloud,
  Copy,
  Download,
  ExternalLink,
  FileJson,
  Lock,
  Palette,
  Plus,
  Search,
  X,
} from 'lucide-react';
import {
  createBlankBusinessTemplate,
  deleteBusinessForAdmin,
  listAllBusinessesForAdmin,
  saveBusinessForAdmin,
  slugifyBrandName,
} from '../../lib/catererStore';
import { auth, googleProvider, SUPERADMIN_EMAIL } from '../../lib/firebase';
import {
  downloadSampleBusinessJson,
  parseBusinessJson,
} from '../../lib/jsonImport';
import {
  getContrastInkForHex,
  resolveSlipTheme,
  SLIP_THEMES,
} from '../../lib/themes';
import type { CatererBusiness, ThemePresetId } from '../../types/menuslip';
import { BusinessEditor } from './BusinessEditor';
import { PasscodeGate } from './PasscodeGate';

const SESSION_UNLOCK_KEY = 'menuslip_sa_unlocked_v1';

interface SuperadminAppProps {
  onNavigateToCustomerSlip: (slug: string) => void;
}

export function SuperadminApp({ onNavigateToCustomerSlip }: SuperadminAppProps) {
  const [unlocked, setUnlocked] = useState<boolean>(() => {
    try {
      return window.sessionStorage.getItem(SESSION_UNLOCK_KEY) === 'true';
    } catch {
      return false;
    }
  });

  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [businesses, setBusinesses] = useState<CatererBusiness[]>([]);
  const [loading, setLoading] = useState(true);
  const [editingSlug, setEditingSlug] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [importModalOpen, setImportModalOpen] = useState(false);
  const [importJsonText, setImportJsonText] = useState('');
  const [importError, setImportError] = useState<string | null>(null);
  const [themeModalSlug, setThemeModalSlug] = useState<string | null>(null);
  const [draftThemePreset, setDraftThemePreset] = useState<ThemePresetId>('forest');
  const [draftCustomAccent, setDraftCustomAccent] = useState<string>('');
  const [saving, setSaving] = useState(false);
  const [saveFeedback, setSaveFeedback] = useState<string | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const [copiedSlug, setCopiedSlug] = useState<string | null>(null);

  const [newName, setNewName] = useState('');
  const [newCity, setNewCity] = useState('Bengaluru');
  const [newPhone, setNewPhone] = useState('+91 ');
  const [newSlug, setNewSlug] = useState('');
  const [newTheme, setNewTheme] = useState<ThemePresetId>('forest');
  const [slugTouched, setSlugTouched] = useState(false);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
    });
    return unsub;
  }, []);

  useEffect(() => {
    if (!unlocked || !authReady) return;
    let active = true;
    setLoading(true);

    const isVerifiedSuperadmin = Boolean(
      user && user.emailVerified && user.email === SUPERADMIN_EMAIL
    );

    listAllBusinessesForAdmin(isVerifiedSuperadmin ? user : null)
      .then((list) => {
        if (active) setBusinesses(list);
      })
      .catch((err) => {
        console.error('Failed to load catering businesses:', err);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [unlocked, authReady, user]);

  const handleUnlock = () => {
    try {
      window.sessionStorage.setItem(SESSION_UNLOCK_KEY, 'true');
    } catch {
      // Ignore
    }
    setUnlocked(true);
  };

  const handleLock = () => {
    try {
      window.sessionStorage.removeItem(SESSION_UNLOCK_KEY);
    } catch {
      // Ignore
    }
    setUnlocked(false);
    setEditingSlug(null);
  };

  const handleGoogleSignIn = async () => {
    setAuthError(null);
    try {
      const result = await signInWithPopup(auth, googleProvider);
      if (result.user.email !== SUPERADMIN_EMAIL) {
        setAuthError(
          `Signed in as ${result.user.email}. Sync requires ${SUPERADMIN_EMAIL}.`
        );
      }
    } catch (err) {
      setAuthError(
        err instanceof Error ? err.message : 'Google sign-in failed.'
      );
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
  };

  const isCloudAdmin = Boolean(
    user && user.emailVerified && user.email === SUPERADMIN_EMAIL
  );

  const handleCreateBusiness = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    const candidateSlug = slugifyBrandName(newSlug || newName);
    const uniqueSlug = businesses.some((b) => b.slug === candidateSlug)
      ? `${candidateSlug}-${Date.now().toString(36).slice(-3)}`
      : candidateSlug;

    const fresh: CatererBusiness = {
      ...createBlankBusinessTemplate(newName, newCity, newPhone, uniqueSlug),
      themePreset: newTheme,
    };
    setSaving(true);
    try {
      const saved = await saveBusinessForAdmin(fresh, isCloudAdmin ? user : null);
      setBusinesses((prev) => [saved, ...prev.filter((b) => b.slug !== saved.slug)]);
      setCreateModalOpen(false);
      setNewName('');
      setNewSlug('');
      setNewTheme('forest');
      setSlugTouched(false);
      setEditingSlug(saved.slug);
      setSaveFeedback('Saved');
      window.setTimeout(() => setSaveFeedback(null), 2000);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Save failed.');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveBusiness = async (updated: CatererBusiness) => {
    setSaving(true);
    setAuthError(null);
    try {
      const saved = await saveBusinessForAdmin(updated, isCloudAdmin ? user : null);
      setBusinesses((prev) =>
        prev.map((b) => (b.slug === saved.slug ? saved : b))
      );
      setSaveFeedback('Saved');
      window.setTimeout(() => setSaveFeedback(null), 2000);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Save failed.');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteBusiness = async (slug: string) => {
    setSaving(true);
    try {
      await deleteBusinessForAdmin(slug, isCloudAdmin ? user : null);
      setBusinesses((prev) => prev.filter((b) => b.slug !== slug));
      setEditingSlug(null);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Delete failed.');
    } finally {
      setSaving(false);
    }
  };

  const copySlipLink = async (slug: string) => {
    const url = `${window.location.origin}/${slug}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedSlug(slug);
      window.setTimeout(() => setCopiedSlug(null), 1800);
    } catch {
      // Ignore
    }
  };

  const openThemeModal = (biz: CatererBusiness) => {
    setThemeModalSlug(biz.slug);
    setDraftThemePreset(biz.themePreset ?? 'forest');
    setDraftCustomAccent(biz.customAccent ?? '');
  };

  const handleApplyTheme = async () => {
    if (!themeModalSlug) return;
    const target = businesses.find((b) => b.slug === themeModalSlug);
    if (!target) return;
    const updated: CatererBusiness = {
      ...target,
      themePreset: draftThemePreset,
      customAccent: draftCustomAccent,
    };
    await handleSaveBusiness(updated);
    setThemeModalSlug(null);
  };

  const handleImportJson = async (e: React.FormEvent) => {
    e.preventDefault();
    setImportError(null);
    const result = parseBusinessJson(importJsonText, businesses);
    if (!result.ok) {
      setImportError(result.error);
      return;
    }

    setSaving(true);
    try {
      const saved = await saveBusinessForAdmin(
        result.business,
        isCloudAdmin ? user : null
      );
      setBusinesses((prev) => [
        saved,
        ...prev.filter((b) => b.slug !== saved.slug),
      ]);
      setImportModalOpen(false);
      setImportJsonText('');
      setEditingSlug(saved.slug);
      setSaveFeedback('Imported');
      window.setTimeout(() => setSaveFeedback(null), 2200);
    } catch (err) {
      setImportError(err instanceof Error ? err.message : 'Import failed.');
    } finally {
      setSaving(false);
    }
  };

  if (!unlocked) {
    return <PasscodeGate onUnlock={handleUnlock} />;
  }

  const editingBusiness = editingSlug
    ? businesses.find((b) => b.slug === editingSlug) ?? null
    : null;

  const themeModalBusiness = themeModalSlug
    ? businesses.find((b) => b.slug === themeModalSlug) ?? null
    : null;

  const filteredBusinesses = businesses.filter((b) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.trim().toLowerCase();
    return (
      b.brandName.toLowerCase().includes(q) ||
      b.city.toLowerCase().includes(q) ||
      b.slug.toLowerCase().includes(q)
    );
  });

  return (
    <div className="superadmin-theme min-h-screen bg-[#f5f5f7] text-[#1d1d1f]">
      {/* Compact Apple Global Nav (44px) — never overflows on 320px+ */}
      <header className="h-[44px] bg-black text-white">
        <div className="mx-auto flex h-full max-w-[1160px] items-center justify-between gap-3 px-4 text-[13px]">
          <button
            type="button"
            onClick={() => setEditingSlug(null)}
            className="font-semibold text-white whitespace-nowrap shrink-0 cursor-pointer"
          >
            Menuslip
          </button>

          <div className="flex items-center gap-3 shrink-0">
            {isCloudAdmin ? (
              <button
                type="button"
                onClick={handleSignOut}
                className="inline-flex items-center gap-1.5 text-[12px] text-[#2997ff] hover:underline whitespace-nowrap cursor-pointer"
              >
                <Cloud className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Synced</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={handleGoogleSignIn}
                className="inline-flex items-center gap-1.5 text-[12px] text-[#2997ff] hover:underline whitespace-nowrap cursor-pointer"
              >
                <Cloud className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Sync</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleLock}
              aria-label="Lock console"
              className="sa-press inline-flex h-[28px] items-center gap-1 rounded-[8px] bg-[#1d1d1f] px-2.5 text-[12px] text-white whitespace-nowrap cursor-pointer"
            >
              <Lock className="h-3 w-3" aria-hidden="true" />
              <span className="hidden sm:inline">Lock</span>
            </button>
          </div>
        </div>
      </header>

      {authError && (
        <div className="border-b border-[#e0e0e0] bg-white px-4 py-2.5 text-center text-[13px] text-[#1d1d1f]">
          {authError}
        </div>
      )}

      {editingBusiness ? (
        <BusinessEditor
          business={editingBusiness}
          saving={saving}
          saveFeedback={saveFeedback}
          onChange={(next) =>
            setBusinesses((prev) =>
              prev.map((b) => (b.slug === next.slug ? next : b))
            )
          }
          onSave={handleSaveBusiness}
          onDelete={handleDeleteBusiness}
          onBack={() => setEditingSlug(null)}
          onOpenCustomerPreview={onNavigateToCustomerSlip}
        />
      ) : (
        <>
          {/* Compact Sub-Nav (48px sticky) */}
          <div className="sticky top-0 z-30 h-[48px] sa-frosted border-b border-black/[0.08]">
            <div className="mx-auto flex h-full max-w-[1160px] items-center justify-between gap-3 px-4">
              <span className="sa-display text-[17px] font-semibold tracking-[-0.015em] text-[#1d1d1f] whitespace-nowrap">
                Businesses ({businesses.length})
              </span>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    setImportError(null);
                    setImportModalOpen(true);
                  }}
                  className="sa-press inline-flex h-[34px] items-center gap-1.5 rounded-full border border-[#d2d2d7] bg-white px-3.5 text-[13px] font-medium text-[#1d1d1f] hover:bg-[#f0f0f3] whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <FileJson className="h-3.5 w-3.5 text-[#0066cc]" aria-hidden="true" />
                  <span>Import JSON</span>
                </button>
                <button
                  type="button"
                  onClick={() => setCreateModalOpen(true)}
                  className="sa-press inline-flex h-[34px] items-center gap-1 rounded-full bg-[#0066cc] px-4 text-[13px] text-white whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Add</span>
                </button>
              </div>
            </div>
          </div>

          <main className="mx-auto max-w-[1160px] px-4 py-5 sm:py-7">
            {/* Search row only when helpful */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="relative w-full sm:max-w-[300px]">
                <Search
                  className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#7a7a7a]"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search..."
                  aria-label="Search businesses"
                  className="h-[40px] w-full rounded-full border border-black/[0.08] bg-white pl-9 pr-4 text-[14px] text-[#1d1d1f] placeholder:text-[#7a7a7a]"
                />
              </div>

              {!isCloudAdmin && (
                <button
                  type="button"
                  onClick={handleGoogleSignIn}
                  className="text-[13px] text-[#0066cc] hover:underline whitespace-nowrap cursor-pointer"
                >
                  Sign in to sync across devices
                </button>
              )}
            </div>

            {loading ? (
              <p className="mt-8 text-[14px] text-[#7a7a7a]">Loading...</p>
            ) : (
              <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {filteredBusinesses.map((biz) => (
                  <article
                    key={biz.slug}
                    className="flex flex-col justify-between rounded-[18px] border border-[#e0e0e0] bg-white p-5"
                  >
                    <div>
                      <div className="flex items-baseline justify-between gap-2">
                        <h2 className="sa-display truncate text-[19px] font-semibold tracking-[-0.01em] text-[#1d1d1f]">
                          {biz.brandName}
                        </h2>
                        <span className="shrink-0 text-[12px] text-[#7a7a7a]">
                          {biz.isPublished ? 'Live' : 'Draft'}
                        </span>
                      </div>

                      <p className="mt-1 text-[13px] text-[#7a7a7a] tabular-nums">
                        {biz.city} · Mode {biz.operatingMode} · {resolveSlipTheme(biz.themePreset, biz.customAccent).name} · {biz.packages.length} tiers · {biz.dishes.length} dishes
                      </p>

                      <p className="mt-1.5 truncate text-[12px] text-[#333333]">
                        /{biz.slug}
                      </p>
                    </div>

                    <div className="mt-4 flex items-center justify-between gap-2 border-t border-[#f0f0f0] pt-3.5">
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setEditingSlug(biz.slug)}
                          className="sa-press inline-flex h-[36px] items-center justify-center rounded-full bg-[#0066cc] px-4 text-[13px] text-white whitespace-nowrap cursor-pointer"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => openThemeModal(biz)}
                          className="sa-press inline-flex h-[36px] items-center gap-1.5 rounded-full border border-[#e0e0e0] bg-[#fafafc] px-3.5 text-[13px] text-[#1d1d1f] whitespace-nowrap cursor-pointer hover:bg-[#f0f0f3]"
                        >
                          <Palette className="h-3.5 w-3.5 text-[#0066cc]" aria-hidden="true" />
                          <span>Theme</span>
                        </button>
                      </div>

                      <div className="flex items-center gap-3 text-[13px]">
                        <button
                          type="button"
                          onClick={() => copySlipLink(biz.slug)}
                          className="inline-flex items-center gap-1 text-[#0066cc] hover:underline whitespace-nowrap cursor-pointer"
                        >
                          {copiedSlug === biz.slug ? (
                            <>
                              <Check className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>Copied</span>
                            </>
                          ) : (
                            <>
                              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>Copy</span>
                            </>
                          )}
                        </button>

                        <button
                          type="button"
                          onClick={() => onNavigateToCustomerSlip(biz.slug)}
                          className="inline-flex items-center gap-1 text-[#333333] hover:text-[#0066cc] whitespace-nowrap cursor-pointer"
                        >
                          <span>Open</span>
                          <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </main>
        </>
      )}

      {/* Compact Add Business Modal */}
      {createModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="New business"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onClick={() => setCreateModalOpen(false)}
        >
          <div
            className="w-full max-w-[420px] rounded-[18px] border border-[#e0e0e0] bg-white p-5 text-[#1d1d1f]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h2 className="sa-display text-[19px] font-semibold">
                New Business
              </h2>
              <button
                type="button"
                onClick={() => setCreateModalOpen(false)}
                aria-label="Close"
                className="sa-press flex h-[32px] w-[32px] items-center justify-center rounded-full bg-[#f5f5f7] text-[#1d1d1f] cursor-pointer"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <form onSubmit={handleCreateBusiness} className="mt-4 space-y-3">
              <div>
                <label className="block text-[13px] font-semibold">Name</label>
                <input
                  type="text"
                  required
                  maxLength={80}
                  placeholder="Royal Spice Kitchen"
                  value={newName}
                  onChange={(e) => {
                    setNewName(e.target.value);
                    if (!slugTouched) {
                      setNewSlug(slugifyBrandName(e.target.value));
                    }
                  }}
                  className="mt-1 h-[40px] w-full rounded-[10px] border border-[#e0e0e0] px-3 text-[15px]"
                />
              </div>

              <div>
                <label className="block text-[13px] font-semibold">Link Slug</label>
                <div className="mt-1 flex items-center rounded-[10px] border border-[#e0e0e0] px-3">
                  <span className="text-[13px] text-[#7a7a7a]">/</span>
                  <input
                    type="text"
                    required
                    maxLength={64}
                    placeholder="royal-spice"
                    value={newSlug}
                    onChange={(e) => {
                      setSlugTouched(true);
                      setNewSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ''));
                    }}
                    className="h-[40px] w-full bg-transparent pl-1 text-[15px] outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[13px] font-semibold">City</label>
                  <input
                    type="text"
                    required
                    maxLength={80}
                    value={newCity}
                    onChange={(e) => setNewCity(e.target.value)}
                    className="mt-1 h-[40px] w-full rounded-[10px] border border-[#e0e0e0] px-3 text-[15px]"
                  />
                </div>
                <div>
                  <label className="block text-[13px] font-semibold">Phone</label>
                  <input
                    type="text"
                    required
                    maxLength={24}
                    value={newPhone}
                    onChange={(e) => setNewPhone(e.target.value)}
                    className="mt-1 h-[40px] w-full rounded-[10px] border border-[#e0e0e0] px-3 text-[15px] tabular-nums"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[13px] font-semibold">Theme</label>
                <div className="mt-1.5 grid max-h-[152px] grid-cols-2 gap-1.5 overflow-y-auto pr-0.5">
                  {SLIP_THEMES.map((t) => {
                    const active = newTheme === t.id;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => setNewTheme(t.id)}
                        className={`sa-press flex h-[36px] items-center gap-2 rounded-[10px] px-2.5 text-[12px] cursor-pointer ${
                          active
                            ? 'border-2 border-[#0071e3] bg-white font-semibold text-[#1d1d1f]'
                            : 'border border-[#e0e0e0] bg-[#fafafc] text-[#333333]'
                        }`}
                      >
                        <span
                          aria-hidden="true"
                          className="flex h-4 w-4 shrink-0 items-center justify-center rounded-[5px] border border-black/15"
                          style={{ backgroundColor: t.deskBg }}
                        >
                          <span
                            className="h-2 w-2 rounded-full"
                            style={{ backgroundColor: t.accent }}
                          />
                        </span>
                        <span className="truncate">{t.name}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setCreateModalOpen(false)}
                  className="h-[38px] rounded-full px-4 text-[14px] text-[#7a7a7a] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="sa-press inline-flex h-[38px] items-center justify-center rounded-full bg-[#0066cc] px-5 text-[14px] text-white cursor-pointer"
                >
                  {saving ? 'Creating...' : 'Create'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Theme Selector Modal */}
      {themeModalBusiness && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Choose theme for ${themeModalBusiness.brandName}`}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onClick={() => setThemeModalSlug(null)}
        >
          <div
            className="flex max-h-[88vh] w-full max-w-[660px] flex-col rounded-[18px] border border-[#e0e0e0] bg-white p-5 text-[#1d1d1f]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex shrink-0 items-center justify-between gap-3">
              <h2 className="sa-display truncate text-[19px] font-semibold">
                Theme · {themeModalBusiness.brandName}
              </h2>
              <button
                type="button"
                onClick={() => setThemeModalSlug(null)}
                aria-label="Close theme selector"
                className="sa-press flex h-[32px] w-[32px] shrink-0 items-center justify-center rounded-full bg-[#f5f5f7] text-[#1d1d1f] cursor-pointer"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            {/* All 10 Distinct Theme Styles */}
            <div className="mt-4 grid flex-1 grid-cols-2 gap-2.5 overflow-y-auto pr-1 sm:grid-cols-3">
              {SLIP_THEMES.map((t) => {
                const active = draftThemePreset === t.id;
                const v = t.styleVariant;
                const btnInk = getContrastInkForHex(t.accent);

                const outerBorder =
                  v === 'doodle'
                    ? '2px solid #232020'
                    : v === 'brutal'
                      ? '2px solid #111111'
                      : v === 'receipt'
                        ? `1px dashed ${t.slipBorder}`
                        : `1px solid ${t.slipBorder}`;

                const outerRadius =
                  v === 'doodle' || v === 'apple'
                    ? 13
                    : v === 'pastel'
                      ? 16
                      : v === 'brutal' || v === 'receipt'
                        ? 0
                        : v === 'zen'
                          ? 2
                          : v === 'olive'
                            ? 11
                            : 8;

                const outerShadow =
                  v === 'doodle'
                    ? '0 3px 0 #232020'
                    : v === 'brutal'
                      ? '3px 3px 0 #111111'
                      : v === 'pastel'
                        ? '0 4px 10px rgba(199, 73, 120, 0.12)'
                        : undefined;

                const cardBorder =
                  v === 'doodle'
                    ? '1.5px solid #232020'
                    : v === 'brutal'
                      ? '1.5px solid #111111'
                      : v === 'receipt'
                        ? `1px dashed ${t.slipBorder}`
                        : `1px solid ${t.slipBorder}`;

                const cardRadius =
                  v === 'doodle' || v === 'apple'
                    ? 9
                    : v === 'pastel'
                      ? 12
                      : v === 'brutal' || v === 'receipt'
                        ? 0
                        : v === 'zen'
                          ? 2
                          : v === 'olive'
                            ? 8
                            : 5;

                const cardShadow =
                  v === 'doodle'
                    ? '0 2px 0 #232020'
                    : v === 'brutal'
                      ? '2px 2px 0 #111111'
                      : v === 'royal'
                        ? 'inset 0 0 0 1.5px #FFFDF9, inset 0 0 0 2.5px #E6CE9E'
                        : undefined;

                const btnRadius =
                  v === 'apple' || v === 'pastel'
                    ? 9999
                    : v === 'doodle'
                      ? 6
                      : v === 'brutal' || v === 'receipt'
                        ? 0
                        : v === 'zen'
                          ? 2
                          : 4;

                const titleStyle: CSSProperties = {
                  color: t.inkPrimary,
                  fontFamily:
                    v === 'noir' || v === 'royal' || v === 'olive'
                      ? "'Playfair Display', Georgia, serif"
                      : v === 'receipt'
                        ? "'IBM Plex Mono', monospace"
                        : v === 'doodle'
                          ? "'Fredoka', sans-serif"
                          : v === 'paper'
                            ? "'Lora', Georgia, serif"
                            : undefined,
                  fontStyle: v === 'olive' ? 'italic' : undefined,
                  textTransform:
                    v === 'zen' || v === 'receipt' || v === 'brutal'
                      ? 'uppercase'
                      : undefined,
                  letterSpacing:
                    v === 'zen'
                      ? '0.07em'
                      : v === 'receipt'
                        ? '0.04em'
                        : undefined,
                };

                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => {
                      setDraftThemePreset(t.id);
                      setDraftCustomAccent('');
                    }}
                    className={`sa-press flex flex-col rounded-[14px] p-2.5 text-left cursor-pointer ${
                      active
                        ? 'border-2 border-[#0071e3] bg-white'
                        : 'border border-[#e0e0e0] bg-[#fafafc]'
                    }`}
                  >
                    {/* Mini Live Visual Preview */}
                    <div
                      className="w-full overflow-hidden p-2"
                      style={{
                        backgroundColor: t.deskBg,
                        border: outerBorder,
                        borderRadius: outerRadius,
                        boxShadow: outerShadow,
                      }}
                    >
                      {(v === 'royal' || v === 'brutal' || v === 'doodle') && (
                        <div
                          aria-hidden="true"
                          className="-mx-2 -mt-2 mb-1.5 h-[4px]"
                          style={{
                            background:
                              v === 'royal'
                                ? 'linear-gradient(90deg, #6E1B2A, #CFAF72, #6E1B2A)'
                                : v === 'brutal'
                                  ? '#E9FF70'
                                  : '#FFD84D',
                            borderBottom:
                              v === 'brutal' || v === 'doodle'
                                ? '1px solid #111111'
                                : undefined,
                          }}
                        />
                      )}
                      <div
                        className="px-2 py-1.5"
                        style={{
                          backgroundColor: t.slipSurface,
                          border: cardBorder,
                          borderRadius: cardRadius,
                          boxShadow: cardShadow,
                        }}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span
                            className="truncate text-[10px] font-semibold"
                            style={titleStyle}
                          >
                            {themeModalBusiness.brandName}
                          </span>
                          <span
                            className="shrink-0 px-1.5 py-0.5 text-[8px] font-semibold"
                            style={{
                              backgroundColor: t.accent,
                              color: btnInk,
                              border:
                                v === 'doodle'
                                  ? '1.5px solid #232020'
                                  : v === 'brutal'
                                    ? '1.5px solid #111111'
                                    : undefined,
                              boxShadow:
                                v === 'doodle'
                                  ? '0 1.5px 0 #232020'
                                  : v === 'brutal'
                                    ? '1.5px 1.5px 0 #111111'
                                    : undefined,
                              borderRadius: btnRadius,
                            }}
                          >
                            Send
                          </span>
                        </div>
                        <div className="mt-1.5 flex items-center gap-1">
                          <span
                            className="h-[5px] flex-1"
                            style={{
                              backgroundColor:
                                v === 'doodle'
                                  ? '#FFD84D'
                                  : v === 'brutal'
                                    ? '#E9FF70'
                                    : t.slipDivider,
                              borderRadius:
                                v === 'brutal' || v === 'receipt' || v === 'zen'
                                  ? 0
                                  : 9999,
                              border:
                                v === 'receipt'
                                  ? `1px dotted ${t.slipBorder}`
                                  : undefined,
                            }}
                          />
                          <span
                            className="h-[10px] w-[22px]"
                            style={{
                              backgroundColor: t.accent,
                              border:
                                v === 'doodle'
                                  ? '1.5px solid #232020'
                                  : v === 'brutal'
                                    ? '1.5px solid #111111'
                                    : undefined,
                              borderRadius: btnRadius,
                            }}
                          />
                        </div>
                      </div>
                    </div>

                    <p className="mt-2 truncate text-[13px] font-semibold text-[#1d1d1f]">
                      {t.name}
                    </p>
                    <p className="truncate text-[11px] text-[#7a7a7a]">
                      {t.subtitle}
                    </p>
                  </button>
                );
              })}
            </div>

            {/* Custom Accent Override */}
            <div className="mt-3.5 shrink-0 border-t border-[#f0f0f0] pt-3">
              <div className="flex items-center justify-between gap-3">
                <label className="inline-flex items-center gap-2 text-[12px] text-[#333333] cursor-pointer">
                  <input
                    type="color"
                    aria-label="Custom accent color"
                    value={
                      resolveSlipTheme(draftThemePreset, draftCustomAccent).accent
                    }
                    onChange={(e) => setDraftCustomAccent(e.target.value)}
                    className="h-[28px] w-[32px] cursor-pointer rounded-[6px] border border-[#e0e0e0] bg-white p-0.5"
                  />
                  <span>Custom accent color</span>
                </label>
                {draftCustomAccent && (
                  <button
                    type="button"
                    onClick={() => setDraftCustomAccent('')}
                    className="text-[12px] text-[#0066cc] hover:underline cursor-pointer"
                  >
                    Reset
                  </button>
                )}
              </div>
            </div>

            <div className="mt-5 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setThemeModalSlug(null)}
                className="h-[38px] rounded-full px-4 text-[14px] text-[#7a7a7a] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => void handleApplyTheme()}
                className="sa-press inline-flex h-[38px] items-center justify-center rounded-full bg-[#0066cc] px-5 text-[14px] text-white cursor-pointer disabled:opacity-60"
              >
                {saving ? 'Saving...' : 'Apply Theme'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Import JSON Modal */}
      {importModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Import business JSON"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onClick={() => setImportModalOpen(false)}
        >
          <div
            className="w-full max-w-[520px] rounded-[18px] border border-[#e0e0e0] bg-white p-5 text-[#1d1d1f]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3">
              <h2 className="sa-display text-[19px] font-semibold">
                Import JSON
              </h2>
              <button
                type="button"
                onClick={() => setImportModalOpen(false)}
                aria-label="Close import modal"
                className="sa-press flex h-[32px] w-[32px] shrink-0 items-center justify-center rounded-full bg-[#f5f5f7] text-[#1d1d1f] cursor-pointer"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="mt-3.5">
              <button
                type="button"
                onClick={downloadSampleBusinessJson}
                className="sa-press inline-flex h-[36px] items-center gap-1.5 rounded-full border border-[#d2d2d7] bg-[#f5f5f7] px-4 text-[13px] font-medium text-[#0066cc] hover:bg-[#ebebf0] cursor-pointer"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Download Sample JSON</span>
              </button>
            </div>

            <form onSubmit={handleImportJson} className="mt-3.5">
              <textarea
                value={importJsonText}
                onChange={(e) => {
                  setImportJsonText(e.target.value);
                  if (importError) setImportError(null);
                }}
                rows={10}
                spellCheck={false}
                aria-label="Paste JSON code"
                placeholder='Paste JSON code here...'
                className="w-full rounded-[12px] border border-[#d2d2d7] bg-[#fafafc] p-3 font-mono text-[12px] leading-[1.5] text-[#1d1d1f] placeholder:text-[#86868b]"
              />

              {importError && (
                <p role="alert" className="mt-2 text-[13px] text-[#d70015]">
                  {importError}
                </p>
              )}

              <div className="mt-4 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setImportModalOpen(false)}
                  className="h-[38px] rounded-full px-4 text-[14px] text-[#7a7a7a] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="sa-press inline-flex h-[38px] items-center justify-center rounded-full bg-[#0066cc] px-5 text-[14px] font-medium text-white cursor-pointer disabled:opacity-60"
                >
                  {saving ? 'Importing...' : 'Import'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
