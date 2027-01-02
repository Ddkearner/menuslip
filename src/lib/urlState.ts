import type {
  CatererConfig,
  DietPreference,
  EventSession,
  FunctionPlanTab,
  LinearDayPlan,
  MealSlot,
  OrderMode,
  SelectionState,
} from '../types/menuslip';
import { isDishAllowedInPackage } from './slipSections';

const LOCAL_STORAGE_PREFIX = 'menuslip_draft_v2:';

function getStorageKey(slug: string): string {
  return `${LOCAL_STORAGE_PREFIX}${slug || 'default'}`;
}

interface EncodedCompactState {
  p: string; // packageId
  om?: OrderMode; // orderMode ('packages' | 'bulk')
  g: number; // guestCount
  vg?: number; // vegGuests
  nvg?: number; // nonVegGuests
  d: DietPreference; // diet
  e?: string; // eventType
  dt?: string; // eventDate
  m?: MealSlot; // mealSlot
  l?: string; // locality
  n?: string; // notes
  cd?: string; // customDishRequest
  ds: string[]; // dishIds
  bk?: Record<string, number>; // bulkQuantities
  a?: string[]; // addOnIds
  u?: Record<string, number>; // unit quantities
  es?: EventSession[]; // extraSessions
  ed?: number; // eventDays
  ts?: string; // selectedThemeSwatch
  cfv?: Record<string, string>; // customFieldValues
  fn?: FunctionPlanTab[]; // multi-function planner tabs
  afn?: string; // activeFunctionId
  ld?: LinearDayPlan[]; // linear wedding day-by-day plans
}

function normalizeMealSlot(raw: unknown): MealSlot {
  if (typeof raw !== 'string') return '';
  const lower = raw.trim().toLowerCase();
  if (lower === 'breakfast') return 'Breakfast';
  if (lower === 'lunch') return 'Lunch';
  if (lower === 'hi-tea' || lower === 'hitea' || lower === 'high tea') return 'Hi-Tea';
  if (lower === 'dinner') return 'Dinner';
  return '';
}

function toBase64Url(jsonStr: string): string {
  const bytes = new TextEncoder().encode(jsonStr);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(token: string): string {
  const padded = token.replace(/-/g, '+').replace(/_/g, '/');
  const padLen = (4 - (padded.length % 4)) % 4;
  const binary = atob(padded + '='.repeat(padLen));
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

export function configHasNonVegOrEgg(config: CatererConfig): boolean {
  if (config.isPureVeg) return false;
  const inDishes = config.dishes.some(
    (d) => d.diet === 'non-veg' || d.diet === 'egg'
  );
  if (inDishes) return true;
  return (config.bulkItems ?? []).some(
    (b) => b.diet === 'non-veg' || b.diet === 'egg'
  );
}

export function getDefaultDietForConfig(config: CatererConfig): DietPreference {
  return configHasNonVegOrEgg(config) ? 'veg-nonveg' : 'veg';
}

export function getDefaultSelection(config: CatererConfig): SelectionState {
  const defaultPkg =
    config.packages.find((p) => p.id === 'gold') ?? config.packages[0];
  const showGuestCount = config.slipSections?.showGuestCount !== false;
  const showPackages = config.slipSections?.showPackages !== false;
  const hasBulkItems = (config.bulkItems?.length ?? 0) > 0;
  const defaultOrderMode: OrderMode =
    config.catalogType === 'bulk' || (config.catalogType === 'hybrid' && !showPackages && hasBulkItems)
      ? 'bulk'
      : 'packages';
  const configuredDefault =
    typeof config.defaultGuestCount === 'number' &&
    Number.isFinite(config.defaultGuestCount)
      ? Math.max(1, Math.min(2000, Math.round(config.defaultGuestCount)))
      : 50;
  const defaultGuestCount =
    defaultOrderMode === 'bulk' || !showGuestCount
      ? 1
      : config.lockMinGuests
        ? Math.max(configuredDefault, defaultPkg?.minGuests ?? 1)
        : configuredDefault;

  const defaultDiet = getDefaultDietForConfig(config);
  const presetLabels =
    config.enableMultiFunctionMenus && Array.isArray(config.presetFunctionLabels)
      ? config.presetFunctionLabels.map((s) => s.trim()).filter(Boolean).slice(0, 20)
      : [];
  const defaultFunctions: FunctionPlanTab[] | undefined =
    presetLabels.length > 0
      ? presetLabels.map((label, idx) => ({
          id: `fn-${idx + 1}`,
          label,
          date: '',
          mealSlot: '',
          guestCount: defaultGuestCount,
          diet: defaultDiet,
          packageId: defaultPkg?.id ?? '',
          orderMode: defaultOrderMode,
          selectedDishIds: [],
          bulkQuantities: {},
          selectedAddOnIds: [],
        }))
      : undefined;

  return {
    context: {
      eventType: '',
      eventDate: '',
      mealSlot: '',
      locality: '',
      notes: '',
      customDishRequest: '',
      guestCount: defaultGuestCount,
      diet: defaultDiet,
      eventDays: 1,
      extraSessions: [],
    },
    packageId: defaultPkg?.id ?? '',
    orderMode: defaultOrderMode,
    selectedDishIds: [],
    bulkQuantities: {},
    selectedAddOnIds: [],
    unitAddOnQuantities: {},
    ...(defaultFunctions
      ? {
          functions: defaultFunctions,
          activeFunctionId: defaultFunctions[0].id,
        }
      : {}),
  };
}

function decodeTokenToSelection(
  token: string,
  config: CatererConfig,
  fallback: SelectionState
): SelectionState | null {
  try {
    const parsed = JSON.parse(fromBase64Url(token)) as Partial<EncodedCompactState>;
    const validPkg = config.packages.some((p) => p.id === parsed.p)
      ? (parsed.p as string)
      : fallback.packageId;
    const dishMap = new Map(config.dishes.map((d) => [d.id, d]));
    const validBulkMap = new Map((config.bulkItems ?? []).map((b) => [b.id, b]));
    const validAddOnSet = new Set(config.addOns.map((a) => a.id));

    const showGuestCount = config.slipSections?.showGuestCount !== false;
    const showDietFilter = config.slipSections?.showDietFilter !== false;
    const showAddOns = config.slipSections?.showAddOns !== false;
    const showPackages = config.slipSections?.showPackages !== false;
    const showOrderModeTabs = config.slipSections?.showOrderModeTabs !== false;
    const hasBulkItems = (config.bulkItems?.length ?? 0) > 0;

    const showSearch = config.slipSections?.showSearch !== false;
    void showSearch;
    const showCustomDishRequest = config.slipSections?.showCustomDishRequest !== false;
    const hasNonVegOrEgg = configHasNonVegOrEgg(config);
    let diet: DietPreference =
      showDietFilter &&
      (parsed.d === 'veg' || parsed.d === 'veg-nonveg' || parsed.d === 'jain')
        ? parsed.d
        : fallback.context.diet;
    if (!hasNonVegOrEgg && diet === 'veg-nonveg') {
      diet = 'veg';
    }

    const selectedDishIds = Array.isArray(parsed.ds)
      ? parsed.ds.filter((id) => {
          const dish = dishMap.get(id);
          if (!dish) return false;
          if (!isDishAllowedInPackage(dish, validPkg)) return false;
          if (diet === 'veg') return dish.diet === 'veg';
          if (diet === 'jain') return dish.diet === 'veg' && dish.jainAvailable;
          return true;
        })
      : [];

    const bulkQuantities =
      parsed.bk && typeof parsed.bk === 'object'
        ? Object.fromEntries(
            Object.entries(parsed.bk).filter(([k, v]) => {
              if (typeof v !== 'number' || !Number.isFinite(v) || v <= 0) {
                return false;
              }
              const sep = k.indexOf('::');
              const itemId = sep === -1 ? k : k.slice(0, sep);
              const variantId = sep === -1 ? undefined : k.slice(sep + 2);
              const item = validBulkMap.get(itemId);
              if (!item) return false;
              if (variantId) {
                if (!item.variants?.some((vr) => vr.id === variantId)) return false;
              } else if (item.variants && item.variants.length > 0) {
                return false;
              }
              if (diet === 'veg' && item.diet !== 'veg') return false;
              if (diet === 'jain' && (item.diet !== 'veg' || !item.jainAvailable)) {
                return false;
              }
              return true;
            })
          )
        : {};

    let orderMode: OrderMode = fallback.orderMode ?? 'packages';
    if (config.catalogType === 'bulk') {
      orderMode = 'bulk';
    } else if (config.catalogType === 'hybrid') {
      if (!showPackages && hasBulkItems) {
        orderMode = 'bulk';
      } else if (!showOrderModeTabs && showPackages) {
        orderMode = 'packages';
      } else {
        orderMode = parsed.om === 'bulk' ? 'bulk' : 'packages';
      }
    } else {
      orderMode = 'packages';
    }

    const validSplit =
      showGuestCount &&
      Boolean(config.allowSplitDietGuests) &&
      diet === 'veg-nonveg' &&
      (typeof parsed.vg === 'number' || typeof parsed.nvg === 'number');
    const vegGuests = validSplit
      ? Math.max(0, Math.min(2000, Math.round(parsed.vg ?? 0)))
      : undefined;
    const nonVegGuests = validSplit
      ? Math.max(0, Math.min(2000, Math.round(parsed.nvg ?? 0)))
      : undefined;

    const activePkgMin =
      orderMode !== 'bulk'
        ? Math.max(
            1,
            config.packages.find((p) => p.id === validPkg)?.minGuests ?? 1
          )
        : 1;
    const rawGuestCount = !showGuestCount
      ? 1
      : validSplit
        ? Math.max(1, (vegGuests ?? 0) + (nonVegGuests ?? 0))
        : typeof parsed.g === 'number' && Number.isFinite(parsed.g) && parsed.g >= 1
          ? Math.min(2000, Math.round(parsed.g))
          : fallback.context.guestCount;
    const guestCount =
      showGuestCount && config.lockMinGuests && orderMode !== 'bulk'
        ? Math.max(activePkgMin, rawGuestCount)
        : rawGuestCount;

    const extraSessions: EventSession[] =
      config.allowMultiSession && Array.isArray(parsed.es)
        ? parsed.es
            .slice(0, 5)
            .filter(
              (s): s is EventSession =>
                Boolean(s && typeof s === 'object' && typeof s.label === 'string')
            )
            .map((s, idx) => ({
              id: typeof s.id === 'string' && s.id ? s.id.slice(0, 24) : `sess-${idx + 1}`,
              label: s.label.trim().slice(0, 40),
              date: typeof s.date === 'string' ? s.date.slice(0, 20) : '',
              mealSlot: normalizeMealSlot(s.mealSlot),
              guests:
                showGuestCount &&
                typeof s.guests === 'number' &&
                Number.isFinite(s.guests) &&
                s.guests >= 1
                  ? Math.min(2000, Math.round(s.guests))
                  : fallback.context.guestCount,
            }))
        : [];

    const eventDays =
      config.enableEventDaysMultiplier &&
      typeof parsed.ed === 'number' &&
      Number.isFinite(parsed.ed) &&
      parsed.ed >= 1
        ? Math.min(30, Math.round(parsed.ed))
        : 1;

    const functions: FunctionPlanTab[] | undefined =
      config.enableMultiFunctionMenus && Array.isArray(parsed.fn) && parsed.fn.length > 0
        ? parsed.fn.slice(0, 20).map((fn, idx) => ({
            id: typeof fn.id === 'string' && fn.id ? fn.id.slice(0, 32) : `fn-${idx + 1}`,
            label: typeof fn.label === 'string' && fn.label.trim() ? fn.label.trim().slice(0, 40) : `Function ${idx + 1}`,
            date: typeof fn.date === 'string' ? fn.date.slice(0, 20) : '',
            mealSlot: normalizeMealSlot(fn.mealSlot),
            guestCount: typeof fn.guestCount === 'number' && fn.guestCount >= 1 ? Math.min(2000, Math.round(fn.guestCount)) : guestCount,
            diet: fn.diet === 'veg' || fn.diet === 'jain' || fn.diet === 'veg-nonveg' ? fn.diet : diet,
            packageId: typeof fn.packageId === 'string' && config.packages.some((p) => p.id === fn.packageId) ? fn.packageId : validPkg,
            orderMode: fn.orderMode === 'bulk' ? 'bulk' : 'packages',
            selectedDishIds: Array.isArray(fn.selectedDishIds) ? fn.selectedDishIds.filter((id) => dishMap.has(id)) : [],
            bulkQuantities: fn.bulkQuantities && typeof fn.bulkQuantities === 'object' ? fn.bulkQuantities : {},
            selectedAddOnIds: Array.isArray(fn.selectedAddOnIds) ? fn.selectedAddOnIds.filter((id) => validAddOnSet.has(id)) : [],
          }))
        : undefined;

    return {
      context: {
        eventType: typeof parsed.e === 'string' ? parsed.e.slice(0, 80) : '',
        eventDate: typeof parsed.dt === 'string' ? parsed.dt.slice(0, 20) : '',
        mealSlot: normalizeMealSlot(parsed.m),
        locality: typeof parsed.l === 'string' ? parsed.l.slice(0, 100) : '',
        notes: typeof parsed.n === 'string' ? parsed.n.slice(0, 240) : '',
        customDishRequest:
          showCustomDishRequest && typeof parsed.cd === 'string'
            ? parsed.cd.slice(0, 200)
            : '',
        guestCount,
        diet,
        eventDays,
        ...(typeof parsed.ts === 'string' && parsed.ts.trim()
          ? { selectedThemeSwatch: parsed.ts.trim().slice(0, 48) }
          : {}),
        ...(parsed.cfv && typeof parsed.cfv === 'object'
          ? {
              customFieldValues: Object.fromEntries(
                Object.entries(parsed.cfv)
                  .filter(([, val]) => typeof val === 'string' && val.trim().length > 0)
                  .map(([k, val]) => [k, String(val).slice(0, 240)])
              ),
            }
          : {}),
        ...(validSplit ? { vegGuests, nonVegGuests } : {}),
        ...(extraSessions.length > 0 ? { extraSessions } : {}),
      },
      packageId: validPkg,
      orderMode,
      selectedDishIds,
      bulkQuantities,
      selectedAddOnIds:
        showAddOns && Array.isArray(parsed.a)
          ? parsed.a.filter((id) => validAddOnSet.has(id))
          : [],
      unitAddOnQuantities:
        showAddOns && parsed.u && typeof parsed.u === 'object'
          ? Object.fromEntries(
              Object.entries(parsed.u).filter(
                ([k, v]) => validAddOnSet.has(k) && typeof v === 'number' && v > 0
              )
            )
          : {},
      ...(functions ? { functions } : {}),
      ...(typeof parsed.afn === 'string' && parsed.afn ? { activeFunctionId: parsed.afn } : {}),
      ...(Array.isArray(parsed.ld) && parsed.ld.length > 0
        ? { linearDays: parsed.ld.slice(0, 10) }
        : {}),
    };
  } catch {
    return null;
  }
}

export function encodeSelectionToken(selection: SelectionState): string {
  const payload: EncodedCompactState = {
    p: selection.packageId,
    g: selection.context.guestCount,
    d: selection.context.diet,
    ds: selection.selectedDishIds,
  };
  if (selection.orderMode === 'bulk') payload.om = 'bulk';
  if (
    selection.context.diet === 'veg-nonveg' &&
    (selection.context.vegGuests !== undefined ||
      selection.context.nonVegGuests !== undefined)
  ) {
    payload.vg = Math.max(0, Math.round(selection.context.vegGuests ?? 0));
    payload.nvg = Math.max(0, Math.round(selection.context.nonVegGuests ?? 0));
  }
  if (selection.context.eventType.trim()) payload.e = selection.context.eventType.trim();
  if (selection.context.eventDate.trim()) payload.dt = selection.context.eventDate.trim();
  if (selection.context.mealSlot) payload.m = selection.context.mealSlot;
  if (selection.context.locality.trim()) payload.l = selection.context.locality.trim();
  if (selection.context.notes?.trim()) payload.n = selection.context.notes.trim().slice(0, 240);
  if (selection.context.customDishRequest?.trim()) {
    payload.cd = selection.context.customDishRequest.trim().slice(0, 200);
  }
  const activeBulk = Object.fromEntries(
    Object.entries(selection.bulkQuantities ?? {}).filter(([, qty]) => qty > 0)
  );
  if (Object.keys(activeBulk).length > 0) payload.bk = activeBulk;
  if (selection.selectedAddOnIds.length > 0) payload.a = selection.selectedAddOnIds;
  const activeUnits = Object.fromEntries(
    Object.entries(selection.unitAddOnQuantities).filter(([, qty]) => qty > 0)
  );
  if (Object.keys(activeUnits).length > 0) payload.u = activeUnits;
  if (selection.context.extraSessions && selection.context.extraSessions.length > 0) {
    payload.es = selection.context.extraSessions.slice(0, 5);
  }
  if (selection.context.eventDays && selection.context.eventDays > 1) {
    payload.ed = selection.context.eventDays;
  }
  if (selection.context.selectedThemeSwatch) {
    payload.ts = selection.context.selectedThemeSwatch;
  }
  if (selection.context.customFieldValues && Object.keys(selection.context.customFieldValues).length > 0) {
    payload.cfv = selection.context.customFieldValues;
  }
  if (selection.functions && selection.functions.length > 0) {
    payload.fn = selection.functions.slice(0, 6);
  }
  if (selection.activeFunctionId) {
    payload.afn = selection.activeFunctionId;
  }
  if (selection.linearDays && selection.linearDays.length > 0) {
    payload.ld = selection.linearDays.slice(0, 10);
  }

  return toBase64Url(JSON.stringify(payload));
}

export function persistSelectionToLocalStorage(
  selection: SelectionState,
  slug: string
): void {
  try {
    const token = encodeSelectionToken(selection);
    window.localStorage.setItem(getStorageKey(slug), token);
  } catch {
    // Ignore storage quota / private mode failures
  }
}

export function clearPersistedSelection(slug: string): void {
  try {
    window.localStorage.removeItem(getStorageKey(slug));
  } catch {
    // Ignore
  }
}

export function parseInitialStateFromUrl(
  search: string,
  hash: string,
  config: CatererConfig,
  slug: string
): { selection: SelectionState; consumedUrlParams: boolean } {
  const params = new URLSearchParams(search);
  const hashParams = new URLSearchParams(hash.startsWith('#') ? hash.slice(1) : hash);
  const fallback = getDefaultSelection(config);

  // 1. Explicit shared token in URL hash (#s=...) or query (?s=...)
  const encodedToken = hashParams.get('s') ?? params.get('s');
  if (encodedToken) {
    const decoded = decodeTokenToSelection(encodedToken, config, fallback);
    if (decoded) {
      return {
        selection: decoded,
        consumedUrlParams: true,
      };
    }
  }

  // 2. Sales staff pre-fill params (?pax=50&diet=veg&date=...&meal=...&area=...&notes=...&pkg=gold&vg=30&nvg=20&mode=bulk)
  const hasStaffPrefill =
    params.has('pax') ||
    params.has('vg') ||
    params.has('nvg') ||
    params.has('mode') ||
    params.has('diet') ||
    params.has('date') ||
    params.has('meal') ||
    params.has('area') ||
    params.has('event') ||
    params.has('notes') ||
    params.has('pkg');

  if (!hasStaffPrefill) {
    // 3. WhatsApp in-app browser WebView resilience: restore per-business draft
    try {
      const savedToken = window.localStorage.getItem(getStorageKey(slug));
      if (savedToken) {
        const restored = decodeTokenToSelection(savedToken, config, fallback);
        if (restored) {
          return {
            selection: restored,
            consumedUrlParams: false,
          };
        }
      }
    } catch {
      // Ignore storage access errors
    }

    return {
      selection: fallback,
      consumedUrlParams: false,
    };
  }

  const paxParam = params.get('pax');
  const vgParam = params.get('vg');
  const nvgParam = params.get('nvg');
  const modeParam = params.get('mode')?.toLowerCase();
  const dietParam = params.get('diet')?.toLowerCase();
  const dateParam = params.get('date');
  const mealParam = params.get('meal');
  const areaParam = params.get('area');
  const eventParam = params.get('event');
  const notesParam = params.get('notes');
  const pkgParam = params.get('pkg')?.toLowerCase();

  const showGuestCount = config.slipSections?.showGuestCount !== false;
  const showDietFilter = config.slipSections?.showDietFilter !== false;
  const showPackages = config.slipSections?.showPackages !== false;
  const showOrderModeTabs = config.slipSections?.showOrderModeTabs !== false;
  const hasBulkItems = (config.bulkItems?.length ?? 0) > 0;

  let guestCount = fallback.context.guestCount;
  if (showGuestCount && paxParam) {
    const num = Number.parseInt(paxParam, 10);
    if (Number.isFinite(num) && num >= 1 && num <= 2000) {
      guestCount = num;
    }
  }

  const hasNonVegOrEgg = configHasNonVegOrEgg(config);
  let diet: DietPreference = fallback.context.diet;
  if (showDietFilter) {
    if (dietParam === 'veg' || dietParam === 'pure-veg') {
      diet = 'veg';
    } else if (dietParam === 'jain') {
      diet = 'jain';
    } else if (
      hasNonVegOrEgg &&
      (dietParam === 'nonveg' || dietParam === 'veg-nonveg' || dietParam === 'all')
    ) {
      diet = 'veg-nonveg';
    }
  }

  let vegGuests: number | undefined;
  let nonVegGuests: number | undefined;
  if (
    showGuestCount &&
    config.allowSplitDietGuests &&
    diet === 'veg-nonveg' &&
    (vgParam !== null || nvgParam !== null)
  ) {
    const vgNum = Number.parseInt(vgParam ?? '0', 10);
    const nvgNum = Number.parseInt(nvgParam ?? '0', 10);
    vegGuests = Number.isFinite(vgNum) ? Math.max(0, Math.min(2000, vgNum)) : 0;
    nonVegGuests = Number.isFinite(nvgNum) ? Math.max(0, Math.min(2000, nvgNum)) : 0;
    guestCount = Math.max(1, vegGuests + nonVegGuests);
  }

  let orderMode: OrderMode = fallback.orderMode ?? 'packages';
  if (config.catalogType === 'bulk') {
    orderMode = 'bulk';
  } else if (config.catalogType === 'hybrid') {
    if (!showPackages && hasBulkItems) {
      orderMode = 'bulk';
    } else if (!showOrderModeTabs && showPackages) {
      orderMode = 'packages';
    } else if (modeParam === 'bulk') {
      orderMode = 'bulk';
    }
  }

  let packageId = fallback.packageId;
  if (pkgParam && config.packages.some((p) => p.id === pkgParam)) {
    packageId = pkgParam;
  }

  if (showGuestCount && config.lockMinGuests && orderMode !== 'bulk') {
    const pkgMin = Math.max(
      1,
      config.packages.find((p) => p.id === packageId)?.minGuests ?? 1
    );
    guestCount = Math.max(pkgMin, guestCount);
  }

  return {
    selection: {
      ...fallback,
      packageId,
      orderMode,
      selectedDishIds: [],
      bulkQuantities: {},
      context: {
        eventType: eventParam ? eventParam.slice(0, 80) : '',
        eventDate: dateParam ? dateParam.slice(0, 20) : '',
        mealSlot: normalizeMealSlot(mealParam),
        locality: areaParam ? areaParam.slice(0, 100) : '',
        notes: notesParam ? notesParam.slice(0, 240) : '',
        customDishRequest: '',
        guestCount,
        diet,
        ...(vegGuests !== undefined ? { vegGuests, nonVegGuests } : {}),
        extraSessions: [],
      },
    },
    consumedUrlParams: true,
  };
}

export function getCleanSlipUrlTarget(businessSlug: string): string {
  const url = new URL(window.location.href);
  const existingQuerySlug = url.searchParams.get('c');
  const isPhotos =
    url.pathname.replace(/\/+$/, '').endsWith('/photos') ||
    url.searchParams.get('view') === 'photos';

  if (url.pathname === '/' && (existingQuerySlug || businessSlug)) {
    const nextParams = new URLSearchParams();
    nextParams.set('c', existingQuerySlug || businessSlug);
    if (isPhotos) nextParams.set('view', 'photos');
    return `/?${nextParams.toString()}`;
  }

  return isPhotos ? `/${businessSlug}/photos` : `/${businessSlug}`;
}

export function buildShareableUrl(
  selection: SelectionState,
  businessSlug?: string
): string {
  const token = encodeSelectionToken(selection);
  const url = new URL(window.location.href);
  const existingQuerySlug = url.searchParams.get('c');
  url.search = '';
  if (url.pathname.replace(/\/+$/, '').endsWith('/photos')) {
    url.pathname =
      url.pathname.replace(/\/photos\/?$/, '') ||
      (businessSlug ? `/${businessSlug}` : '/');
  }
  if (url.pathname === '/' && (existingQuerySlug || businessSlug)) {
    url.searchParams.set('c', existingQuerySlug || businessSlug || '');
  }
  const hashParams = new URLSearchParams();
  hashParams.set('s', token);
  url.hash = hashParams.toString();
  return url.toString();
}
