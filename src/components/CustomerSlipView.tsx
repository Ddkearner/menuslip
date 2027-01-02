import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { Check, FileDown, Pencil, X } from 'lucide-react';
import { AddOnSelector } from './AddOnSelector';
import { BulkItemSelector } from './BulkItemSelector';
import { DishSelector } from './DishSelector';
import { LinearWeddingFlow } from './LinearWeddingFlow';
import { PackageSelector } from './PackageSelector';
import { ReceiptDrawer } from './ReceiptDrawer';
import { SlipHeaderAndEvent } from './SlipHeaderAndEvent';
import { StickySlipBar } from './StickySlipBar';
import {
  calculateEstimate,
  computeMultiFunctionGrandTotal,
  isBulkOrderActive,
  resolveSelectedPackages,
} from '../lib/calculator';
import { getSlipStrings } from '../lib/slipI18n';
import {
  isDishAllowedInPackage,
  isUnlimitedSlotLimit,
  parseBulkVariantKey,
  resolveSlipSections,
} from '../lib/slipSections';
import { ensureThemeFontLoaded } from '../lib/themeFonts';
import { buildSlipThemeVars, resolveSlipTheme } from '../lib/themes';
import { resolvePackageGuestLock } from '../lib/packageLock';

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
  FunctionPlanTab,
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
  const [editingFnId, setEditingFnId] = useState<string | null>(null);
  const [editingFnLabel, setEditingFnLabel] = useState('');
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

  const isLinearFlow = Boolean(effectiveConfig.enableLinearWeddingFlow);

  const effectiveLinearDays = useMemo(() => {
    if (Array.isArray(selection.linearDays) && selection.linearDays.length > 0) {
      return selection.linearDays;
    }
    const prefix = effectiveConfig.slipLanguage === 'hi' ? 'दिन 1' : 'Day 1';
    return [
      {
        id: 'day-1',
        label: prefix,
        date: selection.context.eventDate || '',
        meals: {},
      },
    ];
  }, [selection.linearDays, selection.context.eventDate, effectiveConfig.slipLanguage]);

  const handleChangeLinearDays = (nextDays: NonNullable<SelectionState['linearDays']>) => {
    setSelection((prev) => ({
      ...prev,
      linearDays: nextDays,
    }));
  };

  const headerSections = useMemo(
    () =>
      isLinearFlow
        ? { ...sections, showGuestCount: false, showOrderModeTabs: false }
        : sections,
    [isLinearFlow, sections]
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

    const lockInfo = resolvePackageGuestLock(
      effectiveConfig,
      nextGuestCount,
      sections.showGuestCount && nextOrderMode !== 'bulk'
    );
    let resolvedPackageId = selection.packageId;
    let resolvedSelectedPkgIds = selection.selectedPackageIds;
    if (lockInfo.active && lockInfo.lockedIds.size > 0) {
      const unlockedSelected = (
        Array.isArray(selection.selectedPackageIds) && selection.selectedPackageIds.length > 0
          ? selection.selectedPackageIds
          : [selection.packageId]
      ).filter((id) => !lockInfo.lockedIds.has(id));
      if (unlockedSelected.length > 0) {
        resolvedSelectedPkgIds = unlockedSelected;
        resolvedPackageId = unlockedSelected[0];
      } else if (lockInfo.fallbackPackage) {
        resolvedPackageId = lockInfo.fallbackPackage.id;
        resolvedSelectedPkgIds = [lockInfo.fallbackPackage.id];
      }
    }

    return {
      ...selection,
      packageId: resolvedPackageId,
      ...(resolvedSelectedPkgIds ? { selectedPackageIds: resolvedSelectedPkgIds } : {}),
      orderMode: nextOrderMode,
      context: nextContext,
      selectedAddOnIds: sections.showAddOns ? selection.selectedAddOnIds : [],
      unitAddOnQuantities: sections.showAddOns ? selection.unitAddOnQuantities : {},
      ...(isLinearFlow ? { linearDays: effectiveLinearDays } : {}),
    };
  }, [effectiveConfig, selection, sections, isLinearFlow, effectiveLinearDays]);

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

  const multiFunctionSummary = useMemo(
    () => computeMultiFunctionGrandTotal(effectiveConfig, effectiveSelection),
    [effectiveConfig, effectiveSelection]
  );

  const FUNCTION_PRESET_LABELS = [
    'Haldi',
    'Mehendi',
    'Sangeet',
    'Breakfast',
    'Wedding',
    'Reception',
  ];

  useEffect(() => {
    const presets =
      effectiveConfig.enableMultiFunctionMenus &&
      Array.isArray(effectiveConfig.presetFunctionLabels)
        ? effectiveConfig.presetFunctionLabels
            .map((s) => s.trim())
            .filter(Boolean)
            .slice(0, 20)
        : [];
    if (presets.length === 0) return;
    setSelection((prev) => {
      if (prev.functions && prev.functions.length > 0) return prev;
      const tabs: FunctionPlanTab[] = presets.map((label, idx) => ({
        id: `fn-${idx + 1}`,
        label,
        date: idx === 0 ? prev.context.eventDate : '',
        mealSlot: idx === 0 ? prev.context.mealSlot : '',
        guestCount: prev.context.guestCount,
        diet: prev.context.diet,
        packageId: prev.packageId,
        selectedPackageIds: prev.selectedPackageIds,
        orderMode: prev.orderMode,
        selectedDishIds: idx === 0 ? prev.selectedDishIds : [],
        bulkQuantities: idx === 0 ? prev.bulkQuantities : {},
        selectedAddOnIds: idx === 0 ? prev.selectedAddOnIds : [],
      }));
      return {
        ...prev,
        activeFunctionId: tabs[0].id,
        functions: tabs,
      };
    });
  }, [
    effectiveConfig.enableMultiFunctionMenus,
    effectiveConfig.presetFunctionLabels,
  ]);

  const handleSelectFunctionTab = (targetFnId: string) => {
    setSelection((prev) => {
      const existing = prev.functions ?? [];
      if (existing.length === 0) return prev;
      const curId = prev.activeFunctionId ?? existing[0].id;
      const syncedList: FunctionPlanTab[] = existing.map((fn) =>
        fn.id === curId
          ? {
              ...fn,
              date: prev.context.eventDate,
              mealSlot: prev.context.mealSlot,
              guestCount: prev.context.guestCount,
              diet: prev.context.diet,
              packageId: prev.packageId,
              selectedPackageIds: prev.selectedPackageIds,
              orderMode: prev.orderMode,
              selectedDishIds: prev.selectedDishIds,
              bulkQuantities: prev.bulkQuantities ?? {},
              selectedAddOnIds: prev.selectedAddOnIds,
              customCategoryDishes: prev.context.customCategoryDishes,
            }
          : fn
      );
      const nextFn = syncedList.find((fn) => fn.id === targetFnId);
      if (!nextFn) return prev;
      dishMemoryRef.current = nextFn.selectedDishIds;
      return {
        ...prev,
        activeFunctionId: nextFn.id,
        functions: syncedList,
        packageId: nextFn.packageId || prev.packageId,
        selectedPackageIds: nextFn.selectedPackageIds,
        orderMode: nextFn.orderMode ?? prev.orderMode,
        selectedDishIds: nextFn.selectedDishIds,
        bulkQuantities: nextFn.bulkQuantities ?? {},
        selectedAddOnIds: nextFn.selectedAddOnIds,
        context: {
          ...prev.context,
          eventDate: nextFn.date ?? '',
          mealSlot: nextFn.mealSlot ?? '',
          guestCount: nextFn.guestCount || prev.context.guestCount,
          diet: nextFn.diet || prev.context.diet,
          customCategoryDishes: nextFn.customCategoryDishes ?? {},
        },
      };
    });
  };

  const handleAddFunctionTab = (presetLabel?: string) => {
    setSelection((prev) => {
      const currentFns: FunctionPlanTab[] =
        prev.functions && prev.functions.length > 0
          ? prev.functions.map((fn) =>
              fn.id === (prev.activeFunctionId ?? prev.functions![0].id)
                ? {
                    ...fn,
                    date: prev.context.eventDate,
                    mealSlot: prev.context.mealSlot,
                    guestCount: prev.context.guestCount,
                    diet: prev.context.diet,
                    packageId: prev.packageId,
                    orderMode: prev.orderMode,
                    selectedDishIds: prev.selectedDishIds,
                    bulkQuantities: prev.bulkQuantities ?? {},
                    selectedAddOnIds: prev.selectedAddOnIds,
                  }
                : fn
            )
          : [
              {
                id: 'fn-1',
                label: 'Main Function',
                date: prev.context.eventDate,
                mealSlot: prev.context.mealSlot,
                guestCount: prev.context.guestCount,
                diet: prev.context.diet,
                packageId: prev.packageId,
                orderMode: prev.orderMode,
                selectedDishIds: prev.selectedDishIds,
                bulkQuantities: prev.bulkQuantities ?? {},
                selectedAddOnIds: prev.selectedAddOnIds,
              },
            ];
      if (currentFns.length >= 20) return prev;
      const newId = `fn-${Date.now().toString(36)}`;
      const usedNames = new Set(currentFns.map((f) => f.label));
      const fallbackLabel =
        FUNCTION_PRESET_LABELS.find((l) => !usedNames.has(l)) ??
        `Function ${currentFns.length + 1}`;
      const newTab: FunctionPlanTab = {
        id: newId,
        label: presetLabel || fallbackLabel,
        date: '',
        mealSlot: '',
        guestCount: prev.context.guestCount,
        diet: prev.context.diet,
        packageId: prev.packageId,
        selectedPackageIds: prev.selectedPackageIds,
        orderMode: prev.orderMode,
        selectedDishIds: [],
        bulkQuantities: {},
        selectedAddOnIds: [],
      };
      dishMemoryRef.current = [];
      return {
        ...prev,
        activeFunctionId: newId,
        functions: [...currentFns, newTab],
        selectedDishIds: [],
        bulkQuantities: {},
        selectedAddOnIds: [],
      };
    });
  };

  const handleRenameFunctionTab = (fnId: string, rawLabel: string) => {
    const clean = rawLabel.trim().slice(0, 32);
    setEditingFnId(null);
    if (!clean) return;
    setSelection((prev) => {
      const existing = prev.functions;
      if (!existing || existing.length === 0) {
        return {
          ...prev,
          activeFunctionId: fnId,
          functions: [
            {
              id: fnId,
              label: clean,
              date: prev.context.eventDate,
              mealSlot: prev.context.mealSlot,
              guestCount: prev.context.guestCount,
              diet: prev.context.diet,
              packageId: prev.packageId,
              selectedPackageIds: prev.selectedPackageIds,
              orderMode: prev.orderMode,
              selectedDishIds: prev.selectedDishIds,
              bulkQuantities: prev.bulkQuantities,
              selectedAddOnIds: prev.selectedAddOnIds,
            },
          ],
        };
      }
      return {
        ...prev,
        functions: existing.map((f) => (f.id === fnId ? { ...f, label: clean } : f)),
      };
    });
  };

  const handleRemoveFunctionTab = (removeId: string) => {
    setSelection((prev) => {
      const existing = prev.functions ?? [];
      if (existing.length <= 1) return prev;
      const filtered = existing.filter((f) => f.id !== removeId);
      const nextActive =
        prev.activeFunctionId === removeId ? filtered[0] : filtered.find((f) => f.id === prev.activeFunctionId) ?? filtered[0];
      dishMemoryRef.current = nextActive.selectedDishIds;
      return {
        ...prev,
        activeFunctionId: nextActive.id,
        functions: filtered.length === 1 ? undefined : filtered,
        packageId: nextActive.packageId || prev.packageId,
        selectedPackageIds: nextActive.selectedPackageIds,
        orderMode: nextActive.orderMode ?? prev.orderMode,
        selectedDishIds: nextActive.selectedDishIds,
        bulkQuantities: nextActive.bulkQuantities ?? {},
        selectedAddOnIds: nextActive.selectedAddOnIds,
        context: {
          ...prev.context,
          eventDate: nextActive.date || prev.context.eventDate,
          mealSlot: nextActive.mealSlot ?? '',
          guestCount: nextActive.guestCount || prev.context.guestCount,
          diet: nextActive.diet || prev.context.diet,
        },
      };
    });
  };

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
      let nextPackageId = prev.packageId;
      let nextPackageIds = prev.selectedPackageIds;
      let nextDishes = prev.selectedDishIds;

      const lockInfo = resolvePackageGuestLock(
        effectiveConfig,
        nextContext.guestCount,
        sections.showGuestCount && (prev.orderMode ?? 'packages') !== 'bulk'
      );
      if (lockInfo.active && lockInfo.lockedIds.has(nextPackageId) && lockInfo.fallbackPackage) {
        const unlockedIds = (
          Array.isArray(nextPackageIds) && nextPackageIds.length > 0
            ? nextPackageIds
            : [nextPackageId]
        ).filter((id) => !lockInfo.lockedIds.has(id));
        if (unlockedIds.length > 0) {
          nextPackageIds = unlockedIds;
          nextPackageId = unlockedIds[0];
        } else {
          nextPackageId = lockInfo.fallbackPackage.id;
          nextPackageIds = [lockInfo.fallbackPackage.id];
        }
        nextDishes = projectMemoryToPackageAndDiet(
          dishMemoryRef.current,
          nextPackageId,
          nextContext.diet
        );
      } else if (patch.diet && patch.diet !== prev.context.diet) {
        nextDishes = projectMemoryToPackageAndDiet(
          dishMemoryRef.current,
          nextPackageId,
          patch.diet
        );
      }

      return {
        ...prev,
        packageId: nextPackageId,
        ...(nextPackageIds ? { selectedPackageIds: nextPackageIds } : {}),
        context: nextContext,
        selectedDishIds: nextDishes,
      };
    });
  };

  const handleSelectPackage = (packageId: string) => {
    const targetPkg = effectiveConfig.packages.find((p) => p.id === packageId);
    if (!targetPkg) return;
    const lockInfo = resolvePackageGuestLock(
      effectiveConfig,
      effectiveSelection.context.guestCount,
      sections.showGuestCount && effectiveSelection.orderMode !== 'bulk'
    );
    if (lockInfo.active && lockInfo.lockedIds.has(targetPkg.id)) {
      return;
    }

    setSelection((prev) => {
      const isMultiPkg = Boolean(effectiveConfig.allowMultiPackageSelect);
      const currentIds =
        isMultiPkg && Array.isArray(prev.selectedPackageIds) && prev.selectedPackageIds.length > 0
          ? prev.selectedPackageIds
          : [prev.packageId];
      let nextIds: string[];
      if (isMultiPkg) {
        const exists = currentIds.includes(packageId);
        if (exists) {
          if (currentIds.length <= 1) return prev;
          nextIds = currentIds.filter((id) => id !== packageId);
        } else {
          nextIds = [packageId, ...currentIds];
        }
      } else {
        nextIds = [packageId];
      }

      const primaryPkgId = nextIds[0];
      const nextDishIds = isMultiPkg
        ? Array.from(
            new Set(
              nextIds.flatMap((pid) =>
                projectMemoryToPackageAndDiet(
                  dishMemoryRef.current,
                  pid,
                  prev.context.diet
                )
              )
            )
          )
        : projectMemoryToPackageAndDiet(
            dishMemoryRef.current,
            primaryPkgId,
            prev.context.diet
          );

      const shouldBumpMin =
        Boolean(effectiveConfig.lockMinGuests) &&
        sections.showGuestCount &&
        (prev.orderMode ?? 'packages') !== 'bulk' &&
        nextIds.includes(packageId) &&
        prev.context.guestCount < targetPkg.minGuests;

      return {
        ...prev,
        packageId: primaryPkgId,
        selectedPackageIds: nextIds,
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

  const handleToggleDish = (dish: DishItem, targetPkg?: typeof activePackage) => {
    const selectedPkgs = resolveSelectedPackages(effectiveConfig, effectiveSelection);
    const pkgToCheck =
      targetPkg ??
      selectedPkgs.find((p) => isDishAllowedInPackage(dish, p.id)) ??
      activePackage;
    if (!pkgToCheck) return;
    if (!isDishAllowedInPackage(dish, pkgToCheck.id)) return;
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
        const slot = pkgToCheck.slots.find((s) => s.categoryId === dish.categoryId);
        if (slot && !isUnlimitedSlotLimit(slot.limit)) {
          const dishMap = new Map(effectiveConfig.dishes.map((d) => [d.id, d]));
          const currentCount = prev.selectedDishIds.filter((id) => {
            const d = dishMap.get(id);
            return (
              d &&
              d.categoryId === dish.categoryId &&
              isDishAllowedInPackage(d, pkgToCheck.id)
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

  const variantClass = `slip-theme-${resolvedTheme.styleVariant}`;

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

  return (
    <div
      style={themeVars}
      className={`min-h-screen bg-[var(--desk-bg)] text-[var(--ink-primary)] ${variantClass}`}
    >
      {/* Centered Physical Mobile Order Slip (max 480px on desktop) */}
      <div
        className={`mx-auto min-h-screen w-full max-w-[480px] bg-[var(--desk-bg)] sm:border-x sm:border-[var(--slip-border)] ${
          sections.showBottomBar
            ? 'pb-[calc(88px+env(safe-area-inset-bottom))]'
            : 'pb-8'
        }`}
      >
        {showAnyTopSection && (
          <SlipHeaderAndEvent
            slug={effectiveConfig.slug}
            config={effectiveConfig}
            context={effectiveSelection.context}
            orderMode={currentOrderMode}
            estimate={estimate}
            sections={headerSections}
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

        {/* Multi-Function Separate Menu Planner Tabs (opt-in · hidden in Linear Wedding Scroll mode) */}
        {effectiveConfig.enableMultiFunctionMenus && !isLinearFlow && (() => {
          const presetLabels = Array.isArray(effectiveConfig.presetFunctionLabels)
            ? effectiveConfig.presetFunctionLabels.map((s) => s.trim()).filter(Boolean).slice(0, 20)
            : [];
          const fnTabs =
            effectiveSelection.functions && effectiveSelection.functions.length > 0
              ? effectiveSelection.functions
              : presetLabels.length > 0
                ? presetLabels.map((label, idx) => ({
                    id: `fn-${idx + 1}`,
                    label,
                    date: idx === 0 ? effectiveSelection.context.eventDate : '',
                    mealSlot: idx === 0 ? effectiveSelection.context.mealSlot : '',
                    guestCount: effectiveSelection.context.guestCount,
                    diet: effectiveSelection.context.diet,
                    packageId: effectiveSelection.packageId,
                    selectedPackageIds: effectiveSelection.selectedPackageIds,
                    orderMode: effectiveSelection.orderMode,
                    selectedDishIds: idx === 0 ? effectiveSelection.selectedDishIds : [],
                    bulkQuantities: idx === 0 ? effectiveSelection.bulkQuantities : {},
                    selectedAddOnIds: idx === 0 ? effectiveSelection.selectedAddOnIds : [],
                  }))
                : [
                    {
                      id: 'fn-1',
                      label: 'Main Function',
                      date: effectiveSelection.context.eventDate,
                      mealSlot: effectiveSelection.context.mealSlot,
                      guestCount: effectiveSelection.context.guestCount,
                      diet: effectiveSelection.context.diet,
                      packageId: effectiveSelection.packageId,
                      selectedPackageIds: effectiveSelection.selectedPackageIds,
                      orderMode: effectiveSelection.orderMode,
                      selectedDishIds: effectiveSelection.selectedDishIds,
                      bulkQuantities: effectiveSelection.bulkQuantities,
                      selectedAddOnIds: effectiveSelection.selectedAddOnIds,
                    },
                  ];
          const activeId = effectiveSelection.activeFunctionId ?? fnTabs[0].id;
          return (
            <div className="mx-3.5 mt-3 rounded-[8px] border border-[var(--slip-border)] bg-[var(--slip-surface)] p-2.5 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11.5px] font-semibold uppercase tracking-[0.04em] text-[var(--ink-secondary)]">
                  Multi-Function Menus ({fnTabs.length}/20)
                </span>
                {fnTabs.length < 20 && (
                  <button
                    type="button"
                    onClick={() => handleAddFunctionTab()}
                    className="text-[12px] font-semibold text-[var(--accent)] hover:underline cursor-pointer"
                  >
                    + Add Function
                  </button>
                )}
              </div>
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                {fnTabs.map((fn) => {
                  const active = fn.id === activeId;
                  const isRenaming = editingFnId === fn.id;
                  if (isRenaming) {
                    return (
                      <form
                        key={fn.id}
                        onSubmit={(e) => {
                          e.preventDefault();
                          handleRenameFunctionTab(fn.id, editingFnLabel);
                        }}
                        className="inline-flex items-center gap-1 rounded-[6px] border border-[var(--accent)] bg-[var(--slip-surface)] px-2 py-1 shrink-0"
                      >
                        <input
                          type="text"
                          autoFocus
                          maxLength={32}
                          value={editingFnLabel}
                          onChange={(e) => setEditingFnLabel(e.target.value)}
                          onBlur={() => handleRenameFunctionTab(fn.id, editingFnLabel)}
                          aria-label="Function name"
                          className="w-[115px] bg-transparent text-[12.5px] font-medium text-[var(--ink-primary)] outline-none"
                        />
                        <button
                          type="submit"
                          aria-label="Save function name"
                          className="text-[var(--accent)] cursor-pointer"
                        >
                          <Check className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </form>
                    );
                  }
                  return (
                    <div
                      key={fn.id}
                      className={`inline-flex items-center gap-1 rounded-[6px] border px-2.5 py-1.5 text-[12.5px] whitespace-nowrap shrink-0 transition-colors ${
                        active
                          ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-ink)] font-semibold'
                          : 'border-[var(--slip-border)] bg-[var(--slip-highlight)] text-[var(--ink-primary)]'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          if (!effectiveSelection.functions) {
                            handleAddFunctionTab('Function 2');
                            return;
                          }
                          handleSelectFunctionTab(fn.id);
                        }}
                        className="cursor-pointer"
                      >
                        {fn.label}
                      </button>
                      <button
                        type="button"
                        aria-label={`Rename ${fn.label}`}
                        title="Rename function"
                        onClick={(e) => {
                          e.stopPropagation();
                          setEditingFnId(fn.id);
                          setEditingFnLabel(fn.label);
                        }}
                        className="ml-0.5 opacity-75 hover:opacity-100 cursor-pointer"
                      >
                        <Pencil className="h-2.5 w-2.5" aria-hidden="true" />
                      </button>
                      {fnTabs.length > 1 && (
                        <button
                          type="button"
                          aria-label={`Remove ${fn.label}`}
                          onClick={() => handleRemoveFunctionTab(fn.id)}
                          className="ml-0.5 opacity-75 hover:opacity-100 cursor-pointer"
                        >
                          <X className="h-3 w-3" aria-hidden="true" />
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
              {(() => {
                const activeTabObj = fnTabs.find((f) => f.id === activeId) ?? fnTabs[0];
                return (
                  <div className="flex items-center justify-between gap-2 border-t border-[var(--slip-divider)] pt-2">
                    <span className="truncate text-[12px] font-medium text-[var(--ink-secondary)]">
                      {activeTabObj.label} Date
                    </span>
                    <input
                      type="date"
                      value={effectiveSelection.context.eventDate}
                      onChange={(e) => {
                        const nextDate = e.target.value;
                        setSelection((prev) => ({
                          ...prev,
                          context: {
                            ...prev.context,
                            eventDate: nextDate,
                          },
                          ...(prev.functions
                            ? {
                                functions: prev.functions.map((f) =>
                                  f.id === (prev.activeFunctionId ?? prev.functions![0]?.id)
                                    ? { ...f, date: nextDate }
                                    : f
                                ),
                              }
                            : {}),
                        }));
                      }}
                      aria-label={`${activeTabObj.label} date`}
                      className="h-[30px] rounded-[6px] border border-[var(--slip-border)] bg-[var(--slip-highlight)] px-2 text-[12.5px] font-medium text-[var(--ink-primary)]"
                    />
                  </div>
                );
              })()}
            </div>
          );
        })()}

        <main className={!showAnyTopSection ? 'pt-3.5' : undefined}>
          {isLinearFlow ? (
            <LinearWeddingFlow
              config={effectiveConfig}
              days={effectiveLinearDays}
              contextDiet={effectiveSelection.context.diet}
              sections={sections}
              onChangeDays={handleChangeLinearDays}
            />
          ) : bulkModeActive ? (
            <BulkItemSelector
              config={effectiveConfig}
              contextDiet={effectiveSelection.context.diet}
              bulkQuantities={effectiveSelection.bulkQuantities ?? {}}
              customFieldValues={effectiveSelection.context.customFieldValues}
              sections={headerSections}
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
                    selectedPackageIds={resolveSelectedPackages(effectiveConfig, effectiveSelection).map((p) => p.id)}
                    guestCount={effectiveSelection.context.guestCount}
                    contextDiet={effectiveSelection.context.diet}
                    onSelectPackage={handleSelectPackage}
                  />
                )}

                <DishSelector
                  config={effectiveConfig}
                  activePackage={activePackage}
                  selectedPackages={resolveSelectedPackages(effectiveConfig, effectiveSelection)}
                  contextDiet={effectiveSelection.context.diet}
                  selectedDishIds={effectiveSelection.selectedDishIds}
                  customCategoryDishes={effectiveSelection.context.customCategoryDishes}
                  estimate={estimate}
                  sections={headerSections}
                  onToggleDish={handleToggleDish}
                  onChangeCustomCategoryDishes={(categoryKey, nextItems) => {
                    setSelection((prev) => {
                      const nextMap = {
                        ...(prev.context.customCategoryDishes ?? {}),
                        [categoryKey]: nextItems,
                      };
                      if (nextItems.length === 0) {
                        delete nextMap[categoryKey];
                      }
                      return {
                        ...prev,
                        context: {
                          ...prev.context,
                          customCategoryDishes: nextMap,
                        },
                      };
                    });
                  }}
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
          activePackage={
            activePackage
              ? {
                  ...activePackage,
                  name: resolveSelectedPackages(effectiveConfig, effectiveSelection)
                    .map((p) => p.name)
                    .join(' + '),
                }
              : activePackage
          }
          estimate={estimate}
          multiFunctionSummary={multiFunctionSummary}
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
        selection={effectiveSelection}
        multiFunctionSummary={multiFunctionSummary}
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
                    {(codeLookup.submission.eventType || codeLookup.submission.eventDate || codeLookup.submission.mealSlot) && (
                      <p className="font-semibold text-[var(--ink-primary)]">
                        {[
                          codeLookup.submission.eventType,
                          codeLookup.submission.eventDate,
                        ]
                          .filter(Boolean)
                          .join(' · ')}
                        {codeLookup.submission.mealSlot
                          ? ` (${codeLookup.submission.mealSlot})`
                          : ''}
                      </p>
                    )}
                    {(codeLookup.submission.guestsText || codeLookup.submission.locality) && (
                      <p className="text-[var(--ink-secondary)]">
                        {[
                          codeLookup.submission.guestsText,
                          codeLookup.submission.locality,
                        ]
                          .filter(Boolean)
                          .join(' · ')}
                      </p>
                    )}
                    {(codeLookup.submission.customFields ?? []).map((cf) => (
                      <p key={cf.label} className="text-[var(--ink-secondary)]">
                        <span className="font-medium text-[var(--ink-primary)]">{cf.label}:</span>{' '}
                        {cf.value}
                      </p>
                    ))}
                    {(codeLookup.submission.packageName || codeLookup.submission.estimateText) && (
                      <p className="font-semibold text-[var(--ink-primary)]">
                        {[
                          codeLookup.submission.packageName,
                          codeLookup.submission.estimateText,
                        ]
                          .filter(Boolean)
                          .join(' · ')}
                      </p>
                    )}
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
