import type {
  CatererConfig,
  DietPreference,
  OperatingMode,
  SelectionState,
} from '../types/menuslip';

const LOCAL_STORAGE_KEY = 'menuslip_draft_v1';

interface EncodedCompactState {
  p: string; // packageId
  g: number; // guestCount
  d: DietPreference; // diet
  e?: string; // eventType
  dt?: string; // eventDate
  l?: string; // locality
  ds: string[]; // dishIds
  a?: string[]; // addOnIds
  u?: Record<string, number>; // unit quantities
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

export function getDefaultSelection(config: CatererConfig): SelectionState {
  const defaultPkg = config.packages.find((p) => p.id === 'gold') ?? config.packages[0];
  return {
    context: {
      eventType: '',
      eventDate: '',
      locality: '',
      guestCount: 50,
      diet: 'veg-nonveg',
    },
    packageId: defaultPkg.id,
    selectedDishIds: [
      'st1-paneer-tikka',
      'st1-dahi-kebab',
      'st2-murgh-malai',
      'pm-paneer-lababdar',
      'nv-butter-chicken',
      'dr-dal-makhani',
      'dr-subz-biryani',
      'br-butter-naan',
      'br-tandoori-roti',
      'sr-boondi-raita',
      'ds-gulab-jamun',
    ],
    selectedAddOnIds: ['ao-buffet-linen'],
    unitAddOnQuantities: {},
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
    const validDishSet = new Set(config.dishes.map((d) => d.id));
    const validAddOnSet = new Set(config.addOns.map((a) => a.id));

    const diet: DietPreference =
      parsed.d === 'veg' || parsed.d === 'veg-nonveg' || parsed.d === 'jain'
        ? parsed.d
        : fallback.context.diet;

    return {
      context: {
        eventType: typeof parsed.e === 'string' ? parsed.e : '',
        eventDate: typeof parsed.dt === 'string' ? parsed.dt : '',
        locality: typeof parsed.l === 'string' ? parsed.l : '',
        guestCount:
          typeof parsed.g === 'number' && Number.isFinite(parsed.g) && parsed.g >= 1
            ? Math.min(2000, Math.round(parsed.g))
            : fallback.context.guestCount,
        diet,
      },
      packageId: validPkg,
      selectedDishIds: Array.isArray(parsed.ds)
        ? parsed.ds.filter((id) => validDishSet.has(id))
        : [],
      selectedAddOnIds: Array.isArray(parsed.a)
        ? parsed.a.filter((id) => validAddOnSet.has(id))
        : [],
      unitAddOnQuantities:
        parsed.u && typeof parsed.u === 'object'
          ? Object.fromEntries(
              Object.entries(parsed.u).filter(
                ([k, v]) => validAddOnSet.has(k) && typeof v === 'number' && v > 0
              )
            )
          : {},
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
  if (selection.context.eventType.trim()) payload.e = selection.context.eventType.trim();
  if (selection.context.eventDate.trim()) payload.dt = selection.context.eventDate.trim();
  if (selection.context.locality.trim()) payload.l = selection.context.locality.trim();
  if (selection.selectedAddOnIds.length > 0) payload.a = selection.selectedAddOnIds;
  const activeUnits = Object.fromEntries(
    Object.entries(selection.unitAddOnQuantities).filter(([, qty]) => qty > 0)
  );
  if (Object.keys(activeUnits).length > 0) payload.u = activeUnits;

  return toBase64Url(JSON.stringify(payload));
}

export function persistSelectionToLocalStorage(selection: SelectionState): void {
  try {
    const token = encodeSelectionToken(selection);
    window.localStorage.setItem(LOCAL_STORAGE_KEY, token);
  } catch {
    // Ignore storage quota / private mode failures
  }
}

export function clearPersistedSelection(): void {
  try {
    window.localStorage.removeItem(LOCAL_STORAGE_KEY);
  } catch {
    // Ignore
  }
}

export function parseInitialStateFromUrl(
  search: string,
  hash: string,
  config: CatererConfig
): { selection: SelectionState; modeOverride?: OperatingMode; restoredFromShare: boolean } {
  const params = new URLSearchParams(search);
  const hashParams = new URLSearchParams(hash.startsWith('#') ? hash.slice(1) : hash);
  const fallback = getDefaultSelection(config);

  let modeOverride: OperatingMode | undefined;
  const modeParam = (params.get('mode') ?? hashParams.get('mode'))?.toUpperCase();
  if (modeParam === 'A' || modeParam === 'B' || modeParam === 'C') {
    modeOverride = modeParam;
  }

  // 1. Explicit shared token in URL hash (#s=...) or query (?s=...)
  const encodedToken = hashParams.get('s') ?? params.get('s');
  if (encodedToken) {
    const decoded = decodeTokenToSelection(encodedToken, config, fallback);
    if (decoded) {
      return {
        selection: decoded,
        modeOverride,
        restoredFromShare: true,
      };
    }
  }

  // 2. Sales staff pre-fill params (?pax=50&diet=veg&date=...&area=...&pkg=gold)
  const hasStaffPrefill =
    params.has('pax') ||
    params.has('diet') ||
    params.has('date') ||
    params.has('area') ||
    params.has('event') ||
    params.has('pkg');

  if (!hasStaffPrefill) {
    // 3. WhatsApp in-app browser WebView resilience: restore from localStorage if tab reloaded
    try {
      const savedToken = window.localStorage.getItem(LOCAL_STORAGE_KEY);
      if (savedToken) {
        const restored = decodeTokenToSelection(savedToken, config, fallback);
        if (restored) {
          return {
            selection: restored,
            modeOverride,
            restoredFromShare: false,
          };
        }
      }
    } catch {
      // Ignore storage access errors
    }
  }

  const paxParam = params.get('pax');
  const dietParam = params.get('diet')?.toLowerCase();
  const dateParam = params.get('date');
  const areaParam = params.get('area');
  const eventParam = params.get('event');
  const pkgParam = params.get('pkg')?.toLowerCase();

  let guestCount = fallback.context.guestCount;
  if (paxParam) {
    const num = Number.parseInt(paxParam, 10);
    if (Number.isFinite(num) && num >= 1 && num <= 2000) {
      guestCount = num;
    }
  }

  let diet: DietPreference = fallback.context.diet;
  if (dietParam === 'veg' || dietParam === 'pure-veg') {
    diet = 'veg';
  } else if (dietParam === 'jain') {
    diet = 'jain';
  } else if (dietParam === 'nonveg' || dietParam === 'veg-nonveg' || dietParam === 'all') {
    diet = 'veg-nonveg';
  }

  let packageId = fallback.packageId;
  if (pkgParam && config.packages.some((p) => p.id === pkgParam)) {
    packageId = pkgParam;
  }

  const dishMap = new Map(config.dishes.map((d) => [d.id, d]));
  const filteredDishes = fallback.selectedDishIds.filter((id) => {
    const dish = dishMap.get(id);
    if (!dish) return false;
    if (diet === 'veg') return dish.diet === 'veg';
    if (diet === 'jain') return dish.diet === 'veg' && dish.jainAvailable;
    return true;
  });

  return {
    selection: {
      ...fallback,
      packageId,
      selectedDishIds: filteredDishes,
      context: {
        eventType: eventParam ?? '',
        eventDate: dateParam ?? '',
        locality: areaParam ?? '',
        guestCount,
        diet,
      },
    },
    modeOverride,
    restoredFromShare: false,
  };
}

export function buildShareableUrl(
  selection: SelectionState,
  mode?: OperatingMode
): string {
  const token = encodeSelectionToken(selection);
  const url = new URL(window.location.href);
  url.search = '';
  const hashParams = new URLSearchParams();
  hashParams.set('s', token);
  if (mode) {
    hashParams.set('mode', mode);
  }
  url.hash = hashParams.toString();
  return url.toString();
}
