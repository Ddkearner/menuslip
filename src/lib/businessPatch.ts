import type {
  AddOnItem,
  BulkCatalogItem,
  CatererBusiness,
  CustomerFormConfig,
  DishItem,
  PackageDefinition,
} from '../types/menuslip';

function extractJsonText(raw: string): string {
  const trimmed = raw.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenced && fenced[1]) return fenced[1].trim();
  return trimmed;
}

export function buildBusinessPatchPrompt(business: CatererBusiness): string {
  const pkgList = business.packages.map((p) => `${p.id} ("${p.name}")`).join(', ');
  const catSet = new Set<string>();
  business.packages.forEach((p) => p.slots.forEach((s) => catSet.add(s.categoryId)));
  business.dishes.forEach((d) => catSet.add(d.categoryId));
  const bulkCats = Array.from(
    new Set((business.bulkItems ?? []).map((b) => b.category))
  ).join(', ');

  return `You are a MenuSlip Partial Update JSON generator.
I am updating an EXISTING business: "${business.brandName}" (type: ${business.businessType ?? 'catering'}).
Existing Packages: ${pkgList || 'none'}
Existing Dish Category IDs: ${Array.from(catSet).join(', ') || 'none'}
Existing Item Categories: ${bulkCats || 'none'}

I will send you ONLY the changes/additions the client asked for (e.g. new dishes, price updates, package changes, add-ons, tagline, etc.).
RULES:
1. Return ONLY a valid JSON object containing ONLY the fields/items that need to be added or updated.
2. DO NOT repeat unchanged fields, unchanged packages, or unchanged dishes.
3. Existing packages/dishes/bulkItems/addOns are matched automatically by "id" or "name" and merged safely (existing images, gallery, theme, and untouched items are preserved).
4. For "dishes", use existing "categoryId" values when adding to existing categories.
5. For "bulkItems" (or "items"), use existing "category" names when adding to existing categories.
6. NEVER invent fake prices, phone numbers, or placeholder items.

Wait for my update instructions and reply with ONLY the partial JSON object.`;
}

export function applyBusinessPatch(
  current: CatererBusiness,
  rawJson: string
):
  | { ok: true; updated: CatererBusiness; summary: string[] }
  | { ok: false; error: string } {
  const cleaned = extractJsonText(rawJson);
  if (!cleaned) {
    return { ok: false, error: 'Paste partial update JSON first.' };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(cleaned);
  } catch {
    return { ok: false, error: 'Invalid JSON syntax. Paste a valid JSON object.' };
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return { ok: false, error: 'Update JSON must be an object { ... }.' };
  }

  const patch = parsed as Record<string, unknown>;
  const next: CatererBusiness = { ...current };
  const summary: string[] = [];
  const changedScalars: string[] = [];

  const setString = (
    key: keyof CatererBusiness,
    maxLen: number,
    label: string
  ) => {
    const val = patch[key as string];
    if (typeof val === 'string') {
      (next as unknown as Record<string, unknown>)[key as string] = val.trim().slice(0, maxLen);
      changedScalars.push(label);
    }
  };

  const setBool = (key: keyof CatererBusiness, label: string) => {
    const val = patch[key as string];
    if (typeof val === 'boolean') {
      (next as unknown as Record<string, unknown>)[key as string] = val;
      changedScalars.push(label);
    }
  };

  setString('brandName', 80, 'brandName');
  setString('city', 80, 'city');
  setString('headerTagline', 100, 'tagline');
  setString('serviceWindowNote', 140, 'serviceWindowNote');
  setString('disclaimer', 240, 'disclaimer');
  setString('whatsappNumber', 20, 'whatsappNumber');
  setString('displayPhone', 24, 'displayPhone');
  setString('dietOptionLabel', 32, 'dietOptionLabel');

  if (
    patch.operatingMode === 'A' ||
    patch.operatingMode === 'B' ||
    patch.operatingMode === 'C'
  ) {
    next.operatingMode = patch.operatingMode;
    changedScalars.push('operatingMode');
  }
  if (
    patch.dishBoundaryMode === 'paid-upgrade' ||
    patch.dishBoundaryMode === 'strict'
  ) {
    next.dishBoundaryMode = patch.dishBoundaryMode;
    changedScalars.push('dishBoundaryMode');
  }
  if (
    patch.catalogType === 'packages' ||
    patch.catalogType === 'bulk' ||
    patch.catalogType === 'hybrid'
  ) {
    next.catalogType = patch.catalogType;
    changedScalars.push('catalogType');
  }
  if (
    patch.slipLanguage === 'en' ||
    patch.slipLanguage === 'hi' ||
    patch.slipLanguage === 'hinglish'
  ) {
    next.slipLanguage = patch.slipLanguage;
    changedScalars.push('slipLanguage');
  }
  if (typeof patch.taxRate === 'number' && Number.isFinite(patch.taxRate)) {
    next.taxRate = Math.max(0, Math.min(0.3, patch.taxRate));
    changedScalars.push('taxRate');
  }
  if (
    typeof patch.defaultGuestCount === 'number' &&
    Number.isFinite(patch.defaultGuestCount)
  ) {
    next.defaultGuestCount = Math.max(
      1,
      Math.min(2000, Math.round(patch.defaultGuestCount))
    );
    changedScalars.push('defaultGuestCount');
  }

  setBool('taxInclusive', 'taxInclusive');
  setBool('isPureVeg', 'isPureVeg');
  setBool('lockMinGuests', 'lockMinGuests');
  setBool('strictPackageMinGuests', 'strictPackageMinGuests');
  if (typeof patch.packageGuestLockNote === 'string') {
    next.packageGuestLockNote = patch.packageGuestLockNote.trim().slice(0, 180);
    changedScalars.push('packageGuestLockNote');
  }
  setBool('allowSplitDietGuests', 'allowSplitDietGuests');
  setBool('allowMultiSession', 'allowMultiSession');
  setBool('enableMultiFunctionMenus', 'enableMultiFunctionMenus');
  setBool('enableLinearWeddingFlow', 'enableLinearWeddingFlow');
  setBool('allowMultiPackageSelect', 'allowMultiPackageSelect');
  setBool('enablePdfSlip', 'enablePdfSlip');
  setBool('enableHindiPdf', 'enableHindiPdf');
  setBool('enableDishImages', 'enableDishImages');
  setBool('enableEventDaysMultiplier', 'enableEventDaysMultiplier');
  setBool('showPackageInclusionsInline', 'showPackageInclusionsInline');
  setBool('enablePackageCompare', 'enablePackageCompare');

  if (Array.isArray(patch.presetFunctionLabels)) {
    next.presetFunctionLabels = patch.presetFunctionLabels
      .filter((s): s is string => typeof s === 'string')
      .map((s) => s.trim().slice(0, 32))
      .filter(Boolean)
      .slice(0, 20);
    changedScalars.push('presetFunctionLabels');
  }

  if (changedScalars.length > 0) {
    summary.push(`Settings: ${changedScalars.join(', ')}`);
  }

  // Merge packages by id or case-insensitive name
  if (Array.isArray(patch.packages)) {
    const mergedPkgs: PackageDefinition[] = [...current.packages];
    let updatedCnt = 0;
    let addedCnt = 0;

    for (const rawPkg of patch.packages) {
      if (!rawPkg || typeof rawPkg !== 'object') continue;
      const p = rawPkg as Partial<PackageDefinition>;
      const rawId = typeof p.id === 'string' ? p.id.trim() : '';
      const rawName = typeof p.name === 'string' ? p.name.trim() : '';
      const matchIdx = mergedPkgs.findIndex(
        (existing) =>
          (rawId && existing.id === rawId) ||
          (rawName && existing.name.trim().toLowerCase() === rawName.toLowerCase())
      );

      if (matchIdx >= 0) {
        const old = mergedPkgs[matchIdx];
        mergedPkgs[matchIdx] = {
          ...old,
          ...(rawName ? { name: rawName.slice(0, 40) } : {}),
          ...(typeof p.tagline === 'string' ? { tagline: p.tagline.trim().slice(0, 120) } : {}),
          ...(typeof p.minGuests === 'number' ? { minGuests: Math.max(1, Math.round(p.minGuests)) } : {}),
          ...(typeof p.serviceDuration === 'string' ? { serviceDuration: p.serviceDuration.trim().slice(0, 40) } : {}),
          ...(typeof p.nonVegRateAddOn === 'number' ? { nonVegRateAddOn: Math.max(0, p.nonVegRateAddOn) } : {}),
          ...(Array.isArray(p.slabs) ? { slabs: p.slabs } : {}),
          ...(Array.isArray(p.fixedItems) ? { fixedItems: p.fixedItems } : {}),
          ...(Array.isArray(p.slots) ? { slots: p.slots } : {}),
          ...(Array.isArray(p.inclusions) ? { inclusions: p.inclusions } : {}),
          ...(Array.isArray(p.exclusions) ? { exclusions: p.exclusions } : {}),
        };
        updatedCnt++;
      } else if (rawName) {
        const newId =
          rawId ||
          rawName
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, '-')
            .replace(/^-+|-+$/g, '') ||
          `pkg-${mergedPkgs.length + 1}`;
        mergedPkgs.push({
          id: newId,
          name: rawName.slice(0, 40),
          tagline: typeof p.tagline === 'string' ? p.tagline.trim().slice(0, 120) : '',
          minGuests: typeof p.minGuests === 'number' ? Math.max(1, Math.round(p.minGuests)) : 1,
          serviceDuration: typeof p.serviceDuration === 'string' ? p.serviceDuration.trim().slice(0, 40) : '',
          nonVegRateAddOn: typeof p.nonVegRateAddOn === 'number' ? Math.max(0, p.nonVegRateAddOn) : 0,
          slabs: Array.isArray(p.slabs) ? p.slabs : [],
          fixedItems: Array.isArray(p.fixedItems) ? p.fixedItems : [],
          slots: Array.isArray(p.slots) ? p.slots : [],
          inclusions: Array.isArray(p.inclusions) ? p.inclusions : [],
          exclusions: Array.isArray(p.exclusions) ? p.exclusions : [],
        });
        addedCnt++;
      }
    }
    next.packages = mergedPkgs;
    if (updatedCnt || addedCnt) {
      summary.push(
        `Packages: ${[updatedCnt ? `${updatedCnt} updated` : '', addedCnt ? `${addedCnt} added` : ''].filter(Boolean).join(', ')}`
      );
    }
  }

  // Merge dishes by id or (categoryId + name)
  if (Array.isArray(patch.dishes)) {
    const mergedDishes: DishItem[] = [...current.dishes];
    let updatedCnt = 0;
    let addedCnt = 0;
    const stamp = Date.now().toString(36);

    patch.dishes.forEach((rawDish, idx) => {
      if (!rawDish || typeof rawDish !== 'object') return;
      const d = rawDish as Partial<DishItem>;
      const rawId = typeof d.id === 'string' ? d.id.trim() : '';
      const rawName = typeof d.name === 'string' ? d.name.trim() : '';
      const rawCat = typeof d.categoryId === 'string' ? d.categoryId.trim() : '';

      const matchIdx = mergedDishes.findIndex(
        (ex) =>
          (rawId && ex.id === rawId) ||
          (rawName &&
            ex.name.trim().toLowerCase() === rawName.toLowerCase() &&
            (!rawCat || ex.categoryId === rawCat))
      );

      if (matchIdx >= 0) {
        const old = mergedDishes[matchIdx];
        mergedDishes[matchIdx] = {
          ...old,
          ...(rawName ? { name: rawName.slice(0, 80) } : {}),
          ...(rawCat ? { categoryId: rawCat } : {}),
          ...(d.diet === 'veg' || d.diet === 'non-veg' || d.diet === 'egg' ? { diet: d.diet } : {}),
          ...(typeof d.jainAvailable === 'boolean' ? { jainAvailable: d.jainAvailable } : {}),
          ...(typeof d.premiumUpgradePerGuest === 'number'
            ? { premiumUpgradePerGuest: Math.max(0, d.premiumUpgradePerGuest) }
            : {}),
          ...(typeof d.note === 'string' ? { note: d.note.trim().slice(0, 120) } : {}),
          ...(Array.isArray(d.packageIds) ? { packageIds: d.packageIds } : {}),
          ...(typeof d.imageUrl === 'string' && d.imageUrl.trim()
            ? { imageUrl: d.imageUrl.trim() }
            : {}),
        };
        updatedCnt++;
      } else if (rawName && rawCat) {
        mergedDishes.push({
          id: rawId || `dish-${stamp}-${idx}`,
          categoryId: rawCat,
          name: rawName.slice(0, 80),
          diet: d.diet === 'non-veg' || d.diet === 'egg' ? d.diet : 'veg',
          jainAvailable: Boolean(d.jainAvailable),
          ...(typeof d.premiumUpgradePerGuest === 'number' && d.premiumUpgradePerGuest > 0
            ? { premiumUpgradePerGuest: d.premiumUpgradePerGuest }
            : {}),
          ...(typeof d.note === 'string' && d.note.trim() ? { note: d.note.trim().slice(0, 120) } : {}),
          ...(Array.isArray(d.packageIds) ? { packageIds: d.packageIds } : {}),
          ...(typeof d.imageUrl === 'string' && d.imageUrl.trim() ? { imageUrl: d.imageUrl.trim() } : {}),
        });
        addedCnt++;
      }
    });
    next.dishes = mergedDishes;
    if (updatedCnt || addedCnt) {
      summary.push(
        `Dishes: ${[updatedCnt ? `${updatedCnt} updated` : '', addedCnt ? `${addedCnt} added` : ''].filter(Boolean).join(', ')}`
      );
    }
  }

  // Merge bulkItems / items
  const rawBulk = Array.isArray(patch.bulkItems)
    ? patch.bulkItems
    : Array.isArray(patch.items)
      ? patch.items
      : null;
  if (rawBulk) {
    const mergedBulk: BulkCatalogItem[] = [...(current.bulkItems ?? [])];
    let updatedCnt = 0;
    let addedCnt = 0;
    const stamp = Date.now().toString(36);

    rawBulk.forEach((rawItem, idx) => {
      if (!rawItem || typeof rawItem !== 'object') return;
      const it = rawItem as Partial<BulkCatalogItem>;
      const rawId = typeof it.id === 'string' ? it.id.trim() : '';
      const rawName = typeof it.name === 'string' ? it.name.trim() : '';
      const rawCat = typeof it.category === 'string' ? it.category.trim() : '';

      const matchIdx = mergedBulk.findIndex(
        (ex) =>
          (rawId && ex.id === rawId) ||
          (rawName &&
            ex.name.trim().toLowerCase() === rawName.toLowerCase() &&
            (!rawCat || ex.category.trim().toLowerCase() === rawCat.toLowerCase()))
      );

      if (matchIdx >= 0) {
        const old = mergedBulk[matchIdx];
        mergedBulk[matchIdx] = {
          ...old,
          ...(rawName ? { name: rawName.slice(0, 100) } : {}),
          ...(rawCat ? { category: rawCat.slice(0, 60) } : {}),
          ...(typeof it.unitLabel === 'string' && it.unitLabel.trim()
            ? { unitLabel: it.unitLabel.trim().slice(0, 24) }
            : {}),
          ...(typeof it.rate === 'number' ? { rate: Math.max(0, Math.round(it.rate)) } : {}),
          ...(typeof it.priceLabel === 'string' ? { priceLabel: it.priceLabel.trim().slice(0, 40) } : {}),
          ...(Array.isArray(it.variants) ? { variants: it.variants } : {}),
          ...(typeof it.note === 'string' ? { note: it.note.trim().slice(0, 140) } : {}),
          ...(typeof it.customInputLabel === 'string'
            ? { customInputLabel: it.customInputLabel.trim().slice(0, 60) }
            : {}),
          ...(typeof it.capacityHint === 'string'
            ? { capacityHint: it.capacityHint.trim().slice(0, 60) }
            : {}),
          ...(typeof it.imageUrl === 'string' && it.imageUrl.trim()
            ? { imageUrl: it.imageUrl.trim() }
            : {}),
        };
        updatedCnt++;
      } else if (rawName) {
        mergedBulk.push({
          id: rawId || `item-${stamp}-${idx}`,
          category: rawCat ? rawCat.slice(0, 60) : 'Menu Items',
          name: rawName.slice(0, 100),
          diet: it.diet === 'non-veg' || it.diet === 'egg' ? it.diet : 'veg',
          jainAvailable: Boolean(it.jainAvailable),
          unitLabel:
            typeof it.unitLabel === 'string' && it.unitLabel.trim()
              ? it.unitLabel.trim().slice(0, 24)
              : 'unit',
          rate: typeof it.rate === 'number' ? Math.max(0, Math.round(it.rate)) : 0,
          ...(typeof it.priceLabel === 'string' && it.priceLabel.trim()
            ? { priceLabel: it.priceLabel.trim().slice(0, 40) }
            : {}),
          ...(Array.isArray(it.variants) ? { variants: it.variants } : {}),
          minQty: typeof it.minQty === 'number' && it.minQty > 0 ? it.minQty : 1,
          step: typeof it.step === 'number' && it.step > 0 ? it.step : 1,
          ...(typeof it.note === 'string' && it.note.trim() ? { note: it.note.trim().slice(0, 140) } : {}),
          ...(typeof it.customInputLabel === 'string' && it.customInputLabel.trim()
            ? { customInputLabel: it.customInputLabel.trim().slice(0, 60) }
            : {}),
          ...(typeof it.capacityHint === 'string' && it.capacityHint.trim()
            ? { capacityHint: it.capacityHint.trim().slice(0, 60) }
            : {}),
          ...(typeof it.imageUrl === 'string' && it.imageUrl.trim()
            ? { imageUrl: it.imageUrl.trim() }
            : {}),
        });
        addedCnt++;
      }
    });
    next.bulkItems = mergedBulk;
    if (updatedCnt || addedCnt) {
      summary.push(
        `Items: ${[updatedCnt ? `${updatedCnt} updated` : '', addedCnt ? `${addedCnt} added` : ''].filter(Boolean).join(', ')}`
      );
    }
  }

  // Merge addOns
  if (Array.isArray(patch.addOns)) {
    const mergedAddOns: AddOnItem[] = [...current.addOns];
    let updatedCnt = 0;
    let addedCnt = 0;
    const stamp = Date.now().toString(36);

    patch.addOns.forEach((rawAdd, idx) => {
      if (!rawAdd || typeof rawAdd !== 'object') return;
      const a = rawAdd as Partial<AddOnItem>;
      const rawId = typeof a.id === 'string' ? a.id.trim() : '';
      const rawName = typeof a.name === 'string' ? a.name.trim() : '';
      const matchIdx = mergedAddOns.findIndex(
        (ex) =>
          (rawId && ex.id === rawId) ||
          (rawName && ex.name.trim().toLowerCase() === rawName.toLowerCase())
      );
      if (matchIdx >= 0) {
        const old = mergedAddOns[matchIdx];
        mergedAddOns[matchIdx] = {
          ...old,
          ...(rawName ? { name: rawName.slice(0, 60) } : {}),
          ...(typeof a.detail === 'string' ? { detail: a.detail.trim().slice(0, 120) } : {}),
          ...(a.type === 'flat' || a.type === 'per-guest' || a.type === 'unit' || a.type === 'quote'
            ? { type: a.type }
            : {}),
          ...(typeof a.rate === 'number' ? { rate: Math.max(0, a.rate) } : {}),
          ...(typeof a.unitLabel === 'string' ? { unitLabel: a.unitLabel.trim().slice(0, 24) } : {}),
        };
        updatedCnt++;
      } else if (rawName) {
        mergedAddOns.push({
          id: rawId || `addon-${stamp}-${idx}`,
          name: rawName.slice(0, 60),
          detail: typeof a.detail === 'string' ? a.detail.trim().slice(0, 120) : '',
          type:
            a.type === 'flat' || a.type === 'per-guest' || a.type === 'unit' || a.type === 'quote'
              ? a.type
              : 'quote',
          ...(typeof a.rate === 'number' ? { rate: Math.max(0, a.rate) } : {}),
          ...(typeof a.unitLabel === 'string' ? { unitLabel: a.unitLabel.trim().slice(0, 24) } : {}),
        });
        addedCnt++;
      }
    });
    next.addOns = mergedAddOns;
    if (updatedCnt || addedCnt) {
      summary.push(
        `Add-Ons: ${[updatedCnt ? `${updatedCnt} updated` : '', addedCnt ? `${addedCnt} added` : ''].filter(Boolean).join(', ')}`
      );
    }
  }

  if (patch.customerFormConfig && typeof patch.customerFormConfig === 'object') {
    next.customerFormConfig = patch.customerFormConfig as CustomerFormConfig;
    summary.push('Updated Customer Info Form');
  }

  if (summary.length === 0) {
    return {
      ok: false,
      error: 'No matching updatable fields found in JSON.',
    };
  }

  return { ok: true, updated: next, summary };
}
