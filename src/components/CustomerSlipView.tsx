import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { FileDown, X } from 'lucide-react';
import { AddOnSelector } from './AddOnSelector';
import { BulkItemSelector } from './BulkItemSelector';
import { DishSelector } from './DishSelector';
import { PackageSelector } from './PackageSelector';
import { ReceiptDrawer } from './ReceiptDrawer';
import { SlipHeaderAndEvent } from './SlipHeaderAndEvent';
import { StickySlipBar } from './StickySlipBar';
import { calculateEstimate, isBulkOrderActive } from '../lib/calculator';
import { getSlipStrings } from '../lib/slipI18n';
import {
  isDishAllowedInPackage,
  isUnlimitedSlotLimit,
  parseBulkVariantKey,
  resolveSlipSections,
} from '../lib/slipSections';
import { ensureThemeFontLoaded } from '../lib/themeFonts';
import { buildSlipThemeVars, resolveLayoutVariant, resolveSlipTheme } from '../lib/themes';
import { LiquidGlassFilter } from './LiquidGlassFilter';

const SlipPhotosPage = lazy(() => import('./SlipPhotosPage'));
import {
  buildShareableUrl,
  clearPersistedSelection,
  configHasNonVegOrEgg,
  getCleanSlipUrlTarget,
  getDefaultDietForConfig,
  getDefaultSelection,
  parseInitialStateFromUrl,
  persistSelectionToLocalStorage,
} from '../lib/urlState';
import {
  buildCatererWhatsAppHref,
  buildGroupWhatsAppShareHref,
  buildStructuredSummary,
} from '../lib/whatsapp';
import { fetchMenuSubmission } from '../lib/submissionStore';
import { generateBrandedMenuPdf } from '../lib/pdfGenerator';
import type {
  CatererBusiness,
  DishItem,
  EventContext,
  MenuSlipSubmission,
  OrderMode,
  SelectionState,
} from '../types/menuslip';

interface CustomerSlipViewProps {
  business: CatererBusiness;
  showingCachedOffline?: boolean;
}

export function CustomerSlipView({
  business,
  showingCachedOffline = false,
}: CustomerSlipViewProps) {
  // Always enforce the business's configured operatingMode (never overridable via URL)
  const effectiveConfig = business;

  const isPhotosUrl = () => {
    const cleanPath = window.location.pathname.replace(/\/+$/, '');
    const params = new URLSearchParams(window.location.search);
    return cleanPath.endsWith('/photos') || params.get('view') === 'photos';
  };

  const loadedSlugRef = useRef<string>(business.slug);

  const [selection, setSelection] = useState<SelectionState>(() => {
    const parsed = parseInitialStateFromUrl(
      window.location.search,
      window.location.hash,
      business,
      business.slug
    );
    if (parsed.consumedUrlParams) {
      persistSelectionToLocalStorage(parsed.selection, business.slug);
      try {
        window.history.replaceState(
          null,
          '',
          getCleanSlipUrlTarget(business.slug)
        );
      } catch {
        // Ignore history errors
      }
    }
    return parsed.selection;
  });
  // Remember dishes the customer explicitly chose so comparing packages or diets doesn't permanently wipe them
  const dishMemoryRef = useRef<string[]>(selection.selectedDishIds);
  const [photosPageOpen, setPhotosPageOpen] = useState<boolean>(() =>
    isPhotosUrl()
  );
  const [receiptOpen, setReceiptOpen] = useState(false);
  const [receiptFocusDetails, setReceiptFocusDetails] = useState(false);
  const [copiedState, setCopiedState] = useState<'none' | 'link' | 'text'>('none');
  const [confirmReset, setConfirmReset] = useState(false);
  const [codeLookup, setCodeLookup] = useState<{
    loading: boolean;
    code: string;
    submission: MenuSlipSubmission | null;
    notFound?: boolean;
  } | null>(() => {
    if (typeof window === 'undefined') return null;
    const c = new URLSearchParams(window.location.search).get('code')?.trim();
    return c ? { loading: true, code: c, submission: null } : null;
  });

  useEffect(() => {
    if (!codeLookup?.code || !codeLookup.loading) return;
    let active = true;
    fetchMenuSubmission(business.slug, codeLookup.code)
      .then((sub) => {
        if (!active) return;
        setCodeLookup({
          loading: false,
          code: codeLookup.code,
          submission: sub,
          notFound: !sub,
        });
      })
      .catch(() => {
        if (!active) return;
        setCodeLookup({
          loading: false,
          code: codeLookup.code,
          submission: null,
          notFound: true,
        });
      });
    return () => {
      active = false;
    };
  }, [business.slug, codeLookup?.code, codeLookup?.loading]);

  useEffect(() => {
    const prevTitle = document.title;
    document.title = photosPageOpen
      ? `Photos · ${business.brandName}`
      : `${business.brandName} — Catering Menu`;
    return () => {
      document.title = prevTitle;
    };
  }, [business.brandName, photosPageOpen]);

  useEffect(() => {
    if (!confirmReset) return;
    const timer = window.setTimeout(() => setConfirmReset(false), 4000);
    return () => window.clearTimeout(timer);
  }, [confirmReset]);

  // Re-initialize only when navigating to a DIFFERENT business slug;
  // if the SAME business refreshes in the background (SWR), preserve all customer edits
  // and only prune any package/dish/add-on IDs that were removed in the fresh menu.
  useEffect(() => {
    if (business.slug !== loadedSlugRef.current) {
      loadedSlugRef.current = business.slug;
      const parsed = parseInitialStateFromUrl(
        window.location.search,
        window.location.hash,
        business,
        business.slug
      );
      if (parsed.consumedUrlParams) {
        persistSelectionToLocalStorage(parsed.selection, business.slug);
        try {
          window.history.replaceState(
            null,
            '',
            getCleanSlipUrlTarget(business.slug)
          );
        } catch {
          // Ignore
        }
      }
      setSelection(parsed.selection);
      dishMemoryRef.current = parsed.selection.selectedDishIds;
      setPhotosPageOpen(isPhotosUrl());
      return;
    }

    setSelection((prev) => {
      const validPkg = business.packages.some((p) => p.id === prev.packageId)
        ? prev.packageId
        : (business.packages[0]?.id ?? '');
      const validDishSet = new Set(business.dishes.map((d) => d.id));
      const validBulkMap = new Map((business.bulkItems ?? []).map((b) => [b.id, b]));
      const validAddOnSet = new Set(business.addOns.map((a) => a.id));
      const nextDishes = prev.selectedDishIds.filter((id) => validDishSet.has(id));
      const nextBulk = Object.fromEntries(
        Object.entries(prev.bulkQuantities ?? {}).filter(([k, v]) => {
          if (v <= 0) return false;
          const { itemId, variantId } = parseBulkVariantKey(k);
          const item = validBulkMap.get(itemId);
          if (!item) return false;
          if (variantId) return Boolean(item.variants?.some((vr) => vr.id === variantId));
          return !(item.variants && item.variants.length > 0);
        })
      );
      const nextAddOns = prev.selectedAddOnIds.filter((id) => validAddOnSet.has(id));
      const nextUnits = Object.fromEntries(
        Object.entries(prev.unitAddOnQuantities).filter(
          ([k, v]) => validAddOnSet.has(k) && v > 0
        )
      );
      const hasNonVegOrEgg = configHasNonVegOrEgg(business);
      const nextDiet =
        !hasNonVegOrEgg && prev.context.diet === 'veg-nonveg'
          ? getDefaultDietForConfig(business)
          : prev.context.diet;
      const nextOrderMode: OrderMode =
        business.catalogType === 'bulk'
          ? 'bulk'
          : business.catalogType === 'hybrid'
            ? prev.orderMode ?? 'packages'
            : 'packages';

      const changed =
        validPkg !== prev.packageId ||
        nextOrderMode !== (prev.orderMode ?? 'packages') ||
        nextDiet !== prev.context.diet ||
        nextDishes.length !== prev.selectedDishIds.length ||
        Object.keys(nextBulk).length !==
          Object.keys(prev.bulkQuantities ?? {}).length ||
        nextAddOns.length !== prev.selectedAddOnIds.length ||
        Object.keys(nextUnits).length !==
          Object.keys(prev.unitAddOnQuantities).length;

      if (!changed) return prev;
      return {
        ...prev,
        packageId: validPkg,
        orderMode: nextOrderMode,
        context: { ...prev.context, diet: nextDiet },
        selectedDishIds: nextDishes,
        bulkQuantities: nextBulk,
        selectedAddOnIds: nextAddOns,
        unitAddOnQuantities: nextUnits,
      };
    });
  }, [business]);

  useEffect(() => {
    const handlePopState = () => {
      setPhotosPageOpen(isPhotosUrl());
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const resolvedTheme = useMemo(
    () => resolveSlipTheme(business.themePreset, business.customAccent),
    [business.themePreset, business.customAccent]
  );

  const themeVars = useMemo(
    () => buildSlipThemeVars(business.themePreset, business.customAccent),
    [business.themePreset, business.customAccent]
  );

  useEffect(() => {
    ensureThemeFontLoaded(resolvedTheme.styleVariant);
  }, [resolvedTheme.styleVariant]);

  useEffect(() => {
    const prevBg = document.documentElement.style.backgroundColor;
    document.documentElement.style.backgroundColor = resolvedTheme.deskBg;
    return () => {
      document.documentElement.style.backgroundColor = prevBg;
    };
  }, [resolvedTheme.deskBg]);

  const sections = useMemo(
    () => resolveSlipSections(effectiveConfig.slipSections),
    [effectiveConfig.slipSections]
  );

  const effectiveSelection = useMemo<SelectionState>(() => {
    const defaultDiet = getDefaultDietForConfig(effectiveConfig);
    const hasBulkItems = (effectiveConfig.bulkItems?.length ?? 0) > 0;
    let nextOrderMode: OrderMode = selection.orderMode ?? 'packages';
    if (effectiveConfig.catalogType === 'bulk') {
      nextOrderMode = 'bulk';
    } else if (effectiveConfig.catalogType === 'hybrid') {
      if (!sections.showPackages && hasBulkItems) {
        nextOrderMode = 'bulk';
      } else if (!sections.showOrderModeTabs && sections.showPackages) {
        nextOrderMode = 'packages';
      }
    } else {
      nextOrderMode = 'packages';
    }

    const nextDiet = sections.showDietFilter ? selection.context.diet : defaultDiet;
    const nextGuestCount = sections.showGuestCount ? selection.context.guestCount : 1;
    const nextContext: EventContext = {
      ...selection.context,
      diet: nextDiet,
      guestCount: nextGuestCount,
      customDishRequest: sections.showCustomDishRequest
        ? selection.context.customDishRequest ?? ''
        : '',
      ...(sections.showGuestCount
        ? {}
        : { vegGuests: undefined, nonVegGuests: undefined }),
    };

    return {
      ...selection,
      orderMode: nextOrderMode,
      context: nextContext,
      selectedAddOnIds: sections.showAddOns ? selection.selectedAddOnIds : [],
      unitAddOnQuantities: sections.showAddOns ? selection.unitAddOnQuantities : {},
    };
  }, [effectiveConfig, selection, sections]);

  const activePackage = useMemo(
    () =>
      effectiveConfig.packages.find((p) => p.id === effectiveSelection.packageId) ??
      effectiveConfig.packages[0],
    [effectiveConfig.packages, effectiveSelection.packageId]
  );

  const estimate = useMemo(
    () => calculateEstimate(effectiveConfig, effectiveSelection),
    [effectiveConfig, effectiveSelection]
  );

  const shareUrl = useMemo(
    () => buildShareableUrl(effectiveSelection, business.slug),
    [effectiveSelection, business.slug]
  );

  useEffect(() => {
    if (!sections.showBottomBar && receiptOpen) {
      setReceiptOpen(false);
      setReceiptFocusDetails(false);
    }
  }, [sections.showBottomBar, receiptOpen]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setReceiptOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Persist edits silently in per-business localStorage without polluting the browser address bar
  useEffect(() => {
    persistSelectionToLocalStorage(selection, business.slug);
  }, [selection, business.slug]);

  const handleOpenPhotosPage = () => {
    const cleanPath = window.location.pathname.replace(/\/+$/, '');
    const params = new URLSearchParams(window.location.search);
    if (cleanPath === '/' && params.get('c')) {
      params.set('view', 'photos');
      window.history.pushState(null, '', `/?${params.toString()}`);
    } else {
      window.history.pushState(null, '', `/${business.slug}/photos`);
    }
    setPhotosPageOpen(true);
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  const handleClosePhotosPage = () => {
    const cleanPath = window.location.pathname.replace(/\/+$/, '');
    const params = new URLSearchParams(window.location.search);
    if (cleanPath === '/' && params.get('c')) {
      params.delete('view');
      window.history.replaceState(null, '', `/?${params.toString()}`);
    } else {
      window.history.replaceState(null, '', `/${business.slug}`);
    }
    setPhotosPageOpen(false);
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  const catererSummary = useMemo(
    () =>
      buildStructuredSummary(
        effectiveConfig,
        effectiveSelection,
        estimate,
        shareUrl,
        false
      ),
    [effectiveConfig, effectiveSelection, estimate, shareUrl]
  );

  const groupSummary = useMemo(
    () =>
      buildStructuredSummary(
        effectiveConfig,
        effectiveSelection,
        estimate,
        shareUrl,
        true
      ),
    [effectiveConfig, effectiveSelection, estimate, shareUrl]
  );

  const catererWhatsAppHref = useMemo(
    () => buildCatererWhatsAppHref(effectiveConfig.whatsappNumber, catererSummary),
    [effectiveConfig.whatsappNumber, catererSummary]
  );

  const groupShareWhatsAppHref = useMemo(
    () => buildGroupWhatsAppShareHref(groupSummary),
    [groupSummary]
  );

  const projectMemoryToPackageAndDiet = (
    memoryIds: string[],
    pkgId: string,
    diet: EventContext['diet']
  ): string[] => {
    const targetPkg =
      effectiveConfig.packages.find((p) => p.id === pkgId) ??
      effectiveConfig.packages[0];
    if (!targetPkg) return [];
    const allowedSlotMap = new Map(targetPkg.slots.map((s) => [s.categoryId, s]));
    const dishMap = new Map(effectiveConfig.dishes.map((d) => [d.id, d]));
    const perSlotCounter = new Map<string, number>();
    const nextDishIds: string[] = [];

    for (const id of memoryIds) {
      const dish = dishMap.get(id);
      if (!dish) continue;
      if (!isDishAllowedInPackage(dish, targetPkg.id)) continue;
      if (diet === 'veg' && dish.diet !== 'veg') continue;
      if (diet === 'jain' && (dish.diet !== 'veg' || !dish.jainAvailable)) {
        continue;
      }
      const slot = allowedSlotMap.get(dish.categoryId);
      if (!slot) continue;
      const count = perSlotCounter.get(slot.categoryId) ?? 0;
      if (
        effectiveConfig.dishBoundaryMode === 'strict' &&
        !isUnlimitedSlotLimit(slot.limit) &&
        count >= (slot.limit as number)
      ) {
        continue;
      }
      perSlotCounter.set(slot.categoryId, count + 1);
      nextDishIds.push(id);
    }

    return nextDishIds;
  };

  const handleUpdateContext = (patch: Partial<EventContext>) => {
    setSelection((prev) => {
      const nextContext = { ...prev.context, ...patch };
      let nextDishes = prev.selectedDishIds;

      if (patch.diet && patch.diet !== prev.context.diet) {
        nextDishes = projectMemoryToPackageAndDiet(
          dishMemoryRef.current,
          prev.packageId,
          patch.diet
        );
      }

      return {
        ...prev,
        context: nextContext,
        selectedDishIds: nextDishes,
      };
    });
  };

  const handleSelectPackage = (packageId: string) => {
    const targetPkg = effectiveConfig.packages.find((p) => p.id === packageId);
    if (!targetPkg) return;

    setSelection((prev) => {
      const nextDishIds = projectMemoryToPackageAndDiet(
        dishMemoryRef.current,
        packageId,
        prev.context.diet
      );
      const shouldBumpMin =
        Boolean(effectiveConfig.lockMinGuests) &&
        sections.showGuestCount &&
        (prev.orderMode ?? 'packages') !== 'bulk' &&
        prev.context.guestCount < targetPkg.minGuests;

      return {
        ...prev,
        packageId,
        context: shouldBumpMin
          ? {
              ...prev.context,
              guestCount: Math.max(1, targetPkg.minGuests),
              vegGuests: undefined,
              nonVegGuests: undefined,
            }
          : prev.context,
        selectedDishIds: nextDishIds,
      };
    });
  };

  const handleToggleDish = (dish: DishItem) => {
    if (!activePackage) return;
    if (!isDishAllowedInPackage(dish, activePackage.id)) return;
    setSelection((prev) => {
      const exists = prev.selectedDishIds.includes(dish.id);
      if (exists) {
        dishMemoryRef.current = dishMemoryRef.current.filter(
          (id) => id !== dish.id
        );
        return {
          ...prev,
          selectedDishIds: prev.selectedDishIds.filter((id) => id !== dish.id),
        };
      }

      if (effectiveConfig.dishBoundaryMode === 'strict') {
        const slot = activePackage.slots.find((s) => s.categoryId === dish.categoryId);
        if (slot && !isUnlimitedSlotLimit(slot.limit)) {
          const dishMap = new Map(effectiveConfig.dishes.map((d) => [d.id, d]));
          const currentCount = prev.selectedDishIds.filter((id) => {
            const d = dishMap.get(id);
            return (
              d &&
              d.categoryId === dish.categoryId &&
              isDishAllowedInPackage(d, activePackage.id)
            );
          }).length;
          if (currentCount >= (slot.limit as number)) {
            return prev;
          }
        }
      }

      if (!dishMemoryRef.current.includes(dish.id)) {
        dishMemoryRef.current = [...dishMemoryRef.current, dish.id];
      }

      return {
        ...prev,
        selectedDishIds: [...prev.selectedDishIds, dish.id],
      };
    });
  };

  const handleToggleAddOn = (id: string) => {
    setSelection((prev) => {
      const exists = prev.selectedAddOnIds.includes(id);
      return {
        ...prev,
        selectedAddOnIds: exists
          ? prev.selectedAddOnIds.filter((item) => item !== id)
          : [...prev.selectedAddOnIds, id],
      };
    });
  };

  const handleChangeOrderMode = (mode: OrderMode) => {
    setSelection((prev) => ({
      ...prev,
      orderMode: mode,
    }));
  };

  const handleChangeBulkQuantity = (itemId: string, nextQty: number) => {
    setSelection((prev) => {
      const updated = { ...(prev.bulkQuantities ?? {}) };
      if (nextQty <= 0) {
        delete updated[itemId];
      } else {
        updated[itemId] = nextQty;
      }
      return { ...prev, bulkQuantities: updated };
    });
  };

  const handleChangeUnitQuantity = (id: string, nextQty: number) => {
    setSelection((prev) => {
      const updated = { ...prev.unitAddOnQuantities };
      if (nextQty <= 0) {
        delete updated[id];
      } else {
        updated[id] = nextQty;
      }
      return { ...prev, unitAddOnQuantities: updated };
    });
  };

  const handleClearSlip = () => {
    if (!confirmReset) {
      setConfirmReset(true);
      return;
    }
    setConfirmReset(false);
    clearPersistedSelection(business.slug);
    dishMemoryRef.current = [];
    const defaults = getDefaultSelection(effectiveConfig);
    setSelection({
      ...defaults,
      selectedDishIds: [],
      bulkQuantities: {},
      selectedAddOnIds: [],
      unitAddOnQuantities: {},
    });
  };

  const copyToClipboard = async (text: string, kind: 'link' | 'text') => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedState(kind);
      window.setTimeout(() => setCopiedState('none'), 2200);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
      setCopiedState(kind);
      window.setTimeout(() => setCopiedState('none'), 2200);
    }
  };

  const variantClass =
    resolvedTheme.styleVariant === 'paper'
      ? ''
      : `slip-theme-${resolvedTheme.styleVariant}`;

  if (photosPageOpen) {
    return (
      <Suspense
        fallback={
          <div
            style={themeVars}
            className={`min-h-screen bg-[var(--desk-bg)] text-[var(--ink-primary)] ${variantClass}`}
          >
            <div className="h-[54px] border-b border-[var(--slip-border)] bg-[var(--slip-surface)]" />
            <div className="mx-auto max-w-[920px] px-4 py-6">
              <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 animate-pulse">
                <div className="aspect-[4/3] rounded-[8px] border border-[var(--slip-border)] bg-[var(--slip-surface)]" />
                <div className="aspect-[4/3] rounded-[8px] border border-[var(--slip-border)] bg-[var(--slip-surface)]" />
              </div>
            </div>
          </div>
        }
      >
        <SlipPhotosPage
          slug={business.slug}
          config={effectiveConfig}
          themeVars={themeVars}
          variantClass={variantClass}
          onBack={handleClosePhotosPage}
        />
      </Suspense>
    );
  }

  const strings = getSlipStrings(effectiveConfig.slipLanguage);
  const bulkModeActive = isBulkOrderActive(effectiveConfig, effectiveSelection);
  const currentOrderMode: OrderMode = bulkModeActive ? 'bulk' : 'packages';
  const showAnyTopSection =
    sections.showHeader ||
    (sections.showOrderModeTabs &&
      effectiveConfig.catalogType === 'hybrid' &&
      (effectiveConfig.bulkItems?.length ?? 0) > 0) ||
    sections.showGuestCount ||
    sections.showDietFilter;

  if (!bulkModeActive && !activePackage) {
    return (
      <div
        style={themeVars}
        className={`flex min-h-screen items-center justify-center bg-[var(--desk-bg)] px-5 text-[var(--ink-primary)] ${variantClass}`}
      >
        <div className="w-full max-w-[380px] rounded-[12px] border border-[var(--slip-border)] bg-[var(--slip-surface)] p-6 text-center">
          <h1 className="font-serif-brand text-[20px] font-medium text-[var(--ink-primary)]">
            {effectiveConfig.brandName}
          </h1>
          <p className="mt-2 text-[14px] text-[var(--ink-secondary)]">
            Our catering menu is being updated right now. Please contact us directly for availability.
          </p>
          {effectiveConfig.displayPhone && (
            <a
              href={`tel:${effectiveConfig.displayPhone.replace(/\s+/g, '')}`}
              className="mt-4 inline-flex h-[40px] items-center justify-center rounded-[8px] bg-[var(--accent)] px-5 text-[14px] font-medium text-[var(--accent-ink)]"
            >
              Call {effectiveConfig.displayPhone}
            </a>
          )}
        </div>
      </div>
    );
  }

  const layoutClass = `slip-layout-${resolveLayoutVariant(
    effectiveConfig.businessType,
    effectiveConfig.layoutVariant
  )}`;

  return (
    <div
      style={themeVars}
      className={`min-h-screen bg-[var(--desk-bg)] text-[var(--ink-primary)] ${variantClass} ${layoutClass}`}
    >
      <LiquidGlassFilter />
      {/* Centered Physical Mobile Order Slip (max 480px on desktop) */}
      <div
        className={`mx-auto min-h-screen w-full max-w-[480px] bg-[var(--desk-bg)] sm:border-x sm:border-[var(--slip-border)] ${
          sections.showBottomBar
            ? 'pb-[calc(88px+env(safe-area-inset-bottom))]'
            : 'pb-8'
        }`}
      >
        {resolvedTheme.styleVariant === 'doodle' && (
          <div
            aria-hidden="true"
            className="flex h-[22px] items-center justify-between overflow-hidden border-b-2 border-[#232020] bg-[#FFD84D] px-4"
          >
            <svg width="88" height="14" viewBox="0 0 88 14" fill="none">
              <path
                d="M2 9C8 3 14 3 20 9C26 15 32 3 38 9C44 15 50 3 56 9C62 15 68 3 74 9C78 13 82 9 86 6"
                stroke="#232020"
                strokeWidth="2.2"
                strokeLinecap="round"
              />
            </svg>
            <svg width="72" height="14" viewBox="0 0 72 14" fill="none">
              <circle cx="8" cy="7" r="4" fill="#FF5A36" stroke="#232020" strokeWidth="1.8" />
              <path
                d="M28 2L30 5.5L34 6L31 8.5L31.8 12.2L28 10.2L24.2 12.2L25 8.5L22 6L26 5.5L28 2Z"
                fill="#4CC9F0"
                stroke="#232020"
                strokeWidth="1.6"
                strokeLinejoin="round"
              />
              <rect
                x="46"
                y="3"
                width="8"
                height="8"
                rx="2.5"
                transform="rotate(14 50 7)"
                fill="#7AE582"
                stroke="#232020"
                strokeWidth="1.8"
              />
              <circle cx="65" cy="7" r="3" fill="#FFFFFF" stroke="#232020" strokeWidth="1.8" />
            </svg>
          </div>
        )}

        {resolvedTheme.styleVariant === 'royal' && (
          <div
            aria-hidden="true"
            className="h-[5px] w-full bg-gradient-to-r from-[#6E1B2A] via-[#D4AF37] to-[#6E1B2A]"
          />
        )}

        {resolvedTheme.styleVariant === 'brutal' && (
          <div
            aria-hidden="true"
            className="h-[8px] w-full border-b-2 border-[#111111] bg-[#E9FF70]"
          />
        )}

        {showAnyTopSection && (
          <SlipHeaderAndEvent
            config={effectiveConfig}
            context={effectiveSelection.context}
            orderMode={currentOrderMode}
            estimate={estimate}
            sections={sections}
            onUpdateContext={handleUpdateContext}
            onChangeOrderMode={handleChangeOrderMode}
            onOpenPhotos={handleOpenPhotosPage}
            onOpenEventDetails={
              sections.showBottomBar
                ? () => {
                    setReceiptFocusDetails(true);
                    setReceiptOpen(true);
                  }
                : undefined
            }
          />
        )}

        {showingCachedOffline && (
          <div className="mx-3.5 mt-3 rounded-[8px] border border-[var(--slip-border)] bg-[var(--slip-highlight)] px-3.5 py-2 text-[12px] text-[var(--ink-secondary)]">
            Showing saved offline copy — prices refresh automatically when online.
          </div>
        )}

        <main className={!showAnyTopSection ? 'pt-3.5' : undefined}>
          {bulkModeActive ? (
            <BulkItemSelector
              config={effectiveConfig}
              contextDiet={effectiveSelection.context.diet}
              bulkQuantities={effectiveSelection.bulkQuantities ?? {}}
              customFieldValues={effectiveSelection.context.customFieldValues}
              sections={sections}
              onChangeBulkQuantity={handleChangeBulkQuantity}
              onChangeItemInput={(itemId, nextVal) =>
                handleUpdateContext({
                  customFieldValues: {
                    ...(effectiveSelection.context.customFieldValues ?? {}),
                    [`item:${itemId}`]: nextVal,
                  },
                })
              }
            />
          ) : (
            activePackage && (
              <>
                {sections.showPackages && (
                  <PackageSelector
                    config={effectiveConfig}
                    selectedPackageId={effectiveSelection.packageId}
                    guestCount={effectiveSelection.context.guestCount}
                    contextDiet={effectiveSelection.context.diet}
                    onSelectPackage={handleSelectPackage}
                  />
                )}

                <DishSelector
                  config={effectiveConfig}
                  activePackage={activePackage}
                  contextDiet={effectiveSelection.context.diet}
                  selectedDishIds={effectiveSelection.selectedDishIds}
                  estimate={estimate}
                  sections={sections}
                  onToggleDish={handleToggleDish}
                />
              </>
            )
          )}

          {sections.showAddOns && (
            <AddOnSelector
              config={effectiveConfig}
              selectedAddOnIds={effectiveSelection.selectedAddOnIds}
              unitQuantities={effectiveSelection.unitAddOnQuantities}
              onToggleAddOn={handleToggleAddOn}
              onChangeUnitQuantity={handleChangeUnitQuantity}
            />
          )}
        </main>

        {/* Minimal Slip Footer */}
        {sections.showFooter && (
          <footer className="mx-3.5 mt-5 px-0.5 pt-2 pb-6 text-[12px] text-[var(--ink-secondary)]">
            <div className="flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={handleClearSlip}
                className={`underline-offset-2 hover:underline cursor-pointer ${
                  confirmReset
                    ? 'font-semibold text-[var(--accent)]'
                    : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                }`}
              >
                {confirmReset ? strings.tapAgainToReset : strings.resetSlip}
              </button>
              <span>Menuslip</span>
            </div>
          </footer>
        )}
      </div>

      {sections.showBottomBar && (
        <StickySlipBar
          config={effectiveConfig}
          activePackage={activePackage}
          estimate={estimate}
          sections={sections}
          onOpenReceipt={() => {
            setReceiptFocusDetails(false);
            setReceiptOpen(true);
          }}
        />
      )}

      <ReceiptDrawer
        open={sections.showBottomBar && receiptOpen}
        slug={effectiveConfig.slug}
        defaultExpandDetails={receiptFocusDetails}
        config={effectiveConfig}
        activePackage={activePackage}
        context={effectiveSelection.context}
        estimate={estimate}
        sections={sections}
        catererWhatsAppHref={catererWhatsAppHref}
        groupShareHref={groupShareWhatsAppHref}
        copiedState={copiedState}
        onUpdateContext={handleUpdateContext}
        onCopyShareLink={() => copyToClipboard(shareUrl, 'link')}
        onClose={() => {
          setReceiptOpen(false);
          setReceiptFocusDetails(false);
        }}
      />

      {codeLookup && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4"
          onClick={() => setCodeLookup(null)}
        >
          <div
            className="w-full max-w-[460px] max-h-[88vh] flex flex-col rounded-[12px] border border-[var(--slip-border)] bg-[var(--slip-surface)] shadow-xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[var(--slip-border)] px-4 py-3">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--ink-secondary)]">
                  Submitted Menu Slip
                </p>
                <p className="font-mono text-[15px] font-bold text-[var(--ink-primary)]">
                  {codeLookup.code}
                </p>
              </div>
              <button
                type="button"
                aria-label="Close"
                onClick={() => setCodeLookup(null)}
                className="rounded-full p-1.5 text-[var(--ink-secondary)] hover:bg-black/5 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-4">
              {codeLookup.loading ? (
                <p className="py-8 text-center text-[13px] text-[var(--ink-secondary)]">
                  Loading menu slip...
                </p>
              ) : codeLookup.notFound || !codeLookup.submission ? (
                <p className="py-8 text-center text-[13px] text-[var(--ink-secondary)]">
                  No menu slip found for code <strong>{codeLookup.code}</strong>.
                </p>
              ) : (
                <>
                  <div className="rounded-[8px] border border-[var(--slip-border)] bg-[var(--slip-highlight)] p-3 text-[12.5px] space-y-1">
                    <p className="font-semibold text-[var(--ink-primary)]">
                      {codeLookup.submission.eventType} · {codeLookup.submission.eventDate}
                      {codeLookup.submission.mealSlot ? ` (${codeLookup.submission.mealSlot})` : ''}
                    </p>
                    <p className="text-[var(--ink-secondary)]">
                      {codeLookup.submission.guestsText}
                      {codeLookup.submission.locality ? ` · ${codeLookup.submission.locality}` : ''}
                    </p>
                    {(codeLookup.submission.customFields ?? []).map((cf) => (
                      <p key={cf.label} className="text-[var(--ink-secondary)]">
                        <span className="font-medium text-[var(--ink-primary)]">{cf.label}:</span>{' '}
                        {cf.value}
                      </p>
                    ))}
                    <p className="font-semibold text-[var(--ink-primary)]">
                      {codeLookup.submission.packageName} · {codeLookup.submission.estimateText}
                    </p>
                  </div>

                  {codeLookup.submission.categories.map((cat) => (
                    <div key={cat.label} className="space-y-1">
                      <p className="text-[12.5px] font-bold text-[var(--ink-primary)] border-b border-[var(--slip-border)] pb-1">
                        {cat.label} ({cat.dishes.length})
                      </p>
                      <ul className="space-y-0.5 text-[12.5px] text-[var(--ink-secondary)]">
                        {cat.dishes.map((d) => (
                          <li key={d.name}>• {d.name}</li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </>
              )}
            </div>

            {codeLookup.submission && (
              <div className="border-t border-[var(--slip-border)] p-3">
                <button
                  type="button"
                  onClick={() => void generateBrandedMenuPdf(codeLookup.submission!)}
                  className="flex h-[42px] w-full items-center justify-center gap-2 rounded-[8px] bg-[var(--accent)] px-4 text-[13.5px] font-semibold text-[var(--accent-ink)] cursor-pointer"
                >
                  <FileDown className="h-4 w-4" />
                  <span>Download Branded Menu PDF</span>
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
