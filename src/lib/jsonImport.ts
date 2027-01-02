import type {
  AddOnItem,
  AddOnType,
  BulkCatalogItem,
  BulkItemVariant,
  CatalogType,
  CatererBusiness,
  DishDiet,
  DishItem,
  GalleryPhoto,
  GuestSlab,
  OperatingMode,
  PackageDefinition,
  SlipLanguage,
  SlipSections,
  SlotRule,
  ThemePresetId,
} from '../types/menuslip';
import {
  createBlankBusinessTemplate,
  isSafeImageSrc,
  MAX_DISHES,
  slugifyBrandName,
} from './catererStore';
import { sanitizeSlipSections } from './slipSections';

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
  catalogType: 'hybrid',
  operatingMode: 'A',
  rangeVariance: 0.05,
  taxInclusive: false,
  taxRate: 0.05,
  dishBoundaryMode: 'paid-upgrade',
  allowSplitDietGuests: true,
  allowMultiSession: false,
  isPureVeg: false,
  dietOptionLabel: '',
  lockMinGuests: false,
  slipLanguage: 'en',
  slipSections: {
    showHeader: true,
    showCityInHeader: true,
    showPhotosButton: true,
    showCallButton: true,
    showWhatsAppButton: true,
    showGuestCount: true,
    showDietFilter: true,
    showOrderModeTabs: true,
    showPackages: true,
    showAddOns: true,
    showSearch: true,
    showCustomDishRequest: true,
    showBottomBar: true,
    showFooter: true,
    menuExpandAll: false,
  },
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
      nonVegRateAddOn: 140,
      slabs: [
        { min: 30, max: 50, rate: 690 },
        { min: 51, max: 100, rate: 620 },
        { min: 101, max: null, rate: 560 },
      ],
      fixedItems: [
        'Boondi Raita & Green Salad',
        'Roasted Papad & Mixed Pickle',
      ],
      slots: [
        {
          categoryId: 'starters',
          label: 'Starters',
          shortLabel: 'Starters',
          helperText: 'Pick 2 starters',
          limit: 2,
          extraDishRate: 85,
          allowNonVeg: true,
        },
        {
          categoryId: 'mains',
          label: 'Main Courses',
          shortLabel: 'Mains',
          helperText: 'Pick 2 main courses',
          limit: 2,
          extraDishRate: 95,
          allowNonVeg: true,
        },
        {
          categoryId: 'dal-rice',
          label: 'Dal & Rice',
          shortLabel: 'Dal & Rice',
          helperText: 'Pick 2 lentil or rice dishes',
          limit: 2,
          extraDishRate: 70,
          allowNonVeg: false,
        },
        {
          categoryId: 'breads',
          label: 'Assorted Breads',
          shortLabel: 'Breads',
          helperText: 'Pick 2 breads',
          limit: 2,
          extraDishRate: 45,
          allowNonVeg: false,
        },
        {
          categoryId: 'desserts',
          label: 'Desserts',
          shortLabel: 'Desserts',
          helperText: 'Pick 1 dessert',
          limit: 1,
          extraDishRate: 75,
          allowNonVeg: false,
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
      nonVegRateAddOn: 180,
      slabs: [
        { min: 50, max: 80, rate: 950 },
        { min: 81, max: 150, rate: 870 },
        { min: 151, max: null, rate: 790 },
      ],
      fixedItems: [
        'Welcome Drink (Mint Lime Cooler)',
        'Green Salad, Raita, Papad & Pickle',
      ],
      slots: [
        {
          categoryId: 'starters',
          label: 'Starters',
          shortLabel: 'Starters',
          helperText: 'Pick 3 starters',
          limit: 3,
          extraDishRate: 90,
          allowNonVeg: true,
        },
        {
          categoryId: 'mains',
          label: 'Main Courses',
          shortLabel: 'Mains',
          helperText: 'Pick 3 main courses',
          limit: 3,
          extraDishRate: 105,
          allowNonVeg: true,
        },
        {
          categoryId: 'dal-rice',
          label: 'Dal & Rice',
          shortLabel: 'Dal & Rice',
          helperText: 'Pick 2 lentil or rice dishes',
          limit: 2,
          extraDishRate: 75,
          allowNonVeg: false,
        },
        {
          categoryId: 'breads',
          label: 'Assorted Breads',
          shortLabel: 'Breads',
          helperText: 'Pick 2 breads',
          limit: 2,
          extraDishRate: 50,
          allowNonVeg: false,
        },
        {
          categoryId: 'desserts',
          label: 'Desserts',
          shortLabel: 'Desserts',
          helperText: 'Pick 2 desserts',
          limit: 2,
          extraDishRate: 80,
          allowNonVeg: false,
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
  bulkItems: [
    {
      id: 'bulk-veg-dum-biryani',
      category: 'Biryani & Pulao',
      name: 'Awadhi Veg Dum Biryani',
      diet: 'veg',
      jainAvailable: false,
      unitLabel: 'kg',
      rate: 950,
      minQty: 2,
      step: 0.5,
      servesHint: 'Serves 6-7 per kg',
      note: 'Includes raita & salan',
    },
    {
      id: 'bulk-chicken-dum-biryani',
      category: 'Biryani & Pulao',
      name: 'Hyderabadi Chicken Dum Biryani',
      diet: 'non-veg',
      jainAvailable: false,
      unitLabel: 'kg',
      rate: 1250,
      minQty: 2,
      step: 0.5,
      servesHint: 'Serves 6-7 per kg',
    },
    {
      id: 'bulk-exec-veg-box',
      category: 'Meal Boxes',
      name: 'Executive Veg Meal Box',
      diet: 'veg',
      jainAvailable: true,
      unitLabel: 'box',
      rate: 260,
      minQty: 15,
      step: 5,
      note: 'Paneer main, dal, jeera rice, 2 rotis & sweet',
    },
    {
      id: 'bulk-butter-chicken',
      category: 'Main Course',
      name: 'Butter Chicken',
      diet: 'non-veg',
      jainAvailable: false,
      unitLabel: 'plate',
      rate: 0,
      minQty: 1,
      step: 1,
      variants: [
        { id: 'half', label: 'Half', rate: 130 },
        { id: 'full', label: 'Full', rate: 250 },
      ],
    },
    {
      id: 'bulk-water-bottle',
      category: 'Drinks',
      name: 'Water Bottle',
      diet: 'veg',
      jainAvailable: true,
      unitLabel: 'bottle',
      rate: 0,
      priceLabel: 'MRP',
      minQty: 1,
      step: 1,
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
  gallery: [],
};

export function buildMenuslipAiPrompt(): string {
  const sampleJson = JSON.stringify(SAMPLE_BUSINESS_JSON, null, 2);

  return `You are a strict data-extraction assistant for Menuslip (a catering menu & estimate slip platform).
Your ONLY job is to read the business data I attach or paste below (PDF, menu card image, brochure, price list, WhatsApp messages, or raw notes) and convert it into ONE valid Menuslip JSON object.

=====================================================================
CRITICAL RULES — ZERO ASSUMPTIONS, ZERO HALLUCINATION
=====================================================================
1. EXTRACT ONLY WHAT IS EXPLICITLY PRESENT in the source data.
2. NEVER invent, guess, estimate, or fill in missing details — not even a sample city, phone number, dish, price, GST rate, inclusion, exclusion, Jain flag, or photo URL.
3. IF SOMETHING IS MISSING OR UNCLEAR, LEAVE IT BLANK:
   - Missing text field -> "" (empty string)
   - Missing list/array -> [] (empty array)
   - Missing numeric price/rate -> 0 (never make up a price)
   - Missing optional per-item field (note, servesHint, premiumUpgradePerGuest) -> omit it
4. DO NOT copy any sample values from the example JSON below into the output. The sample is ONLY to show exact key names and structure.
5. OUTPUT FORMAT:
   - Return ONLY one valid JSON object inside a \`\`\`json code block.
   - No explanations, no comments inside JSON, no trailing commas.

=====================================================================
EXACT FIELD SPECIFICATION & ALLOWED VALUES
=====================================================================

TOP-LEVEL BUSINESS FIELDS:
- "brandName": string (max 80 chars). Exact catering business name, or "".
- "slug": string (lowercase a-z, 0-9, hyphens only, e.g. "sharma-caterers"). Derive ONLY from brandName, or "".
- "city": string (max 80 chars). Exact city from source, or "".
- "serviceWindowNote": string (max 160 chars). Coverage / guest range note ONLY if written in source, else "".
- "displayPhone": string (max 24 chars). Phone number formatted as shown in source, or "".
- "whatsappNumber": string (digits only WITH country code, max 20 chars). For a 10-digit Indian mobile number, prefix "91" (e.g. "919845012345"). If no phone/WhatsApp in source, use "".
- "disclaimer": string (max 300 chars). Terms/conditions/notes from source, or "".
- "slipLanguage": "en" | "hi" | "hinglish".
  * PREFER PURE "en" (English) OR PURE "hi" (हिन्दी).
  * If the source menu is written in Hindi/Devanagari script, set "slipLanguage": "hi" and keep ALL menu names, categories, and variant labels in exact Hindi Devanagari script (do NOT transliterate to Hinglish/English).
  * If the source menu is written in English, set "slipLanguage": "en" and keep all names in English.
  * Use "hinglish" ONLY if I explicitly ask for Hinglish.
- "themePreset": one of "forest" | "apple" | "doodle" | "noir" | "royal" | "zen" | "receipt" | "pastel" | "brutal" | "olive" | "terracotta" | "slate" | "saffron" | "obsidian". Default "forest" unless requested.
- "customAccent": "" (or "#RRGGBB" hex ONLY if an exact brand color is specified).
- "isPublished": boolean. Set false if phone, city, or menu prices are missing; set true only if ready to publish.

SECTION CUSTOMIZER ("slipSections" — all boolean flags, omit or set true by default):
Use these toggles to match what the customer actually needs:
- "showHeader": boolean (brand name & city top bar; set false if user wants header removed / ultra-clean menu-only view)
- "showCityInHeader": boolean (show or hide the city line under the business name in the header)
- "showPhotosButton": boolean (Photos button inside header)
- "showCallButton": boolean (Call button inside header)
- "showWhatsAppButton": boolean (direct WhatsApp chat button beside Call in header; wired to whatsappNumber)
- "showGuestCount": boolean (guest count stepper card; set false for direct per-item/restaurant/rate-card menus)
- "showDietFilter": boolean (diet preference switcher; auto-hides Non-Veg on Pure Veg menus)
- "showOrderModeTabs": boolean (Per-Plate vs Menu switcher tabs — only relevant for "hybrid")
- "showPackages": boolean (package cards section; set false for no-package direct menu views)
- "showAddOns": boolean (add-ons accordion; set false if no add-ons)
- "showSearch": boolean (search bar toggle above menu items)
- "showCustomDishRequest": boolean (optional "Other / Custom dish request" input above Send on WhatsApp in the slip review drawer)
- "showBottomBar": boolean (sticky Review & Send WhatsApp bar; set false for pure read-only digital rate cards)
- "showFooter": boolean (Reset / Menuslip credit footer; set false for ultra-clean menu-only view)
- "menuExpandAll": boolean (true = show all categories expanded like a printed rate card; recommend true for Mode B quote-only menus so clients immediately see every category)

BUSINESS MODEL & PRICING RULES:
- "catalogType":
  * "packages" -> Caterer sells per-plate / per-guest tiered menus (e.g. Silver/Gold, Buffet, Thali, Sadhya).
  * "bulk" -> Direct per-product menu OR bulk/by-kg/tray/box/rate card with NO packages (e.g. restaurants, biryani by kg, half/full rate cards, sweet shops, halwai, meal boxes).
  * "hybrid" -> Caterer offers BOTH per-plate packages AND direct per-product / bulk items.
- "operatingMode":
  * "A" -> Exact prices are given in the source.
  * "B" -> NO prices are given in the source ("quote on request / call for price").
  * "C" -> Source says "approx / starting from / range".
- "rangeVariance": number between 0.01 and 0.25 (default 0.05).
- "taxInclusive": boolean. true ONLY if source explicitly says "inclusive of GST / all-inclusive"; otherwise false.
- "taxRate": number between 0 and 0.30 (e.g. 0.05 for 5% GST, 0.18 for 18% GST). Use 0 if GST/tax is NOT mentioned in source.
- "dishBoundaryMode": "paid-upgrade" (if extra dishes beyond slot limit have an extra charge) OR "strict" (fixed slot limit, no extra dish pricing mentioned).
- "allowSplitDietGuests": boolean. true ONLY if source mentions separate Veg and Non-Veg plate counts/pricing in the same event; else false.
- "allowMultiSession": boolean. true ONLY if source explicitly covers multi-function events (e.g. Mehendi, Sangeet, Wedding, Reception); else false.
- "isPureVeg": boolean. true ONLY if the caterer/menu is strictly pure veg (hides All / Non-Veg toggle permanently); else false.
- "dietOptionLabel": string (max 32 chars, OPTIONAL). Custom label replacing "Jain" on the 3rd diet toggle when source uses a specific preference (e.g. "Marwadi", "No Onion-Garlic", "Sattvik"). Leave "" for default "Jain" / "जैन".
- "lockMinGuests": boolean. true ONLY if customer must NOT be allowed to pick fewer guests than the active package's minGuests; else false.

OPTIONAL CUSTOMIZATIONS & CONVERSION FEATURES (Include ONLY if explicitly requested in the business details I provide; otherwise omit or set false):
- "slipLanguage": "en" | "hi" | "hinglish" (set "hi" or "hinglish" if business prefers Hindi/regional language)
- "enableHindiPdf": boolean (true if dishes/notes use Hindi, Gujarati, Marathi, Tamil, Telugu, Bengali, Punjabi, etc.)
- "enablePdfSlip": boolean (true if client wants Branded PDF download + short Menu Code WhatsApp flow)
- "enableDishImages": boolean (true ONLY if client explicitly wants Swiggy-style dish/section photos)
- "enableMultiFunctionMenus": boolean (true if client wants separate menu tabs per wedding function/day/meal like Haldi, Sangeet, Day 1 Lunch, Dinner)
- "presetFunctionLabels": string[] (optional, e.g. ["Breakfast", "Lunch", "Hi-Tea", "Dinner", "Haldi", "Mehndi", "Ladies Sangeet"] if client wants these tabs pre-opened on load)
- "allowMultiPackageSelect": boolean (true if client wants customers to combine 2+ packages together inside the same event, e.g. Breakfast + Lunch + High-Tea)
- "showPackageInclusionsInline": boolean (true if inclusions/exclusions should show directly on package cards)
- "enablePackageCompare": boolean (true if client wants a side-by-side Compare Packages modal)
- "enableTrustProof": boolean (true if googleMapsUrl, videoReelUrl, trustStats, or clientReviews are provided)
- "googleMapsUrl": string, "videoReelUrl": string, "videoReelLabel": string
- "trustStats": [{ "value": "18+ Years", "label": "Experience" }]
- "clientReviews": [{ "id": "rev-1", "author": "Name", "eventTag": "Wedding", "rating": 5, "quote": "..." }]
- "showBookingTerms": boolean, "bookingTerms": { "included": "...", "excluded": "..." }
- "enableBookingConfirmation": boolean, "confirmationNote": "...", "responseSlaLabel": "..."
- "enableAdvanceUpi": boolean, "upiId": "...", "upiPayeeName": "...", "upiTokenLabel": "..."
- "customerFormConfig": { "defaultExpanded": boolean, "sectionTitle": "...", "fields": [{ "id": "cf-name", "kind": "custom", "label": "Name", "type": "text" | "textarea" | "tel" | "number" | "date" | "select" | "radio" | "checkbox", "options": ["..."], "enabled": true, "required": true }] } (plus builtin ids: "date", "location", "mealSlot", "occasion", "notes")

PACKAGES ("packages", max 8 items — set [] if catalogType is "bulk" or no packages exist):
Each package object:
- "id": unique lowercase slug (e.g. "silver", "royal-veg-thali")
- "name": string (max 40 chars)
- "tagline": string (max 120 chars, or "" if none)
- "minGuests": integer >= 1 (exact minimum guests from source; use 1 if not stated)
- "serviceDuration": string (max 40 chars, e.g. "3 hrs", or "" if not stated)
- "nonVegRateAddOn": number >= 0 (extra Rs/plate for Non-Veg guests above base Veg plate rate when allowSplitDietGuests is true; else 0)
- "slabs": array of { "min": integer, "max": integer | null, "rate": number }.
  * Highest slab MUST have "max": null.
  * If only one flat per-plate rate is given, output one slab: [{ "min": <minGuests>, "max": null, "rate": <rate> }].
  * If no price is listed for the package, set "rate": 0.
- "fixedItems": array of strings for items ALWAYS INCLUDED automatically without customer selection (e.g. Sadhya banana leaf staples, Salad, Raita, Papad, Pickle, Water). Use [] if none.
- "slots": array of selectable courses where the customer chooses dishes.
  * MASTER MENU RULE: Keep sub-categories as SEPARATE slots instead of merging them (e.g. use separate "mocktails" (limit 4), "soups" (limit 1), and "cafe-hut" (limit 1) slots instead of one merged "beverages" (limit 6) slot).
  Each slot:
  {
    "categoryId": "lowercase-slug" (MUST EXACTLY MATCH dishes[].categoryId),
    "label": "Course Heading (e.g. Veg Starters)",
    "shortLabel": "Short Heading (e.g. Starters)",
    "helperText": "e.g. Choose any 4 starters",
    "limit": integer >= 1 OR null (use null or 0 for UNLIMITED / free-pick slots with no item cap),
    "extraDishRate": number (Rs/guest per extra dish if mentioned, else 0),
    "allowNonVeg": boolean (true if non-veg/egg dishes are allowed in this slot, else false)
  }
- "inclusions": array of strings explicitly listed as included, or [].
- "exclusions": array of strings explicitly listed as excluded, or [].

DISHES ("dishes", max 5000 items — for 250+ dish menus, leave "dishes": [] here or output the first batch, then import the rest in batches using the separate Dish Importer to avoid AI truncation/hallucination):
Each dish object:
- "id": unique lowercase slug (e.g. "st-paneer-tikka")
- "categoryId": string — MUST EXACTLY MATCH a "categoryId" inside packages[].slots[]. Never leave orphan categoryIds.
- "name": string (max 80 chars)
- "diet": "veg" | "non-veg" | "egg"
- "jainAvailable": boolean — set true ONLY if source explicitly states the Jain / custom dietOptionLabel option is available; otherwise false.
- "packageIds": string[] (OPTIONAL — omit or [] when dish is available in ALL packages; list specific package IDs like ["gold", "premium"] when a dish is restricted/locked to certain tiers or event menus).
- "premiumUpgradePerGuest": number (OPTIONAL — include ONLY if dish has an explicit extra Rs/guest surcharge).
- "note": string (max 120 chars, OPTIONAL — include ONLY if description exists in source).

DIRECT PER-PRODUCT / BULK / RATE-CARD ITEMS ("bulkItems", max 120 items — set [] if catalogType is "packages"):
Each item object:
- "id": unique lowercase slug (e.g. "bulk-butter-chicken")
- "category": string (max 48 chars, preserve exact language/script from source, e.g. "Main Course" or "चिकन मेन कोर्स")
- "name": string (max 80 chars, preserve exact language/script from source)
- "diet": "veg" | "non-veg" | "egg"
- "jainAvailable": boolean (true ONLY if explicitly Jain; else false)
- "unitLabel": string (max 24 chars, e.g. "plate", "kg", "tray", "box", "handi", "litre", "piece", "bottle")
- "rate": number >= 0 (price per unit; use 0 if using "variants" or "priceLabel": "MRP" or price is not listed)
- "priceLabel": string (max 24 chars, OPTIONAL — e.g. "MRP" or "Market Rate" when item has no fixed numeric price)
- "variants": array (max 6, OPTIONAL — use for Half/Full, piece counts, or weight options like 250g / 500g / 1kg):
  [{ "id": "half", "label": "Half" (or "हाफ"), "rate": 130 }, { "id": "full", "label": "Full" (or "फुल"), "rate": 250 }]
  Each variant may also include optional "priceLabel": "MRP" with "rate": 0.
- "minQty": number >= 0.25 (minimum order qty from source, default 1)
- "step": number >= 0.25 (increment step, default 1; use 0.5 for half-kg steps)
- "servesHint": string (max 60 chars, OPTIONAL — e.g. "Serves 6-8", ONLY if stated in source)
- "note": string (max 120 chars, OPTIONAL — ONLY if stated in source)

ADD-ONS ("addOns", max 30 items — optional paid extras, live counters, staff, crockery; set [] if none):
Each add-on object:
- "id": unique lowercase slug (e.g. "ao-live-chaat")
- "type": "flat" (fixed total Rs) | "per-guest" (Rs per guest) | "unit" (Rs per unit with quantity picker) | "quote" (price on call)
- "name": string (max 80 chars)
- "detail": string (max 160 chars, or "" if none)
- "rate": number >= 0 (OMIT for type "quote"; use 0 if price not listed)
- "unitLabel": string (max 24 chars — ONLY for type "unit", e.g. "steward", "counter")
- "maxQuantity": integer >= 1 (ONLY for type "unit", default 15)

GALLERY ("gallery", max 12 items):
- Photo-only array: [{ "id": "gal-1", "src": "https://..." }].
- NO captions, NO tags, NO labels.
- Always output [] unless direct public https:// image URLs are explicitly provided in the source data.

=====================================================================
REFERENCE SAMPLE JSON (STRUCTURE ONLY — DO NOT COPY ITS DATA)
=====================================================================
\`\`\`json
${sampleJson}
\`\`\`

=====================================================================
NOW EXTRACT THE BUSINESS DATA I PROVIDE BELOW INTO VALID JSON ONLY:
=====================================================================
`;
}

export function downloadMenuslipAiPrompt(): void {
  const promptText = buildMenuslipAiPrompt();
  const blob = new Blob([promptText], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'menuslip-ai-prompt.txt';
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
  if (val === null || val === undefined || val === '') return fallback;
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

function normalizeSlabs(raw: unknown, fallbackMinGuests: number): GuestSlab[] {
  if (!Array.isArray(raw) || raw.length === 0) {
    return [{ min: Math.max(1, fallbackMinGuests), max: null, rate: 0 }];
  }
  const slabs: GuestSlab[] = [];
  for (const entry of raw) {
    const obj = asRecord(entry);
    if (!obj) continue;
    const min = Math.max(1, Math.round(asNumber(obj.min, fallbackMinGuests)));
    const maxRaw = obj.max;
    const max =
      maxRaw === null || maxRaw === undefined || maxRaw === ''
        ? null
        : Math.max(min, Math.round(asNumber(maxRaw, min + 25)));
    const rate = Math.max(0, Math.round(asNumber(obj.rate, 0)));
    slabs.push({ min, max, rate });
  }
  return slabs.length > 0
    ? slabs
    : [{ min: Math.max(1, fallbackMinGuests), max: null, rate: 0 }];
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
    const rawLimit = obj.limit;
    const isUnlimited =
      rawLimit === null ||
      (typeof rawLimit === 'string' &&
        (rawLimit.trim() === '' || rawLimit.trim().toLowerCase() === 'unlimited')) ||
      (typeof rawLimit === 'number' && Number.isFinite(rawLimit) && rawLimit <= 0) ||
      (typeof rawLimit === 'string' &&
        rawLimit.trim() !== '' &&
        Number.isFinite(Number(rawLimit)) &&
        Number(rawLimit) <= 0);
    const limit: number | null = isUnlimited
      ? null
      : Math.min(200, Math.max(1, Math.round(asNumber(rawLimit, 1))));
    const extraDishRate = Math.max(0, Math.round(asNumber(obj.extraDishRate, 0)));
    const helperText = asString(
      obj.helperText,
      limit === null
        ? 'Select as many as you like'
        : `Pick ${limit} ${shortLabel.toLowerCase()}`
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

  const warnings: string[] = [];

  const rawBrandName = asString(
    root.brandName ?? root.name ?? root.businessName,
    ''
  ).slice(0, 80);
  const missingBrandName = !rawBrandName;
  const brandName = rawBrandName || 'Untitled Caterer';

  const rawCity = asString(root.city, '').slice(0, 80);
  const missingCity = !rawCity;

  const rawPhone = asString(root.displayPhone ?? root.phone, '');
  const rawWa = asString(root.whatsappNumber ?? root.whatsapp, '');
  const phoneDigits = (rawWa || rawPhone).replace(/[^\d]/g, '').slice(0, 20);
  const missingPhone = phoneDigits.length < 6;

  const requestedSlugRaw = asString(root.slug, '');
  const candidateSlug = slugifyBrandName(requestedSlugRaw || brandName);
  const existingMatch = existingBusinesses.find((b) => b.slug === candidateSlug);

  const city = rawCity || (existingMatch?.city ?? '-');
  const safeWa = !missingPhone
    ? phoneDigits
    : existingMatch?.whatsappNumber ?? '0000000000';
  const safeDisplayPhone =
    rawPhone.length >= 6
      ? rawPhone.slice(0, 24)
      : !missingPhone
        ? `+${safeWa}`
        : existingMatch?.displayPhone ?? 'Not set';

  // Start from existing business if matching slug, or fresh template (only for shape; we never inject fake items)
  const base = existingMatch
    ? { ...existingMatch }
    : createBlankBusinessTemplate(brandName, city, safeDisplayPhone, candidateSlug);

  const rawCatalogType = asString(root.catalogType).toLowerCase();
  const catalogType: CatalogType =
    rawCatalogType === 'bulk' || rawCatalogType === 'hybrid'
      ? rawCatalogType
      : rawCatalogType === 'packages'
        ? 'packages'
        : existingMatch
          ? base.catalogType ?? 'packages'
          : 'packages';

  const rawOpMode = asString(root.operatingMode ?? root.mode).toUpperCase();
  const operatingMode: OperatingMode =
    rawOpMode === 'B' || rawOpMode === 'C'
      ? rawOpMode
      : rawOpMode === 'A'
        ? 'A'
        : existingMatch
          ? base.operatingMode
          : 'A';

  const rawBoundary = asString(root.dishBoundaryMode).toLowerCase();
  const dishBoundaryMode =
    rawBoundary === 'strict'
      ? 'strict'
      : rawBoundary === 'paid-upgrade'
        ? 'paid-upgrade'
        : existingMatch
          ? base.dishBoundaryMode
          : 'paid-upgrade';

  const rawTheme = asString(root.themePreset ?? root.theme).toLowerCase() as ThemePresetId;
  const themePreset: ThemePresetId = VALID_THEMES.has(rawTheme)
    ? rawTheme
    : existingMatch
      ? base.themePreset ?? 'forest'
      : 'forest';

  const rawAccent = asString(
    root.customAccent,
    existingMatch ? base.customAccent ?? '' : ''
  );
  const customAccent = /^#[0-9A-Fa-f]{6}$/.test(rawAccent) ? rawAccent : '';

  // Packages (for new imports, never inject fake template packages when JSON has [] or omits packages)
  const rawPackages = root.packages ?? root.tiers;
  let packages: PackageDefinition[] = existingMatch ? base.packages : [];
  if (Array.isArray(rawPackages)) {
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
      const minGuests = Math.max(1, Math.round(asNumber(obj.minGuests, 1)));
      const slots = normalizeSlots(obj.slots);
      const fixedItems = normalizeStringList(obj.fixedItems);
      const nonVegAddOnNum = Math.max(0, Math.round(asNumber(obj.nonVegRateAddOn, 0)));
      parsedPackages.push({
        id,
        name,
        tagline: asString(obj.tagline, '').slice(0, 120),
        minGuests,
        serviceDuration: asString(obj.serviceDuration, '').slice(0, 40),
        slabs: normalizeSlabs(obj.slabs, minGuests),
        slots,
        inclusions: normalizeStringList(obj.inclusions),
        exclusions: normalizeStringList(obj.exclusions),
        ...(fixedItems.length > 0 ? { fixedItems } : {}),
        ...(nonVegAddOnNum > 0 ? { nonVegRateAddOn: nonVegAddOnNum } : {}),
      });
    });
    packages = parsedPackages;
  }

  const defaultCategoryId = packages[0]?.slots[0]?.categoryId ?? 'starters';

  // Dishes (for new imports, never inject fake template dishes when JSON has [] or omits dishes)
  const rawDishes = root.dishes ?? root.menu;
  const validPackageIdSet = new Set(packages.map((p) => p.id));
  const unknownDishPackageIds = new Set<string>();
  let dishes: DishItem[] = existingMatch ? base.dishes : [];
  if (Array.isArray(rawDishes)) {
    const parsedDishes: DishItem[] = [];
    const seenDishIds = new Set<string>();
    rawDishes.slice(0, MAX_DISHES).forEach((entry, idx) => {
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
      const diet = normalizeDiet(obj.diet);
      const rawPkgIds = Array.isArray(obj.packageIds)
        ? obj.packageIds.map((p) => slugifyBrandName(asString(p, ''))).filter(Boolean)
        : [];
      const cleanPkgIds: string[] = [];
      for (const pid of rawPkgIds) {
        if (validPackageIdSet.has(pid)) {
          if (!cleanPkgIds.includes(pid)) cleanPkgIds.push(pid);
        } else {
          unknownDishPackageIds.add(pid);
        }
      }
      parsedDishes.push({
        id,
        categoryId,
        name,
        diet,
        jainAvailable:
          typeof obj.jainAvailable === 'boolean' && diet === 'veg'
            ? obj.jainAvailable
            : false,
        ...(cleanPkgIds.length > 0 ? { packageIds: cleanPkgIds } : {}),
        ...(premiumNum > 0 ? { premiumUpgradePerGuest: premiumNum } : {}),
        ...(note ? { note } : {}),
      });
    });
    dishes = parsedDishes;
  }

  // Add-Ons (for new imports, never inject fake template add-ons)
  const rawAddOns = root.addOns ?? root.addons;
  let addOns: AddOnItem[] = existingMatch ? base.addOns : [];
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

  // Gallery (photo-only; for new imports, never inject sample photos when omitted)
  const rawGallery = root.gallery;
  let gallery: GalleryPhoto[] = existingMatch ? base.gallery : [];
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
  let bulkItems: BulkCatalogItem[] = existingMatch ? base.bulkItems ?? [] : [];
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
      const priceLabel = asString(obj.priceLabel, '').slice(0, 24);
      const variants: BulkItemVariant[] = Array.isArray(obj.variants)
        ? obj.variants
            .slice(0, 6)
            .map((vRaw, vIdx) => {
              const vObj = asRecord(vRaw);
              if (!vObj) return null;
              const label = asString(vObj.label ?? vObj.name ?? vObj.size, '').slice(0, 32);
              if (!label) return null;
              const vPriceLabel = asString(vObj.priceLabel, '').slice(0, 24);
              const rawId = asString(vObj.id, '')
                .replace(/::/g, '-')
                .slice(0, 32);
              const autoId =
                label
                  .toLowerCase()
                  .replace(/[^a-z0-9\u0900-\u097f]+/g, '-')
                  .replace(/^-+|-+$/g, '')
                  .slice(0, 20) || `v-${vIdx + 1}`;
              return {
                id: rawId || `${autoId}-${vIdx + 1}`,
                label,
                rate: Math.max(0, Math.round(asNumber(vObj.rate ?? vObj.price, 0))),
                ...(vPriceLabel ? { priceLabel: vPriceLabel } : {}),
              };
            })
            .filter((v): v is BulkItemVariant => v !== null)
        : [];
      parsedBulk.push({
        id: id.replace(/::/g, '-'),
        category: asString(obj.category, 'Specials').slice(0, 48),
        name,
        diet,
        jainAvailable:
          typeof obj.jainAvailable === 'boolean' && diet === 'veg'
            ? obj.jainAvailable
            : false,
        unitLabel: asString(obj.unitLabel ?? obj.unit, 'plate').slice(0, 24),
        rate: Math.max(0, Math.round(asNumber(obj.rate ?? obj.price, 0))),
        ...(priceLabel ? { priceLabel } : {}),
        ...(variants.length > 0 ? { variants } : {}),
        minQty: Math.max(0.25, asNumber(obj.minQty, 1)),
        step: Math.max(0.25, asNumber(obj.step, 1)),
        ...(servesHint ? { servesHint } : {}),
        ...(note ? { note } : {}),
      });
    });
    bulkItems = parsedBulk;
  }

  const rawLang = asString(root.slipLanguage).toLowerCase();
  const slipLanguage: SlipLanguage =
    rawLang === 'hi' || rawLang === 'hinglish'
      ? rawLang
      : rawLang === 'en'
        ? 'en'
        : existingMatch
          ? base.slipLanguage ?? 'en'
          : 'en';

  const slipSections: SlipSections =
    root.slipSections !== undefined
      ? {
          ...(existingMatch?.slipSections ?? {}),
          ...sanitizeSlipSections(root.slipSections),
        }
      : existingMatch?.slipSections ?? {};

  const serviceWindowNote =
    root.serviceWindowNote !== undefined
      ? asString(root.serviceWindowNote, '').slice(0, 160)
      : existingMatch
        ? base.serviceWindowNote
        : '';

  const disclaimer =
    root.disclaimer !== undefined
      ? asString(root.disclaimer, '').slice(0, 300)
      : existingMatch
        ? base.disclaimer
        : '';

  const hasCriticalBlanks =
    (!existingMatch && (missingBrandName || missingPhone || missingCity));

  const isPublished = hasCriticalBlanks
    ? false
    : typeof root.isPublished === 'boolean'
      ? root.isPublished
      : existingMatch
        ? base.isPublished
        : true;

  const business: CatererBusiness = {
    ...base,
    slug: candidateSlug,
    brandName,
    city,
    serviceWindowNote,
    displayPhone: safeDisplayPhone,
    whatsappNumber: safeWa,
    operatingMode,
    rangeVariance: Math.min(
      0.25,
      Math.max(
        0.01,
        asNumber(root.rangeVariance, existingMatch ? base.rangeVariance : 0.05)
      )
    ),
    taxInclusive:
      typeof root.taxInclusive === 'boolean'
        ? root.taxInclusive
        : existingMatch
          ? base.taxInclusive
          : false,
    taxRate: Math.min(
      0.3,
      Math.max(0, asNumber(root.taxRate, existingMatch ? base.taxRate : 0))
    ),
    dishBoundaryMode,
    disclaimer,
    themePreset,
    customAccent,
    catalogType,
    allowSplitDietGuests:
      typeof root.allowSplitDietGuests === 'boolean'
        ? root.allowSplitDietGuests
        : existingMatch
          ? Boolean(base.allowSplitDietGuests)
          : false,
    allowMultiSession:
      typeof root.allowMultiSession === 'boolean'
        ? root.allowMultiSession
        : existingMatch
          ? Boolean(base.allowMultiSession)
          : false,
    ...(typeof root.enableMultiFunctionMenus === 'boolean'
      ? { enableMultiFunctionMenus: root.enableMultiFunctionMenus }
      : {}),
    ...(typeof root.enableLinearWeddingFlow === 'boolean'
      ? { enableLinearWeddingFlow: root.enableLinearWeddingFlow }
      : {}),
    ...(Array.isArray(root.presetFunctionLabels)
      ? {
          presetFunctionLabels: root.presetFunctionLabels
            .filter((s): s is string => typeof s === 'string')
            .map((s) => s.trim().slice(0, 32))
            .filter(Boolean)
            .slice(0, 20),
        }
      : {}),
    ...(typeof root.allowMultiPackageSelect === 'boolean'
      ? { allowMultiPackageSelect: root.allowMultiPackageSelect }
      : {}),
    ...(typeof root.enableTrustProof === 'boolean'
      ? { enableTrustProof: root.enableTrustProof }
      : {}),
    ...(typeof root.googleMapsUrl === 'string' ? { googleMapsUrl: root.googleMapsUrl } : {}),
    ...(typeof root.videoReelUrl === 'string' ? { videoReelUrl: root.videoReelUrl } : {}),
    ...(typeof root.videoReelLabel === 'string' ? { videoReelLabel: root.videoReelLabel } : {}),
    ...(Array.isArray(root.trustStats)
      ? { trustStats: root.trustStats as CatererBusiness['trustStats'] }
      : {}),
    ...(Array.isArray(root.clientReviews)
      ? { clientReviews: root.clientReviews as CatererBusiness['clientReviews'] }
      : {}),
    ...(typeof root.showPackageInclusionsInline === 'boolean'
      ? { showPackageInclusionsInline: root.showPackageInclusionsInline }
      : {}),
    ...(typeof root.enablePackageCompare === 'boolean'
      ? { enablePackageCompare: root.enablePackageCompare }
      : {}),
    ...(typeof root.strictPackageMinGuests === 'boolean'
      ? { strictPackageMinGuests: root.strictPackageMinGuests }
      : {}),
    ...(typeof root.packageGuestLockNote === 'string'
      ? { packageGuestLockNote: root.packageGuestLockNote.trim().slice(0, 180) }
      : {}),
    ...(typeof root.enableHindiPdf === 'boolean'
      ? { enableHindiPdf: root.enableHindiPdf }
      : {}),
    ...(typeof root.enablePdfSlip === 'boolean'
      ? { enablePdfSlip: root.enablePdfSlip }
      : {}),
    ...(typeof root.enableDishImages === 'boolean'
      ? { enableDishImages: root.enableDishImages }
      : {}),
    ...(typeof root.showBookingTerms === 'boolean'
      ? { showBookingTerms: root.showBookingTerms }
      : {}),
    ...(root.bookingTerms && typeof root.bookingTerms === 'object'
      ? { bookingTerms: root.bookingTerms as CatererBusiness['bookingTerms'] }
      : {}),
    ...(typeof root.enableBookingConfirmation === 'boolean'
      ? { enableBookingConfirmation: root.enableBookingConfirmation }
      : {}),
    ...(typeof root.confirmationNote === 'string'
      ? { confirmationNote: root.confirmationNote }
      : {}),
    ...(typeof root.responseSlaLabel === 'string'
      ? { responseSlaLabel: root.responseSlaLabel }
      : {}),
    ...(typeof root.enableAdvanceUpi === 'boolean'
      ? { enableAdvanceUpi: root.enableAdvanceUpi }
      : {}),
    ...(typeof root.upiId === 'string' ? { upiId: root.upiId } : {}),
    ...(typeof root.upiPayeeName === 'string'
      ? { upiPayeeName: root.upiPayeeName }
      : {}),
    ...(typeof root.upiTokenLabel === 'string'
      ? { upiTokenLabel: root.upiTokenLabel }
      : {}),
    ...(root.customerFormConfig && typeof root.customerFormConfig === 'object'
      ? { customerFormConfig: root.customerFormConfig as CatererBusiness['customerFormConfig'] }
      : {}),
    isPureVeg:
      typeof root.isPureVeg === 'boolean'
        ? root.isPureVeg
        : existingMatch
          ? Boolean(base.isPureVeg)
          : false,
    dietOptionLabel:
      root.dietOptionLabel !== undefined
        ? asString(root.dietOptionLabel, '').slice(0, 32)
        : existingMatch
          ? base.dietOptionLabel ?? ''
          : '',
    lockMinGuests:
      typeof root.lockMinGuests === 'boolean'
        ? root.lockMinGuests
        : existingMatch
          ? Boolean(base.lockMinGuests)
          : false,
    slipLanguage,
    slipSections,
    bulkItems,
    isPublished,
    packages,
    dishes,
    addOns,
    gallery,
    galleryCount: gallery.length,
  };

  if (missingBrandName) {
    warnings.push('Business name was left blank — saved as "Untitled Caterer" in Draft mode.');
  }
  if (missingCity && !existingMatch) {
    warnings.push('City was left blank — update it in Business Info before publishing.');
  }
  if (missingPhone && !existingMatch) {
    warnings.push('Phone / WhatsApp was left blank — saved as Draft until you add the real number.');
  } else if (safeWa.length === 10 && safeWa !== '0000000000') {
    warnings.push(
      `WhatsApp number "${safeWa}" has 10 digits without a country code (e.g. prefix 91 for India).`
    );
  }

  if (catalogType !== 'bulk' && slipSections.showPackages !== false && packages.length === 0) {
    warnings.push('No packages were found in JSON — add packages or switch Catering Model to Direct Menu / Per-Item.');
  }
  if (catalogType === 'bulk' && bulkItems.length === 0) {
    warnings.push('Catalog type is Direct Menu / Per-Item, but bulkItems is empty — add items in Menu & Rates.');
  }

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
  if (unknownDishPackageIds.size > 0) {
    warnings.push(
      `Some dishes referenced unknown packageIds (${Array.from(unknownDishPackageIds).slice(0, 4).join(', ')}); those tags were ignored.`
    );
  }

  if (operatingMode !== 'B') {
    const zeroRatePackages = packages.filter((p) =>
      p.slabs.every((s) => s.rate === 0)
    );
    if (zeroRatePackages.length > 0) {
      warnings.push(
        `${zeroRatePackages.length} package${zeroRatePackages.length === 1 ? '' : 's'} have ₹0 rate — fill in actual prices or switch to Mode B (Hidden / Quote).`
      );
    }
  }

  return {
    ok: true,
    business,
    matchedExisting: Boolean(existingMatch),
    warnings,
  };
}
