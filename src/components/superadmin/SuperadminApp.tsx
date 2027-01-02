import { useEffect, useMemo, useState, type CSSProperties } from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import type { DocumentData, QueryDocumentSnapshot } from 'firebase/firestore';
import {
  ArrowDownUp,
  Check,
  Cloud,
  Copy,
  Download,
  ExternalLink,
  FileJson,
  Inbox,
  LayoutGrid,
  Link2,
  List,
  LogOut,
  Palette,
  Plus,
  Search,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import {
  buildUniqueSlug,
  checkIsCloudAdmin,
  createBlankBusinessTemplate,
  deleteBusinessForAdmin,
  deleteOnboardingRequestForAdmin,
  fetchBusinessLogo,
  fetchLandingDemoLinks,
  formatFriendlyError,
  listBusinessesPageForAdmin,
  listOnboardingRequestsForAdmin,
  LOGO_MEDIA_SENTINEL,
  markOnboardingRequestReviewed,
  renameBusinessSlugForAdmin,
  saveBusinessForAdmin,
  saveLandingDemoLinks,
  updateBusinessQuickSettingsForAdmin,
  type BusinessSortOrder,
  type LandingDemoLinks,
} from '../../lib/catererStore';
import { auth, googleProvider } from '../../lib/firebaseAuth';
import {
  buildMenuslipAiPrompt,
  downloadMenuslipAiPrompt,
  parseBusinessJson,
} from '../../lib/jsonImport';
import { resolveSlipSections } from '../../lib/slipSections';
import {
  getContrastInkForHex,
  resolveSlipTheme,
  SLIP_THEMES,
} from '../../lib/themes';
import type {
  CatererBusiness,
  OnboardingRequest,
  SlipSections,
  ThemePresetId,
} from '../../types/menuslip';
import { BusinessEditor, type EditorStep } from './BusinessEditor';
import { PasscodeGate } from './PasscodeGate';
import { TentBusinessImportModal } from './TentBusinessImportModal';
import {
  SectionCustomizerCard,
  type SlipQuickOptions,
} from './SectionCustomizerCard';
import { MenuslipLogo } from '../MenuslipLogo';

const SHORT_DATE_FMT = new Intl.DateTimeFormat('en-IN', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
});

const FULL_DATE_TIME_FMT = new Intl.DateTimeFormat('en-IN', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  hour: 'numeric',
  minute: '2-digit',
});

function formatAddedDate(ms?: number): string {
  if (!ms) return '—';
  return SHORT_DATE_FMT.format(new Date(ms));
}

function formatAddedDateTime(ms?: number): string | undefined {
  if (!ms) return undefined;
  return FULL_DATE_TIME_FMT.format(new Date(ms));
}

const VALID_EDITOR_STEPS = new Set<EditorStep>([1, 2, 3, 4, 5, 6, 8]);

function readInitialEditorParams(): { biz: string | null; tab: EditorStep } {
  if (typeof window === 'undefined') return { biz: null, tab: 1 };
  const params = new URLSearchParams(window.location.search);
  const rawBiz = params.get('biz')?.trim() || null;
  const rawTab = Number.parseInt(params.get('tab') || '', 10);
  const tab: EditorStep = VALID_EDITOR_STEPS.has(rawTab as EditorStep)
    ? (rawTab as EditorStep)
    : 1;
  return { biz: rawBiz, tab };
}
interface SuperadminAppProps {
  onNavigateToCustomerSlip: (slug: string) => void;
}

export function SuperadminApp({
  onNavigateToCustomerSlip,
}: SuperadminAppProps) {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [isCloudAdmin, setIsCloudAdmin] = useState(false);
  const [checkingAdmin, setCheckingAdmin] = useState(true);
  const [signingIn, setSigningIn] = useState(false);

  const [activeTab, setActiveTab] = useState<'businesses' | 'requests'>(
    'businesses'
  );
  const [businesses, setBusinesses] = useState<CatererBusiness[]>([]);
  const [lastCursor, setLastCursor] = useState<QueryDocumentSnapshot<DocumentData> | null>(null);
  const [hasMore, setHasMore] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [sortOrder, setSortOrder] = useState<BusinessSortOrder>('desc');
  const [viewMode, setViewMode] = useState<'list' | 'cards'>('list');
  const [requests, setRequests] = useState<OnboardingRequest[]>([]);
  const [loading, setLoading] = useState(true);

  const [editingSlug, setEditingSlug] = useState<string | null>(
    () => readInitialEditorParams().biz
  );
  const [editorTab, setEditorTab] = useState<EditorStep>(
    () => readInitialEditorParams().tab
  );
  const [editorDirty, setEditorDirty] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [importModalOpen, setImportModalOpen] = useState(false);
  const [tentImportModalOpen, setTentImportModalOpen] = useState(false);
  const [importJsonText, setImportJsonText] = useState('');
  const [importError, setImportError] = useState<string | null>(null);
  const [importWarnings, setImportWarnings] = useState<string[]>([]);
  const [pendingImportBusiness, setPendingImportBusiness] =
    useState<CatererBusiness | null>(null);
  const [themeModalSlug, setThemeModalSlug] = useState<string | null>(null);
  const [sectionsModalSlug, setSectionsModalSlug] = useState<string | null>(null);
  const [draftSections, setDraftSections] = useState<SlipSections>(() =>
    resolveSlipSections()
  );
  const [draftQuickOptions, setDraftQuickOptions] = useState<SlipQuickOptions>({});
  const [deleteTarget, setDeleteTarget] = useState<CatererBusiness | null>(null);
  const [demoLinksModalOpen, setDemoLinksModalOpen] = useState(false);
  const [demoLinks, setDemoLinks] = useState<LandingDemoLinks>({
    catererDemoUrl: '',
    tentDemoUrl: '',
  });
  const [draftDemoLinks, setDraftDemoLinks] = useState<LandingDemoLinks>({
    catererDemoUrl: '',
    tentDemoUrl: '',
  });
  const [savingDemoLinks, setSavingDemoLinks] = useState(false);
  const [demoLinksError, setDemoLinksError] = useState<string | null>(null);
  const [demoLinksSaved, setDemoLinksSaved] = useState(false);
  const [draftThemePreset, setDraftThemePreset] =
    useState<ThemePresetId>('forest');
  const [draftCustomAccent, setDraftCustomAccent] = useState<string>('');
  const [saving, setSaving] = useState(false);
  const [saveFeedback, setSaveFeedback] = useState<string | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const [copiedSlug, setCopiedSlug] = useState<string | null>(null);
  const [copiedAiPrompt, setCopiedAiPrompt] = useState(false);

  const [newName, setNewName] = useState('');
  const [newCity, setNewCity] = useState('Bengaluru');
  const [newPhone, setNewPhone] = useState('+91 ');
  const [newSlug, setNewSlug] = useState('');
  const [newTheme, setNewTheme] = useState<ThemePresetId>('forest');
  const [slugTouched, setSlugTouched] = useState(false);
  const [pendingRequestId, setPendingRequestId] = useState<string | null>(null);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
    });
    return unsub;
  }, []);

  const editingHasMediaLogo = Boolean(
    editingSlug &&
      businesses.find((b) => b.slug === editingSlug)?.brandLogoUrl ===
        LOGO_MEDIA_SENTINEL
  );

  useEffect(() => {
    if (!editingSlug || !editingHasMediaLogo) return;
    let active = true;
    void fetchBusinessLogo(editingSlug).then((resolved) => {
      if (!active || !resolved) return;
      setBusinesses((prev) =>
        prev.map((b) =>
          b.slug === editingSlug && b.brandLogoUrl === LOGO_MEDIA_SENTINEL
            ? { ...b, brandLogoUrl: resolved }
            : b
        )
      );
    });
    return () => {
      active = false;
    };
  }, [editingSlug, editingHasMediaLogo]);

  useEffect(() => {
    if (!authReady) return;
    let active = true;

    if (!user) {
      setIsCloudAdmin(false);
      setCheckingAdmin(false);
      setBusinesses([]);
      setRequests([]);
      return;
    }

    setCheckingAdmin(true);
    checkIsCloudAdmin(user)
      .then((allowed) => {
        if (!active) return;
        setIsCloudAdmin(allowed);
        if (!allowed) {
          setAuthError('This Google account does not have admin access.');
        } else {
          setAuthError(null);
        }
      })
      .catch(() => {
        if (!active) return;
        setIsCloudAdmin(false);
        setAuthError('Could not verify admin permissions.');
      })
      .finally(() => {
        if (active) setCheckingAdmin(false);
      });

    return () => {
      active = false;
    };
  }, [authReady, user]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const basePath = window.location.pathname;
    if (editingSlug) {
      const params = new URLSearchParams();
      params.set('biz', editingSlug);
      params.set('tab', String(editorTab));
      window.history.replaceState(null, '', `${basePath}?${params.toString()}`);
    } else if (window.location.search) {
      window.history.replaceState(null, '', basePath);
    }
  }, [editingSlug, editorTab]);

  useEffect(() => {
    if (!authReady || checkingAdmin || !isCloudAdmin || !user) return;
    let active = true;
    setLoading(true);
    setAuthError(null);

    Promise.all([
      listBusinessesPageForAdmin(user, null, 100, sortOrder),
      listOnboardingRequestsForAdmin(user).catch(() => [] as OnboardingRequest[]),
      fetchLandingDemoLinks().catch(() => ({ catererDemoUrl: '', tentDemoUrl: '' })),
    ])
      .then(([page, reqList, links]) => {
        if (!active) return;
        setBusinesses(page.businesses);
        setLastCursor(page.lastCursor);
        setHasMore(page.hasMore);
        setRequests(reqList);
        setDemoLinks(links);
      })
      .catch((err) => {
        if (!active) return;
        setAuthError(
          formatFriendlyError(err, 'Failed to load catering businesses.')
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [authReady, checkingAdmin, isCloudAdmin, user, sortOrder]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setCreateModalOpen(false);
        setThemeModalSlug(null);
        setSectionsModalSlug(null);
        setImportModalOpen(false);
        setDeleteTarget(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const handleGoogleSignIn = async () => {
    setAuthError(null);
    setSigningIn(true);
    try {
      const result = await signInWithPopup(auth, googleProvider);
      const allowed = await checkIsCloudAdmin(result.user);
      if (!allowed) {
        setAuthError('This Google account does not have admin access.');
      }
    } catch (err) {
      setAuthError(formatFriendlyError(err, 'Google sign-in failed.'));
    } finally {
      setSigningIn(false);
    }
  };

  const handleSignOut = async () => {
    setEditingSlug(null);
    setAuthError(null);
    await signOut(auth);
  };

  const handleLoadMore = async () => {
    if (!user || !hasMore || !lastCursor || loadingMore) return;
    setLoadingMore(true);
    try {
      const page = await listBusinessesPageForAdmin(user, lastCursor, 100, sortOrder);
      setBusinesses((prev) => {
        const seen = new Set(prev.map((b) => b.slug));
        const next = page.businesses.filter((b) => !seen.has(b.slug));
        return [...prev, ...next];
      });
      setLastCursor(page.lastCursor);
      setHasMore(page.hasMore);
    } catch (err) {
      setAuthError(formatFriendlyError(err, 'Could not load more businesses.'));
    } finally {
      setLoadingMore(false);
    }
  };

  const handleCreateBusiness = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !isCloudAdmin || !newName.trim()) return;

    const existingSlugs = new Set(businesses.map((b) => b.slug));
    const uniqueSlug = buildUniqueSlug(newSlug || newName, existingSlugs);

    const fresh: CatererBusiness = {
      ...createBlankBusinessTemplate(newName, newCity, newPhone, uniqueSlug),
      themePreset: newTheme,
    };
    setSaving(true);
    setAuthError(null);
    try {
      const saved = await saveBusinessForAdmin(fresh, user);
      setBusinesses((prev) => [
        saved,
        ...prev.filter((b) => b.slug !== saved.slug),
      ]);
      if (pendingRequestId) {
        const reqId = pendingRequestId;
        setPendingRequestId(null);
        await markOnboardingRequestReviewed(reqId, user).catch(() => {});
        setRequests((prev) =>
          prev.map((r) => (r.id === reqId ? { ...r, status: 'reviewed' } : r))
        );
      }
      setCreateModalOpen(false);
      setNewName('');
      setNewCity('Bengaluru');
      setNewPhone('+91 ');
      setNewSlug('');
      setNewTheme('forest');
      setSlugTouched(false);
      setActiveTab('businesses');
      setEditingSlug(saved.slug);
      setSaveFeedback('Saved');
      window.setTimeout(() => setSaveFeedback(null), 2000);
    } catch (err) {
      setAuthError(formatFriendlyError(err, 'Save failed.'));
    } finally {
      setSaving(false);
    }
  };

  const handleSaveBusiness = async (
    updated: CatererBusiness,
    previousSlug?: string
  ): Promise<boolean> => {
    if (!user || !isCloudAdmin) return false;
    setSaving(true);
    setAuthError(null);
    try {
      if (previousSlug && previousSlug !== updated.slug) {
        const saved = await renameBusinessSlugForAdmin(
          previousSlug,
          updated,
          user
        );
        setBusinesses((prev) => [
          ...prev.filter(
            (b) => b.slug !== previousSlug && b.slug !== saved.slug
          ),
          saved,
        ]);
        setEditingSlug(saved.slug);
      } else {
        const saved = await saveBusinessForAdmin(updated, user);
        setBusinesses((prev) =>
          prev.map((b) => (b.slug === saved.slug ? saved : b))
        );
      }
      setSaveFeedback('Saved');
      window.setTimeout(() => setSaveFeedback(null), 2000);
      return true;
    } catch (err) {
      setAuthError(formatFriendlyError(err, 'Save failed.'));
      return false;
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteBusiness = async (slug: string) => {
    if (!user || !isCloudAdmin) return;
    setSaving(true);
    setAuthError(null);
    try {
      await deleteBusinessForAdmin(slug, user);
      setBusinesses((prev) => prev.filter((b) => b.slug !== slug));
      setEditingSlug(null);
      setDeleteTarget(null);
    } catch (err) {
      setAuthError(formatFriendlyError(err, 'Delete failed.'));
    } finally {
      setSaving(false);
    }
  };

  const handleConvertRequest = (req: OnboardingRequest) => {
    setPendingRequestId(req.id);
    setNewName(req.brandName);
    setNewCity(req.city);
    setNewPhone(req.whatsappNumber);
    setNewSlug(req.desiredSlug);
    setSlugTouched(true);
    setNewTheme('forest');
    setCreateModalOpen(true);
  };

  const handleDeleteRequest = async (reqId: string) => {
    if (!user || !isCloudAdmin) return;
    try {
      await deleteOnboardingRequestForAdmin(reqId, user);
      setRequests((prev) => prev.filter((r) => r.id !== reqId));
    } catch (err) {
      setAuthError(formatFriendlyError(err, 'Could not delete request.'));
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

  const handleCopyAiPrompt = async () => {
    const prompt = buildMenuslipAiPrompt();
    try {
      await navigator.clipboard.writeText(prompt);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = prompt;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
    }
    setCopiedAiPrompt(true);
    window.setTimeout(() => setCopiedAiPrompt(false), 2000);
  };

  const openThemeModal = (biz: CatererBusiness) => {
    setThemeModalSlug(biz.slug);
    setDraftThemePreset(biz.themePreset ?? 'forest');
    setDraftCustomAccent(biz.customAccent ?? '');
  };

  const handleApplyTheme = async () => {
    if (!themeModalSlug || !user || !isCloudAdmin) return;
    setSaving(true);
    setAuthError(null);
    try {
      await updateBusinessQuickSettingsForAdmin(
        themeModalSlug,
        {
          themePreset: draftThemePreset,
          customAccent: draftCustomAccent,
        },
        user
      );
      setBusinesses((prev) =>
        prev.map((b) =>
          b.slug === themeModalSlug
            ? {
                ...b,
                themePreset: draftThemePreset,
                customAccent: draftCustomAccent,
                updatedAtMs: Date.now(),
              }
            : b
        )
      );
      setSaveFeedback('Saved');
      window.setTimeout(() => setSaveFeedback(null), 2000);
      setThemeModalSlug(null);
    } catch (err) {
      setAuthError(formatFriendlyError(err, 'Could not update theme.'));
    } finally {
      setSaving(false);
    }
  };

  const openSectionsModal = (biz: CatererBusiness) => {
    setSectionsModalSlug(biz.slug);
    setDraftSections(resolveSlipSections(biz.slipSections));
    const currentLogo = biz.brandLogoUrl ?? '';
    setDraftQuickOptions({
      brandName: biz.brandName,
      city: biz.city,
      brandLogoUrl: currentLogo,
      headerBrandDisplay: biz.headerBrandDisplay ?? (currentLogo ? 'logo-and-name' : 'name-only'),
      headerLogoSize: biz.headerLogoSize ?? 'md',
      headerTagline: biz.headerTagline ?? '',
      headerLinksStyle:
        biz.headerLinksStyle ?? ((biz.headerCustomButtons?.length ?? 0) > 0 ? 'inline' : 'sheet'),
      headerCustomButtons: biz.headerCustomButtons ?? [],
      headerCredentials: biz.headerCredentials ?? [],
      isPureVeg: Boolean(biz.isPureVeg),
      dietOptionLabel: biz.dietOptionLabel ?? '',
      defaultGuestCount: biz.defaultGuestCount ?? 50,
      lockMinGuests: Boolean(biz.lockMinGuests),
      slipLanguage: biz.slipLanguage ?? 'en',
      whatsappNumber: biz.whatsappNumber,
      displayPhone: biz.displayPhone,
    });
    if (currentLogo === LOGO_MEDIA_SENTINEL) {
      void fetchBusinessLogo(biz.slug).then((resolved) => {
        if (!resolved) return;
        setBusinesses((prev) =>
          prev.map((b) => (b.slug === biz.slug ? { ...b, brandLogoUrl: resolved } : b))
        );
        setDraftQuickOptions((prev) =>
          prev.brandLogoUrl === LOGO_MEDIA_SENTINEL
            ? { ...prev, brandLogoUrl: resolved }
            : prev
        );
      });
    }
  };

  const handleApplySections = async () => {
    if (!sectionsModalSlug || !user || !isCloudAdmin) return;
    setSaving(true);
    setAuthError(null);
    try {
      const cleanDietLabel = (draftQuickOptions.dietOptionLabel ?? '')
        .trim()
        .slice(0, 32);
      const nextDefaultGuests = Math.max(
        1,
        Math.min(2000, Math.round(draftQuickOptions.defaultGuestCount ?? 50))
      );
      const nextLang = draftQuickOptions.slipLanguage ?? 'en';
      const nextLogoUrl = (draftQuickOptions.brandLogoUrl ?? '').trim();
      const nextDisplay = draftQuickOptions.headerBrandDisplay ?? (nextLogoUrl ? 'logo-and-name' : 'name-only');
      const nextLogoSize = draftQuickOptions.headerLogoSize ?? 'md';
      const nextTagline = (draftQuickOptions.headerTagline ?? '').trim().slice(0, 100);
      const nextCustomButtons = draftQuickOptions.headerCustomButtons ?? [];
      const nextLinksStyle =
        draftQuickOptions.headerLinksStyle ?? (nextCustomButtons.length > 0 ? 'inline' : 'sheet');
      const nextCredentials = draftQuickOptions.headerCredentials ?? [];
      await updateBusinessQuickSettingsForAdmin(
        sectionsModalSlug,
        {
          slipSections: draftSections,
          isPureVeg: Boolean(draftQuickOptions.isPureVeg),
          dietOptionLabel: cleanDietLabel,
          defaultGuestCount: nextDefaultGuests,
          lockMinGuests: Boolean(draftQuickOptions.lockMinGuests),
          slipLanguage: nextLang,
          brandLogoUrl: nextLogoUrl,
          headerBrandDisplay: nextDisplay,
          headerLogoSize: nextLogoSize,
          headerTagline: nextTagline,
          headerLinksStyle: nextLinksStyle,
          headerCustomButtons: nextCustomButtons,
          headerCredentials: nextCredentials,
        },
        user
      );
      setBusinesses((prev) =>
        prev.map((b) =>
          b.slug === sectionsModalSlug
            ? {
                ...b,
                slipSections: draftSections,
                isPureVeg: Boolean(draftQuickOptions.isPureVeg),
                dietOptionLabel: cleanDietLabel,
                defaultGuestCount: nextDefaultGuests,
                lockMinGuests: Boolean(draftQuickOptions.lockMinGuests),
                slipLanguage: nextLang,
                brandLogoUrl: nextLogoUrl,
                headerBrandDisplay: nextDisplay,
                headerLogoSize: nextLogoSize,
                headerTagline: nextTagline,
                headerLinksStyle: nextLinksStyle,
                headerCustomButtons: nextCustomButtons,
                headerCredentials: nextCredentials,
                updatedAtMs: Date.now(),
              }
            : b
        )
      );
      setSaveFeedback('Saved');
      window.setTimeout(() => setSaveFeedback(null), 2000);
      setSectionsModalSlug(null);
    } catch (err) {
      setAuthError(formatFriendlyError(err, 'Could not update sections.'));
    } finally {
      setSaving(false);
    }
  };

  const commitImportedBusiness = async (biz: CatererBusiness) => {
    if (!user || !isCloudAdmin) return;
    setSaving(true);
    try {
      const saved = await saveBusinessForAdmin(biz, user);
      setBusinesses((prev) => [
        saved,
        ...prev.filter((b) => b.slug !== saved.slug),
      ]);
      setImportModalOpen(false);
      setImportJsonText('');
      setImportWarnings([]);
      setPendingImportBusiness(null);
      setEditingSlug(saved.slug);
      setSaveFeedback('Imported');
      window.setTimeout(() => setSaveFeedback(null), 2200);
    } catch (err) {
      setImportError(formatFriendlyError(err, 'Import failed.'));
    } finally {
      setSaving(false);
    }
  };

  const handleImportJson = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !isCloudAdmin) return;
    setImportError(null);
    const result = parseBusinessJson(importJsonText, businesses);
    if (!result.ok) {
      setImportWarnings([]);
      setPendingImportBusiness(null);
      setImportError(result.error);
      return;
    }

    if (result.warnings.length > 0) {
      setImportWarnings(result.warnings);
      setPendingImportBusiness(result.business);
      return;
    }

    await commitImportedBusiness(result.business);
  };

  const sortedBusinesses = useMemo(() => {
    return [...businesses].sort((a, b) => {
      const ta = a.updatedAtMs ?? a.createdAtMs ?? 0;
      const tb = b.updatedAtMs ?? b.createdAtMs ?? 0;
      return sortOrder === 'desc' ? tb - ta : ta - tb;
    });
  }, [businesses, sortOrder]);

  const requestedEditorStep = useMemo(
    () => ({ step: editorTab, nonce: 0 }),
    [editorTab]
  );

  if (!authReady || checkingAdmin || !isCloudAdmin) {
    return (
      <PasscodeGate
        loading={!authReady || checkingAdmin}
        signingIn={signingIn}
        signedInEmail={user?.email ?? null}
        error={authError}
        onGoogleSignIn={() => void handleGoogleSignIn()}
        onSignOut={() => void handleSignOut()}
      />
    );
  }

  const editingBusiness = editingSlug
    ? businesses.find((b) => b.slug === editingSlug) ?? null
    : null;

  const themeModalBusiness = themeModalSlug
    ? businesses.find((b) => b.slug === themeModalSlug) ?? null
    : null;

  const sectionsModalBusiness = sectionsModalSlug
    ? businesses.find((b) => b.slug === sectionsModalSlug) ?? null
    : null;

  const newRequestCount = requests.filter((r) => r.status === 'new').length;

  const filteredBusinesses = sortedBusinesses.filter((b) => {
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
      {/* Compact Apple Global Nav (44px) */}
      <header className="h-[44px] bg-black text-white">
        <div className="mx-auto flex h-full max-w-[1160px] items-center justify-between gap-3 px-4 text-[13px]">
          <button
            type="button"
            onClick={() => {
              if (editingSlug && editorDirty) {
                setAuthError('You have unsaved changes. Click Save or Back inside the editor first.');
                return;
              }
              setEditingSlug(null);
              setEditorTab(1);
            }}
            className="whitespace-nowrap shrink-0 cursor-pointer"
          >
            <MenuslipLogo size="sm" tone="dark" />
          </button>

          <div className="flex items-center gap-3 shrink-0">
            <span className="inline-flex items-center gap-1.5 text-[12px] text-[#2997ff] whitespace-nowrap">
              <Cloud className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Synced</span>
            </span>

            <button
              type="button"
              onClick={() => void handleSignOut()}
              aria-label="Sign out and lock console"
              className="sa-press inline-flex h-[28px] items-center gap-1 rounded-[8px] bg-[#1d1d1f] px-2.5 text-[12px] text-white whitespace-nowrap cursor-pointer"
            >
              <LogOut className="h-3 w-3" aria-hidden="true" />
              <span className="hidden sm:inline">Sign out</span>
            </button>
          </div>
        </div>
      </header>

      {authError && (
        <div
          role="alert"
          className="flex items-center justify-center gap-3 border-b border-[#ffd2d2] bg-[#fff5f5] px-4 py-2.5 text-center text-[13px] text-[#b42318]"
        >
          <span>{authError}</span>
          <button
            type="button"
            onClick={() => setAuthError(null)}
            aria-label="Dismiss error"
            className="text-[#b42318]/70 hover:text-[#b42318] cursor-pointer"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      )}

      {loading && editingSlug && !editingBusiness ? (
        <div className="mx-auto max-w-[1160px] px-4 py-16 text-center text-[14px] text-[#6e6e73]">
          Restoring workspace...
        </div>
      ) : editingBusiness ? (
        <BusinessEditor
          key={editingBusiness.slug}
          business={editingBusiness}
          saving={saving}
          saveFeedback={saveFeedback}
          isSuperadmin={true}
          currentUser={user}
          requestedStep={requestedEditorStep}
          onStepChange={setEditorTab}
          onDirtyChange={setEditorDirty}
          onSave={handleSaveBusiness}
          onDelete={handleDeleteBusiness}
          onBack={() => {
            setEditorDirty(false);
            setEditingSlug(null);
            setEditorTab(1);
          }}
          onOpenCustomerPreview={onNavigateToCustomerSlip}
        />
      ) : (
        <>
          {/* Compact Sub-Nav (48px sticky) */}
          <div className="sticky top-0 z-30 h-[48px] sa-frosted border-b border-black/[0.08]">
            <div className="mx-auto flex h-full max-w-[1160px] items-center justify-between gap-3 px-4">
              <div className="flex items-center gap-4 min-w-0">
                <button
                  type="button"
                  onClick={() => setActiveTab('businesses')}
                  className={`sa-display text-[15px] sm:text-[17px] tracking-[-0.015em] whitespace-nowrap cursor-pointer ${
                    activeTab === 'businesses'
                      ? 'font-semibold text-[#1d1d1f]'
                      : 'font-normal text-[#7a7a7a] hover:text-[#1d1d1f]'
                  }`}
                >
                  Businesses ({businesses.length})
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('requests')}
                  className={`inline-flex items-center gap-1.5 text-[14px] sm:text-[15px] whitespace-nowrap cursor-pointer ${
                    activeTab === 'requests'
                      ? 'font-semibold text-[#0066cc]'
                      : 'text-[#7a7a7a] hover:text-[#1d1d1f]'
                  }`}
                >
                  <Inbox className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>
                    Requests{newRequestCount > 0 ? ` (${newRequestCount})` : ''}
                  </span>
                </button>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    setDraftDemoLinks(demoLinks);
                    setDemoLinksError(null);
                    setDemoLinksSaved(false);
                    setDemoLinksModalOpen(true);
                  }}
                  className="sa-press inline-flex h-[34px] items-center gap-1.5 rounded-full border border-[#d2d2d7] bg-white px-3.5 text-[13px] font-medium text-[#1d1d1f] hover:bg-[#f0f0f3] whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Link2
                    className="h-3.5 w-3.5 text-[#0066cc]"
                    aria-hidden="true"
                  />
                  <span className="hidden sm:inline">Demo Links</span>
                  <span className="sm:hidden">Demos</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setImportError(null);
                    setImportWarnings([]);
                    setPendingImportBusiness(null);
                    setImportModalOpen(true);
                  }}
                  className="sa-press inline-flex h-[34px] items-center gap-1.5 rounded-full border border-[#d2d2d7] bg-white px-3.5 text-[13px] font-medium text-[#1d1d1f] hover:bg-[#f0f0f3] whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <FileJson
                    className="h-3.5 w-3.5 text-[#0066cc]"
                    aria-hidden="true"
                  />
                  <span className="hidden sm:inline">Import JSON</span>
                  <span className="sm:hidden">JSON</span>
                </button>
                <button
                  type="button"
                  onClick={() => setTentImportModalOpen(true)}
                  className="sa-press inline-flex h-[34px] items-center gap-1.5 rounded-full border border-[#167c3b]/35 bg-[#e8f7ee] px-3.5 text-[13px] font-medium text-[#167c3b] hover:bg-[#d7f0e1] whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                  <span className="hidden sm:inline">Import Tent JSON</span>
                  <span className="sm:hidden">Tent</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPendingRequestId(null);
                    setNewName('');
                    setNewCity('Bengaluru');
                    setNewPhone('+91 ');
                    setNewSlug('');
                    setSlugTouched(false);
                    setNewTheme('forest');
                    setCreateModalOpen(true);
                  }}
                  className="sa-press inline-flex h-[34px] items-center gap-1 rounded-full bg-[#0066cc] px-4 text-[13px] text-white whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Add</span>
                </button>
              </div>
            </div>
          </div>

          <main className="mx-auto max-w-[1160px] px-4 py-5 sm:py-7">
            {activeTab === 'requests' ? (
              <div>
                {loading ? (
                  <p className="mt-6 text-[14px] text-[#7a7a7a]">Loading...</p>
                ) : requests.length === 0 ? (
                  <div className="rounded-[18px] border border-[#e0e0e0] bg-white p-8 text-center">
                    <p className="text-[15px] font-medium text-[#1d1d1f]">
                      No link requests yet
                    </p>
                    <p className="mt-1 text-[13px] text-[#7a7a7a]">
                      Inquiries submitted from the Menuslip landing page will appear here.
                    </p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                    {requests.map((req) => (
                      <article
                        key={req.id}
                        className="flex flex-col justify-between rounded-[18px] border border-[#e0e0e0] bg-white p-5"
                      >
                        <div>
                          <div className="flex items-baseline justify-between gap-2">
                            <h2 className="sa-display truncate text-[18px] font-semibold text-[#1d1d1f]">
                              {req.brandName}
                            </h2>
                            <span
                              className={`shrink-0 text-[12px] font-medium ${
                                req.status === 'new'
                                  ? 'text-[#0066cc]'
                                  : 'text-[#7a7a7a]'
                              }`}
                            >
                              {req.status === 'new' ? 'New' : 'Reviewed'}
                            </span>
                          </div>
                          <p className="mt-1 text-[13px] text-[#7a7a7a]">
                            {req.city} · {req.whatsappNumber}
                          </p>
                          <p className="mt-1.5 truncate text-[12px] text-[#333333]">
                            /{req.desiredSlug}
                          </p>
                        </div>

                        <div className="mt-4 flex items-center justify-between gap-2 border-t border-[#f0f0f0] pt-3.5">
                          <button
                            type="button"
                            onClick={() => handleConvertRequest(req)}
                            className="sa-press inline-flex h-[34px] items-center justify-center rounded-full bg-[#0066cc] px-4 text-[13px] text-white cursor-pointer"
                          >
                            Create Slip
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleDeleteRequest(req.id)}
                            aria-label={`Delete request from ${req.brandName}`}
                            className="inline-flex h-[34px] w-[34px] items-center justify-center rounded-full text-[#7a7a7a] hover:bg-[#f5f5f7] hover:text-[#1d1d1f] cursor-pointer"
                          >
                            <Trash2 className="h-4 w-4" aria-hidden="true" />
                          </button>
                        </div>
                      </article>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2.5">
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
                      className="h-[38px] w-full rounded-full border border-black/[0.08] bg-white pl-9 pr-4 text-[14px] text-[#1d1d1f] placeholder:text-[#7a7a7a]"
                    />
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() =>
                        setSortOrder((prev) => (prev === 'desc' ? 'asc' : 'desc'))
                      }
                      aria-label={`Sort by recent update (${sortOrder === 'desc' ? 'Recent first' : 'Oldest first'})`}
                      className="sa-press inline-flex h-[36px] items-center gap-1.5 rounded-full border border-[#d2d2d7] bg-white px-3 text-[12.5px] font-medium text-[#1d1d1f] hover:bg-[#fafafc] whitespace-nowrap cursor-pointer"
                    >
                      <ArrowDownUp className="h-3.5 w-3.5 text-[#0066cc]" aria-hidden="true" />
                      <span>{sortOrder === 'desc' ? 'Recent first' : 'Oldest first'}</span>
                    </button>

                    <div
                      role="group"
                      aria-label="View layout"
                      className="inline-flex h-[36px] items-center rounded-full border border-[#d2d2d7] bg-white p-0.5"
                    >
                      <button
                        type="button"
                        onClick={() => setViewMode('list')}
                        aria-pressed={viewMode === 'list'}
                        aria-label="Compact list view"
                        className={`inline-flex h-[30px] items-center gap-1 rounded-full px-2.5 text-[12px] whitespace-nowrap cursor-pointer transition-colors ${
                          viewMode === 'list'
                            ? 'bg-[#1d1d1f] font-medium text-white'
                            : 'text-[#6e6e73] hover:text-[#1d1d1f]'
                        }`}
                      >
                        <List className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>List</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setViewMode('cards')}
                        aria-pressed={viewMode === 'cards'}
                        aria-label="Card view"
                        className={`inline-flex h-[30px] items-center gap-1 rounded-full px-2.5 text-[12px] whitespace-nowrap cursor-pointer transition-colors ${
                          viewMode === 'cards'
                            ? 'bg-[#1d1d1f] font-medium text-white'
                            : 'text-[#6e6e73] hover:text-[#1d1d1f]'
                        }`}
                      >
                        <LayoutGrid className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Cards</span>
                      </button>
                    </div>
                  </div>
                </div>

                {loading ? (
                  <p className="mt-8 text-[14px] text-[#7a7a7a]">Loading...</p>
                ) : filteredBusinesses.length === 0 ? (
                  <div className="mt-6 rounded-[18px] border border-[#e0e0e0] bg-white p-8 text-center">
                    <p className="text-[15px] font-medium text-[#1d1d1f]">
                      No catering businesses found
                    </p>
                    <p className="mt-1 text-[13px] text-[#7a7a7a]">
                      Click Add or Import JSON to create your first catering slip.
                    </p>
                  </div>
                ) : (
                  <>
                    {viewMode === 'list' ? (
                      <div className="mt-4 overflow-hidden rounded-[14px] border border-[#e0e0e0] bg-white">
                        <div className="hidden md:grid md:grid-cols-[minmax(0,1fr)_175px_110px_56px_370px] items-center gap-3 border-b border-[#efefef] bg-[#fafafc] px-4 py-2 text-[12px] font-medium text-[#6e6e73]">
                          <span>Business</span>
                          <span>Menu</span>
                          <span>Updated</span>
                          <span>Status</span>
                          <span className="text-right">Actions</span>
                        </div>

                        <ul className="divide-y divide-[#f0f0f0]">
                          {filteredBusinesses.map((biz) => {
                            const menuSummary =
                              biz.catalogType === 'bulk'
                                ? `${biz.bulkItems?.length ?? 0} bulk · Mode ${biz.operatingMode}`
                                : biz.catalogType === 'hybrid'
                                  ? `${biz.packages.length} tiers · ${biz.dishes.length + (biz.bulkItems?.length ?? 0)} items`
                                  : `${biz.packages.length} tiers · ${biz.dishes.length} dishes`;
                            const activityMs = biz.updatedAtMs ?? biz.createdAtMs;

                            return (
                              <li
                                key={biz.slug}
                                className="px-4 py-2.5 transition-colors hover:bg-[#fafafc]"
                              >
                                <div className="flex flex-col gap-2 md:grid md:grid-cols-[minmax(0,1fr)_175px_110px_56px_370px] md:items-center md:gap-3">
                                  {/* Business Name + Slug/City */}
                                  <div className="min-w-0">
                                    <div className="flex items-baseline justify-between gap-2 md:block">
                                      <p className="truncate text-[14px] font-semibold leading-[1.3] text-[#1d1d1f]">
                                        {biz.brandName}
                                      </p>
                                      <span
                                        className={`shrink-0 text-[12px] font-medium md:hidden ${
                                          biz.isPublished
                                            ? 'text-[#15803d]'
                                            : 'text-[#7a7a7a]'
                                        }`}
                                      >
                                        {biz.isPublished ? 'Live' : 'Draft'}
                                      </span>
                                    </div>
                                    <p className="mt-0.5 truncate text-[12px] text-[#6e6e73]">
                                      /{biz.slug} · {biz.city}
                                      <span className="md:hidden">
                                        {' '}
                                        · {menuSummary}
                                        {activityMs
                                          ? ` · ${formatAddedDate(activityMs)}`
                                          : ''}
                                      </span>
                                    </p>
                                  </div>

                                  {/* Menu Summary (Desktop) */}
                                  <span className="hidden md:block truncate text-[12.5px] text-[#555559] tabular-nums">
                                    {menuSummary}
                                  </span>

                                  {/* Updated / Created Date (Desktop) */}
                                  <span
                                    title={formatAddedDateTime(activityMs)}
                                    className="hidden md:block truncate text-[12.5px] text-[#6e6e73] tabular-nums"
                                  >
                                    {formatAddedDate(activityMs)}
                                  </span>

                                  {/* Status (Desktop) */}
                                  <span
                                    className={`hidden md:block text-[12.5px] font-medium ${
                                      biz.isPublished
                                        ? 'text-[#15803d]'
                                        : 'text-[#7a7a7a]'
                                    }`}
                                  >
                                    {biz.isPublished ? 'Live' : 'Draft'}
                                  </span>

                                  {/* Actions */}
                                  <div className="flex items-center justify-end gap-1.5 shrink-0">
                                    <button
                                      type="button"
                                      onClick={() => setEditingSlug(biz.slug)}
                                      className="sa-press inline-flex h-[30px] items-center justify-center rounded-full bg-[#0066cc] px-3 text-[12px] font-medium text-white whitespace-nowrap cursor-pointer"
                                    >
                                      Edit
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => openThemeModal(biz)}
                                      className="sa-press inline-flex h-[30px] items-center gap-1 rounded-full border border-[#e0e0e0] bg-white px-2.5 text-[12px] text-[#1d1d1f] whitespace-nowrap cursor-pointer hover:bg-[#f0f0f3]"
                                    >
                                      <Palette
                                        className="h-3.5 w-3.5 text-[#0066cc]"
                                        aria-hidden="true"
                                      />
                                      <span>Theme</span>
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => openSectionsModal(biz)}
                                      className="sa-press inline-flex h-[30px] items-center gap-1 rounded-full border border-[#e0e0e0] bg-white px-2.5 text-[12px] text-[#1d1d1f] whitespace-nowrap cursor-pointer hover:bg-[#f0f0f3]"
                                    >
                                      <SlidersHorizontal
                                        className="h-3.5 w-3.5 text-[#0066cc]"
                                        aria-hidden="true"
                                      />
                                      <span>Sections</span>
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => void copySlipLink(biz.slug)}
                                      aria-label={`Copy link for ${biz.brandName}`}
                                      className="inline-flex h-[30px] items-center gap-1 rounded-full px-2 text-[12px] text-[#0066cc] hover:bg-[#f0f6ff] whitespace-nowrap cursor-pointer"
                                    >
                                      {copiedSlug === biz.slug ? (
                                        <>
                                          <Check
                                            className="h-3.5 w-3.5"
                                            aria-hidden="true"
                                          />
                                          <span>Copied</span>
                                        </>
                                      ) : (
                                        <>
                                          <Copy
                                            className="h-3.5 w-3.5"
                                            aria-hidden="true"
                                          />
                                          <span>Copy</span>
                                        </>
                                      )}
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        onNavigateToCustomerSlip(biz.slug)
                                      }
                                      aria-label={`Open ${biz.brandName} customer slip`}
                                      className="inline-flex h-[30px] items-center gap-1 rounded-full px-2 text-[12px] text-[#333333] hover:bg-[#f5f5f7] hover:text-[#0066cc] whitespace-nowrap cursor-pointer"
                                    >
                                      <span>Open</span>
                                      <ExternalLink
                                        className="h-3.5 w-3.5"
                                        aria-hidden="true"
                                      />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setDeleteTarget(biz)}
                                      aria-label={`Delete ${biz.brandName}`}
                                      title={`Delete ${biz.brandName}`}
                                      className="inline-flex h-[30px] w-[30px] items-center justify-center rounded-full text-[#7a7a7a] hover:bg-[#fff5f5] hover:text-[#b42318] cursor-pointer"
                                    >
                                      <Trash2
                                        className="h-3.5 w-3.5"
                                        aria-hidden="true"
                                      />
                                    </button>
                                  </div>
                                </div>
                              </li>
                            );
                          })}
                        </ul>
                      </div>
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
                                <span
                                  className={`shrink-0 text-[12px] font-medium ${
                                    biz.isPublished
                                      ? 'text-[#15803d]'
                                      : 'text-[#7a7a7a]'
                                  }`}
                                >
                                  {biz.isPublished ? 'Live' : 'Draft'}
                                </span>
                              </div>

                              <p className="mt-1 text-[13px] text-[#7a7a7a] tabular-nums">
                                {biz.city} · Mode {biz.operatingMode} ·{' '}
                                {
                                  resolveSlipTheme(
                                    biz.themePreset,
                                    biz.customAccent
                                  ).name
                                }{' '}
                                · {biz.packages.length} tiers ·{' '}
                                {biz.dishes.length} dishes
                              </p>

                              <p className="mt-1.5 truncate text-[12px] text-[#333333]">
                                /{biz.slug}
                                {biz.updatedAtMs ?? biz.createdAtMs
                                  ? ` · Updated ${formatAddedDate(biz.updatedAtMs ?? biz.createdAtMs)}`
                                  : ''}
                              </p>
                            </div>

                            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#f0f0f0] pt-3.5">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => setEditingSlug(biz.slug)}
                                  className="sa-press inline-flex h-[34px] items-center justify-center rounded-full bg-[#0066cc] px-3.5 text-[13px] text-white whitespace-nowrap cursor-pointer"
                                >
                                  Edit
                                </button>
                                <button
                                  type="button"
                                  onClick={() => openThemeModal(biz)}
                                  className="sa-press inline-flex h-[34px] items-center gap-1.5 rounded-full border border-[#e0e0e0] bg-[#fafafc] px-3 text-[12.5px] text-[#1d1d1f] whitespace-nowrap cursor-pointer hover:bg-[#f0f0f3]"
                                >
                                  <Palette
                                    className="h-3.5 w-3.5 text-[#0066cc]"
                                    aria-hidden="true"
                                  />
                                  <span>Theme</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => openSectionsModal(biz)}
                                  className="sa-press inline-flex h-[34px] items-center gap-1.5 rounded-full border border-[#e0e0e0] bg-[#fafafc] px-3 text-[12.5px] text-[#1d1d1f] whitespace-nowrap cursor-pointer hover:bg-[#f0f0f3]"
                                >
                                  <SlidersHorizontal
                                    className="h-3.5 w-3.5 text-[#0066cc]"
                                    aria-hidden="true"
                                  />
                                  <span>Sections</span>
                                </button>
                              </div>

                              <div className="flex items-center gap-3 text-[13px]">
                                <button
                                  type="button"
                                  onClick={() => void copySlipLink(biz.slug)}
                                  className="inline-flex items-center gap-1 text-[#0066cc] hover:underline whitespace-nowrap cursor-pointer"
                                >
                                  {copiedSlug === biz.slug ? (
                                    <>
                                      <Check
                                        className="h-3.5 w-3.5"
                                        aria-hidden="true"
                                      />
                                      <span>Copied</span>
                                    </>
                                  ) : (
                                    <>
                                      <Copy
                                        className="h-3.5 w-3.5"
                                        aria-hidden="true"
                                      />
                                      <span>Copy</span>
                                    </>
                                  )}
                                </button>

                                <button
                                  type="button"
                                  onClick={() =>
                                    onNavigateToCustomerSlip(biz.slug)
                                  }
                                  className="inline-flex items-center gap-1 text-[#333333] hover:text-[#0066cc] whitespace-nowrap cursor-pointer"
                                >
                                  <span>Open</span>
                                  <ExternalLink
                                    className="h-3.5 w-3.5"
                                    aria-hidden="true"
                                  />
                                </button>

                                <button
                                  type="button"
                                  onClick={() => setDeleteTarget(biz)}
                                  aria-label={`Delete ${biz.brandName}`}
                                  title={`Delete ${biz.brandName}`}
                                  className="inline-flex h-[32px] w-[32px] items-center justify-center rounded-full text-[#7a7a7a] hover:bg-[#fff5f5] hover:text-[#b42318] cursor-pointer"
                                >
                                  <Trash2
                                    className="h-3.5 w-3.5"
                                    aria-hidden="true"
                                  />
                                </button>
                              </div>
                            </div>
                          </article>
                        ))}
                      </div>
                    )}

                    {hasMore && (
                      <div className="mt-6 flex justify-center">
                        <button
                          type="button"
                          disabled={loadingMore}
                          onClick={() => void handleLoadMore()}
                          className="sa-press inline-flex h-[38px] items-center justify-center rounded-full border border-[#d2d2d7] bg-white px-5 text-[13px] font-medium text-[#1d1d1f] hover:bg-[#f0f0f3] cursor-pointer disabled:opacity-60"
                        >
                          {loadingMore ? 'Loading...' : 'Load more businesses'}
                        </button>
                      </div>
                    )}
                  </>
                )}
              </>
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
                      setNewSlug(
                        e.target.value
                          .toLowerCase()
                          .replace(/[^a-z0-9]+/g, '-')
                          .replace(/^-+|-+$/g, '')
                          .slice(0, 54)
                      );
                    }
                  }}
                  className="mt-1 h-[40px] w-full rounded-[10px] border border-[#e0e0e0] px-3 text-[15px]"
                />
              </div>

              <div>
                <label className="block text-[13px] font-semibold">
                  Link Slug
                </label>
                <div className="mt-1 flex items-center rounded-[10px] border border-[#e0e0e0] px-3">
                  <span className="text-[13px] text-[#7a7a7a]">/</span>
                  <input
                    type="text"
                    required
                    maxLength={54}
                    placeholder="royal-spice"
                    value={newSlug}
                    onChange={(e) => {
                      setSlugTouched(true);
                      setNewSlug(
                        e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '')
                      );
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
                  <label className="block text-[13px] font-semibold">
                    Phone
                  </label>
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
                  className="sa-press inline-flex h-[38px] items-center justify-center rounded-full bg-[#0066cc] px-5 text-[14px] text-white cursor-pointer disabled:opacity-60"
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
                  v === 'utility'
                    ? `1.5px solid ${t.slipBorder}`
                    : `1px solid ${t.slipBorder}`;
                const outerRadius =
                  v === 'apple' || v === 'material' || v === 'bento'
                    ? 13
                    : v === 'swiss' || v === 'utility'
                      ? 5
                      : 9;
                const outerShadow =
                  v === 'material'
                    ? '0 2px 6px rgba(0, 0, 0, 0.06)'
                    : v === 'fluent'
                      ? '0 2px 8px rgba(15, 23, 42, 0.06)'
                      : undefined;
                const cardBorder = `1px solid ${t.slipBorder}`;
                const cardRadius =
                  v === 'apple' || v === 'material' || v === 'bento'
                    ? 9
                    : v === 'swiss' || v === 'utility'
                      ? 4
                      : 7;
                const cardShadow = undefined;
                const btnRadius =
                  v === 'apple' || v === 'material' ? 9999 : 5;

                const titleStyle: CSSProperties = {
                  color: t.inkPrimary,
                  fontFamily:
                    v === 'editorial'
                      ? "'Newsreader', Georgia, serif"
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
                    <div
                      className="w-full overflow-hidden p-2"
                      style={{
                        backgroundColor: t.deskBg,
                        border: outerBorder,
                        borderRadius: outerRadius,
                        boxShadow: outerShadow,
                      }}
                    >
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
                              borderRadius: btnRadius,
                            }}
                          >
                            Send
                          </span>
                        </div>
                        <div className="mt-1.5 flex items-center gap-1">
                          <span
                            className="h-[5px] flex-1 rounded-full"
                            style={{
                              backgroundColor: t.slipDivider,
                            }}
                          />
                          <span
                            className="h-[10px] w-[22px]"
                            style={{
                              backgroundColor: t.accent,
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
                      resolveSlipTheme(draftThemePreset, draftCustomAccent)
                        .accent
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

            <div className="mt-5 flex shrink-0 items-center justify-end gap-2">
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

      {/* Section Customizer Modal (Superadmin quick access) */}
      {sectionsModalBusiness && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Customize sections for ${sectionsModalBusiness.brandName}`}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onClick={() => setSectionsModalSlug(null)}
        >
          <div
            className="flex max-h-[90vh] w-full max-w-[780px] flex-col rounded-[18px] border border-[#e0e0e0] bg-[#f5f5f7] p-5 text-[#1d1d1f]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex shrink-0 items-center justify-between gap-3">
              <div className="min-w-0">
                <h2 className="sa-display truncate text-[19px] font-semibold">
                  Sections · {sectionsModalBusiness.brandName}
                </h2>
                <p className="truncate text-[12px] text-[#6e6e73]">
                  /{sectionsModalBusiness.slug}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSectionsModalSlug(null)}
                aria-label="Close section customizer"
                className="sa-press flex h-[32px] w-[32px] shrink-0 items-center justify-center rounded-full border border-[#e0e0e0] bg-white text-[#1d1d1f] cursor-pointer"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="mt-4 flex-1 overflow-y-auto pr-0.5">
              <SectionCustomizerCard
                slipSections={draftSections}
                onChange={setDraftSections}
                options={draftQuickOptions}
                onChangeOptions={(patch) =>
                  setDraftQuickOptions((prev) => ({ ...prev, ...patch }))
                }
                {...(() => {
                  const t = resolveSlipTheme(
                    sectionsModalBusiness.themePreset,
                    sectionsModalBusiness.customAccent
                  );
                  return {
                    previewSurface: t.slipSurface,
                    previewInk: t.inkPrimary,
                    previewSubInk: t.inkSecondary,
                    previewBorder: t.slipBorder,
                    previewAccent: t.accent,
                  };
                })()}
              />
            </div>

            <div className="mt-4 flex shrink-0 items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setSectionsModalSlug(null)}
                className="h-[38px] rounded-full px-4 text-[14px] text-[#6e6e73] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => void handleApplySections()}
                className="sa-press inline-flex h-[38px] items-center justify-center rounded-full bg-[#0066cc] px-5 text-[14px] text-white cursor-pointer disabled:opacity-60"
              >
                {saving ? 'Saving...' : 'Apply Sections'}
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

            <div className="mt-3.5 rounded-[12px] border border-[#e5e5ea] bg-[#f5f5f7] p-3 space-y-2.5">
              <p className="text-[12.5px] leading-[1.4] text-[#555559]">
                Copy or download the AI prompt, attach the caterer&apos;s PDF or raw menu in any AI, then paste the JSON below.
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => void handleCopyAiPrompt()}
                  className="sa-press inline-flex h-[32px] items-center gap-1.5 rounded-full bg-[#1d1d1f] px-3.5 text-[12px] font-medium text-white hover:bg-[#333336] whitespace-nowrap cursor-pointer"
                >
                  {copiedAiPrompt ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-[#6ee7b7]" aria-hidden="true" />
                      <span>Prompt Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Copy AI Prompt</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={downloadMenuslipAiPrompt}
                  className="sa-press inline-flex h-[32px] items-center gap-1.5 rounded-full bg-white border border-[#d2d2d7] px-3 text-[12px] font-medium text-[#1d1d1f] hover:bg-[#fafafc] whitespace-nowrap cursor-pointer"
                >
                  <Download className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Prompt .txt</span>
                </button>
              </div>
            </div>

            <form onSubmit={handleImportJson} className="mt-3.5 space-y-3">
              <textarea
                rows={10}
                value={importJsonText}
                onChange={(e) => {
                  setImportJsonText(e.target.value);
                  if (importError) setImportError(null);
                  if (importWarnings.length > 0) {
                    setImportWarnings([]);
                    setPendingImportBusiness(null);
                  }
                }}
                placeholder="Paste business JSON here..."
                aria-label="Business JSON code"
                spellCheck={false}
                className="w-full rounded-[12px] border border-[#d2d2d7] bg-[#fafafc] p-3 font-mono text-[12px] leading-[1.45] text-[#1d1d1f] placeholder:text-[#86868b]"
              />

              {importError && (
                <p role="alert" className="text-[13px] text-[#d70015]">
                  {importError}
                </p>
              )}

              {importWarnings.length > 0 && pendingImportBusiness && (
                <div
                  role="alert"
                  className="rounded-[12px] border border-[#f5d0a9] bg-[#fff8eb] p-3 text-[12.5px] leading-[1.45] text-[#7c4a03] space-y-1.5"
                >
                  <p className="font-semibold">Check before importing:</p>
                  <ul className="list-disc pl-4 space-y-1">
                    {importWarnings.map((w, idx) => (
                      <li key={idx}>{w}</li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setImportModalOpen(false);
                    setImportWarnings([]);
                    setPendingImportBusiness(null);
                  }}
                  className="h-[38px] rounded-full px-4 text-[14px] text-[#7a7a7a] cursor-pointer"
                >
                  Cancel
                </button>
                {pendingImportBusiness ? (
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => void commitImportedBusiness(pendingImportBusiness)}
                    className="sa-press inline-flex h-[38px] items-center justify-center rounded-full bg-[#1d1d1f] px-5 text-[14px] text-white cursor-pointer disabled:opacity-60"
                  >
                    {saving ? 'Importing...' : 'Import Anyway'}
                  </button>
                ) : (
                  <button
                    type="submit"
                    disabled={saving}
                    className="sa-press inline-flex h-[38px] items-center justify-center rounded-full bg-[#0066cc] px-5 text-[14px] text-white cursor-pointer disabled:opacity-60"
                  >
                    {saving ? 'Importing...' : 'Import & Open'}
                  </button>
                )}
              </div>
            </form>
          </div>
        </div>
      )}

      <TentBusinessImportModal
        open={tentImportModalOpen}
        existingBusinesses={businesses}
        saving={saving}
        onImport={commitImportedBusiness}
        onClose={() => setTentImportModalOpen(false)}
      />

      {/* Delete Business Confirmation Modal */}
      {deleteTarget && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Delete ${deleteTarget.brandName}`}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onClick={() => !saving && setDeleteTarget(null)}
        >
          <div
            className="w-full max-w-[420px] rounded-[18px] border border-[#e0e0e0] bg-white p-5 text-[#1d1d1f]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="sa-display text-[18px] font-semibold text-[#1d1d1f]">
                  Delete &ldquo;{deleteTarget.brandName}&rdquo;?
                </h2>
                <p className="mt-1 text-[13px] text-[#6e6e73]">
                  /{deleteTarget.slug}
                </p>
              </div>
              <button
                type="button"
                disabled={saving}
                onClick={() => setDeleteTarget(null)}
                aria-label="Close delete confirmation"
                className="sa-press flex h-[32px] w-[32px] shrink-0 items-center justify-center rounded-full bg-[#f5f5f7] text-[#1d1d1f] cursor-pointer disabled:opacity-50"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <p className="mt-3 text-[13px] leading-[1.45] text-[#555559]">
              This permanently removes the catering slip, its dishes, gallery photos, and manager access. This action cannot be undone.
            </p>

            <div className="mt-5 flex items-center justify-end gap-2">
              <button
                type="button"
                disabled={saving}
                onClick={() => setDeleteTarget(null)}
                className="h-[38px] rounded-full px-4 text-[14px] text-[#7a7a7a] hover:text-[#1d1d1f] cursor-pointer disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => void handleDeleteBusiness(deleteTarget.slug)}
                className="sa-press inline-flex h-[38px] items-center justify-center rounded-full bg-[#b42318] px-5 text-[14px] font-medium text-white hover:bg-[#991b1b] cursor-pointer disabled:opacity-60"
              >
                {saving ? 'Deleting...' : 'Delete Business'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Landing Page Demo Links Modal */}
      {demoLinksModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Landing Page Demo Links"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onClick={() => !savingDemoLinks && setDemoLinksModalOpen(false)}
        >
          <div
            className="w-full max-w-[500px] rounded-[18px] border border-[#e0e0e0] bg-white p-5 text-[#1d1d1f]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="sa-display text-[18px] font-semibold text-[#1d1d1f]">
                  Landing Page Demo Links
                </h2>
                <p className="mt-1 text-[13px] text-[#6e6e73]">
                  Pick a live business or paste any link to show on the home page Demo buttons.
                </p>
              </div>
              <button
                type="button"
                disabled={savingDemoLinks}
                onClick={() => setDemoLinksModalOpen(false)}
                aria-label="Close demo links"
                className="sa-press flex h-[32px] w-[32px] shrink-0 items-center justify-center rounded-full bg-[#f5f5f7] text-[#1d1d1f] cursor-pointer disabled:opacity-50"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="mt-4 space-y-4">
              {/* Caterer Demo */}
              <div className="rounded-[12px] border border-[#e5e5ea] bg-[#fafafa] p-3.5 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <label className="text-[13px] font-semibold text-[#1d1d1f]">
                    Caterer Demo Link
                  </label>
                  {draftDemoLinks.catererDemoUrl.trim() && (
                    <a
                      href={draftDemoLinks.catererDemoUrl.trim()}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-[12px] font-medium text-[#0066cc] hover:underline"
                    >
                      <span>Open</span>
                      <ExternalLink className="h-3 w-3" aria-hidden="true" />
                    </a>
                  )}
                </div>
                <select
                  aria-label="Pick caterer business"
                  value={
                    businesses.some(
                      (b) => `/${b.slug}` === draftDemoLinks.catererDemoUrl.trim()
                    )
                      ? draftDemoLinks.catererDemoUrl.trim()
                      : ''
                  }
                  onChange={(e) => {
                    if (e.target.value) {
                      setDraftDemoLinks((prev) => ({
                        ...prev,
                        catererDemoUrl: e.target.value,
                      }));
                    }
                  }}
                  className="h-[38px] w-full rounded-[10px] border border-[#d2d2d7] bg-white px-3 text-[13px] text-[#1d1d1f]"
                >
                  <option value="">-- Choose from Caterer businesses --</option>
                  {businesses
                    .filter((b) => b.businessType !== 'tent-decor')
                    .map((b) => (
                      <option key={b.slug} value={`/${b.slug}`}>
                        {b.brandName} (/{b.slug})
                      </option>
                    ))}
                </select>
                <input
                  type="text"
                  value={draftDemoLinks.catererDemoUrl}
                  onChange={(e) =>
                    setDraftDemoLinks((prev) => ({
                      ...prev,
                      catererDemoUrl: e.target.value,
                    }))
                  }
                  placeholder="/jaina-mohan-caterers or https://..."
                  className="h-[38px] w-full rounded-[10px] border border-[#d2d2d7] bg-white px-3 text-[13px] text-[#1d1d1f] placeholder:text-[#86868b]"
                />
              </div>

              {/* Tent & Decor Demo */}
              <div className="rounded-[12px] border border-[#e5e5ea] bg-[#fafafa] p-3.5 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <label className="text-[13px] font-semibold text-[#1d1d1f]">
                    Tent &amp; Decor Demo Link
                  </label>
                  {draftDemoLinks.tentDemoUrl.trim() && (
                    <a
                      href={draftDemoLinks.tentDemoUrl.trim()}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-[12px] font-medium text-[#0066cc] hover:underline"
                    >
                      <span>Open</span>
                      <ExternalLink className="h-3 w-3" aria-hidden="true" />
                    </a>
                  )}
                </div>
                <select
                  aria-label="Pick tent and decor business"
                  value={
                    businesses.some(
                      (b) => `/${b.slug}` === draftDemoLinks.tentDemoUrl.trim()
                    )
                      ? draftDemoLinks.tentDemoUrl.trim()
                      : ''
                  }
                  onChange={(e) => {
                    if (e.target.value) {
                      setDraftDemoLinks((prev) => ({
                        ...prev,
                        tentDemoUrl: e.target.value,
                      }));
                    }
                  }}
                  className="h-[38px] w-full rounded-[10px] border border-[#d2d2d7] bg-white px-3 text-[13px] text-[#1d1d1f]"
                >
                  <option value="">-- Choose from Tent &amp; Decor businesses --</option>
                  {businesses
                    .filter((b) => b.businessType === 'tent-decor')
                    .map((b) => (
                      <option key={b.slug} value={`/${b.slug}`}>
                        {b.brandName} (/{b.slug})
                      </option>
                    ))}
                </select>
                <input
                  type="text"
                  value={draftDemoLinks.tentDemoUrl}
                  onChange={(e) =>
                    setDraftDemoLinks((prev) => ({
                      ...prev,
                      tentDemoUrl: e.target.value,
                    }))
                  }
                  placeholder="/radha-krishna-tent or https://..."
                  className="h-[38px] w-full rounded-[10px] border border-[#d2d2d7] bg-white px-3 text-[13px] text-[#1d1d1f] placeholder:text-[#86868b]"
                />
              </div>

              {demoLinksError && (
                <p role="alert" className="text-[13px] text-[#b42318]">
                  {demoLinksError}
                </p>
              )}
              {demoLinksSaved && (
                <p className="text-[13px] font-medium text-[#167c3b]">
                  Demo links saved and live on home page.
                </p>
              )}
            </div>

            <div className="mt-5 flex items-center justify-end gap-2">
              <button
                type="button"
                disabled={savingDemoLinks}
                onClick={() => setDemoLinksModalOpen(false)}
                className="h-[38px] rounded-full px-4 text-[14px] text-[#7a7a7a] hover:text-[#1d1d1f] cursor-pointer disabled:opacity-50"
              >
                Close
              </button>
              <button
                type="button"
                disabled={savingDemoLinks}
                onClick={async () => {
                  setSavingDemoLinks(true);
                  setDemoLinksError(null);
                  setDemoLinksSaved(false);
                  try {
                    const saved = await saveLandingDemoLinks(draftDemoLinks);
                    setDemoLinks(saved);
                    setDraftDemoLinks(saved);
                    setDemoLinksSaved(true);
                  } catch (err) {
                    setDemoLinksError(
                      formatFriendlyError(err, 'Could not save demo links.')
                    );
                  } finally {
                    setSavingDemoLinks(false);
                  }
                }}
                className="sa-press inline-flex h-[38px] items-center justify-center rounded-full bg-[#0066cc] px-5 text-[14px] font-medium text-white hover:bg-[#0077ed] cursor-pointer disabled:opacity-60"
              >
                {savingDemoLinks ? 'Saving...' : 'Save Demo Links'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
