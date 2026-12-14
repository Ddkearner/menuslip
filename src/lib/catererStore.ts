import type { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { DEFAULT_CATERER_CONFIG } from '../data/catererConfig';
import type { CatererBusiness } from '../types/menuslip';
import { db, handleFirestoreError, OperationType } from './firebase';

const LOCAL_BUSINESSES_KEY = 'menuslip_businesses_v1';
export const DEFAULT_BUSINESS_SLUG = 'saffron-and-brass';

export function slugifyBrandName(input: string): string {
  const cleaned = input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
  return cleaned.length >= 2 ? cleaned : `caterer-${Date.now().toString(36)}`;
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
  const waDigits = cleanPhone.replace(/[^\d]/g, '').slice(0, 20) || '919845000000';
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
        category: 'Buffet Setup',
        src: '/src/assets/images/buffet_chafing_setup_1797249132531.jpg',
        caption: 'Golden chafing setup with ivory table linen for 60 guests',
        guestsContext: '60 guests · Indoor banquet',
      },
      {
        id: 'gal-2',
        category: 'Live Counters',
        src: '/src/assets/images/live_tandoor_counter_1797249135205.jpg',
        caption: 'Copper live grill & tandoor counter staffed by 1 chef',
        guestsContext: '80 guests · Garden evening',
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

export function readLocalBusinesses(): CatererBusiness[] {
  try {
    const raw = window.localStorage.getItem(LOCAL_BUSINESSES_KEY);
    if (!raw) return [getDefaultBusiness()];
    const parsed = JSON.parse(raw) as CatererBusiness[];
    if (!Array.isArray(parsed) || parsed.length === 0) {
      return [getDefaultBusiness()];
    }
    return parsed;
  } catch {
    return [getDefaultBusiness()];
  }
}

export function writeLocalBusinesses(list: CatererBusiness[]): void {
  try {
    window.localStorage.setItem(LOCAL_BUSINESSES_KEY, JSON.stringify(list));
  } catch {
    // Ignore quota errors
  }
}

const VALID_THEME_PRESETS = new Set([
  'forest',
  'apple',
  'doodle',
  'noir',
  'royal',
  'zen',
  'receipt',
  'pastel',
  'brutal',
  'olive',
  'terracotta',
  'slate',
  'saffron',
  'obsidian',
]);

function sanitizeBusinessForFirestore(biz: CatererBusiness) {
  const cleanSlug = slugifyBrandName(biz.slug);
  const waDigits = biz.whatsappNumber.replace(/[^\d]/g, '').slice(0, 20);
  const safeWa = waDigits.length >= 6 ? waDigits : '919845000000';
  const safePhone =
    biz.displayPhone.trim().length >= 6
      ? biz.displayPhone.trim().slice(0, 24)
      : `+${safeWa}`;
  const themePreset =
    biz.themePreset && VALID_THEME_PRESETS.has(biz.themePreset)
      ? biz.themePreset
      : ('forest' as const);
  const rawAccent = (biz.customAccent ?? '').trim();
  const customAccent = /^#[0-9A-Fa-f]{6}$/.test(rawAccent) ? rawAccent : '';

  return {
    slug: cleanSlug,
    brandName: (biz.brandName.trim() || 'Catering Business').slice(0, 80),
    city: (biz.city.trim() || 'Bengaluru').slice(0, 80),
    serviceWindowNote: (biz.serviceWindowNote ?? '').trim().slice(0, 160),
    whatsappNumber: safeWa,
    displayPhone: safePhone,
    operatingMode:
      biz.operatingMode === 'B' || biz.operatingMode === 'C'
        ? biz.operatingMode
        : ('A' as const),
    rangeVariance: Math.min(0.25, Math.max(0.01, Number(biz.rangeVariance) || 0.05)),
    taxInclusive: Boolean(biz.taxInclusive),
    taxRate: Math.min(0.3, Math.max(0, Number(biz.taxRate) || 0.05)),
    dishBoundaryMode:
      biz.dishBoundaryMode === 'strict'
        ? ('strict' as const)
        : ('paid-upgrade' as const),
    disclaimer: (biz.disclaimer ?? '').trim().slice(0, 300),
    themePreset,
    customAccent,
    isPublished: Boolean(biz.isPublished),
    gallery: (biz.gallery ?? []).slice(0, 12),
    packages: (biz.packages ?? []).slice(0, 8),
    dishes: (biz.dishes ?? []).slice(0, 150),
    addOns: (biz.addOns ?? []).slice(0, 30),
  };
}

export async function fetchCustomerBusiness(
  requestedSlug: string | null
): Promise<{ business: CatererBusiness; notFound: boolean }> {
  if (!requestedSlug || !requestedSlug.trim()) {
    return { business: getDefaultBusiness(), notFound: true };
  }

  const targetSlug = slugifyBrandName(requestedSlug);

  // 1. Check Firestore for live published business
  try {
    const snap = await getDoc(doc(db, 'caterers', targetSlug));
    if (snap.exists()) {
      const data = snap.data() as CatererBusiness;
      return {
        business: { ...data, slug: snap.id, syncedToCloud: true },
        notFound: false,
      };
    }
  } catch (err) {
    // If offline or permission denied on unpublished doc, fall back to local cache gracefully
    console.warn('Customer Firestore lookup fallback:', err);
  }

  // 2. Check local browser store (for local previews before cloud publish)
  const localList = readLocalBusinesses();
  const localMatch = localList.find((b) => b.slug === targetSlug);
  if (localMatch) {
    return { business: localMatch, notFound: false };
  }

  // 3. Explicit lookup for default seed slug only when directly requested by URL
  if (targetSlug === DEFAULT_BUSINESS_SLUG) {
    return { business: getDefaultBusiness(), notFound: false };
  }

  return { business: getDefaultBusiness(), notFound: true };
}

export async function listAllBusinessesForAdmin(
  user: User | null
): Promise<CatererBusiness[]> {
  const localList = readLocalBusinesses();
  if (!user || !user.emailVerified) {
    return localList;
  }

  const path = 'caterers';
  try {
    const snap = await getDocs(query(collection(db, path), limit(50)));
    const cloudMap = new Map<string, CatererBusiness>();
    snap.docs.forEach((d) => {
      const data = d.data() as CatererBusiness;
      cloudMap.set(d.id, { ...data, slug: d.id, syncedToCloud: true });
    });

    // Merge local drafts that haven't been synced yet
    for (const localBiz of localList) {
      if (!cloudMap.has(localBiz.slug)) {
        cloudMap.set(localBiz.slug, { ...localBiz, syncedToCloud: false });
      }
    }

    const merged = Array.from(cloudMap.values());
    writeLocalBusinesses(merged);
    return merged;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveBusinessForAdmin(
  biz: CatererBusiness,
  user: User | null
): Promise<CatererBusiness> {
  const sanitized = sanitizeBusinessForFirestore(biz);

  // Update local cache immediately
  const localList = readLocalBusinesses();
  const existingIdx = localList.findIndex((b) => b.slug === sanitized.slug);
  const localRecord: CatererBusiness = {
    ...sanitized,
    ownerId: user?.uid ?? biz.ownerId,
    syncedToCloud: Boolean(user && user.emailVerified),
  };

  if (existingIdx >= 0) {
    localList[existingIdx] = localRecord;
  } else {
    localList.push(localRecord);
  }
  writeLocalBusinesses(localList);

  if (!user || !user.emailVerified) {
    return localRecord;
  }

  const docPath = `caterers/${sanitized.slug}`;
  const docRef = doc(db, 'caterers', sanitized.slug);

  try {
    const existingSnap = await getDoc(docRef);
    if (existingSnap.exists()) {
      await updateDoc(docRef, {
        brandName: sanitized.brandName,
        city: sanitized.city,
        serviceWindowNote: sanitized.serviceWindowNote,
        whatsappNumber: sanitized.whatsappNumber,
        displayPhone: sanitized.displayPhone,
        operatingMode: sanitized.operatingMode,
        rangeVariance: sanitized.rangeVariance,
        taxInclusive: sanitized.taxInclusive,
        taxRate: sanitized.taxRate,
        dishBoundaryMode: sanitized.dishBoundaryMode,
        disclaimer: sanitized.disclaimer,
        themePreset: sanitized.themePreset,
        customAccent: sanitized.customAccent,
        isPublished: sanitized.isPublished,
        gallery: sanitized.gallery,
        packages: sanitized.packages,
        dishes: sanitized.dishes,
        addOns: sanitized.addOns,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(docRef, {
        ...sanitized,
        ownerId: user.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    return { ...localRecord, syncedToCloud: true };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, docPath);
  }
}

export async function deleteBusinessForAdmin(
  slug: string,
  user: User | null
): Promise<void> {
  const remaining = readLocalBusinesses().filter((b) => b.slug !== slug);
  writeLocalBusinesses(remaining.length > 0 ? remaining : [getDefaultBusiness()]);

  if (!user || !user.emailVerified) return;

  const docPath = `caterers/${slug}`;
  try {
    await deleteDoc(doc(db, 'caterers', slug));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, docPath);
  }
}

export { limit };
