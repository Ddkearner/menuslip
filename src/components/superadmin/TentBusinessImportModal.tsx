import { useEffect, useMemo, useState } from 'react';
import { Check, Copy, Loader2, Sparkles, X } from 'lucide-react';
import { DEFAULT_CATERER_CONFIG } from '../../data/catererConfig';
import {
  hydrateBusinessGallery,
  slugifyBrandName,
} from '../../lib/catererStore';
import type {
  BulkCatalogItem,
  CatererBusiness,
  CustomerFormConfig,
  CustomerInfoField,
  GalleryPhoto,
} from '../../types/menuslip';

interface TentBusinessImportModalProps {
  open: boolean;
  existingBusinesses: CatererBusiness[];
  saving: boolean;
  onImport: (business: CatererBusiness) => Promise<void>;
  onClose: () => void;
}

const TENT_BUSINESS_AI_PROMPT = `You are a Tent, Pandal & Event Decoration JSON generator for MenuSlip.
I will send you details of a Tent / Event Decoration business (Challan Book photo, rate card, WhatsApp list, website, or raw notes). Convert ONLY the business details I give you into ONE valid JSON object matching this exact schema.

RULES:
1. Return ONLY valid JSON — no prose, no markdown explanation.
2. Do NOT include image URLs or placeholder images (images are added separately later if needed).
3. Put all items into "items" grouped cleanly by "category" (e.g. Tent & Pandal, German Hanger, Furniture & Seating, Tables & Counters, Lighting & Sound, Gen Set & Power, Cooling, Stage & Backdrop, Mandap & Floral, Entry Gate, etc. — use whatever categories fit the business).
4. If an item has multiple sizes/options (e.g. 40x40, 60x60, 90x90 or 2-Seater / 3-Seater), put them in "variants".
5. If prices are not given, set "rate": 0 and "operatingMode": "C" (or "priceLabel": "On Request"). If prices are given, set "operatingMode": "A".
6. In "customerFormConfig.fields", include ONLY the inquiry fields this business needs from customers (using "builtin" ids: date, location, mealSlot, occasion, notes; and "custom" ids like cf-name, cf-phone, plus any business-specific fields). For each custom field, pick the best "type": "text" (short), "textarea" (long box), "tel" (phone), "number", "date", "select" (dropdown with "options": [...]), "radio" (single-choice pills with "options": [...]), or "checkbox" (multi-choice pills with "options": [...]).
7. OPTIONAL CUSTOM FEATURES (Include ONLY if explicitly requested in the business info I give you; otherwise omit):
   - "slipLanguage": "en" | "hi" | "hinglish", "enableHindiPdf": boolean (for Hindi/Gujarati/Tamil/regional scripts)
   - "enableEventDaysMultiplier": boolean (true if daily rental / multi-day event pricing)
   - "enableThemeSwatches": boolean, "themeSwatches": [{ "id": "sw-1", "label": "Pista & Fawn", "primaryHex": "#93C572", "secondaryHex": "#E5AA70" }]
   - "showBookingTerms": boolean, "bookingTerms": { "included": "...", "excluded": "..." }
   - "enableTrustProof": boolean, "googleMapsUrl": "...", "videoReelUrl": "...", "trustStats": [{ "value": "...", "label": "..." }], "clientReviews": [{ "id": "rev-1", "author": "...", "eventTag": "...", "rating": 5, "quote": "..." }]
   - "enableBookingConfirmation": boolean, "confirmationNote": "...", "responseSlaLabel": "..."
   - "enableAdvanceUpi": boolean, "upiId": "...", "upiPayeeName": "...", "upiTokenLabel": "..."
   - "enableMultiFunctionMenus": boolean, "enablePdfSlip": boolean

EXACT JSON SCHEMA:
{
  "businessType": "tent-decor",
  "brandName": "<Business Name>",
  "city": "<City>",
  "whatsappNumber": "<+91 ...>",
  "displayPhone": "<+91 ...>",
  "headerTagline": "<Short 1-line specialty summary>",
  "operatingMode": "C",
  "themePreset": "royal",
  "customerFormConfig": {
    "defaultExpanded": true,
    "sectionTitle": "Event & Setup Details",
    "fields": [
      { "id": "cf-name", "kind": "custom", "label": "Customer Name", "type": "text", "enabled": true, "required": true },
      { "id": "cf-phone", "kind": "custom", "label": "Mobile Number", "type": "tel", "enabled": true, "required": true },
      { "id": "date", "kind": "builtin", "label": "Event Date", "enabled": true, "required": true },
      { "id": "location", "kind": "builtin", "label": "Event Address / Venue", "enabled": true, "required": true },
      { "id": "notes", "kind": "builtin", "label": "Notes / Requirements", "enabled": true, "required": false }
    ]
  },
  "items": [
    {
      "category": "<Category Name>",
      "name": "<Item or Design Name>",
      "unitLabel": "<setup | piece | day | sq.ft>",
      "rate": 0,
      "priceLabel": "",
      "variants": [
        { "label": "<Size or Option>", "rate": 0, "priceLabel": "" }
      ],
      "customInputLabel": "<Optional: e.g. 'Enter Size (e.g. 90x90)' if customer needs to type custom size/spec>",
      "capacityHint": "<Optional: e.g. 'Fits 250-300 guests'>",
      "note": "<Optional short note>"
    }
  ]
}

Wait for my business details and reply with ONLY the JSON.`;

function extractJsonText(raw: string): string {
  const trimmed = raw.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenced && fenced[1]) return fenced[1].trim();
  return trimmed;
}

function isValidHttpUrl(val: unknown): val is string {
  if (typeof val !== 'string') return false;
  const t = val.trim();
  return /^https?:\/\/.+/i.test(t) && t.length <= 2048;
}

function verifyImageUrlInBrowser(url: string, timeoutMs = 4000): Promise<boolean> {
  return new Promise((resolve) => {
    let settled = false;
    const img = new Image();
    img.referrerPolicy = 'no-referrer';
    const timer = window.setTimeout(() => {
      if (settled) return;
      settled = true;
      resolve(false);
    }, timeoutMs);
    img.onload = () => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      resolve(img.naturalWidth > 0);
    };
    img.onerror = () => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      resolve(false);
    };
    img.src = url;
  });
}

function makeUniqueSlug(baseName: string, existing: CatererBusiness[]): string {
  const base = slugifyBrandName(baseName) || 'tent-decor';
  const taken = new Set(existing.map((b) => b.slug));
  if (!taken.has(base)) return base;
  let i = 2;
  while (taken.has(`${base}-${i}`)) i += 1;
  return `${base}-${i}`;
}

export function TentBusinessImportModal({
  open,
  existingBusinesses,
  saving,
  onImport,
  onClose,
}: TentBusinessImportModalProps) {
  const [jsonText, setJsonText] = useState('');
  const [targetSlug, setTargetSlug] = useState<string>('auto');
  const [copiedPrompt, setCopiedPrompt] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!open) {
      setTargetSlug('auto');
      setErrorMsg(null);
    }
  }, [open]);

  const preview = useMemo(() => {
    const raw = extractJsonText(jsonText);
    if (!raw) return null;
    try {
      const parsed = JSON.parse(raw) as Record<string, unknown>;
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        return { error: 'JSON must be an object.' };
      }
      const brandName =
        typeof parsed.brandName === 'string' ? parsed.brandName.trim() : '';
      const rawSlug =
        typeof parsed.slug === 'string' ? slugifyBrandName(parsed.slug) : '';
      const rawItems = Array.isArray(parsed.items)
        ? parsed.items
        : Array.isArray(parsed.bulkItems)
          ? parsed.bulkItems
          : [];
      return {
        parsed,
        brandName,
        rawSlug,
        itemCount: rawItems.length,
      };
    } catch {
      return { error: 'Invalid JSON syntax. Paste only the JSON block.' };
    }
  }, [jsonText]);

  const autoMatchedBusiness = useMemo(() => {
    if (!preview || 'error' in preview) return null;
    if (preview.rawSlug) {
      const bySlug = existingBusinesses.find((b) => b.slug === preview.rawSlug);
      if (bySlug) return bySlug;
    }
    if (preview.brandName) {
      const expectedSlug = slugifyBrandName(preview.brandName);
      const byExpectedSlug = existingBusinesses.find((b) => b.slug === expectedSlug);
      if (byExpectedSlug) return byExpectedSlug;
      const lower = preview.brandName.toLowerCase();
      const byName = existingBusinesses.find(
        (b) => b.brandName.trim().toLowerCase() === lower
      );
      if (byName) return byName;
    }
    return null;
  }, [preview, existingBusinesses]);

  const resolvedTargetBusiness = useMemo(() => {
    if (targetSlug === '__new__') return null;
    if (targetSlug === 'auto') return autoMatchedBusiness;
    return existingBusinesses.find((b) => b.slug === targetSlug) ?? null;
  }, [targetSlug, autoMatchedBusiness, existingBusinesses]);

  if (!open) return null;

  const handleCopyPrompt = async () => {
    try {
      await navigator.clipboard.writeText(TENT_BUSINESS_AI_PROMPT);
      setCopiedPrompt(true);
      setTimeout(() => setCopiedPrompt(false), 2000);
    } catch {
      // Ignore clipboard failure
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!preview || 'error' in preview) {
      setErrorMsg(preview?.error ?? 'Paste valid Tent & Decor JSON first.');
      return;
    }

    const data = preview.parsed;
    const brandName =
      typeof data.brandName === 'string' && data.brandName.trim()
        ? data.brandName.trim().slice(0, 80)
        : 'Tent & Decor Studio';
    const city =
      typeof data.city === 'string' && data.city.trim()
        ? data.city.trim().slice(0, 80)
        : 'India';
    const whatsappNumber =
      typeof data.whatsappNumber === 'string' && data.whatsappNumber.trim()
        ? data.whatsappNumber.trim().slice(0, 20)
        : '+91 9876543210';
    const displayPhone =
      typeof data.displayPhone === 'string' && data.displayPhone.trim()
        ? data.displayPhone.trim().slice(0, 24)
        : whatsappNumber;

    setVerifying(true);
    setErrorMsg(null);

    const rawItems = Array.isArray(data.items)
      ? data.items
      : Array.isArray(data.bulkItems)
        ? data.bulkItems
        : [];
    const rawSections =
      data.sectionImages && typeof data.sectionImages === 'object' && !Array.isArray(data.sectionImages)
        ? (data.sectionImages as Record<string, unknown>)
        : {};
    const rawGallery = Array.isArray(data.gallery) ? data.gallery : [];
    const rawBanner = isValidHttpUrl(data.headerBannerUrl) ? data.headerBannerUrl.trim() : '';

    // Verify all image URLs in parallel so no broken images get saved
    const urlsToVerify = new Set<string>();
    if (rawBanner) urlsToVerify.add(rawBanner);
    Object.values(rawSections).forEach((v) => {
      if (isValidHttpUrl(v)) urlsToVerify.add(v.trim());
    });
    rawGallery.forEach((g) => {
      const src = typeof g === 'string' ? g : g && typeof g === 'object' ? (g as { src?: unknown }).src : '';
      if (isValidHttpUrl(src)) urlsToVerify.add(src.trim());
    });
    rawItems.forEach((it) => {
      if (it && typeof it === 'object' && isValidHttpUrl((it as { imageUrl?: unknown }).imageUrl)) {
        urlsToVerify.add(((it as { imageUrl: string }).imageUrl).trim());
      }
    });

    const urlOk = new Map<string, boolean>();
    await Promise.all(
      Array.from(urlsToVerify).map(async (u) => {
        urlOk.set(u, await verifyImageUrlInBrowser(u));
      })
    );

    const existingTarget = resolvedTargetBusiness
      ? await hydrateBusinessGallery(resolvedTargetBusiness)
      : null;

    const existingItemImgByKey = new Map<string, string>();
    const existingItemImgByName = new Map<string, string>();
    if (existingTarget) {
      for (const oldItem of existingTarget.bulkItems ?? []) {
        if (oldItem.imageUrl) {
          const catKey = `${oldItem.category.trim().toLowerCase()}::${oldItem.name.trim().toLowerCase()}`;
          existingItemImgByKey.set(catKey, oldItem.imageUrl);
          existingItemImgByName.set(oldItem.name.trim().toLowerCase(), oldItem.imageUrl);
        }
      }
    }

    const headerBannerUrl =
      (rawBanner && urlOk.get(rawBanner) ? rawBanner : '') ||
      existingTarget?.headerBannerUrl ||
      '';

    const sectionImages: Record<string, string> = {
      ...(existingTarget?.sectionImages ?? {}),
    };
    for (const [k, v] of Object.entries(rawSections)) {
      if (isValidHttpUrl(v) && urlOk.get(v.trim())) {
        sectionImages[k.trim().slice(0, 60)] = v.trim();
      }
    }

    const importedGallery: GalleryPhoto[] = rawGallery
      .map((g, idx) => {
        const src =
          typeof g === 'string'
            ? g.trim()
            : g && typeof g === 'object' && typeof (g as { src?: unknown }).src === 'string'
              ? ((g as { src: string }).src).trim()
              : '';
        if (!isValidHttpUrl(src) || !urlOk.get(src)) return null;
        return { id: `gal-${idx + 1}`, src };
      })
      .filter((g): g is GalleryPhoto => Boolean(g))
      .slice(0, 30);

    const existingGallery = existingTarget?.gallery ?? [];
    const seenGallerySrc = new Set(existingGallery.map((g) => g.src));
    const gallery: GalleryPhoto[] = [
      ...existingGallery,
      ...importedGallery.filter((g) => !seenGallerySrc.has(g.src)),
    ].slice(0, 30);

    const nowStamp = Date.now().toString(36);
    const bulkItems: BulkCatalogItem[] = rawItems
      .filter((it): it is Record<string, unknown> => Boolean(it) && typeof it === 'object')
      .slice(0, 120)
      .map((it, idx) => {
        const name =
          typeof it.name === 'string' && it.name.trim()
            ? it.name.trim().slice(0, 100)
            : `Decor Item ${idx + 1}`;
        const category =
          typeof it.category === 'string' && it.category.trim()
            ? it.category.trim().slice(0, 60)
            : 'Decor Designs';
        const unitLabel =
          typeof it.unitLabel === 'string' && it.unitLabel.trim()
            ? it.unitLabel.trim().slice(0, 24)
            : 'setup';
        const rate = Math.max(0, Math.round(Number(it.rate) || 0));
        const priceLabel =
          typeof it.priceLabel === 'string' ? it.priceLabel.trim().slice(0, 40) : '';
        const note = typeof it.note === 'string' ? it.note.trim().slice(0, 140) : '';
        const customInputLabel =
          typeof it.customInputLabel === 'string' ? it.customInputLabel.trim().slice(0, 60) : '';
        const customInputPlaceholder =
          typeof it.customInputPlaceholder === 'string'
            ? it.customInputPlaceholder.trim().slice(0, 80)
            : '';
        const capacityHint =
          typeof it.capacityHint === 'string' ? it.capacityHint.trim().slice(0, 60) : '';
        const rawImg = isValidHttpUrl(it.imageUrl) ? it.imageUrl.trim() : '';
        const catKey = `${category.trim().toLowerCase()}::${name.trim().toLowerCase()}`;
        const preservedImg =
          existingItemImgByKey.get(catKey) ??
          existingItemImgByName.get(name.trim().toLowerCase()) ??
          '';
        const imageUrl = (rawImg && urlOk.get(rawImg) ? rawImg : '') || preservedImg;

        const variants = Array.isArray(it.variants)
          ? it.variants
              .filter((v): v is Record<string, unknown> => Boolean(v) && typeof v === 'object')
              .slice(0, 12)
              .map((v, vIdx) => ({
                id: `var-${nowStamp}-${idx}-${vIdx}`,
                label:
                  typeof v.label === 'string' && v.label.trim()
                    ? v.label.trim().slice(0, 40)
                    : `Option ${vIdx + 1}`,
                rate: Math.max(0, Math.round(Number(v.rate) || 0)),
                ...(typeof v.priceLabel === 'string' && v.priceLabel.trim()
                  ? { priceLabel: v.priceLabel.trim().slice(0, 40) }
                  : {}),
              }))
          : [];

        return {
          id: `decor-${nowStamp}-${idx}`,
          category,
          name,
          diet: 'veg',
          jainAvailable: false,
          unitLabel,
          rate,
          ...(priceLabel ? { priceLabel } : {}),
          ...(variants.length > 0 ? { variants } : {}),
          minQty: 1,
          step: 1,
          ...(note ? { note } : {}),
          ...(customInputLabel ? { customInputLabel } : {}),
          ...(customInputPlaceholder ? { customInputPlaceholder } : {}),
          ...(capacityHint ? { capacityHint } : {}),
          ...(imageUrl ? { imageUrl } : {}),
        };
      });

    const rawForm =
      data.customerFormConfig && typeof data.customerFormConfig === 'object'
        ? (data.customerFormConfig as CustomerFormConfig)
        : undefined;

    const customInfoFields: CustomerInfoField[] = rawForm?.fields
      ? rawForm.fields
          .filter((f) => f.kind === 'custom' && f.enabled !== false && f.label?.trim())
          .map((f) => ({
            id: f.id,
            label: f.label.trim(),
            type: f.type ?? 'text',
            ...(f.placeholder ? { placeholder: f.placeholder } : {}),
            ...(f.options ? { options: f.options } : {}),
            required: Boolean(f.required),
          }))
      : [
          { id: 'cf-name', label: 'Customer Name', type: 'text', required: true },
          { id: 'cf-phone', label: 'Mobile Number', type: 'tel', required: true },
          { id: 'cf-tent-color', label: 'Tent Colour', type: 'text', placeholder: 'e.g. Pista / Fawn' },
          { id: 'cf-carpet-color', label: 'Carpet Colour', type: 'text', placeholder: 'e.g. Red / Green' },
        ];

    const customerFormConfig: CustomerFormConfig = rawForm ?? {
      defaultExpanded: true,
      sectionTitle: 'Event & Tent Details',
      fields: [
        { id: 'cf-name', kind: 'custom', label: 'Customer Name', type: 'text', enabled: true, required: true },
        { id: 'cf-phone', kind: 'custom', label: 'Mobile Number', type: 'tel', enabled: true, required: true },
        { id: 'date', kind: 'builtin', label: 'Event Date', enabled: true, required: true },
        { id: 'location', kind: 'builtin', label: 'Event Address / Venue', enabled: true, required: true },
        { id: 'cf-tent-color', kind: 'custom', label: 'Tent Colour', type: 'text', placeholder: 'e.g. Pista / Fawn', enabled: true, required: false },
        { id: 'cf-carpet-color', kind: 'custom', label: 'Carpet Colour', type: 'text', placeholder: 'e.g. Red / Green', enabled: true, required: false },
        { id: 'notes', kind: 'builtin', label: 'Special Instructions / Notes', enabled: true, required: false },
      ],
    };

    const slug = existingTarget
      ? existingTarget.slug
      : makeUniqueSlug(brandName, existingBusinesses);
    const baseConfig = existingTarget ?? DEFAULT_CATERER_CONFIG;
    const business: CatererBusiness = {
      ...baseConfig,
      slug,
      businessType: 'tent-decor',
      brandName,
      city,
      serviceWindowNote: existingTarget?.serviceWindowNote ?? '',
      disclaimer:
        existingTarget?.disclaimer ||
        'This is an inquiry selection. Final availability, setup details, and pricing are confirmed on call.',
      whatsappNumber,
      displayPhone,
      headerTagline:
        typeof data.headerTagline === 'string'
          ? data.headerTagline.trim().slice(0, 100)
          : existingTarget?.headerTagline ?? '',
      headerBannerUrl,
      operatingMode:
        data.operatingMode === 'A' || data.operatingMode === 'B' || data.operatingMode === 'C'
          ? data.operatingMode
          : existingTarget?.operatingMode ?? 'C',
      themePreset:
        typeof data.themePreset === 'string'
          ? (data.themePreset as CatererBusiness['themePreset'])
          : existingTarget?.themePreset ?? 'royal',
      catalogType: 'bulk',
      enableDishImages: existingTarget?.enableDishImages ?? false,
      isPureVeg: false,
      allowSplitDietGuests: false,
      slipSections: existingTarget?.slipSections ?? {
        showHeader: true,
        showCityInHeader: true,
        showCredentialsStrip: true,
        showPhotosButton: true,
        showCallButton: true,
        showWhatsAppButton: true,
        showGuestCount: false,
        showDietFilter: false,
        showOrderModeTabs: false,
        showPackages: false,
        showAddOns: true,
        showSearch: true,
        showCustomDishRequest: true,
        showBottomBar: true,
        showFooter: true,
        menuExpandAll: false,
      },
      sectionImages,
      gallery,
      galleryCount: gallery.length,
      packages: existingTarget?.packages ?? [],
      addOns: existingTarget?.addOns ?? [],
      bulkItems,
      dishes: existingTarget?.dishes ?? [],
      customInfoFields,
      customerFormConfig,
      ...(typeof data.slipLanguage === 'string'
        ? { slipLanguage: data.slipLanguage as CatererBusiness['slipLanguage'] }
        : {}),
      ...(typeof data.enableHindiPdf === 'boolean' ? { enableHindiPdf: data.enableHindiPdf } : {}),
      ...(typeof data.enablePdfSlip === 'boolean' ? { enablePdfSlip: data.enablePdfSlip } : {}),
      ...(typeof data.enableEventDaysMultiplier === 'boolean'
        ? { enableEventDaysMultiplier: data.enableEventDaysMultiplier }
        : {}),
      ...(typeof data.enableMultiFunctionMenus === 'boolean'
        ? { enableMultiFunctionMenus: data.enableMultiFunctionMenus }
        : {}),
      ...(typeof data.enableThemeSwatches === 'boolean'
        ? { enableThemeSwatches: data.enableThemeSwatches }
        : {}),
      ...(Array.isArray(data.themeSwatches)
        ? { themeSwatches: data.themeSwatches as CatererBusiness['themeSwatches'] }
        : {}),
      ...(typeof data.showBookingTerms === 'boolean'
        ? { showBookingTerms: data.showBookingTerms }
        : {}),
      ...(data.bookingTerms && typeof data.bookingTerms === 'object'
        ? { bookingTerms: data.bookingTerms as CatererBusiness['bookingTerms'] }
        : {}),
      ...(typeof data.enableTrustProof === 'boolean'
        ? { enableTrustProof: data.enableTrustProof }
        : {}),
      ...(typeof data.googleMapsUrl === 'string' ? { googleMapsUrl: data.googleMapsUrl } : {}),
      ...(typeof data.videoReelUrl === 'string' ? { videoReelUrl: data.videoReelUrl } : {}),
      ...(Array.isArray(data.trustStats)
        ? { trustStats: data.trustStats as CatererBusiness['trustStats'] }
        : {}),
      ...(Array.isArray(data.clientReviews)
        ? { clientReviews: data.clientReviews as CatererBusiness['clientReviews'] }
        : {}),
      ...(typeof data.enableBookingConfirmation === 'boolean'
        ? { enableBookingConfirmation: data.enableBookingConfirmation }
        : {}),
      ...(typeof data.confirmationNote === 'string'
        ? { confirmationNote: data.confirmationNote }
        : {}),
      ...(typeof data.responseSlaLabel === 'string'
        ? { responseSlaLabel: data.responseSlaLabel }
        : {}),
      ...(typeof data.enableAdvanceUpi === 'boolean'
        ? { enableAdvanceUpi: data.enableAdvanceUpi }
        : {}),
      ...(typeof data.upiId === 'string' ? { upiId: data.upiId } : {}),
      ...(typeof data.upiPayeeName === 'string' ? { upiPayeeName: data.upiPayeeName } : {}),
      ...(typeof data.upiTokenLabel === 'string'
        ? { upiTokenLabel: data.upiTokenLabel }
        : {}),
      isPublished: true,
    };

    setVerifying(false);
    await onImport(business);
    setJsonText('');
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Import Tent & Decor JSON"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-[580px] rounded-[18px] border border-[#e0e0e0] bg-white p-5 text-[#1d1d1f] max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-[#167c3b]" aria-hidden="true" />
            <h2 className="sa-display text-[19px] font-semibold">
              Import Tent &amp; Decor JSON
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close tent import modal"
            className="sa-press flex h-[32px] w-[32px] shrink-0 items-center justify-center rounded-full bg-[#f5f5f7] text-[#1d1d1f] cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="mt-3.5 rounded-[12px] border border-[#e5e5ea] bg-[#f5f5f7] p-3.5 space-y-2.5">
          <p className="text-[12.5px] leading-[1.45] text-[#555559]">
            Copy the <strong>Tent &amp; Decor AI Prompt</strong>, paste it with their Challan Book photo, rate card, or WhatsApp list in any AI, then paste the JSON below.
          </p>
          <button
            type="button"
            onClick={() => void handleCopyPrompt()}
            className="sa-press inline-flex h-[34px] items-center gap-1.5 rounded-full bg-[#1d1d1f] px-4 text-[12px] font-medium text-white hover:bg-[#333336] whitespace-nowrap cursor-pointer"
          >
            {copiedPrompt ? (
              <>
                <Check className="h-3.5 w-3.5 text-[#6ee7b7]" aria-hidden="true" />
                <span>Tent AI Prompt Copied!</span>
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Copy Tent &amp; Decor AI Prompt</span>
              </>
            )}
          </button>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="mt-3.5 space-y-3">
          <div>
            <label
              htmlFor="tent-import-target"
              className="block text-[12px] font-medium text-[#555559] mb-1"
            >
              Import Target (preserves existing photos, swatches &amp; settings when updating)
            </label>
            <select
              id="tent-import-target"
              value={targetSlug}
              onChange={(e) => setTargetSlug(e.target.value)}
              className="h-[38px] w-full rounded-[10px] border border-[#d2d2d7] bg-white px-3 text-[13px] text-[#1d1d1f]"
            >
              <option value="auto">
                {autoMatchedBusiness
                  ? `Auto: Update "${autoMatchedBusiness.brandName}" (/${autoMatchedBusiness.slug})`
                  : 'Auto: Create new business (or match by name/slug)'}
              </option>
              <option value="__new__">+ Create as brand new business</option>
              {existingBusinesses.map((b) => (
                <option key={b.slug} value={b.slug}>
                  Update: {b.brandName} (/{b.slug})
                </option>
              ))}
            </select>
          </div>

          {preview && !('error' in preview) && (
            <div className="flex flex-wrap items-center gap-2 text-[12px] font-medium text-[#167c3b]">
              <Check className="h-3.5 w-3.5" aria-hidden="true" />
              <span>
                {preview.brandName || 'Tent Business'} · {preview.itemCount} items detected
                {resolvedTargetBusiness
                  ? ` → Updating /${resolvedTargetBusiness.slug} (keeping existing images & settings)`
                  : ' → Creating new slip'}
              </span>
            </div>
          )}

          <textarea
            rows={10}
            value={jsonText}
            onChange={(e) => {
              setJsonText(e.target.value);
              if (errorMsg) setErrorMsg(null);
            }}
            placeholder="Paste Tent & Decor JSON here..."
            aria-label="Tent & Decor JSON code"
            spellCheck={false}
            className="w-full rounded-[12px] border border-[#d2d2d7] bg-[#fafafc] p-3 font-mono text-[12px] leading-[1.45] text-[#1d1d1f] placeholder:text-[#86868b]"
          />

          {(errorMsg || (preview && 'error' in preview && jsonText.trim())) && (
            <p role="alert" className="text-[12.5px] font-medium text-[#d70015]">
              {errorMsg || (preview && 'error' in preview ? preview.error : '')}
            </p>
          )}

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="h-[38px] rounded-full px-4 text-[14px] text-[#7a7a7a] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving || verifying || !jsonText.trim()}
              className="sa-press inline-flex h-[38px] items-center justify-center gap-1.5 rounded-full bg-[#167c3b] px-5 text-[14px] font-medium text-white cursor-pointer disabled:opacity-60"
            >
              {(saving || verifying) && (
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              )}
              <span>
                {verifying
                  ? 'Verifying Images...'
                  : saving
                    ? 'Saving...'
                    : resolvedTargetBusiness
                      ? 'Update Existing & Open'
                      : 'Import & Open'}
              </span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
