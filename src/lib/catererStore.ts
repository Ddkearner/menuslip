import type { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  documentId,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  startAfter,
  updateDoc,
  type DocumentData,
  type QueryDocumentSnapshot,
} from 'firebase/firestore';
import { DEFAULT_CATERER_CONFIG } from '../data/catererConfig';
import type {
  BookingTermsConfig,
  BusinessType,
  CatererBusiness,
  ClientReview,
  CustomerFormConfig,
  CustomerFormFieldConfig,
  CustomerInfoField,
  CustomerInfoFieldType,
  GalleryPhoto,
  ManagePermissions,
  OnboardingRequest,
  PackageDefinition,
  PdfLetterheadConfig,
  PdfSocialHandle,
  PdfSocialPlatform,
  ThemeSwatchOption,
  TrustStat,
} from '../types/menuslip';
import {
  db,
  handleFirestoreError,
  OperationType,
  SUPERADMIN_EMAIL,
} from './firebase';
import {
  clearCachedBusiness,
  clearCachedLogo,
  readCachedGallery,
  readCachedLogo,
  writeCachedGallery,
  writeCachedLogo,
} from './slipCache';
import { sanitizeSlipSections } from './slipSections';

const NETWORK_TIMEOUT_MS = 10_000;

function withTimeout<T>(promise: Promise<T>, ms = NETWORK_TIMEOUT_MS): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = window.setTimeout(() => {
      reject(new Error('network-timeout'));
    }, ms);
    promise.then(
      (val) => {
        window.clearTimeout(timer);
        resolve(val);
      },
      (err) => {
        window.clearTimeout(timer);
        reject(err);
      }
    );
  });
}

export const DEFAULT_BUSINESS_SLUG = 'saffron-and-brass';
const MAX_FIRESTORE_DOC_BYTES = 920_000;
export const MAX_DISHES = 5000;

export function slugifyBrandName(input: string, maxLen = 60): string {
  const cleaned = input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, maxLen)
    .replace(/-+$/, '');
  return cleaned.length >= 2 ? cleaned : `caterer-${Date.now().toString(36)}`;
}

export function buildUniqueSlug(baseInput: string, existingSlugs: Set<string>): string {
  const base = slugifyBrandName(baseInput, 54);
  if (!existingSlugs.has(base)) return base;
  for (let i = 2; i < 100; i += 1) {
    const candidate = `${base}-${i}`;
    if (!existingSlugs.has(candidate)) return candidate;
  }
  return `${base.slice(0, 50)}-${Date.now().toString(36).slice(-4)}`;
}

export function isSafeImageSrc(raw: string): boolean {
  const src = raw.trim();
  if (!src) return false;
  if (src.startsWith('/src/assets/') || src.startsWith('/assets/')) return true;
  if (/^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=\s]+$/i.test(src)) {
    return src.length <= 220_000;
  }
  try {
    const parsed = new URL(src);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function isSafeLogoSrc(raw: string): boolean {
  const src = raw.trim();
  if (!src) return false;
  if (src.length > 120_000) return false;
  if (src.startsWith('/src/assets/') || src.startsWith('/assets/')) return true;
  if (/^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/i.test(src)) {
    return true;
  }
  try {
    const parsed = new URL(src);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export const LOGO_MEDIA_SENTINEL = 'media:logo';

function normalizeLogoSrc(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const src = raw.replace(/[\r\n]+/g, '').trim();
  if (!isSafeLogoSrc(src)) return '';
  const commaIdx = src.indexOf(',');
  if (commaIdx > 0 && /^data:image\//i.test(src)) {
    return `${src.slice(0, commaIdx).toLowerCase()}${src.slice(commaIdx)}`;
  }
  if (/^https?:\/\//i.test(src)) {
    return src.replace(/^https?:\/\//i, (scheme) => scheme.toLowerCase());
  }
  return src;
}

function splitLogoForFirestore(raw: unknown): {
  docLogoRef: string;
  mediaLogoSrc: string | null;
  displayLogoUrl: string;
} {
  const trimmed = typeof raw === 'string' ? raw.trim() : '';
  if (trimmed === LOGO_MEDIA_SENTINEL) {
    return {
      docLogoRef: LOGO_MEDIA_SENTINEL,
      mediaLogoSrc: null,
      displayLogoUrl: LOGO_MEDIA_SENTINEL,
    };
  }
  const normalized = normalizeLogoSrc(trimmed);
  if (!normalized) {
    return { docLogoRef: '', mediaLogoSrc: '', displayLogoUrl: '' };
  }
  if (normalized.startsWith('data:image/')) {
    return {
      docLogoRef: LOGO_MEDIA_SENTINEL,
      mediaLogoSrc: normalized,
      displayLogoUrl: normalized,
    };
  }
  const shortRef = normalized.slice(0, 2048);
  return { docLogoRef: shortRef, mediaLogoSrc: '', displayLogoUrl: shortRef };
}

function sanitizeHeaderBrandDisplay(
  val: unknown
): CatererBusiness['headerBrandDisplay'] {
  if (val === 'logo-only' || val === 'name-only' || val === 'logo-and-name') {
    return val;
  }
  return 'logo-and-name';
}

function sanitizeHeaderLogoSize(
  val: unknown
): CatererBusiness['headerLogoSize'] {
  if (val === 'sm' || val === 'md' || val === 'lg') {
    return val;
  }
  return 'md';
}

const VALID_HEADER_BTN_ICONS = new Set([
  'instagram',
  'map',
  'globe',
  'youtube',
  'facebook',
  'file',
  'star',
  'link',
]);

export function sanitizeHeaderTagline(val: unknown): string {
  if (typeof val !== 'string') return '';
  return val.trim().slice(0, 100);
}

export function sanitizeHeaderLinksStyle(
  val: unknown,
  fallbackHasInlineButtons = false
): NonNullable<CatererBusiness['headerLinksStyle']> {
  if (val === 'sheet' || val === 'inline') return val;
  return fallbackHasInlineButtons ? 'inline' : 'sheet';
}

export function sanitizeDefaultGuestCount(val: unknown): number {
  const num = typeof val === 'number' ? val : Number.parseInt(String(val ?? ''), 10);
  if (!Number.isFinite(num)) return 50;
  return Math.max(1, Math.min(2000, Math.round(num)));
}

export function normalizeHeaderButtonUrl(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (/^https?:\/\//i.test(trimmed)) return trimmed.slice(0, 500);
  if (/^[a-z0-9-]+(\.[a-z0-9-]+)+(\/.*)?$/i.test(trimmed)) {
    return `https://${trimmed}`.slice(0, 500);
  }
  return '';
}

export function sanitizeHeaderCustomButtons(
  raw: unknown
): NonNullable<CatererBusiness['headerCustomButtons']> {
  if (!Array.isArray(raw)) return [];
  const out: NonNullable<CatererBusiness['headerCustomButtons']> = [];
  const seen = new Set<string>();
  for (let i = 0; i < raw.length && out.length < 8; i += 1) {
    const item = raw[i] as Record<string, unknown> | null;
    if (!item || typeof item !== 'object') continue;
    const label = typeof item.label === 'string' ? item.label.trim().slice(0, 24) : '';
    const url = typeof item.url === 'string' ? normalizeHeaderButtonUrl(item.url) : '';
    if (!label || !url) continue;
    const rawIcon = typeof item.icon === 'string' ? item.icon.trim() : 'link';
    const icon = VALID_HEADER_BTN_ICONS.has(rawIcon)
      ? (rawIcon as NonNullable<CatererBusiness['headerCustomButtons']>[number]['icon'])
      : 'link';
    let id =
      typeof item.id === 'string' && item.id.trim()
        ? slugifyBrandName(item.id, 32)
        : `btn-${i + 1}`;
    if (!id || seen.has(id)) id = `btn-${i + 1}-${out.length + 1}`;
    seen.add(id);
    out.push({ id, label, url, icon });
  }
  return out;
}

export function sanitizeHeaderCredentials(
  raw: unknown
): NonNullable<CatererBusiness['headerCredentials']> {
  if (!Array.isArray(raw)) return [];
  const out: NonNullable<CatererBusiness['headerCredentials']> = [];
  const seen = new Set<string>();
  for (let i = 0; i < raw.length && out.length < 8; i += 1) {
    const item = raw[i] as Record<string, unknown> | null;
    if (!item || typeof item !== 'object') continue;
    const label = typeof item.label === 'string' ? item.label.trim().slice(0, 36) : '';
    if (!label) continue;
    const kind = item.kind === 'certificate' ? 'certificate' : 'license';
    const number =
      typeof item.number === 'string' ? item.number.trim().slice(0, 48) : '';
    const issuer =
      typeof item.issuer === 'string' ? item.issuer.trim().slice(0, 60) : '';
    const url =
      typeof item.url === 'string' ? normalizeHeaderButtonUrl(item.url) : '';
    let id =
      typeof item.id === 'string' && item.id.trim()
        ? slugifyBrandName(item.id, 32)
        : `cred-${i + 1}`;
    if (!id || seen.has(id)) id = `cred-${i + 1}-${out.length + 1}`;
    seen.add(id);
    out.push({
      id,
      kind,
      label,
      ...(number ? { number } : {}),
      ...(issuer ? { issuer } : {}),
      ...(url ? { url } : {}),
    });
  }
  return out;
}

export function formatFriendlyError(error: unknown, fallback: string): string {
  const raw = error instanceof Error ? error.message : String(error ?? '');
  let inner = raw;
  let opType = '';
  let errPath = '';
  try {
    const parsed = JSON.parse(raw) as {
      error?: string;
      operationType?: string;
      path?: string | null;
    };
    if (parsed && typeof parsed.error === 'string') {
      inner = parsed.error;
    }
    if (parsed && typeof parsed.operationType === 'string') {
      opType = parsed.operationType;
    }
    if (parsed && typeof parsed.path === 'string') {
      errPath = parsed.path;
    }
  } catch {
    // Plain error message
  }

  const lower = inner.toLowerCase();
  if (lower.includes('auth/unauthorized-domain')) {
    const host =
      typeof window !== 'undefined' && window.location.hostname
        ? window.location.hostname
        : 'this domain';
    return `Domain "${host}" is not authorized in Firebase Auth. Add "${host}" under Firebase Console → Authentication → Settings → Authorized domains.`;
  }
  if (lower.includes('auth/popup-blocked')) {
    return 'Sign-in popup was blocked by your browser. Allow popups for this site and try again.';
  }
  if (lower.includes('auth/popup-closed-by-user')) {
    return 'Sign-in was cancelled before completing.';
  }
  if (lower.includes('document is too large') || lower.includes('maximum size') || lower.includes('1,048,576')) {
    return 'This business exceeds the 1 MB cloud limit. Remove a few gallery photos or use smaller images.';
  }
  if (lower.includes('quota exceeded')) {
    return 'Daily database quota reached. Please try again after midnight Pacific or upgrade your Firebase plan.';
  }
  if (lower.includes('permission') || lower.includes('insufficient')) {
    const detail = opType && errPath ? ` (${opType} · ${errPath})` : '';
    return `Permission denied while saving${detail}. Make sure you are signed in with an authorized account and try again.`;
  }
  if (lower.includes('offline') || lower.includes('network') || lower.includes('failed to fetch')) {
    return 'Unable to reach the server. Check your internet connection and try again.';
  }
  return inner && inner.length <= 180 ? inner : fallback;
}

export async function checkIsCloudAdmin(user: User | null): Promise<boolean> {
  if (!user || !user.emailVerified) return false;
  if (user.email === SUPERADMIN_EMAIL) return true;
  try {
    const snap = await getDoc(doc(db, 'admins', user.uid));
    return snap.exists() && snap.data()?.role === 'superadmin';
  } catch {
    return false;
  }
}

export function getDefaultBusiness(): CatererBusiness {
  return {
    ...DEFAULT_CATERER_CONFIG,
    slug: DEFAULT_BUSINESS_SLUG,
    isPublished: true,
    syncedToCloud: false,
  };
}

export function createBlankBusinessTemplate(
  brandName: string,
  city: string,
  phone: string,
  slugInput?: string
): CatererBusiness {
  const cleanName = brandName.trim().slice(0, 80) || 'New Catering House';
  const cleanCity = city.trim().slice(0, 80) || 'Bengaluru';
  const cleanPhone = phone.trim().slice(0, 24) || '+91 98450 00000';
  const rawWaDigits = cleanPhone.replace(/[^\d]/g, '').slice(0, 20);
  const waDigits =
    rawWaDigits.length === 10 && /^[6-9]/.test(rawWaDigits)
      ? `91${rawWaDigits}`
      : rawWaDigits || '919845000000';
  const slug = slugifyBrandName(slugInput?.trim() || cleanName);

  return {
    slug,
    isPublished: true,
    brandName: cleanName,
    city: cleanCity,
    serviceWindowNote: `Serving 25 to 250 guests across ${cleanCity}`,
    whatsappNumber: waDigits.length >= 6 ? waDigits : '919845000000',
    displayPhone: cleanPhone.length >= 6 ? cleanPhone : '+91 98450 00000',
    operatingMode: 'A',
    rangeVariance: 0.05,
    taxInclusive: false,
    taxRate: 0.05,
    dishBoundaryMode: 'paid-upgrade',
    themePreset: 'forest',
    customAccent: '',
    disclaimer:
      'This slip is a selection and rough estimate. Final availability, transport, and pricing are confirmed on call.',
    gallery: [
      {
        id: 'gal-1',
        src: '/src/assets/images/buffet_chafing_setup_1797249132531.jpg',
      },
      {
        id: 'gal-2',
        src: '/src/assets/images/live_tandoor_counter_1797249135205.jpg',
      },
    ],
    packages: [
      {
        id: 'silver',
        name: 'Silver',
        tagline: 'House gatherings & office lunches',
        minGuests: 25,
        serviceDuration: '3 hrs',
        slabs: [
          { min: 25, max: 40, rate: 650 },
          { min: 41, max: 80, rate: 590 },
          { min: 81, max: null, rate: 540 },
        ],
        slots: [
          {
            categoryId: 'starters-1',
            label: 'Starters',
            shortLabel: 'Starters',
            helperText: 'Pick 2 starters',
            limit: 2,
            extraDishRate: 80,
          },
          {
            categoryId: 'paneer-mains',
            label: 'Main Courses',
            shortLabel: 'Mains',
            helperText: 'Pick 2 main courses',
            limit: 2,
            extraDishRate: 95,
          },
          {
            categoryId: 'dal-rice',
            label: 'Dal & Rice',
            shortLabel: 'Dal & Rice',
            helperText: 'Pick 2 lentil or rice dishes',
            limit: 2,
            extraDishRate: 70,
          },
          {
            categoryId: 'breads',
            label: 'Assorted Breads',
            shortLabel: 'Breads',
            helperText: 'Pick 2 breads',
            limit: 2,
            extraDishRate: 45,
          },
          {
            categoryId: 'desserts',
            label: 'Desserts',
            shortLabel: 'Desserts',
            helperText: 'Pick 1 dessert',
            limit: 1,
            extraDishRate: 75,
          },
        ],
        inclusions: [
          'Stainless steel buffet chafers with fuel',
          'Standard plates, steel flatware & napkins',
          '2 uniformed service staff per 50 guests',
        ],
        exclusions: [
          'Transport beyond 10 km',
          'Guest seating tables & chairs',
        ],
      },
    ],
    dishes: [
      {
        id: 'dish-paneer-tikka',
        categoryId: 'starters-1',
        name: 'Malai Paneer Tikka',
        diet: 'veg',
        jainAvailable: true,
        note: 'Char-grilled cottage cheese',
      },
      {
        id: 'dish-hara-bhara',
        categoryId: 'starters-1',
        name: 'Hara Bhara Kebab',
        diet: 'veg',
        jainAvailable: true,
        note: 'Spinach & green pea patties',
      },
      {
        id: 'dish-chicken-tikka',
        categoryId: 'starters-1',
        name: 'Murgh Malai Tikka',
        diet: 'non-veg',
        jainAvailable: false,
        premiumUpgradePerGuest: 80,
      },
      {
        id: 'dish-paneer-lababdar',
        categoryId: 'paneer-mains',
        name: 'Paneer Lababdar',
        diet: 'veg',
        jainAvailable: true,
      },
      {
        id: 'dish-subz-handi',
        categoryId: 'paneer-mains',
        name: 'Subz Diwani Handi',
        diet: 'veg',
        jainAvailable: true,
      },
      {
        id: 'dish-dal-makhani',
        categoryId: 'dal-rice',
        name: 'Slow-Cooked Dal Makhani',
        diet: 'veg',
        jainAvailable: true,
      },
      {
        id: 'dish-jeera-pulao',
        categoryId: 'dal-rice',
        name: 'Jeera Basmati Pulao',
        diet: 'veg',
        jainAvailable: true,
      },
      {
        id: 'dish-butter-naan',
        categoryId: 'breads',
        name: 'Butter Naan',
        diet: 'veg',
        jainAvailable: true,
      },
      {
        id: 'dish-tandoori-roti',
        categoryId: 'breads',
        name: 'Tandoori Roti',
        diet: 'veg',
        jainAvailable: true,
      },
      {
        id: 'dish-gulab-jamun',
        categoryId: 'desserts',
        name: 'Warm Khoya Gulab Jamun',
        diet: 'veg',
        jainAvailable: true,
      },
    ],
    addOns: [
      {
        id: 'ao-buffet',
        type: 'flat',
        name: 'Standard Buffet Setup',
        detail: 'Chafing dishes, table skirting, and 2 setup staff',
        rate: 4500,
      },
      {
        id: 'ao-crockery',
        type: 'per-guest',
        name: 'Bone China Crockery Upgrade',
        detail: 'Matte porcelain plates with linen napkins',
        rate: 85,
      },
      {
        id: 'ao-waiter',
        type: 'unit',
        name: 'Extra Service Waiter',
        detail: 'Uniformed steward for 4 hours',
        rate: 1200,
        unitLabel: 'waiter',
        maxQuantity: 15,
      },
      {
        id: 'ao-decor',
        type: 'quote',
        name: 'Custom Floral Buffet Decor',
        detail: 'Fresh seasonal flowers matched to event theme',
      },
    ],
  };
}

const VALID_THEME_PRESETS = new Set([
  'apple',
  'material',
  'bento',
  'swiss',
  'utility',
  'editorial',
  'fluent',
  'forest',
  'doodle',
  'noir',
  'royal',
  'zen',
  'receipt',
  'pastel',
  'brutal',
  'olive',
  'spring',
  'summer',
  'autumn',
  'winter',
  'terracotta',
  'slate',
  'saffron',
  'obsidian',
]);

function normalizePackagesForSave(
  rawPackages: PackageDefinition[],
  catalogType: 'packages' | 'bulk' | 'hybrid' = 'packages'
): PackageDefinition[] {
  const safeList = (rawPackages ?? []).slice(0, 8).map((pkg) => {
    const cleanFixed = (pkg.fixedItems ?? [])
      .map((l) => (typeof l === 'string' ? l.trim().slice(0, 80) : ''))
      .filter(Boolean)
      .slice(0, 30);
    const parsedNonVegAddOn = Number(pkg.nonVegRateAddOn);
    const safeNonVegAddOn =
      Number.isFinite(parsedNonVegAddOn) && parsedNonVegAddOn > 0
        ? Math.min(5000, Math.round(parsedNonVegAddOn))
        : 0;
    const capacityHint =
      typeof pkg.capacityHint === 'string' ? pkg.capacityHint.trim().slice(0, 60) : '';

    return {
      ...pkg,
      name: (pkg.name ?? '').trim().slice(0, 50) || 'Standard',
      tagline: (pkg.tagline ?? '').trim().slice(0, 140),
      minGuests: Math.max(1, Math.round(Number(pkg.minGuests) || 25)),
      serviceDuration: (pkg.serviceDuration ?? '').trim().slice(0, 40) || '3 hrs',
      slabs:
        Array.isArray(pkg.slabs) && pkg.slabs.length > 0
          ? pkg.slabs.map((s) => ({
              min: Math.max(1, Math.round(Number(s.min) || 1)),
              max:
                s.max === null || s.max === undefined
                  ? null
                  : Math.max(1, Math.round(Number(s.max) || 1)),
              rate: Math.max(0, Math.round(Number(s.rate) || 0)),
            }))
          : [{ min: 25, max: null, rate: 650 }],
      slots: Array.isArray(pkg.slots)
        ? pkg.slots.map((slot) => {
            const rawLimit = slot.limit;
            const parsedLimit =
              rawLimit === null || rawLimit === undefined
                ? null
                : Number(rawLimit);
            const normalizedLimit =
              parsedLimit === null || !Number.isFinite(parsedLimit) || parsedLimit <= 0
                ? null
                : Math.min(200, Math.round(parsedLimit));
            return {
              ...slot,
              limit: normalizedLimit,
              extraDishRate: Math.max(0, Math.round(Number(slot.extraDishRate) || 0)),
            };
          })
        : [],
      inclusions: (pkg.inclusions ?? []).map((l) => l.trim()).filter(Boolean),
      exclusions: (pkg.exclusions ?? []).map((l) => l.trim()).filter(Boolean),
      ...(cleanFixed.length > 0 ? { fixedItems: cleanFixed } : {}),
      ...(safeNonVegAddOn > 0 ? { nonVegRateAddOn: safeNonVegAddOn } : {}),
      ...(capacityHint ? { capacityHint } : {}),
    };
  });

  if (safeList.length > 0) return safeList;
  if (catalogType === 'bulk') return [];
  return createBlankBusinessTemplate('Standard', 'Bengaluru', '+91 98450 00000').packages;
}

function normalizeBulkItemsForSave(
  rawItems: CatererBusiness['bulkItems']
): NonNullable<CatererBusiness['bulkItems']> {
  if (!Array.isArray(rawItems)) return [];
  return rawItems
    .filter((item) => item && typeof item.name === 'string' && item.name.trim())
    .slice(0, 120)
    .map((item, idx) => {
      const parsedMin = Number(item.minQty);
      const minQty =
        Number.isFinite(parsedMin) && parsedMin > 0
          ? Math.round(parsedMin * 100) / 100
          : 1;
      const parsedStep = Number(item.step);
      const step =
        Number.isFinite(parsedStep) && parsedStep > 0
          ? Math.round(parsedStep * 100) / 100
          : 1;
      const diet =
        item.diet === 'non-veg' || item.diet === 'egg' ? item.diet : ('veg' as const);
      const servesHint = (item.servesHint ?? '').trim().slice(0, 60);
      const note = (item.note ?? '').trim().slice(0, 120);
      const priceLabel = (item.priceLabel ?? '').trim().slice(0, 24);
      const imageUrl =
        typeof item.imageUrl === 'string' && isSafeImageSrc(item.imageUrl)
          ? item.imageUrl.trim().slice(0, 28_000)
          : '';
      const customInputLabel = (item.customInputLabel ?? '').trim().slice(0, 60);
      const customInputPlaceholder = (item.customInputPlaceholder ?? '').trim().slice(0, 80);
      const capacityHint = (item.capacityHint ?? '').trim().slice(0, 60);
      const variants = Array.isArray(item.variants)
        ? item.variants
            .filter((v) => v && typeof v.label === 'string' && v.label.trim())
            .slice(0, 6)
            .map((v, vIdx) => {
              const vPriceLabel = (v.priceLabel ?? '').trim().slice(0, 24);
              const rawId = (v.id ?? '').trim().slice(0, 32);
              const safeId = rawId
                ? rawId.replace(/::/g, '-')
                : `v-${vIdx + 1}`;
              return {
                id: safeId,
                label: v.label.trim().slice(0, 32),
                rate: Math.max(0, Math.round(Number(v.rate) || 0)),
                ...(vPriceLabel ? { priceLabel: vPriceLabel } : {}),
              };
            })
        : [];

      return {
        id: (item.id ?? `bulk-${idx + 1}`).trim().slice(0, 64).replace(/::/g, '-') || `bulk-${idx + 1}`,
        category: (item.category ?? '').trim().slice(0, 48) || 'Specials',
        name: item.name.trim().slice(0, 80),
        diet,
        jainAvailable: diet === 'veg' ? Boolean(item.jainAvailable) : false,
        unitLabel: (item.unitLabel ?? '').trim().slice(0, 24) || 'plate',
        rate: Math.max(0, Math.round(Number(item.rate) || 0)),
        ...(priceLabel ? { priceLabel } : {}),
        ...(variants.length > 0 ? { variants } : {}),
        minQty,
        step,
        ...(servesHint ? { servesHint } : {}),
        ...(note ? { note } : {}),
        ...(imageUrl ? { imageUrl } : {}),
        ...(customInputLabel ? { customInputLabel } : {}),
        ...(customInputPlaceholder ? { customInputPlaceholder } : {}),
        ...(capacityHint ? { capacityHint } : {}),
      };
    });
}

function sanitizeSectionImages(raw: unknown): Record<string, string> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const result: Record<string, string> = {};
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    const cleanKey = k.trim().slice(0, 60);
    if (cleanKey && typeof v === 'string' && isSafeImageSrc(v)) {
      result[cleanKey] = v.trim().slice(0, 28_000);
    }
  }
  return result;
}

function sanitizeCustomerFormConfig(
  raw: unknown
): CustomerFormConfig | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return undefined;
  }
  const obj = raw as Record<string, unknown>;
  const builtinIds = new Set(['date', 'location', 'mealSlot', 'occasion', 'notes']);
  const validTypes = new Set<CustomerInfoFieldType>([
    'text',
    'textarea',
    'tel',
    'number',
    'date',
    'select',
    'radio',
    'checkbox',
  ]);
  const rawFields = Array.isArray(obj.fields) ? obj.fields : [];

  const fields: CustomerFormFieldConfig[] = rawFields
    .filter((f): f is Record<string, unknown> => Boolean(f) && typeof f === 'object')
    .slice(0, 25)
    .map((f, idx) => {
      const id =
        typeof f.id === 'string' && f.id.trim()
          ? f.id.trim().slice(0, 40)
          : `cf-${idx + 1}`;
      const kind: 'builtin' | 'custom' = builtinIds.has(id) ? 'builtin' : 'custom';
      const label =
        typeof f.label === 'string' ? f.label.trim().slice(0, 60) : '';
      const rawType = typeof f.type === 'string' ? f.type : 'text';
      const type: CustomerInfoFieldType = validTypes.has(rawType as CustomerInfoFieldType)
        ? (rawType as CustomerInfoFieldType)
        : 'text';
      const placeholder =
        typeof f.placeholder === 'string' ? f.placeholder.trim().slice(0, 80) : '';
      const options = Array.isArray(f.options)
        ? f.options
            .map((o) => (typeof o === 'string' ? o.trim().slice(0, 48) : ''))
            .filter(Boolean)
            .slice(0, 20)
        : [];
      return {
        id,
        kind,
        label: label || id,
        enabled: f.enabled !== false,
        required: Boolean(f.required),
        ...(kind === 'custom' ? { type } : {}),
        ...(placeholder ? { placeholder } : {}),
        ...(kind === 'custom' &&
        (type === 'select' || type === 'radio' || type === 'checkbox') &&
        options.length > 0
          ? { options }
          : {}),
      };
    });

  const sectionTitle =
    typeof obj.sectionTitle === 'string' ? obj.sectionTitle.trim().slice(0, 80) : '';
  return {
    defaultExpanded: Boolean(obj.defaultExpanded),
    ...(sectionTitle ? { sectionTitle } : {}),
    fields,
  };
}

function sanitizeHeaderBannerUrl(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim().slice(0, 2048);
  if (!trimmed) return '';
  if (/^(https?:\/\/|\/assets\/|\/src\/assets\/)/i.test(trimmed)) {
    return trimmed;
  }
  return '';
}

function sanitizeBusinessType(raw: unknown): BusinessType {
  return raw === 'tent-decor' ? 'tent-decor' : 'catering';
}

function sanitizeManagePermissions(raw: unknown): ManagePermissions | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return undefined;
  }
  const obj = raw as Record<string, unknown>;
  return {
    allowDishImages: Boolean(obj.allowDishImages),
    allowPdfMode: obj.allowPdfMode !== false,
    allowCustomerForm: obj.allowCustomerForm !== false,
    allowGoogleSheet: obj.allowGoogleSheet !== false,
    allowBulkImport: obj.allowBulkImport !== false,
    allowPackages: obj.allowPackages !== false,
    allowAddOns: obj.allowAddOns !== false,
    allowTheme: obj.allowTheme !== false,
    allowGallery: obj.allowGallery !== false,
    allowStaffShare: obj.allowStaffShare !== false,
    allowMultiFunctionMenus: Boolean(obj.allowMultiFunctionMenus),
    allowTrustProof: Boolean(obj.allowTrustProof),
    allowPackageCompare: Boolean(obj.allowPackageCompare),
    allowEventDays: Boolean(obj.allowEventDays),
    allowThemeSwatches: Boolean(obj.allowThemeSwatches),
    allowBookingTerms: Boolean(obj.allowBookingTerms),
    allowAdvanceUpi: Boolean(obj.allowAdvanceUpi),
  };
}

function sanitizeSafeExternalUrl(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim().slice(0, 500);
  if (!trimmed) return '';
  return /^https?:\/\/.+/i.test(trimmed) ? trimmed : '';
}

function sanitizeTrustStats(raw: unknown): TrustStat[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((s): s is Record<string, unknown> => Boolean(s) && typeof s === 'object')
    .slice(0, 6)
    .map((s) => ({
      value: typeof s.value === 'string' ? s.value.trim().slice(0, 24) : '',
      label: typeof s.label === 'string' ? s.label.trim().slice(0, 40) : '',
    }))
    .filter((s) => s.value && s.label);
}

function sanitizeClientReviews(raw: unknown): ClientReview[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((r): r is Record<string, unknown> => Boolean(r) && typeof r === 'object')
    .slice(0, 10)
    .map((r, idx) => ({
      id: typeof r.id === 'string' && r.id.trim() ? r.id.trim().slice(0, 32) : `rev-${idx + 1}`,
      author: typeof r.author === 'string' ? r.author.trim().slice(0, 50) : '',
      eventTag: typeof r.eventTag === 'string' ? r.eventTag.trim().slice(0, 50) : '',
      rating: Math.max(1, Math.min(5, Math.round(Number(r.rating) || 5))),
      quote: typeof r.quote === 'string' ? r.quote.trim().slice(0, 240) : '',
    }))
    .filter((r) => r.author && r.quote);
}

function sanitizeThemeSwatches(raw: unknown): ThemeSwatchOption[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((s): s is Record<string, unknown> => Boolean(s) && typeof s === 'object')
    .slice(0, 16)
    .map((s, idx) => {
      const pHex = typeof s.primaryHex === 'string' && /^#[0-9A-Fa-f]{6}$/.test(s.primaryHex.trim())
        ? s.primaryHex.trim()
        : '#D4AF37';
      const secHex = typeof s.secondaryHex === 'string' && /^#[0-9A-Fa-f]{6}$/.test(s.secondaryHex.trim())
        ? s.secondaryHex.trim()
        : '';
      const photoUrl = typeof s.photoUrl === 'string' && isSafeImageSrc(s.photoUrl) ? s.photoUrl.trim().slice(0, 2048) : '';
      return {
        id: typeof s.id === 'string' && s.id.trim() ? s.id.trim().slice(0, 32) : `sw-${idx + 1}`,
        label: typeof s.label === 'string' ? s.label.trim().slice(0, 48) : '',
        primaryHex: pHex,
        ...(secHex ? { secondaryHex: secHex } : {}),
        ...(photoUrl ? { photoUrl } : {}),
      };
    })
    .filter((s) => s.label);
}

function sanitizeBookingTerms(raw: unknown): BookingTermsConfig | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const obj = raw as Record<string, unknown>;
  const included = typeof obj.included === 'string' ? obj.included.trim().slice(0, 240) : '';
  const excluded = typeof obj.excluded === 'string' ? obj.excluded.trim().slice(0, 240) : '';
  if (!included && !excluded) return undefined;
  return {
    ...(included ? { included } : {}),
    ...(excluded ? { excluded } : {}),
  };
}

function sanitizePdfLetterhead(raw: unknown): PdfLetterheadConfig | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const obj = raw as Record<string, unknown>;
  const out: PdfLetterheadConfig = {};
  if (typeof obj.topBlessing === 'string' && obj.topBlessing.trim()) {
    out.topBlessing = obj.topBlessing.trim().slice(0, 120);
  }
  if (typeof obj.brandPrimaryColor === 'string' && /^#[0-9A-Fa-f]{6}$/.test(obj.brandPrimaryColor.trim())) {
    out.brandPrimaryColor = obj.brandPrimaryColor.trim();
  }
  if (typeof obj.brandSecondaryColor === 'string' && /^#[0-9A-Fa-f]{6}$/.test(obj.brandSecondaryColor.trim())) {
    out.brandSecondaryColor = obj.brandSecondaryColor.trim();
  }
  if (obj.fontStyle === 'modern' || obj.fontStyle === 'classic') {
    out.fontStyle = obj.fontStyle;
  }
  if (typeof obj.officeAddress === 'string' && obj.officeAddress.trim()) {
    out.officeAddress = obj.officeAddress.trim().slice(0, 240);
  }
  if (Array.isArray(obj.contactLines)) {
    const lines = obj.contactLines
      .filter((s): s is string => typeof s === 'string')
      .map((s) => s.trim().slice(0, 80))
      .filter(Boolean)
      .slice(0, 6);
    if (lines.length > 0) out.contactLines = lines;
  }
  if (typeof obj.showQrCode === 'boolean') {
    out.showQrCode = obj.showQrCode;
  }
  if (typeof obj.qrTargetUrl === 'string' && obj.qrTargetUrl.trim()) {
    const trimmed = obj.qrTargetUrl.trim().slice(0, 300);
    if (/^https?:\/\//i.test(trimmed)) out.qrTargetUrl = trimmed;
  }
  if (typeof obj.qrCaption === 'string' && obj.qrCaption.trim()) {
    out.qrCaption = obj.qrCaption.trim().slice(0, 40);
  }
  if (Array.isArray(obj.socialHandles)) {
    const validPlatforms = new Set<PdfSocialPlatform>(['instagram', 'facebook', 'youtube', 'website']);
    const handles: PdfSocialHandle[] = obj.socialHandles
      .filter((h): h is Record<string, unknown> => Boolean(h) && typeof h === 'object')
      .map((h) => ({
        platform: validPlatforms.has(h.platform as PdfSocialPlatform)
          ? (h.platform as PdfSocialPlatform)
          : 'instagram',
        handle: typeof h.handle === 'string' ? h.handle.trim().slice(0, 80) : '',
      }))
      .filter((h) => h.handle)
      .slice(0, 6);
    if (handles.length > 0) out.socialHandles = handles;
  }
  if (typeof obj.showVegBadge === 'boolean') {
    out.showVegBadge = obj.showVegBadge;
  }
  if (typeof obj.watermarkOpacity === 'number' && Number.isFinite(obj.watermarkOpacity)) {
    out.watermarkOpacity = Math.min(0.2, Math.max(0.03, obj.watermarkOpacity));
  }
  if (obj.watermarkScale === 'md' || obj.watermarkScale === 'lg' || obj.watermarkScale === 'xl') {
    out.watermarkScale = obj.watermarkScale;
  }
  return Object.keys(out).length > 0 ? out : undefined;
}

function sanitizeCustomInfoFields(raw: unknown): CustomerInfoField[] {
  if (!Array.isArray(raw)) return [];
  const validTypes = new Set<CustomerInfoFieldType>([
    'text',
    'textarea',
    'tel',
    'number',
    'date',
    'select',
    'radio',
    'checkbox',
  ]);
  return raw
    .filter((item): item is Record<string, unknown> => Boolean(item) && typeof item === 'object')
    .slice(0, 15)
    .map((item, idx) => {
      const label = typeof item.label === 'string' ? item.label.trim().slice(0, 60) : '';
      const rawType = typeof item.type === 'string' ? item.type : 'text';
      const type: CustomerInfoFieldType = validTypes.has(rawType as CustomerInfoFieldType)
        ? (rawType as CustomerInfoFieldType)
        : 'text';
      const placeholder =
        typeof item.placeholder === 'string' ? item.placeholder.trim().slice(0, 80) : '';
      const options = Array.isArray(item.options)
        ? item.options
            .map((o) => (typeof o === 'string' ? o.trim().slice(0, 48) : ''))
            .filter(Boolean)
            .slice(0, 20)
        : [];
      const id =
        typeof item.id === 'string' && item.id.trim()
          ? item.id.trim().slice(0, 40)
          : `cf-${idx + 1}`;
      return {
        id,
        label,
        type,
        ...(placeholder ? { placeholder } : {}),
        ...(type === 'select' && options.length > 0 ? { options } : {}),
        required: Boolean(item.required),
      };
    })
    .filter((f) => f.label.length > 0);
}

function sanitizeBusinessForFirestore(biz: CatererBusiness) {
  const cleanSlug = slugifyBrandName(biz.slug);
  const waDigits = (biz.whatsappNumber ?? '').replace(/[^\d]/g, '').slice(0, 20);
  const safeWa = waDigits.length >= 6 ? waDigits : '919845000000';
  const safePhone =
    (biz.displayPhone ?? '').trim().length >= 6
      ? biz.displayPhone.trim().slice(0, 24)
      : `+${safeWa}`;
  const themePreset =
    biz.themePreset && VALID_THEME_PRESETS.has(biz.themePreset)
      ? biz.themePreset
      : ('forest' as const);
  const rawAccent = (biz.customAccent ?? '').trim();
  const customAccent = /^#[0-9A-Fa-f]{6}$/.test(rawAccent) ? rawAccent : '';

  const parsedRange = Number(biz.rangeVariance);
  const rangeVariance = Number.isFinite(parsedRange)
    ? Math.min(0.25, Math.max(0.01, parsedRange))
    : 0.05;

  // Preserve 0% GST explicitly (0 is falsy in JS, so check Number.isFinite)
  const parsedTax = Number(biz.taxRate);
  const taxRate = Number.isFinite(parsedTax)
    ? Math.min(0.3, Math.max(0, parsedTax))
    : 0.05;

  const safeGallery: GalleryPhoto[] = (biz.gallery ?? [])
    .filter((photo) => photo && isSafeImageSrc(photo.src))
    .slice(0, 30)
    .map((photo, idx) => ({
      id: (photo.id || `gal-${idx + 1}`).trim().slice(0, 64),
      src: photo.src.trim(),
    }));

  const catalogType =
    biz.catalogType === 'bulk' || biz.catalogType === 'hybrid'
      ? biz.catalogType
      : ('packages' as const);
  const slipLanguage =
    biz.slipLanguage === 'hi' || biz.slipLanguage === 'hinglish'
      ? biz.slipLanguage
      : ('en' as const);

  const normalizedPackages = normalizePackagesForSave(biz.packages, catalogType);
  const validPackageIds = new Set(normalizedPackages.map((p) => p.id));
  const sanitizedDishes = (biz.dishes ?? [])
    .filter((dish) => dish && typeof dish === 'object' && !Array.isArray(dish))
    .slice(0, MAX_DISHES)
    .map((dish) => {
      const cleanPkgIds = Array.isArray(dish.packageIds)
        ? Array.from(
            new Set(
              dish.packageIds
                .map((id) => (typeof id === 'string' ? id.trim() : ''))
                .filter((id) => id && validPackageIds.has(id))
            )
          )
        : [];
      const { packageIds: _ignored, ...rest } = dish;
      void _ignored;
      return cleanPkgIds.length > 0 ? { ...rest, packageIds: cleanPkgIds } : rest;
    });

  const cleanHeaderButtons = sanitizeHeaderCustomButtons(biz.headerCustomButtons);
  const cleanAddOns = (biz.addOns ?? [])
    .filter((item) => item && typeof item === 'object' && !Array.isArray(item))
    .slice(0, 30);

  return {
    slug: cleanSlug,
    brandName: (biz.brandName.trim() || 'Catering Business').slice(0, 80),
    city: (biz.city.trim() || 'Bengaluru').slice(0, 80),
    brandLogoUrl:
      typeof biz.brandLogoUrl === 'string' && biz.brandLogoUrl.trim() === LOGO_MEDIA_SENTINEL
        ? LOGO_MEDIA_SENTINEL
        : normalizeLogoSrc(biz.brandLogoUrl),
    headerBrandDisplay: sanitizeHeaderBrandDisplay(biz.headerBrandDisplay),
    headerLogoSize: sanitizeHeaderLogoSize(biz.headerLogoSize),
    headerTagline: sanitizeHeaderTagline(biz.headerTagline),
    headerCustomButtons: cleanHeaderButtons,
    headerLinksStyle: sanitizeHeaderLinksStyle(
      biz.headerLinksStyle,
      cleanHeaderButtons.length > 0
    ),
    headerCredentials: sanitizeHeaderCredentials(biz.headerCredentials),
    serviceWindowNote: (biz.serviceWindowNote ?? '').trim().slice(0, 160),
    whatsappNumber: safeWa,
    displayPhone: safePhone,
    sheetWebhookUrl: (() => {
      const raw = (biz.sheetWebhookUrl ?? '').trim().slice(0, 500);
      return raw && /^https:\/\//i.test(raw) ? raw : '';
    })(),
    operatingMode:
      biz.operatingMode === 'B' || biz.operatingMode === 'C'
        ? biz.operatingMode
        : ('A' as const),
    rangeVariance,
    taxInclusive: Boolean(biz.taxInclusive),
    taxRate,
    dishBoundaryMode:
      biz.dishBoundaryMode === 'strict'
        ? ('strict' as const)
        : ('paid-upgrade' as const),
    disclaimer: (biz.disclaimer ?? '').trim().slice(0, 300),
    themePreset,
    customAccent,
    businessType: sanitizeBusinessType(biz.businessType),
    headerBannerUrl: sanitizeHeaderBannerUrl(biz.headerBannerUrl),
    catalogType,
    allowSplitDietGuests: Boolean(biz.allowSplitDietGuests),
    allowMultiSession: Boolean(biz.allowMultiSession),
    enablePdfSlip: Boolean(biz.enablePdfSlip),
    enableDishImages: Boolean(biz.enableDishImages),
    sectionImages: sanitizeSectionImages(biz.sectionImages),
    customInfoFields: sanitizeCustomInfoFields(biz.customInfoFields),
    ...(sanitizeCustomerFormConfig(biz.customerFormConfig)
      ? { customerFormConfig: sanitizeCustomerFormConfig(biz.customerFormConfig) }
      : {}),
    ...(sanitizeManagePermissions(biz.managePermissions)
      ? { managePermissions: sanitizeManagePermissions(biz.managePermissions) }
      : {}),
    enableMultiFunctionMenus: Boolean(biz.enableMultiFunctionMenus),
    enableLinearWeddingFlow: Boolean(biz.enableLinearWeddingFlow),
    presetFunctionLabels: Array.isArray(biz.presetFunctionLabels)
      ? biz.presetFunctionLabels
          .filter((s): s is string => typeof s === 'string')
          .map((s) => s.trim().slice(0, 32))
          .filter(Boolean)
          .slice(0, 20)
      : [],
    allowMultiPackageSelect: Boolean(biz.allowMultiPackageSelect),
    allowPerCategoryCustomDishes: Boolean(biz.allowPerCategoryCustomDishes),
    customDishPackageIds: Array.isArray(biz.customDishPackageIds)
      ? biz.customDishPackageIds
          .filter((s): s is string => typeof s === 'string')
          .map((s) => s.trim())
          .filter(Boolean)
          .slice(0, 20)
      : [],
    enableTrustProof: Boolean(biz.enableTrustProof),
    googleMapsUrl: sanitizeSafeExternalUrl(biz.googleMapsUrl),
    videoReelUrl: sanitizeSafeExternalUrl(biz.videoReelUrl),
    videoReelLabel: (biz.videoReelLabel ?? '').trim().slice(0, 60),
    trustStats: sanitizeTrustStats(biz.trustStats),
    clientReviews: sanitizeClientReviews(biz.clientReviews),
    showPackageInclusionsInline: Boolean(biz.showPackageInclusionsInline),
    enablePackageCompare: Boolean(biz.enablePackageCompare),
    enableHindiPdf: Boolean(biz.enableHindiPdf),
    ...(sanitizePdfLetterhead(biz.pdfLetterhead)
      ? { pdfLetterhead: sanitizePdfLetterhead(biz.pdfLetterhead) }
      : {}),
    enableEventDaysMultiplier: Boolean(biz.enableEventDaysMultiplier),
    enableThemeSwatches: Boolean(biz.enableThemeSwatches),
    themeSwatches: sanitizeThemeSwatches(biz.themeSwatches),
    showBookingTerms: Boolean(biz.showBookingTerms),
    ...(sanitizeBookingTerms(biz.bookingTerms)
      ? { bookingTerms: sanitizeBookingTerms(biz.bookingTerms) }
      : {}),
    enableBookingConfirmation: Boolean(biz.enableBookingConfirmation),
    confirmationNote: (biz.confirmationNote ?? '').trim().slice(0, 300),
    responseSlaLabel: (biz.responseSlaLabel ?? '').trim().slice(0, 80),
    enableAdvanceUpi: Boolean(biz.enableAdvanceUpi),
    upiId: (biz.upiId ?? '').trim().slice(0, 100),
    upiPayeeName: (biz.upiPayeeName ?? '').trim().slice(0, 80),
    upiTokenLabel: (biz.upiTokenLabel ?? '').trim().slice(0, 80),
    upiQrUrl: typeof biz.upiQrUrl === 'string' && isSafeImageSrc(biz.upiQrUrl) ? biz.upiQrUrl.trim().slice(0, 28_000) : '',
    isPureVeg: Boolean(biz.isPureVeg),
    dietOptionLabel: (biz.dietOptionLabel ?? '').trim().slice(0, 32),
    defaultGuestCount: sanitizeDefaultGuestCount(biz.defaultGuestCount),
    lockMinGuests: Boolean(biz.lockMinGuests),
    strictPackageMinGuests: Boolean(biz.strictPackageMinGuests),
    packageGuestLockNote: (biz.packageGuestLockNote ?? '').trim().slice(0, 180),
    slipLanguage,
    slipSections: sanitizeSlipSections(biz.slipSections),
    bulkItems: normalizeBulkItemsForSave(biz.bulkItems),
    isPublished: Boolean(biz.isPublished),
    gallery: safeGallery,
    packages: normalizedPackages,
    dishes: sanitizedDishes,
    addOns: cleanAddOns,
  };
}

const ALLOWED_CATERER_DOC_KEYS = new Set([
  'slug', 'businessType', 'brandName', 'city', 'brandLogoUrl', 'headerBannerUrl', 'headerBrandDisplay',
  'headerLogoSize', 'headerTagline', 'headerLinksStyle', 'headerCustomButtons',
  'headerCredentials', 'serviceWindowNote', 'whatsappNumber',
  'displayPhone', 'operatingMode', 'rangeVariance', 'taxInclusive',
  'taxRate', 'dishBoundaryMode', 'disclaimer', 'themePreset',
  'customAccent', 'isPublished', 'gallery', 'galleryCount', 'packages', 'dishes',
  'addOns', 'catalogType', 'allowSplitDietGuests', 'allowMultiSession', 'enablePdfSlip',
  'isPureVeg', 'dietOptionLabel', 'defaultGuestCount', 'lockMinGuests', 'strictPackageMinGuests', 'packageGuestLockNote',
  'slipLanguage', 'slipSections', 'bulkItems', 'sheetWebhookUrl', 'customInfoFields', 'customerFormConfig', 'managePermissions',
  'enableMultiFunctionMenus', 'enableLinearWeddingFlow', 'presetFunctionLabels', 'allowMultiPackageSelect', 'allowPerCategoryCustomDishes', 'customDishPackageIds', 'enableTrustProof', 'googleMapsUrl', 'videoReelUrl', 'videoReelLabel', 'trustStats', 'clientReviews',
  'showPackageInclusionsInline', 'enablePackageCompare', 'enableHindiPdf', 'pdfLetterhead', 'enableEventDaysMultiplier', 'enableThemeSwatches',
  'themeSwatches', 'showBookingTerms', 'bookingTerms', 'enableBookingConfirmation', 'confirmationNote', 'responseSlaLabel',
  'enableAdvanceUpi', 'upiId', 'upiPayeeName', 'upiTokenLabel', 'upiQrUrl',
  'enableDishImages', 'sectionImages', 'ownerId', 'createdAt', 'updatedAt',
]);

async function diagnosePermissionDeniedOnSave(
  docRef: ReturnType<typeof doc>,
  menuPayload: ReturnType<typeof sanitizeBusinessForFirestore> & { galleryCount: number },
  activeOp: OperationType,
  activePath: string,
  menuBytes: number
): Promise<string | null> {
  const issues: string[] = [];
  if (
    menuPayload.brandLogoUrl &&
    menuPayload.brandLogoUrl !== LOGO_MEDIA_SENTINEL &&
    !/^(https?:\/\/|\/assets\/|\/src\/assets\/)/i.test(menuPayload.brandLogoUrl)
  ) {
    issues.push('logo URL format');
  }
  if (menuPayload.brandLogoUrl.length > 2048) issues.push('logo URL length');
  if (menuPayload.packages.length > 8) issues.push(`packages (${menuPayload.packages.length}/8)`);
  if (menuPayload.dishes.length > MAX_DISHES) issues.push(`dishes (${menuPayload.dishes.length}/${MAX_DISHES})`);
  if (menuPayload.addOns.length > 30) issues.push(`add-ons (${menuPayload.addOns.length}/30)`);
  if ((menuPayload.bulkItems?.length ?? 0) > 120) issues.push(`bulk items (${menuPayload.bulkItems?.length}/120)`);
  if (!Number.isInteger(menuPayload.defaultGuestCount) || menuPayload.defaultGuestCount < 1 || menuPayload.defaultGuestCount > 2000) {
    issues.push('default guest count');
  }

  let extraKeys: string[] = [];
  let missingImmutableKeys: string[] = [];
  try {
    const snap = await getDoc(docRef);
    if (snap.exists()) {
      const data = snap.data() as Record<string, unknown>;
      extraKeys = Object.keys(data).filter((k) => !ALLOWED_CATERER_DOC_KEYS.has(k));
      for (const reqKey of ['slug', 'ownerId', 'createdAt']) {
        if (!(reqKey in data)) missingImmutableKeys.push(reqKey);
      }
      if (data.slug !== menuPayload.slug) issues.push('slug mismatch');
    }
  } catch {
    // Ignore secondary read failure
  }

  console.error('Save permission debug:', {
    op: activeOp,
    path: activePath,
    slug: menuPayload.slug,
    brandLogoUrlLen: menuPayload.brandLogoUrl.length,
    brandLogoIsSentinel: menuPayload.brandLogoUrl === LOGO_MEDIA_SENTINEL,
    galleryCount: menuPayload.galleryCount,
    packagesLen: menuPayload.packages.length,
    dishesLen: menuPayload.dishes.length,
    addOnsLen: menuPayload.addOns.length,
    bulkItemsLen: menuPayload.bulkItems?.length ?? 0,
    extraKeys,
    missingImmutableKeys,
    issues,
    slipSectionKeys: Object.keys(menuPayload.slipSections),
    menuBytes,
  });

  if (issues.length > 0) {
    return `Save rejected by validation (${issues.join(', ')}). Check those fields and try again.`;
  }
  if (missingImmutableKeys.length > 0) {
    return `This business record is missing required metadata (${missingImmutableKeys.join(', ')}). Ask your Menuslip admin to re-save it.`;
  }
  if (extraKeys.length > 0) {
    return `This business record contains legacy fields (${extraKeys.slice(0, 4).join(', ')}). Ensure the latest Firestore rules are deployed and try again.`;
  }
  return null;
}

export function estimateBusinessByteSize(biz: CatererBusiness): number {
  try {
    return new TextEncoder().encode(JSON.stringify(biz)).length;
  } catch {
    return JSON.stringify(biz).length;
  }
}

export type CustomerFetchResult =
  | { status: 'ok'; business: CatererBusiness }
  | { status: 'not-found' }
  | { status: 'offline'; message: string }
  | { status: 'quota'; message: string };

function extractTimestampMs(val: unknown): number | undefined {
  if (typeof val === 'number' && Number.isFinite(val)) return val;
  if (val instanceof Date) return val.getTime();
  if (val && typeof val === 'object') {
    const maybe = val as { toMillis?: () => number; seconds?: number; nanoseconds?: number };
    if (typeof maybe.toMillis === 'function') {
      const ms = maybe.toMillis();
      return Number.isFinite(ms) ? ms : undefined;
    }
    if (typeof maybe.seconds === 'number') {
      const nanos = typeof maybe.nanoseconds === 'number' ? maybe.nanoseconds : 0;
      return Math.round(maybe.seconds * 1000 + nanos / 1_000_000);
    }
  }
  return undefined;
}

function normalizeLoadedBusiness(id: string, raw: CatererBusiness): CatererBusiness {
  const inlineGallery: GalleryPhoto[] = (Array.isArray(raw.gallery) ? raw.gallery : [])
    .filter((p) => p && isSafeImageSrc(p.src))
    .slice(0, 30)
    .map((p, idx) => ({
      id: (p.id || `gal-${idx + 1}`).trim().slice(0, 64),
      src: p.src.trim(),
    }));
  const galleryCount =
    typeof raw.galleryCount === 'number'
      ? Math.max(raw.galleryCount, inlineGallery.length)
      : inlineGallery.length;
  const createdAtMs =
    extractTimestampMs((raw as { createdAt?: unknown }).createdAt) ?? raw.createdAtMs;
  const updatedAtMs =
    extractTimestampMs((raw as { updatedAt?: unknown }).updatedAt) ??
    raw.updatedAtMs ??
    createdAtMs;
  return {
    ...raw,
    slug: id,
    brandLogoUrl: (() => {
      if (typeof raw.brandLogoUrl === 'string' && raw.brandLogoUrl.trim() === LOGO_MEDIA_SENTINEL) {
        const cached = readCachedLogo(id);
        return cached !== null ? cached : LOGO_MEDIA_SENTINEL;
      }
      return normalizeLogoSrc(raw.brandLogoUrl);
    })(),
    headerBrandDisplay: sanitizeHeaderBrandDisplay(raw.headerBrandDisplay),
    headerLogoSize: sanitizeHeaderLogoSize(raw.headerLogoSize),
    headerTagline: sanitizeHeaderTagline(raw.headerTagline),
    headerCustomButtons: sanitizeHeaderCustomButtons(raw.headerCustomButtons),
    headerLinksStyle: sanitizeHeaderLinksStyle(
      raw.headerLinksStyle,
      sanitizeHeaderCustomButtons(raw.headerCustomButtons).length > 0
    ),
    headerCredentials: sanitizeHeaderCredentials(raw.headerCredentials),
    catalogType:
      raw.catalogType === 'bulk' || raw.catalogType === 'hybrid'
        ? raw.catalogType
        : 'packages',
    allowSplitDietGuests: Boolean(raw.allowSplitDietGuests),
    businessType: sanitizeBusinessType(raw.businessType),
    headerBannerUrl: sanitizeHeaderBannerUrl(raw.headerBannerUrl),
    allowMultiSession: Boolean(raw.allowMultiSession),
    enablePdfSlip: Boolean(raw.enablePdfSlip),
    enableDishImages: Boolean(raw.enableDishImages),
    sectionImages: sanitizeSectionImages(raw.sectionImages),
    customInfoFields: sanitizeCustomInfoFields(raw.customInfoFields),
    ...(sanitizeCustomerFormConfig(raw.customerFormConfig)
      ? { customerFormConfig: sanitizeCustomerFormConfig(raw.customerFormConfig) }
      : {}),
    ...(sanitizeManagePermissions(raw.managePermissions)
      ? { managePermissions: sanitizeManagePermissions(raw.managePermissions) }
      : {}),
    enableMultiFunctionMenus: Boolean(raw.enableMultiFunctionMenus),
    enableLinearWeddingFlow: Boolean(raw.enableLinearWeddingFlow),
    presetFunctionLabels: Array.isArray(raw.presetFunctionLabels)
      ? raw.presetFunctionLabels
          .filter((s): s is string => typeof s === 'string')
          .map((s) => s.trim().slice(0, 32))
          .filter(Boolean)
          .slice(0, 20)
      : [],
    allowMultiPackageSelect: Boolean(raw.allowMultiPackageSelect),
    allowPerCategoryCustomDishes: Boolean(raw.allowPerCategoryCustomDishes),
    customDishPackageIds: Array.isArray(raw.customDishPackageIds)
      ? raw.customDishPackageIds
          .filter((s): s is string => typeof s === 'string')
          .map((s) => s.trim())
          .filter(Boolean)
          .slice(0, 20)
      : [],
    enableTrustProof: Boolean(raw.enableTrustProof),
    googleMapsUrl: sanitizeSafeExternalUrl(raw.googleMapsUrl),
    videoReelUrl: sanitizeSafeExternalUrl(raw.videoReelUrl),
    videoReelLabel:
      typeof raw.videoReelLabel === 'string' ? raw.videoReelLabel.trim().slice(0, 60) : '',
    trustStats: sanitizeTrustStats(raw.trustStats),
    clientReviews: sanitizeClientReviews(raw.clientReviews),
    showPackageInclusionsInline: Boolean(raw.showPackageInclusionsInline),
    enablePackageCompare: Boolean(raw.enablePackageCompare),
    enableHindiPdf: Boolean(raw.enableHindiPdf),
    ...(sanitizePdfLetterhead(raw.pdfLetterhead)
      ? { pdfLetterhead: sanitizePdfLetterhead(raw.pdfLetterhead) }
      : {}),
    enableEventDaysMultiplier: Boolean(raw.enableEventDaysMultiplier),
    enableThemeSwatches: Boolean(raw.enableThemeSwatches),
    themeSwatches: sanitizeThemeSwatches(raw.themeSwatches),
    showBookingTerms: Boolean(raw.showBookingTerms),
    ...(sanitizeBookingTerms(raw.bookingTerms)
      ? { bookingTerms: sanitizeBookingTerms(raw.bookingTerms) }
      : {}),
    enableBookingConfirmation: Boolean(raw.enableBookingConfirmation),
    confirmationNote:
      typeof raw.confirmationNote === 'string' ? raw.confirmationNote.trim().slice(0, 300) : '',
    responseSlaLabel:
      typeof raw.responseSlaLabel === 'string' ? raw.responseSlaLabel.trim().slice(0, 80) : '',
    enableAdvanceUpi: Boolean(raw.enableAdvanceUpi),
    upiId: typeof raw.upiId === 'string' ? raw.upiId.trim().slice(0, 100) : '',
    upiPayeeName: typeof raw.upiPayeeName === 'string' ? raw.upiPayeeName.trim().slice(0, 80) : '',
    upiTokenLabel: typeof raw.upiTokenLabel === 'string' ? raw.upiTokenLabel.trim().slice(0, 80) : '',
    upiQrUrl: typeof raw.upiQrUrl === 'string' && isSafeImageSrc(raw.upiQrUrl) ? raw.upiQrUrl.trim().slice(0, 28_000) : '',
    isPureVeg: Boolean(raw.isPureVeg),
    dietOptionLabel:
      typeof raw.dietOptionLabel === 'string'
        ? raw.dietOptionLabel.trim().slice(0, 32)
        : '',
    defaultGuestCount: sanitizeDefaultGuestCount(raw.defaultGuestCount),
    lockMinGuests: Boolean(raw.lockMinGuests),
    strictPackageMinGuests: Boolean(raw.strictPackageMinGuests),
    packageGuestLockNote:
      typeof raw.packageGuestLockNote === 'string'
        ? raw.packageGuestLockNote.trim().slice(0, 180)
        : '',
    slipLanguage:
      raw.slipLanguage === 'hi' || raw.slipLanguage === 'hinglish'
        ? raw.slipLanguage
        : 'en',
    slipSections: sanitizeSlipSections(raw.slipSections),
    bulkItems: Array.isArray(raw.bulkItems) ? raw.bulkItems : [],
    sheetWebhookUrl:
      typeof raw.sheetWebhookUrl === 'string'
        ? raw.sheetWebhookUrl.trim().slice(0, 500)
        : '',
    gallery: inlineGallery,
    galleryCount,
    ...(createdAtMs !== undefined ? { createdAtMs } : {}),
    ...(updatedAtMs !== undefined ? { updatedAtMs } : {}),
    syncedToCloud: true,
  };
}

export async function fetchCustomerBusiness(
  requestedSlug: string | null
): Promise<CustomerFetchResult> {
  if (!requestedSlug || !requestedSlug.trim()) {
    return { status: 'not-found' };
  }

  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return {
      status: 'offline',
      message: 'You appear to be offline. Check your mobile data or Wi-Fi and tap Retry.',
    };
  }

  const targetSlug = slugifyBrandName(requestedSlug);

  try {
    const snap = await withTimeout(getDoc(doc(db, 'caterers', targetSlug)));
    if (snap.exists()) {
      const data = snap.data() as CatererBusiness;
      const base = normalizeLoadedBusiness(snap.id, data);
      const business =
        base.brandLogoUrl === LOGO_MEDIA_SENTINEL
          ? await hydrateBusinessLogo(base)
          : base;
      return {
        status: 'ok',
        business,
      };
    }
    return { status: 'not-found' };
  } catch (err) {
    const code =
      typeof err === 'object' && err !== null && 'code' in err
        ? String((err as { code?: unknown }).code ?? '').toLowerCase()
        : '';
    const msg = (err instanceof Error ? err.message : String(err ?? '')).toLowerCase();

    if (code.includes('permission-denied') || msg.includes('permission-denied') || msg.includes('insufficient permissions')) {
      // Missing documents and unpublished drafts return permission-denied by design
      return { status: 'not-found' };
    }

    if (code.includes('resource-exhausted') || msg.includes('quota')) {
      return {
        status: 'quota',
        message: 'This catering menu is temporarily busy. Please tap Retry in a moment.',
      };
    }

    return {
      status: 'offline',
      message:
        msg.includes('network-timeout')
          ? 'Connection is taking too long. Check your signal and tap Retry.'
          : 'Could not reach the server. Check your internet connection and tap Retry.',
    };
  }
}

export async function fetchBusinessGallery(
  slug: string
): Promise<{ status: 'ok'; photos: GalleryPhoto[] } | { status: 'error'; message: string }> {
  const cleanSlug = slugifyBrandName(slug);
  const cached = readCachedGallery(cleanSlug);
  if (cached) {
    return { status: 'ok', photos: cached };
  }

  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return {
      status: 'error',
      message: 'You appear to be offline. Connect to the internet to load photos.',
    };
  }

  try {
    const snap = await withTimeout(
      getDoc(doc(db, 'caterers', cleanSlug, 'media', 'gallery'))
    );
    if (!snap.exists()) {
      writeCachedGallery(cleanSlug, []);
      return { status: 'ok', photos: [] };
    }
    const raw = snap.data() as { photos?: GalleryPhoto[] };
    const photos: GalleryPhoto[] = (Array.isArray(raw.photos) ? raw.photos : [])
      .filter((p) => p && isSafeImageSrc(p.src))
      .slice(0, 30)
      .map((p, idx) => ({
        id: (p.id || `gal-${idx + 1}`).trim().slice(0, 64),
        src: p.src.trim(),
      }));
    writeCachedGallery(cleanSlug, photos);
    return { status: 'ok', photos };
  } catch (err) {
    const msg = (err instanceof Error ? err.message : String(err ?? '')).toLowerCase();
    return {
      status: 'error',
      message: msg.includes('network-timeout')
        ? 'Loading photos timed out. Check your signal and tap Retry.'
        : 'Could not load photos right now. Please tap Retry.',
    };
  }
}

export async function fetchBusinessLogo(slug: string): Promise<string> {
  const cleanSlug = slugifyBrandName(slug);
  const cached = readCachedLogo(cleanSlug);
  if (cached !== null) {
    return cached;
  }
  try {
    const snap = await withTimeout(
      getDoc(doc(db, 'caterers', cleanSlug, 'media', 'logo'))
    );
    if (!snap.exists()) {
      writeCachedLogo(cleanSlug, '');
      return '';
    }
    const raw = snap.data() as { src?: string };
    const cleanSrc = normalizeLogoSrc(raw?.src);
    writeCachedLogo(cleanSlug, cleanSrc);
    return cleanSrc;
  } catch {
    return '';
  }
}

export async function hydrateBusinessLogo(
  biz: CatererBusiness
): Promise<CatererBusiness> {
  if (biz.brandLogoUrl !== LOGO_MEDIA_SENTINEL) {
    return biz;
  }
  const src = await fetchBusinessLogo(biz.slug);
  return { ...biz, brandLogoUrl: src };
}

export async function hydrateBusinessGallery(
  biz: CatererBusiness
): Promise<CatererBusiness> {
  if (biz.gallery.length > 0 || (biz.galleryCount ?? 0) === 0) {
    return biz;
  }
  const res = await fetchBusinessGallery(biz.slug);
  if (res.status === 'ok' && res.photos.length > 0) {
    return { ...biz, gallery: res.photos, galleryCount: res.photos.length };
  }
  return biz;
}

export type BusinessSortOrder = 'desc' | 'asc';

export interface PaginatedBusinessList {
  businesses: CatererBusiness[];
  lastCursor: QueryDocumentSnapshot<DocumentData> | null;
  hasMore: boolean;
}

export async function listBusinessesPageForAdmin(
  user: User,
  afterCursor?: QueryDocumentSnapshot<DocumentData> | null,
  pageSize = 50,
  sortOrder: BusinessSortOrder = 'desc'
): Promise<PaginatedBusinessList> {
  if (!user.emailVerified) {
    throw new Error('Verified admin sign-in required.');
  }

  const path = 'caterers';
  try {
    const q = afterCursor
      ? query(
          collection(db, path),
          orderBy('updatedAt', sortOrder),
          startAfter(afterCursor),
          limit(pageSize + 1)
        )
      : query(
          collection(db, path),
          orderBy('updatedAt', sortOrder),
          limit(pageSize + 1)
        );

    const snap = await getDocs(q);
    const hasMore = snap.docs.length > pageSize;
    const docs = hasMore ? snap.docs.slice(0, pageSize) : snap.docs;
    const businesses: CatererBusiness[] = docs.map((d) => {
      const data = d.data() as CatererBusiness;
      return normalizeLoadedBusiness(d.id, data);
    });

    return {
      businesses,
      lastCursor: docs.length > 0 ? docs[docs.length - 1] : null,
      hasMore,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

function buildEditableMenuFields(
  menuPayload: ReturnType<typeof sanitizeBusinessForFirestore>,
  galleryCount: number
) {
  return {
    brandName: menuPayload.brandName,
    city: menuPayload.city,
    brandLogoUrl: menuPayload.brandLogoUrl,
    headerBrandDisplay: menuPayload.headerBrandDisplay,
    headerLogoSize: menuPayload.headerLogoSize,
    headerTagline: menuPayload.headerTagline,
    headerLinksStyle: menuPayload.headerLinksStyle,
    headerCustomButtons: menuPayload.headerCustomButtons,
    headerCredentials: menuPayload.headerCredentials,
    serviceWindowNote: menuPayload.serviceWindowNote,
    whatsappNumber: menuPayload.whatsappNumber,
    displayPhone: menuPayload.displayPhone,
    sheetWebhookUrl: menuPayload.sheetWebhookUrl,
    operatingMode: menuPayload.operatingMode,
    rangeVariance: menuPayload.rangeVariance,
    taxInclusive: menuPayload.taxInclusive,
    taxRate: menuPayload.taxRate,
    dishBoundaryMode: menuPayload.dishBoundaryMode,
    disclaimer: menuPayload.disclaimer,
    themePreset: menuPayload.themePreset,
    customAccent: menuPayload.customAccent,
    businessType: menuPayload.businessType,
    headerBannerUrl: menuPayload.headerBannerUrl,
    catalogType: menuPayload.catalogType,
    allowSplitDietGuests: menuPayload.allowSplitDietGuests,
    allowMultiSession: menuPayload.allowMultiSession,
    enablePdfSlip: menuPayload.enablePdfSlip,
    enableDishImages: menuPayload.enableDishImages,
    sectionImages: menuPayload.sectionImages,
    customInfoFields: menuPayload.customInfoFields,
    ...(menuPayload.customerFormConfig
      ? { customerFormConfig: menuPayload.customerFormConfig }
      : {}),
    ...(menuPayload.managePermissions
      ? { managePermissions: menuPayload.managePermissions }
      : {}),
    enableMultiFunctionMenus: Boolean(menuPayload.enableMultiFunctionMenus),
    enableLinearWeddingFlow: Boolean(menuPayload.enableLinearWeddingFlow),
    presetFunctionLabels: menuPayload.presetFunctionLabels ?? [],
    allowMultiPackageSelect: Boolean(menuPayload.allowMultiPackageSelect),
    allowPerCategoryCustomDishes: Boolean(menuPayload.allowPerCategoryCustomDishes),
    customDishPackageIds: menuPayload.customDishPackageIds ?? [],
    enableTrustProof: Boolean(menuPayload.enableTrustProof),
    googleMapsUrl: menuPayload.googleMapsUrl ?? '',
    videoReelUrl: menuPayload.videoReelUrl ?? '',
    videoReelLabel: menuPayload.videoReelLabel ?? '',
    trustStats: menuPayload.trustStats ?? [],
    clientReviews: menuPayload.clientReviews ?? [],
    showPackageInclusionsInline: Boolean(menuPayload.showPackageInclusionsInline),
    enablePackageCompare: Boolean(menuPayload.enablePackageCompare),
    enableHindiPdf: Boolean(menuPayload.enableHindiPdf),
    ...(menuPayload.pdfLetterhead ? { pdfLetterhead: menuPayload.pdfLetterhead } : {}),
    enableEventDaysMultiplier: Boolean(menuPayload.enableEventDaysMultiplier),
    enableThemeSwatches: Boolean(menuPayload.enableThemeSwatches),
    themeSwatches: menuPayload.themeSwatches ?? [],
    showBookingTerms: Boolean(menuPayload.showBookingTerms),
    ...(menuPayload.bookingTerms ? { bookingTerms: menuPayload.bookingTerms } : {}),
    enableBookingConfirmation: Boolean(menuPayload.enableBookingConfirmation),
    confirmationNote: menuPayload.confirmationNote ?? '',
    responseSlaLabel: menuPayload.responseSlaLabel ?? '',
    enableAdvanceUpi: Boolean(menuPayload.enableAdvanceUpi),
    upiId: menuPayload.upiId ?? '',
    upiPayeeName: menuPayload.upiPayeeName ?? '',
    upiTokenLabel: menuPayload.upiTokenLabel ?? '',
    upiQrUrl: menuPayload.upiQrUrl ?? '',
    isPureVeg: menuPayload.isPureVeg,
    dietOptionLabel: menuPayload.dietOptionLabel,
    defaultGuestCount: menuPayload.defaultGuestCount,
    lockMinGuests: menuPayload.lockMinGuests,
    strictPackageMinGuests: Boolean(menuPayload.strictPackageMinGuests),
    packageGuestLockNote: menuPayload.packageGuestLockNote ?? '',
    slipLanguage: menuPayload.slipLanguage,
    slipSections: menuPayload.slipSections,
    bulkItems: menuPayload.bulkItems,
    isPublished: menuPayload.isPublished,
    gallery: [],
    galleryCount,
    packages: menuPayload.packages,
    dishes: menuPayload.dishes,
    addOns: menuPayload.addOns,
    updatedAt: serverTimestamp(),
  };
}

export async function saveBusinessForAdmin(
  biz: CatererBusiness,
  user: User
): Promise<CatererBusiness> {
  if (!user.emailVerified) {
    throw new Error('Verified admin sign-in required.');
  }

  const sanitized = sanitizeBusinessForFirestore(biz);
  const logoSplit = splitLogoForFirestore(sanitized.brandLogoUrl);
  const photos = sanitized.gallery;
  const menuPayload = {
    ...sanitized,
    brandLogoUrl: logoSplit.docLogoRef,
    gallery: [] as GalleryPhoto[],
    galleryCount: photos.length,
  };

  const menuBytes = new TextEncoder().encode(JSON.stringify(menuPayload)).length;
  if (menuBytes > MAX_FIRESTORE_DOC_BYTES) {
    throw new Error(
      'Menu configuration exceeds the 920 KB cloud limit. Trim dishes or notes and try again.'
    );
  }

  const galleryBytes = new TextEncoder().encode(JSON.stringify({ photos })).length;
  if (galleryBytes > MAX_FIRESTORE_DOC_BYTES) {
    throw new Error(
      'Gallery photos exceed the 920 KB cloud limit. Remove a few photos or use smaller images.'
    );
  }

  const docPath = `caterers/${sanitized.slug}`;
  const mediaPath = `caterers/${sanitized.slug}/media/gallery`;
  const logoMediaPath = `caterers/${sanitized.slug}/media/logo`;
  const docRef = doc(db, 'caterers', sanitized.slug);
  const mediaRef = doc(db, 'caterers', sanitized.slug, 'media', 'gallery');
  const logoMediaRef = doc(db, 'caterers', sanitized.slug, 'media', 'logo');
  let activePath = docPath;
  let activeOp: OperationType = OperationType.WRITE;

  try {
    activeOp = OperationType.GET;
    const existingSnap = await getDoc(docRef);
    const existingData = existingSnap.exists() ? existingSnap.data() : undefined;
    const hadMediaLogo = existingData?.brandLogoUrl === LOGO_MEDIA_SENTINEL;

    activePath = docPath;
    if (existingSnap.exists()) {
      activeOp = OperationType.UPDATE;
      await updateDoc(docRef, buildEditableMenuFields(menuPayload, photos.length));
    } else {
      activeOp = OperationType.CREATE;
      await setDoc(docRef, {
        ...menuPayload,
        ownerId: user.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    // Write /media/logo AFTER parent caterer document exists (required by Firestore rules exists() check)
    if (logoSplit.mediaLogoSrc !== null && (logoSplit.mediaLogoSrc !== '' || hadMediaLogo)) {
      activePath = logoMediaPath;
      activeOp = OperationType.WRITE;
      await setDoc(logoMediaRef, {
        src: logoSplit.mediaLogoSrc,
        updatedAt: serverTimestamp(),
      });
      if (logoSplit.mediaLogoSrc) {
        writeCachedLogo(sanitized.slug, logoSplit.mediaLogoSrc);
      } else {
        clearCachedLogo(sanitized.slug);
      }
    } else if (logoSplit.mediaLogoSrc === '') {
      clearCachedLogo(sanitized.slug);
    }

    // Store photos in dedicated /media/gallery subcollection so customer slips stay ultra-lightweight
    activePath = mediaPath;
    activeOp = OperationType.WRITE;
    await setDoc(mediaRef, {
      photos,
      updatedAt: serverTimestamp(),
    });
    writeCachedGallery(sanitized.slug, photos);

    const createdAtMs = existingSnap.exists()
      ? extractTimestampMs(existingData?.createdAt) ?? biz.createdAtMs
      : Date.now();

    return {
      ...sanitized,
      brandLogoUrl: logoSplit.displayLogoUrl,
      gallery: photos,
      galleryCount: photos.length,
      ownerId: existingSnap.exists()
        ? (existingData?.ownerId as string | undefined) ?? user.uid
        : user.uid,
      ...(createdAtMs !== undefined ? { createdAtMs } : {}),
      updatedAtMs: Date.now(),
      syncedToCloud: true,
    };
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error ?? '');
    if (msg.toLowerCase().includes('permission') || msg.toLowerCase().includes('insufficient')) {
      const hint = await diagnosePermissionDeniedOnSave(
        docRef,
        menuPayload,
        activeOp,
        activePath,
        menuBytes
      );
      if (hint) {
        throw new Error(hint);
      }
    }
    handleFirestoreError(error, activeOp, activePath);
  }
}

export async function updateBusinessQuickSettingsForAdmin(
  slug: string,
  patch: {
    themePreset?: CatererBusiness['themePreset'];
    customAccent?: CatererBusiness['customAccent'];
    slipSections?: CatererBusiness['slipSections'];
    isPureVeg?: boolean;
    dietOptionLabel?: string;
    defaultGuestCount?: number;
    lockMinGuests?: boolean;
    slipLanguage?: CatererBusiness['slipLanguage'];
    brandLogoUrl?: string;
    headerBrandDisplay?: CatererBusiness['headerBrandDisplay'];
    headerLogoSize?: CatererBusiness['headerLogoSize'];
    headerTagline?: string;
    headerLinksStyle?: CatererBusiness['headerLinksStyle'];
    headerCustomButtons?: CatererBusiness['headerCustomButtons'];
    headerCredentials?: CatererBusiness['headerCredentials'];
  },
  user: User
): Promise<void> {
  if (!user.emailVerified) {
    throw new Error('Verified admin sign-in required.');
  }
  const cleanSlug = slugifyBrandName(slug);
  const docPath = `caterers/${cleanSlug}`;
  const updatePayload: Record<string, unknown> = {
    updatedAt: serverTimestamp(),
  };
  if (patch.themePreset !== undefined) {
    updatePayload.themePreset = VALID_THEME_PRESETS.has(patch.themePreset)
      ? patch.themePreset
      : 'forest';
  }
  if (patch.customAccent !== undefined) {
    const rawAccent = patch.customAccent.trim();
    updatePayload.customAccent = /^#[0-9A-Fa-f]{6}$/.test(rawAccent) ? rawAccent : '';
  }
  if (patch.slipSections !== undefined) {
    updatePayload.slipSections = sanitizeSlipSections(patch.slipSections);
  }
  if (patch.isPureVeg !== undefined) {
    updatePayload.isPureVeg = Boolean(patch.isPureVeg);
  }
  if (patch.dietOptionLabel !== undefined) {
    updatePayload.dietOptionLabel = patch.dietOptionLabel.trim().slice(0, 32);
  }
  if (patch.defaultGuestCount !== undefined) {
    updatePayload.defaultGuestCount = sanitizeDefaultGuestCount(patch.defaultGuestCount);
  }
  if (patch.lockMinGuests !== undefined) {
    updatePayload.lockMinGuests = Boolean(patch.lockMinGuests);
  }
  if (patch.slipLanguage !== undefined) {
    updatePayload.slipLanguage =
      patch.slipLanguage === 'hi' || patch.slipLanguage === 'hinglish'
        ? patch.slipLanguage
        : 'en';
  }
  let logoSplit: ReturnType<typeof splitLogoForFirestore> | null = null;
  if (patch.brandLogoUrl !== undefined) {
    logoSplit = splitLogoForFirestore(patch.brandLogoUrl);
    updatePayload.brandLogoUrl = logoSplit.docLogoRef;
  }
  if (patch.headerBrandDisplay !== undefined) {
    updatePayload.headerBrandDisplay = sanitizeHeaderBrandDisplay(
      patch.headerBrandDisplay
    );
  }
  if (patch.headerLogoSize !== undefined) {
    updatePayload.headerLogoSize = sanitizeHeaderLogoSize(patch.headerLogoSize);
  }
  if (patch.headerTagline !== undefined) {
    updatePayload.headerTagline = sanitizeHeaderTagline(patch.headerTagline);
  }
  if (patch.headerLinksStyle !== undefined) {
    updatePayload.headerLinksStyle = sanitizeHeaderLinksStyle(patch.headerLinksStyle);
  }
  if (patch.headerCustomButtons !== undefined) {
    updatePayload.headerCustomButtons = sanitizeHeaderCustomButtons(
      patch.headerCustomButtons
    );
  }
  if (patch.headerCredentials !== undefined) {
    updatePayload.headerCredentials = sanitizeHeaderCredentials(
      patch.headerCredentials
    );
  }
  let activePath = docPath;
  let activeOp: OperationType = OperationType.UPDATE;
  try {
    activePath = docPath;
    activeOp = OperationType.UPDATE;
    await updateDoc(doc(db, 'caterers', cleanSlug), updatePayload);
    if (logoSplit && logoSplit.mediaLogoSrc !== null && logoSplit.mediaLogoSrc !== '') {
      activePath = `caterers/${cleanSlug}/media/logo`;
      activeOp = OperationType.WRITE;
      await setDoc(doc(db, 'caterers', cleanSlug, 'media', 'logo'), {
        src: logoSplit.mediaLogoSrc,
        updatedAt: serverTimestamp(),
      });
      writeCachedLogo(cleanSlug, logoSplit.mediaLogoSrc);
    } else if (logoSplit && logoSplit.mediaLogoSrc === '') {
      clearCachedLogo(cleanSlug);
    }
  } catch (error) {
    handleFirestoreError(error, activeOp, activePath);
  }
}

export async function renameBusinessSlugForAdmin(
  oldSlug: string,
  updatedBiz: CatererBusiness,
  user: User
): Promise<CatererBusiness> {
  if (!user.emailVerified) {
    throw new Error('Verified admin sign-in required.');
  }

  const cleanOld = slugifyBrandName(oldSlug);
  const cleanNew = slugifyBrandName(updatedBiz.slug || updatedBiz.brandName);
  if (cleanNew === cleanOld) {
    return await saveBusinessForAdmin({ ...updatedBiz, slug: cleanNew }, user);
  }

  const newRef = doc(db, 'caterers', cleanNew);
  const existingTarget = await getDoc(newRef);
  if (existingTarget.exists()) {
    throw new Error(
      `Link "/${cleanNew}" is already used by another business. Choose a different link slug.`
    );
  }

  const hydratedGallery = await hydrateBusinessGallery({
    ...updatedBiz,
    slug: cleanOld,
  });
  const hydrated = await hydrateBusinessLogo(hydratedGallery);

  const oldManagersSnap = await getDocs(
    collection(db, 'caterers', cleanOld, 'managers')
  ).catch(() => null);

  const saved = await saveBusinessForAdmin(
    { ...hydrated, slug: cleanNew },
    user
  );

  if (oldManagersSnap && !oldManagersSnap.empty) {
    await Promise.all(
      oldManagersSnap.docs.map((m) =>
        setDoc(doc(db, 'caterers', cleanNew, 'managers', m.id), {
          email: m.id,
          role: 'manager',
          addedBy: user.uid,
          createdAt: serverTimestamp(),
        })
      )
    );
  }

  await deleteBusinessForAdmin(cleanOld, user);
  return saved;
}

export async function deleteBusinessForAdmin(
  slug: string,
  user: User
): Promise<void> {
  if (!user.emailVerified) {
    throw new Error('Verified admin sign-in required.');
  }

  const docPath = `caterers/${slug}`;
  try {
    // Delete any manager access docs and lazy media doc so recreating this slug starts clean
    const managersSnap = await getDocs(collection(db, 'caterers', slug, 'managers'));
    if (!managersSnap.empty) {
      await Promise.all(managersSnap.docs.map((d) => deleteDoc(d.ref)));
    }
    await deleteDoc(doc(db, 'caterers', slug, 'media', 'gallery')).catch(() => {});
    await deleteDoc(doc(db, 'caterers', slug, 'media', 'logo')).catch(() => {});
    await deleteDoc(doc(db, 'caterers', slug));
    clearCachedBusiness(slug);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, docPath);
  }
}

export async function submitOnboardingRequest(input: {
  brandName: string;
  city: string;
  desiredSlug: string;
  whatsappNumber: string;
}): Promise<string> {
  const id = `req-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
  const docPath = `onboardingRequests/${id}`;
  const cleanSlug = slugifyBrandName(input.desiredSlug);

  try {
    await setDoc(doc(db, 'onboardingRequests', id), {
      brandName: input.brandName.trim().slice(0, 80),
      city: input.city.trim().slice(0, 80),
      desiredSlug: cleanSlug,
      whatsappNumber: input.whatsappNumber.trim().slice(0, 24),
      status: 'new',
      createdAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, docPath);
  }
}

export async function listOnboardingRequestsForAdmin(
  user: User
): Promise<OnboardingRequest[]> {
  if (!user.emailVerified) return [];
  const path = 'onboardingRequests';
  try {
    const q = query(
      collection(db, path),
      orderBy('createdAt', 'desc'),
      limit(50)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data() as Omit<OnboardingRequest, 'id'>;
      return { id: d.id, ...data };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function markOnboardingRequestReviewed(
  requestId: string,
  user: User
): Promise<void> {
  if (!user.emailVerified) return;
  const docPath = `onboardingRequests/${requestId}`;
  try {
    await updateDoc(doc(db, 'onboardingRequests', requestId), {
      status: 'reviewed',
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, docPath);
  }
}

export async function deleteOnboardingRequestForAdmin(
  requestId: string,
  user: User
): Promise<void> {
  if (!user.emailVerified) return;
  const docPath = `onboardingRequests/${requestId}`;
  try {
    await deleteDoc(doc(db, 'onboardingRequests', requestId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, docPath);
  }
}

const MANAGER_EMAIL_REGEX = /^[a-z0-9._%+\-]+@[a-z0-9.\-]+\.[a-z]{2,}$/;

export function normalizeManagerEmail(raw: string): string {
  return raw.trim().toLowerCase();
}

export function isValidManagerEmail(raw: string): boolean {
  const clean = normalizeManagerEmail(raw);
  return clean.length >= 5 && clean.length <= 120 && MANAGER_EMAIL_REGEX.test(clean);
}

export async function listBusinessManagersForAdmin(
  slug: string,
  user: User
): Promise<string[]> {
  if (!user.emailVerified) return [];
  const path = `caterers/${slug}/managers`;
  try {
    const q = query(collection(db, path), orderBy(documentId()), limit(25));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.id);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function addBusinessManagerForAdmin(
  slug: string,
  rawEmail: string,
  user: User
): Promise<string> {
  if (!user.emailVerified) {
    throw new Error('Verified admin sign-in required.');
  }
  const email = normalizeManagerEmail(rawEmail);
  if (!isValidManagerEmail(email)) {
    throw new Error('Enter a valid Google email address.');
  }
  const docPath = `caterers/${slug}/managers/${email}`;
  try {
    await setDoc(doc(db, 'caterers', slug, 'managers', email), {
      email,
      role: 'manager',
      addedBy: user.uid,
      createdAt: serverTimestamp(),
    });
    return email;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, docPath);
  }
}

export async function removeBusinessManagerForAdmin(
  slug: string,
  email: string,
  user: User
): Promise<void> {
  if (!user.emailVerified) {
    throw new Error('Verified admin sign-in required.');
  }
  const clean = normalizeManagerEmail(email);
  const docPath = `caterers/${slug}/managers/${clean}`;
  try {
    await deleteDoc(doc(db, 'caterers', slug, 'managers', clean));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, docPath);
  }
}

export async function checkCanManageBusiness(
  slug: string,
  user: User | null
): Promise<{ allowed: boolean; isSuperadmin: boolean }> {
  if (!user || !user.emailVerified || !user.email) {
    return { allowed: false, isSuperadmin: false };
  }
  const isAdminUser = await checkIsCloudAdmin(user);
  if (isAdminUser) {
    return { allowed: true, isSuperadmin: true };
  }
  const cleanEmail = normalizeManagerEmail(user.email);
  if (!isValidManagerEmail(cleanEmail)) {
    return { allowed: false, isSuperadmin: false };
  }
  try {
    const snap = await getDoc(doc(db, 'caterers', slug, 'managers', cleanEmail));
    return { allowed: snap.exists(), isSuperadmin: false };
  } catch {
    return { allowed: false, isSuperadmin: false };
  }
}

export async function fetchBusinessForManager(
  slug: string,
  user: User
): Promise<CatererBusiness | null> {
  if (!user.emailVerified) return null;
  const docPath = `caterers/${slug}`;
  try {
    const snap = await getDoc(doc(db, 'caterers', slug));
    if (!snap.exists()) return null;
    const base = normalizeLoadedBusiness(snap.id, snap.data() as CatererBusiness);
    const withGallery = await hydrateBusinessGallery(base);
    return await hydrateBusinessLogo(withGallery);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, docPath);
  }
}

export async function saveBusinessForManager(
  biz: CatererBusiness,
  user: User
): Promise<CatererBusiness> {
  if (!user.emailVerified) {
    throw new Error('Verified Google sign-in required.');
  }

  const sanitized = sanitizeBusinessForFirestore(biz);
  const logoSplit = splitLogoForFirestore(sanitized.brandLogoUrl);
  const photos = sanitized.gallery;
  const menuPayload = {
    ...sanitized,
    brandLogoUrl: logoSplit.docLogoRef,
    gallery: [] as GalleryPhoto[],
    galleryCount: photos.length,
  };

  const menuBytes = new TextEncoder().encode(JSON.stringify(menuPayload)).length;
  if (menuBytes > MAX_FIRESTORE_DOC_BYTES) {
    throw new Error(
      'Menu configuration exceeds the 920 KB cloud limit. Trim dishes or notes and try again.'
    );
  }

  const galleryBytes = new TextEncoder().encode(JSON.stringify({ photos })).length;
  if (galleryBytes > MAX_FIRESTORE_DOC_BYTES) {
    throw new Error(
      'Gallery photos exceed the 920 KB cloud limit. Remove a few photos or use smaller images.'
    );
  }

  const docPath = `caterers/${sanitized.slug}`;
  const mediaPath = `caterers/${sanitized.slug}/media/gallery`;
  const logoMediaPath = `caterers/${sanitized.slug}/media/logo`;
  const docRef = doc(db, 'caterers', sanitized.slug);
  const mediaRef = doc(db, 'caterers', sanitized.slug, 'media', 'gallery');
  const logoMediaRef = doc(db, 'caterers', sanitized.slug, 'media', 'logo');
  let activePath = docPath;
  let activeOp: OperationType = OperationType.UPDATE;

  try {
    activePath = docPath;
    activeOp = OperationType.UPDATE;
    await updateDoc(docRef, buildEditableMenuFields(menuPayload, photos.length));

    if (logoSplit.mediaLogoSrc !== null && logoSplit.mediaLogoSrc !== '') {
      activePath = logoMediaPath;
      activeOp = OperationType.WRITE;
      await setDoc(logoMediaRef, {
        src: logoSplit.mediaLogoSrc,
        updatedAt: serverTimestamp(),
      });
      writeCachedLogo(sanitized.slug, logoSplit.mediaLogoSrc);
    } else if (logoSplit.mediaLogoSrc === '') {
      clearCachedLogo(sanitized.slug);
    }

    activePath = mediaPath;
    activeOp = OperationType.WRITE;
    await setDoc(mediaRef, {
      photos,
      updatedAt: serverTimestamp(),
    });
    writeCachedGallery(sanitized.slug, photos);

    return {
      ...sanitized,
      brandLogoUrl: logoSplit.displayLogoUrl,
      gallery: photos,
      galleryCount: photos.length,
      ownerId: biz.ownerId,
      syncedToCloud: true,
    };
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error ?? '');
    if (msg.toLowerCase().includes('permission') || msg.toLowerCase().includes('insufficient')) {
      const hint = await diagnosePermissionDeniedOnSave(
        docRef,
        menuPayload,
        activeOp,
        activePath,
        menuBytes
      );
      if (hint) {
        throw new Error(hint);
      }
    }
    handleFirestoreError(error, activeOp, activePath);
  }
}


export interface LandingDemoLinks {
  catererDemoUrl: string;
  tentDemoUrl: string;
}

export function normalizeLandingDemoLink(raw: string): string {
  const trimmed = (raw ?? '').trim();
  if (!trimmed) return '';
  if (/^https?:\/\//i.test(trimmed)) {
    return trimmed.slice(0, 512);
  }
  const withoutLeading = trimmed.replace(/^\/+/, '');
  if (!withoutLeading) return '';
  if (/^[a-z0-9.-]+\.[a-z]{2,}(\/|$)/i.test(withoutLeading)) {
    return `https://${withoutLeading}`.slice(0, 512);
  }
  const cleanSlug = withoutLeading.replace(/[^a-zA-Z0-9\-/?#&=._]/g, '');
  return cleanSlug ? `/${cleanSlug}`.slice(0, 512) : '';
}

export async function fetchLandingDemoLinks(): Promise<LandingDemoLinks> {
  try {
    const snap = await withTimeout(getDoc(doc(db, 'siteSettings', 'landing')));
    if (!snap.exists()) {
      return { catererDemoUrl: '', tentDemoUrl: '' };
    }
    const data = snap.data() as Partial<LandingDemoLinks>;
    return {
      catererDemoUrl: normalizeLandingDemoLink(data.catererDemoUrl ?? ''),
      tentDemoUrl: normalizeLandingDemoLink(data.tentDemoUrl ?? ''),
    };
  } catch {
    return { catererDemoUrl: '', tentDemoUrl: '' };
  }
}

export async function saveLandingDemoLinks(
  links: LandingDemoLinks
): Promise<LandingDemoLinks> {
  const payload: LandingDemoLinks = {
    catererDemoUrl: normalizeLandingDemoLink(links.catererDemoUrl),
    tentDemoUrl: normalizeLandingDemoLink(links.tentDemoUrl),
  };
  try {
    await withTimeout(
      setDoc(doc(db, 'siteSettings', 'landing'), {
        ...payload,
        updatedAt: serverTimestamp(),
      })
    );
    return payload;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'siteSettings/landing');
  }
}
