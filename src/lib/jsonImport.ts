import type {
  AddOnItem,
  AddOnType,
  BulkCatalogItem,
  CatalogType,
  CatererBusiness,
  DishDiet,
  DishItem,
  GalleryPhoto,
  GuestSlab,
  OperatingMode,
  PackageDefinition,
  SlipLanguage,
  SlotRule,
  ThemePresetId,
} from '../types/menuslip';
import {
  createBlankBusinessTemplate,
  isSafeImageSrc,
  slugifyBrandName,
} from './catererStore';

const VALID_THEMES = new Set<ThemePresetId>([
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

const VALID_ADDON_TYPES = new Set<AddOnType>([
  'flat',
  'per-guest',
  'unit',
  'quote',
]);

export const SAMPLE_BUSINESS_JSON = {
  brandName: 'Royal Spice Catering',
  slug: 'royal-spice',
  city: 'Bengaluru',
  serviceWindowNote: 'Serving 30 to 300 guests across Bengaluru',
  displayPhone: '+91 98450 12345',
  whatsappNumber: '919845012345',
  operatingMode: 'A',
  rangeVariance: 0.05,
  taxInclusive: false,
  taxRate: 0.05,
  dishBoundaryMode: 'paid-upgrade',
  themePreset: 'forest',
  customAccent: '',
  isPublished: true,
  disclaimer:
    'This slip is a selection and rough estimate. Final availability, transport, and pricing are confirmed on call.',
  packages: [
    {
      id: 'silver',
      name: 'Silver',
      tagline: 'House gatherings & office lunches',
      minGuests: 30,
      serviceDuration: '3 hrs',
      slabs: [
        { min: 30, max: 50, rate: 690 },
        { min: 51, max: 100, rate: 620 },
        { min: 101, max: null, rate: 560 },
      ],
      slots: [
        {
          categoryId: 'starters',
          label: 'Starters',
          shortLabel: 'Starters',
          helperText: 'Pick 2 starters',
          limit: 2,
          extraDishRate: 85,
        },
        {
          categoryId: 'mains',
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
        'Brass buffet chafers with fuel',
        'Bone china plates, steel flatware & napkins',
        '2 uniformed service staff per 50 guests',
      ],
      exclusions: ['Transport beyond 10 km', 'Guest seating tables & chairs'],
    },
    {
      id: 'gold',
      name: 'Gold',
      tagline: 'Weddings, engagements & milestone dinners',
      minGuests: 50,
      serviceDuration: '4 hrs',
      slabs: [
        { min: 50, max: 80, rate: 950 },
        { min: 81, max: 150, rate: 870 },
        { min: 151, max: null, rate: 790 },
      ],
      slots: [
        {
          categoryId: 'starters',
          label: 'Starters',
          shortLabel: 'Starters',
          helperText: 'Pick 3 starters',
          limit: 3,
          extraDishRate: 90,
        },
        {
          categoryId: 'mains',
          label: 'Main Courses',
          shortLabel: 'Mains',
          helperText: 'Pick 3 main courses',
          limit: 3,
          extraDishRate: 105,
        },
        {
          categoryId: 'dal-rice',
          label: 'Dal & Rice',
          shortLabel: 'Dal & Rice',
          helperText: 'Pick 2 lentil or rice dishes',
          limit: 2,
          extraDishRate: 75,
        },
        {
          categoryId: 'breads',
          label: 'Assorted Breads',
          shortLabel: 'Breads',
          helperText: 'Pick 2 breads',
          limit: 2,
          extraDishRate: 50,
        },
        {
          categoryId: 'desserts',
          label: 'Desserts',
          shortLabel: 'Desserts',
          helperText: 'Pick 2 desserts',
          limit: 2,
          extraDishRate: 80,
        },
      ],
      inclusions: [
        'Premium copper chafing setup with table linen',
        'Bone china crockery & linen napkins',
        '3 uniformed stewards per 50 guests',
      ],
      exclusions: ['Venue electricity backup', 'Transport beyond 15 km'],
    },
  ],
  dishes: [
    {
      id: 'st-paneer-tikka',
      categoryId: 'starters',
      name: 'Malai Paneer Tikka',
      diet: 'veg',
      jainAvailable: true,
      note: 'Char-grilled cottage cheese',
    },
    {
      id: 'st-hara-bhara',
      categoryId: 'starters',
      name: 'Hara Bhara Kebab',
      diet: 'veg',
      jainAvailable: true,
      note: 'Spinach & green pea medallions',
    },
    {
      id: 'st-murgh-malai',
      categoryId: 'starters',
      name: 'Murgh Malai Tikka',
      diet: 'non-veg',
      jainAvailable: false,
      premiumUpgradePerGuest: 80,
      note: 'Cardamom cream chicken skewers',
    },
    {
      id: 'mn-paneer-lababdar',
      categoryId: 'mains',
      name: 'Paneer Lababdar',
      diet: 'veg',
      jainAvailable: true,
    },
    {
      id: 'mn-subz-handi',
      categoryId: 'mains',
      name: 'Subz Diwani Handi',
      diet: 'veg',
      jainAvailable: true,
    },
    {
      id: 'mn-butter-chicken',
      categoryId: 'mains',
      name: 'Old Delhi Butter Chicken',
      diet: 'non-veg',
      jainAvailable: false,
      premiumUpgradePerGuest: 90,
    },
    {
      id: 'dr-dal-makhani',
      categoryId: 'dal-rice',
      name: 'Slow-Cooked Dal Makhani',
      diet: 'veg',
      jainAvailable: true,
    },
    {
      id: 'dr-jeera-pulao',
      categoryId: 'dal-rice',
      name: 'Jeera Basmati Pulao',
      diet: 'veg',
      jainAvailable: true,
    },
    {
      id: 'br-butter-naan',
      categoryId: 'breads',
      name: 'Butter Naan',
      diet: 'veg',
      jainAvailable: true,
    },
    {
      id: 'br-tandoori-roti',
      categoryId: 'breads',
      name: 'Tandoori Roti',
      diet: 'veg',
      jainAvailable: true,
    },
    {
      id: 'ds-gulab-jamun',
      categoryId: 'desserts',
      name: 'Warm Khoya Gulab Jamun',
      diet: 'veg',
      jainAvailable: true,
    },
    {
      id: 'ds-rasmalai',
      categoryId: 'desserts',
      name: 'Kesar Pista Rasmalai',
      diet: 'veg',
      jainAvailable: true,
    },
  ],
  addOns: [
    {
      id: 'ao-buffet',
      type: 'flat',
      name: 'Premium Buffet Linen Setup',
      detail: 'Chafing dishes, ivory skirting, and 2 setup staff',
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
      name: 'Extra Service Steward',
      detail: 'Uniformed steward for 4 hours',
      rate: 1200,
      unitLabel: 'steward',
      maxQuantity: 15,
    },
    {
      id: 'ao-live-chaat',
      type: 'quote',
      name: 'Live Chaat Counter',
      detail: 'Custom setup quoted based on venue access',
    },
  ],
  gallery: [
    {
      id: 'gal-1',
      src: '/src/assets/images/buffet_chafing_setup_1797249132531.jpg',
    },
  ],
};

export function downloadSampleBusinessJson(): void {
  const jsonText = JSON.stringify(SAMPLE_BUSINESS_JSON, null, 2);
  const blob = new Blob([jsonText], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'menuslip-sample.json';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function asRecord(val: unknown): Record<string, unknown> | null {
  return val && typeof val === 'object' && !Array.isArray(val)
    ? (val as Record<string, unknown>)
    : null;
}

function asString(val: unknown, fallback = ''): string {
  if (typeof val === 'string') return val.trim();
  if (typeof val === 'number' && Number.isFinite(val)) return String(val);
  return fallback;
}

function asNumber(val: unknown, fallback: number): number {
  const num = typeof val === 'number' ? val : Number(val);
  return Number.isFinite(num) ? num : fallback;
}

function stripMarkdownFences(raw: string): string {
  const trimmed = raw.trim();
  const fenced = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  return fenced ? fenced[1].trim() : trimmed;
}

function normalizeDiet(val: unknown): DishDiet {
  const s = asString(val).toLowerCase();
  if (s === 'non-veg' || s === 'nonveg' || s === 'non veg' || s === 'meat') {
    return 'non-veg';
  }
  if (s === 'egg' || s === 'eggetarian') return 'egg';
  return 'veg';
}

function normalizeSlabs(raw: unknown): GuestSlab[] {
  if (!Array.isArray(raw) || raw.length === 0) {
    return [
      { min: 25, max: 50, rate: 690 },
      { min: 51, max: null, rate: 620 },
    ];
  }
  const slabs: GuestSlab[] = [];
  for (const entry of raw) {
    const obj = asRecord(entry);
    if (!obj) continue;
    const min = Math.max(1, Math.round(asNumber(obj.min, 25)));
    const maxRaw = obj.max;
    const max =
      maxRaw === null || maxRaw === undefined || maxRaw === ''
        ? null
        : Math.max(min, Math.round(asNumber(maxRaw, min + 25)));
    const rate = Math.max(0, Math.round(asNumber(obj.rate, 650)));
    slabs.push({ min, max, rate });
  }
  return slabs.length > 0
    ? slabs
    : [
        { min: 25, max: 50, rate: 690 },
        { min: 51, max: null, rate: 620 },
      ];
}

function normalizeSlots(raw: unknown): SlotRule[] {
  if (!Array.isArray(raw) || raw.length === 0) return [];
  const slots: SlotRule[] = [];
  const seenCategoryIds = new Set<string>();
  raw.forEach((entry, idx) => {
    const obj = asRecord(entry);
    if (!obj) return;
    const label = asString(obj.label || obj.name, `Course ${idx + 1}`);
    const baseCategoryId = slugifyBrandName(
      asString(obj.categoryId || obj.id || label)
    );
    let categoryId = baseCategoryId;
    let suffix = 2;
    while (seenCategoryIds.has(categoryId)) {
      categoryId = `${baseCategoryId}-${suffix}`;
      suffix += 1;
    }
    seenCategoryIds.add(categoryId);
    const shortLabel = asString(obj.shortLabel, label);
    const limit = Math.max(1, Math.round(asNumber(obj.limit, 2)));
    const extraDishRate = Math.max(0, Math.round(asNumber(obj.extraDishRate, 80)));
    const helperText = asString(
      obj.helperText,
      `Pick ${limit} ${shortLabel.toLowerCase()}`
    );
    slots.push({
      categoryId,
      label,
      shortLabel,
      helperText,
      limit,
      extraDishRate,
      ...(typeof obj.allowNonVeg === 'boolean'
        ? { allowNonVeg: obj.allowNonVeg }
        : {}),
    });
  });
  return slots;
}

function normalizeStringList(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  return raw.map((x) => asString(x)).filter(Boolean);
}

export interface JsonImportResult {
  ok: true;
  business: CatererBusiness;
  matchedExisting: boolean;
  warnings: string[];
}

export interface JsonImportError {
  ok: false;
  error: string;
}

export function parseBusinessJson(
  rawInput: string,
  existingBusinesses: CatererBusiness[]
): JsonImportResult | JsonImportError {
  const cleaned = stripMarkdownFences(rawInput);
  if (!cleaned) {
    return { ok: false, error: 'Paste JSON code before importing.' };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(cleaned);
  } catch (err) {
    return {
      ok: false,
      error:
        err instanceof Error
          ? `Invalid JSON: ${err.message}`
          : 'Invalid JSON syntax.',
    };
  }

  const root = asRecord(parsed);
  if (!root) {
    return {
      ok: false,
      error: 'JSON must be an object (starting with { and ending with }).',
    };
  }

  const brandName = asString(
    root.brandName ?? root.name ?? root.businessName,
    'Imported Catering House'
  ).slice(0, 80);
  const city = asString(root.city, 'Bengaluru').slice(0, 80);
  const rawPhone = asString(root.displayPhone ?? root.phone, '');
  const rawWa = asString(root.whatsappNumber ?? root.whatsapp, '');
  const phoneDigits = (rawWa || rawPhone).replace(/[^\d]/g, '').slice(0, 20);
  const safeWa = phoneDigits.length >= 6 ? phoneDigits : '919845000000';
  const safeDisplayPhone =
    rawPhone.length >= 6 ? rawPhone.slice(0, 24) : `+${safeWa}`;

  const requestedSlugRaw = asString(root.slug, '');
  const candidateSlug = slugifyBrandName(requestedSlugRaw || brandName);
  const existingMatch = existingBusinesses.find((b) => b.slug === candidateSlug);

  // Start from existing business if matching slug, or fresh blank template
  const base = existingMatch
    ? { ...existingMatch }
    : createBlankBusinessTemplate(brandName, city, safeDisplayPhone, candidateSlug);

  const rawOpMode = asString(root.operatingMode ?? root.mode).toUpperCase();
  const operatingMode: OperatingMode =
    rawOpMode === 'B' || rawOpMode === 'C'
      ? rawOpMode
      : rawOpMode === 'A'
        ? 'A'
        : base.operatingMode;

  const rawBoundary = asString(root.dishBoundaryMode).toLowerCase();
  const dishBoundaryMode =
    rawBoundary === 'strict'
      ? 'strict'
      : rawBoundary === 'paid-upgrade'
        ? 'paid-upgrade'
        : base.dishBoundaryMode;

  const rawTheme = asString(root.themePreset ?? root.theme).toLowerCase() as ThemePresetId;
  const themePreset: ThemePresetId = VALID_THEMES.has(rawTheme)
    ? rawTheme
    : base.themePreset ?? 'forest';

  const rawAccent = asString(root.customAccent, base.customAccent ?? '');
  const customAccent = /^#[0-9A-Fa-f]{6}$/.test(rawAccent) ? rawAccent : '';

  // Packages
  const rawPackages = root.packages ?? root.tiers;
  let packages: PackageDefinition[] = base.packages;
  if (Array.isArray(rawPackages) && rawPackages.length > 0) {
    const parsedPackages: PackageDefinition[] = [];
    const seenPkgIds = new Set<string>();
    rawPackages.slice(0, 8).forEach((entry, idx) => {
      const obj = asRecord(entry);
      if (!obj) return;
      const name = asString(obj.name, `Tier ${idx + 1}`).slice(0, 40);
      const baseId = slugifyBrandName(asString(obj.id, name));
      let id = baseId;
      let suffix = 2;
      while (seenPkgIds.has(id)) {
        id = `${baseId}-${suffix}`;
        suffix += 1;
      }
      seenPkgIds.add(id);
      const slots = normalizeSlots(obj.slots);
      const fixedItems = normalizeStringList(obj.fixedItems);
      const nonVegAddOnNum = Math.max(0, Math.round(asNumber(obj.nonVegRateAddOn, 0)));
      parsedPackages.push({
        id,
        name,
        tagline: asString(obj.tagline, 'Curated catering package').slice(0, 120),
        minGuests: Math.max(1, Math.round(asNumber(obj.minGuests, 25))),
        serviceDuration: asString(obj.serviceDuration, '3 hrs').slice(0, 40),
        slabs: normalizeSlabs(obj.slabs),
        slots: slots.length > 0 ? slots : base.packages[0]?.slots ?? [],
        inclusions: normalizeStringList(obj.inclusions),
        exclusions: normalizeStringList(obj.exclusions),
        ...(fixedItems.length > 0 ? { fixedItems } : {}),
        ...(nonVegAddOnNum > 0 ? { nonVegRateAddOn: nonVegAddOnNum } : {}),
      });
    });
    if (parsedPackages.length > 0) {
      packages = parsedPackages;
    }
  }

  const defaultCategoryId = packages[0]?.slots[0]?.categoryId ?? 'starters';

  // Dishes
  const rawDishes = root.dishes ?? root.menu;
  let dishes: DishItem[] = base.dishes;
  if (Array.isArray(rawDishes) && rawDishes.length > 0) {
    const parsedDishes: DishItem[] = [];
    const seenDishIds = new Set<string>();
    rawDishes.slice(0, 150).forEach((entry, idx) => {
      const obj = asRecord(entry);
      if (!obj) return;
      const name = asString(obj.name, '').slice(0, 80);
      if (!name) return;
      const categoryId = slugifyBrandName(
        asString(obj.categoryId ?? obj.category, defaultCategoryId)
      );
      const baseId =
        asString(obj.id) || `dish-${idx + 1}-${slugifyBrandName(name).slice(0, 24)}`;
      let id = baseId;
      let suffix = 2;
      while (seenDishIds.has(id)) {
        id = `${baseId}-${suffix}`;
        suffix += 1;
      }
      seenDishIds.add(id);
      const premiumRaw = obj.premiumUpgradePerGuest ?? obj.extraRate;
      const premiumNum =
        premiumRaw !== undefined && premiumRaw !== null && premiumRaw !== ''
          ? Math.max(0, Math.round(asNumber(premiumRaw, 0)))
          : 0;
      const note = asString(obj.note ?? obj.description, '').slice(0, 120);
      parsedDishes.push({
        id,
        categoryId,
        name,
        diet: normalizeDiet(obj.diet),
        jainAvailable:
          typeof obj.jainAvailable === 'boolean'
            ? obj.jainAvailable
            : normalizeDiet(obj.diet) === 'veg',
        ...(premiumNum > 0 ? { premiumUpgradePerGuest: premiumNum } : {}),
        ...(note ? { note } : {}),
      });
    });
    if (parsedDishes.length > 0) {
      dishes = parsedDishes;
    }
  }

  // Add-Ons
  const rawAddOns = root.addOns ?? root.addons;
  let addOns: AddOnItem[] = base.addOns;
  if (Array.isArray(rawAddOns)) {
    const parsedAddOns: AddOnItem[] = [];
    const seenAddOnIds = new Set<string>();
    rawAddOns.slice(0, 30).forEach((entry, idx) => {
      const obj = asRecord(entry);
      if (!obj) return;
      const name = asString(obj.name, '').slice(0, 80);
      if (!name) return;
      const rawType = asString(obj.type, 'flat').toLowerCase() as AddOnType;
      const type: AddOnType = VALID_ADDON_TYPES.has(rawType) ? rawType : 'flat';
      const baseId =
        asString(obj.id) || `ao-${idx + 1}-${slugifyBrandName(name).slice(0, 20)}`;
      let id = baseId;
      let suffix = 2;
      while (seenAddOnIds.has(id)) {
        id = `${baseId}-${suffix}`;
        suffix += 1;
      }
      seenAddOnIds.add(id);
      const rateNum = asNumber(obj.rate, 0);
      parsedAddOns.push({
        id,
        type,
        name,
        detail: asString(obj.detail ?? obj.description, '').slice(0, 160),
        ...(type !== 'quote' ? { rate: Math.max(0, Math.round(rateNum)) } : {}),
        ...(type === 'unit'
          ? {
              unitLabel: asString(obj.unitLabel, 'unit').slice(0, 24),
              maxQuantity: Math.max(1, Math.round(asNumber(obj.maxQuantity, 15))),
            }
          : {}),
      });
    });
    addOns = parsedAddOns;
  }

  // Gallery (photo-only, strict URL protocol allowlist)
  const rawGallery = root.gallery;
  let gallery: GalleryPhoto[] = base.gallery;
  if (Array.isArray(rawGallery)) {
    const parsedGallery: GalleryPhoto[] = [];
    const seenGalleryIds = new Set<string>();
    rawGallery.slice(0, 12).forEach((entry, idx) => {
      let src = '';
      let baseId = `gal-${idx + 1}`;
      if (typeof entry === 'string') {
        src = entry.trim();
      } else {
        const obj = asRecord(entry);
        if (!obj) return;
        src = asString(obj.src ?? obj.url, '');
        baseId = asString(obj.id, `gal-${idx + 1}`);
      }
      if (!src || !isSafeImageSrc(src)) return;
      let id = baseId;
      let suffix = 2;
      while (seenGalleryIds.has(id)) {
        id = `${baseId}-${suffix}`;
        suffix += 1;
      }
      seenGalleryIds.add(id);
      parsedGallery.push({ id, src });
    });
    gallery = parsedGallery;
  }

  // Bulk / Box / By-KG items
  const rawBulk = root.bulkItems ?? root.bulkMenu;
  let bulkItems: BulkCatalogItem[] = base.bulkItems ?? [];
  if (Array.isArray(rawBulk)) {
    const parsedBulk: BulkCatalogItem[] = [];
    const seenBulkIds = new Set<string>();
    rawBulk.slice(0, 120).forEach((entry, idx) => {
      const obj = asRecord(entry);
      if (!obj) return;
      const name = asString(obj.name, '').slice(0, 80);
      if (!name) return;
      const baseId =
        asString(obj.id) || `bulk-${idx + 1}-${slugifyBrandName(name).slice(0, 20)}`;
      let id = baseId;
      let suffix = 2;
      while (seenBulkIds.has(id)) {
        id = `${baseId}-${suffix}`;
        suffix += 1;
      }
      seenBulkIds.add(id);
      const diet = normalizeDiet(obj.diet);
      const servesHint = asString(obj.servesHint, '').slice(0, 60);
      const note = asString(obj.note ?? obj.description, '').slice(0, 120);
      parsedBulk.push({
        id,
        category: asString(obj.category, 'Specials').slice(0, 48),
        name,
        diet,
        jainAvailable:
          typeof obj.jainAvailable === 'boolean' ? obj.jainAvailable : diet === 'veg',
        unitLabel: asString(obj.unitLabel ?? obj.unit, 'kg').slice(0, 24),
        rate: Math.max(0, Math.round(asNumber(obj.rate ?? obj.price, 0))),
        minQty: Math.max(0.25, asNumber(obj.minQty, 1)),
        step: Math.max(0.25, asNumber(obj.step, 1)),
        ...(servesHint ? { servesHint } : {}),
        ...(note ? { note } : {}),
      });
    });
    bulkItems = parsedBulk;
  }

  const rawCatalogType = asString(root.catalogType).toLowerCase();
  const catalogType: CatalogType =
    rawCatalogType === 'bulk' || rawCatalogType === 'hybrid'
      ? rawCatalogType
      : rawCatalogType === 'packages'
        ? 'packages'
        : base.catalogType ?? 'packages';

  const rawLang = asString(root.slipLanguage).toLowerCase();
  const slipLanguage: SlipLanguage =
    rawLang === 'hi' || rawLang === 'hinglish'
      ? rawLang
      : rawLang === 'en'
        ? 'en'
        : base.slipLanguage ?? 'en';

  const business: CatererBusiness = {
    ...base,
    slug: candidateSlug,
    brandName,
    city,
    serviceWindowNote: asString(
      root.serviceWindowNote,
      base.serviceWindowNote || `Serving 25 to 250 guests across ${city}`
    ).slice(0, 160),
    displayPhone: safeDisplayPhone,
    whatsappNumber: safeWa,
    operatingMode,
    rangeVariance: Math.min(
      0.25,
      Math.max(0.01, asNumber(root.rangeVariance, base.rangeVariance))
    ),
    taxInclusive:
      typeof root.taxInclusive === 'boolean'
        ? root.taxInclusive
        : base.taxInclusive,
    taxRate: Math.min(0.3, Math.max(0, asNumber(root.taxRate, base.taxRate))),
    dishBoundaryMode,
    disclaimer: asString(root.disclaimer, base.disclaimer).slice(0, 300),
    themePreset,
    customAccent,
    catalogType,
    allowSplitDietGuests:
      typeof root.allowSplitDietGuests === 'boolean'
        ? root.allowSplitDietGuests
        : Boolean(base.allowSplitDietGuests),
    allowMultiSession:
      typeof root.allowMultiSession === 'boolean'
        ? root.allowMultiSession
        : Boolean(base.allowMultiSession),
    slipLanguage,
    bulkItems,
    isPublished:
      typeof root.isPublished === 'boolean' ? root.isPublished : true,
    packages,
    dishes,
    addOns,
    gallery,
  };

  const warnings: string[] = [];
  const validSlotCategoryIds = new Set<string>();
  for (const pkg of packages) {
    for (const slot of pkg.slots) {
      validSlotCategoryIds.add(slot.categoryId);
    }
  }
  const orphanedCategoryIds = new Set<string>();
  let orphanedDishCount = 0;
  for (const dish of dishes) {
    if (!validSlotCategoryIds.has(dish.categoryId)) {
      orphanedCategoryIds.add(dish.categoryId);
      orphanedDishCount += 1;
    }
  }
  if (orphanedDishCount > 0) {
    const sampleCats = Array.from(orphanedCategoryIds).slice(0, 4).join(', ');
    warnings.push(
      `${orphanedDishCount} dish${orphanedDishCount === 1 ? '' : 'es'} use categoryId (${sampleCats}) not listed in any package's slots, so they won't appear on the customer slip.`
    );
  }
  if (safeWa.length === 10) {
    warnings.push(
      `WhatsApp number "${safeWa}" has 10 digits without a country code (e.g. prefix 91 for India).`
    );
  }

  return {
    ok: true,
    business,
    matchedExisting: Boolean(existingMatch),
    warnings,
  };
}
