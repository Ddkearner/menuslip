import type {
  AddOnItem,
  CatererConfig,
  DishItem,
  EstimateBreakdown,
  FunctionPlanTab,
  PackageDefinition,
  SelectedBulkLine,
  SelectionState,
  SlotBreakdown,
} from '../types/menuslip';
import { isDishAllowedInPackage, isUnlimitedSlotLimit } from './slipSections';

export function buildFunctionsFromLinearDays(
  config: CatererConfig,
  selection: SelectionState
): FunctionPlanTab[] {
  const days = selection.linearDays ?? [];
  const packages = config.packages ?? [];
  const out: FunctionPlanTab[] = [];
  let attachedAddOns = false;

  for (const day of days) {
    for (const pkg of packages) {
      const meal = day.meals?.[pkg.id];
      if (!meal) continue;
      const customCats = meal.customCategoryDishes ?? {};
      const hasCustom = Object.values(customCats).some(
        (arr) => Array.isArray(arr) && arr.length > 0
      );
      if (meal.selectedDishIds.length === 0 && !hasCustom) continue;

      const labelPrefix = day.label?.trim() || 'Day 1';
      out.push({
        id: `${day.id}::${pkg.id}`,
        label: `${labelPrefix} · ${pkg.name}`,
        date: day.date || '',
        guestCount: Math.max(1, meal.guestCount || pkg.minGuests || config.defaultGuestCount || 50),
        diet: selection.context.diet,
        packageId: pkg.id,
        selectedPackageIds: [pkg.id],
        orderMode: 'packages',
        selectedDishIds: meal.selectedDishIds,
        selectedAddOnIds: attachedAddOns ? [] : selection.selectedAddOnIds,
        ...(hasCustom ? { customCategoryDishes: customCats } : {}),
      });
      attachedAddOns = true;
    }
  }
  return out;
}

export function resolveSelectedPackages(
  config: CatererConfig,
  selection: Pick<SelectionState, 'packageId' | 'selectedPackageIds'>
): PackageDefinition[] {
  if (config.packages.length === 0) return [];
  const pkgMap = new Map(config.packages.map((p) => [p.id, p]));
  if (config.allowMultiPackageSelect && Array.isArray(selection.selectedPackageIds)) {
    const seen = new Set<string>();
    const list: PackageDefinition[] = [];
    for (const id of selection.selectedPackageIds) {
      if (seen.has(id)) continue;
      const found = pkgMap.get(id);
      if (found) {
        seen.add(id);
        list.push(found);
      }
    }
    if (list.length > 0) return list;
  }
  const fallback = pkgMap.get(selection.packageId) ?? config.packages[0];
  return fallback ? [fallback] : [];
}

export function formatINR(amount: number): string {
  const rounded = Math.round(Number.isFinite(amount) ? amount : 0);
  return `₹${rounded.toLocaleString('en-IN')}`;
}

export function formatQty(qty: number): string {
  if (!Number.isFinite(qty)) return '0';
  return Number.isInteger(qty) ? String(qty) : String(Math.round(qty * 100) / 100);
}

export function roundToNearest500(value: number): number {
  return Math.round(value / 500) * 500;
}

export function resolveGuestSlab(
  pkg: PackageDefinition,
  effectiveGuests: number
): { rate: number; label: string } {
  if (!pkg.slabs || pkg.slabs.length === 0) {
    return { rate: 0, label: 'Custom quote' };
  }

  const sorted = [...pkg.slabs].sort((a, b) => a.min - b.min);
  const formatLabel = (slab: { min: number; max: number | null }) =>
    slab.max === null ? `${slab.min}+ guests` : `${slab.min}–${slab.max} guests`;

  for (const slab of sorted) {
    const meetsMin = effectiveGuests >= slab.min;
    const meetsMax = slab.max === null || effectiveGuests <= slab.max;
    if (meetsMin && meetsMax) {
      return { rate: slab.rate, label: formatLabel(slab) };
    }
  }

  if (effectiveGuests < sorted[0].min) {
    return { rate: sorted[0].rate, label: formatLabel(sorted[0]) };
  }

  let nearest = sorted[sorted.length - 1];
  for (const slab of sorted) {
    if (slab.min <= effectiveGuests) {
      nearest = slab;
    } else {
      break;
    }
  }
  return { rate: nearest.rate, label: formatLabel(nearest) };
}

export function isBulkOrderActive(
  config: CatererConfig,
  selection: SelectionState
): boolean {
  if (config.catalogType === 'bulk') return true;
  if (config.catalogType === 'hybrid' && selection.orderMode === 'bulk') return true;
  return false;
}

export function calculateEstimate(
  config: CatererConfig,
  selection: SelectionState
): EstimateBreakdown {
  const bulkOrderMode = isBulkOrderActive(config, selection);
  const showGuestCount = config.slipSections?.showGuestCount !== false;
  const showAddOns = config.slipSections?.showAddOns !== false;
  const showDietFilter = config.slipSections?.showDietFilter !== false;

  // Add-on helper shared by both Package and Bulk modes
  const computeAddOns = (effectiveGuestsForAddOns: number) => {
    const selectedFlatAddOns: AddOnItem[] = [];
    const selectedPerGuestAddOns: AddOnItem[] = [];
    const selectedUnitAddOns: Array<{ item: AddOnItem; quantity: number; subtotal: number }> = [];
    const quoteRequiredAddOns: AddOnItem[] = [];

    let fixedFeeSubtotal = 0;
    let perGuestAddOnRate = 0;
    let unitAddOnSubtotal = 0;

    if (!showAddOns) {
      return {
        selectedFlatAddOns,
        selectedPerGuestAddOns,
        selectedUnitAddOns,
        quoteRequiredAddOns,
        fixedFeeSubtotal,
        perGuestAddOnRate,
        perGuestAddOnSubtotal: 0,
        unitAddOnSubtotal,
      };
    }

    for (const addOn of config.addOns) {
      if (addOn.type === 'unit') {
        const qty = Math.max(0, Math.floor(selection.unitAddOnQuantities[addOn.id] ?? 0));
        if (qty > 0) {
          const sub = (addOn.rate ?? 0) * qty;
          unitAddOnSubtotal += sub;
          selectedUnitAddOns.push({ item: addOn, quantity: qty, subtotal: sub });
        }
        continue;
      }

      if (!selection.selectedAddOnIds.includes(addOn.id)) continue;

      if (addOn.type === 'flat') {
        fixedFeeSubtotal += addOn.rate ?? 0;
        selectedFlatAddOns.push(addOn);
      } else if (addOn.type === 'per-guest') {
        perGuestAddOnRate += addOn.rate ?? 0;
        selectedPerGuestAddOns.push(addOn);
      } else if (addOn.type === 'quote') {
        quoteRequiredAddOns.push(addOn);
      }
    }

    const perGuestAddOnSubtotal = effectiveGuestsForAddOns * perGuestAddOnRate;
    return {
      selectedFlatAddOns,
      selectedPerGuestAddOns,
      selectedUnitAddOns,
      quoteRequiredAddOns,
      fixedFeeSubtotal,
      perGuestAddOnRate,
      perGuestAddOnSubtotal,
      unitAddOnSubtotal,
    };
  };

  if (bulkOrderMode) {
    const enteredGuests = showGuestCount
      ? Math.max(1, Math.floor(selection.context.guestCount || 1))
      : 1;
    const bulkQuantities = selection.bulkQuantities ?? {};
    const selectedBulkItems: SelectedBulkLine[] = [];
    let bulkSubtotal = 0;

    for (const item of config.bulkItems ?? []) {
      if (showDietFilter && selection.context.diet === 'veg' && item.diet !== 'veg') {
        continue;
      }
      if (
        showDietFilter &&
        selection.context.diet === 'jain' &&
        (item.diet !== 'veg' || !item.jainAvailable)
      ) {
        continue;
      }

      if (item.variants && item.variants.length > 0) {
        for (const variant of item.variants) {
          const key = `${item.id}::${variant.id}`;
          const rawQty = Number(bulkQuantities[key] ?? 0);
          if (!Number.isFinite(rawQty) || rawQty <= 0) continue;
          const qty = Math.round(rawQty * 100) / 100;
          const unitRate = Math.max(0, Number(variant.rate) || 0);
          const effectiveLabel = variant.priceLabel?.trim() || item.priceLabel?.trim();
          const subtotal = effectiveLabel && unitRate === 0 ? 0 : Math.round(unitRate * qty);
          bulkSubtotal += subtotal;
          selectedBulkItems.push({
            key,
            item,
            variantId: variant.id,
            variantLabel: variant.label,
            unitRate,
            ...(effectiveLabel ? { priceLabel: effectiveLabel } : {}),
            quantity: qty,
            subtotal,
          });
        }
      } else {
        const rawQty = Number(bulkQuantities[item.id] ?? 0);
        if (!Number.isFinite(rawQty) || rawQty <= 0) continue;
        const qty = Math.round(rawQty * 100) / 100;
        const unitRate = Math.max(0, Number(item.rate) || 0);
        const effectiveLabel = item.priceLabel?.trim();
        const subtotal = effectiveLabel && unitRate === 0 ? 0 : Math.round(unitRate * qty);
        bulkSubtotal += subtotal;
        selectedBulkItems.push({
          key: item.id,
          item,
          unitRate,
          ...(effectiveLabel ? { priceLabel: effectiveLabel } : {}),
          quantity: qty,
          subtotal,
        });
      }
    }

    const addOnRes = computeAddOns(enteredGuests);
    const eventDays = config.enableEventDaysMultiplier
      ? Math.max(1, Math.min(30, Math.round(selection.context.eventDays ?? 1)))
      : 1;
    const preTaxSubtotal =
      (bulkSubtotal +
        addOnRes.unitAddOnSubtotal +
        addOnRes.fixedFeeSubtotal) *
        eventDays +
      addOnRes.perGuestAddOnSubtotal;
    const taxAmount = config.taxInclusive ? 0 : preTaxSubtotal * config.taxRate;
    const exactTotal = preTaxSubtotal + taxAmount;

    const variance = Math.max(0.01, Math.min(0.25, config.rangeVariance));
    const rangeLow =
      exactTotal > 0 ? roundToNearest500(exactTotal * (1 - variance)) : 0;
    const rangeHigh =
      exactTotal > 0
        ? Math.max(rangeLow + 500, roundToNearest500(exactTotal * (1 + variance)))
        : 0;

    return {
      enteredGuests,
      minGuests: 1,
      effectiveGuests: enteredGuests,
      isBelowMinGuests: false,
      bulkOrderMode: true,
      bulkSubtotal,
      selectedBulkItems,
      totalBulkCount: selectedBulkItems.length,
      baseRatePerGuest: 0,
      activeSlabLabel: 'Per-item pricing',
      extraDishPerGuest: 0,
      premiumDishPerGuest: 0,
      totalDishSurchargePerGuest: 0,
      foodSubtotal: bulkSubtotal,
      perGuestAddOnRate: addOnRes.perGuestAddOnRate,
      perGuestAddOnSubtotal: addOnRes.perGuestAddOnSubtotal,
      unitAddOnSubtotal: addOnRes.unitAddOnSubtotal,
      fixedFeeSubtotal: addOnRes.fixedFeeSubtotal,
      preTaxSubtotal,
      taxRate: config.taxRate,
      taxInclusive: config.taxInclusive,
      taxAmount,
      exactTotal,
      rangeLow,
      rangeHigh,
      quoteRequiredAddOns: addOnRes.quoteRequiredAddOns,
      selectedFlatAddOns: addOnRes.selectedFlatAddOns,
      selectedPerGuestAddOns: addOnRes.selectedPerGuestAddOns,
      selectedUnitAddOns: addOnRes.selectedUnitAddOns,
      slotBreakdowns: [],
      totalSelectedDishes: selectedBulkItems.length,
      totalAllowedDishes: 0,
      extraDishesCount: 0,
    };
  }

  const isSplitDiet = Boolean(
    showGuestCount &&
      config.allowSplitDietGuests &&
      selection.context.diet === 'veg-nonveg' &&
      (selection.context.vegGuests !== undefined ||
        selection.context.nonVegGuests !== undefined)
  );
  const splitVegGuests = isSplitDiet
    ? Math.max(0, Math.floor(selection.context.vegGuests ?? 0))
    : 0;
  const splitNonVegGuests = isSplitDiet
    ? Math.max(0, Math.floor(selection.context.nonVegGuests ?? 0))
    : 0;

  const enteredGuests = !showGuestCount
    ? 1
    : isSplitDiet
      ? Math.max(1, splitVegGuests + splitNonVegGuests)
      : Math.max(1, Math.floor(selection.context.guestCount || 1));

  const selectedPackages = resolveSelectedPackages(config, selection);
  const pkg = selectedPackages[0];

  if (!pkg) {
    return {
      enteredGuests,
      minGuests: 1,
      effectiveGuests: enteredGuests,
      isBelowMinGuests: false,
      baseRatePerGuest: 0,
      activeSlabLabel: 'Custom quote',
      extraDishPerGuest: 0,
      premiumDishPerGuest: 0,
      totalDishSurchargePerGuest: 0,
      foodSubtotal: 0,
      perGuestAddOnRate: 0,
      perGuestAddOnSubtotal: 0,
      unitAddOnSubtotal: 0,
      fixedFeeSubtotal: 0,
      preTaxSubtotal: 0,
      taxRate: config.taxRate,
      taxInclusive: config.taxInclusive,
      taxAmount: 0,
      exactTotal: 0,
      rangeLow: 0,
      rangeHigh: 0,
      quoteRequiredAddOns: [],
      selectedFlatAddOns: [],
      selectedPerGuestAddOns: [],
      selectedUnitAddOns: [],
      slotBreakdowns: [],
      totalSelectedDishes: 0,
      totalAllowedDishes: 0,
      extraDishesCount: 0,
    };
  }

  const minGuests = Math.max(
    1,
    ...selectedPackages.map((p) => Math.max(1, p.minGuests || 1))
  );
  const effectiveGuests = Math.max(enteredGuests, minGuests);
  const isBelowMinGuests = enteredGuests < minGuests;

  const dishMap = new Map<string, DishItem>(config.dishes.map((d) => [d.id, d]));

  const slotBreakdowns: SlotBreakdown[] = [];
  let baseRatePerGuest = 0;
  let hasUnpricedPackage = false;
  let activeSlabLabel = '';
  let extraDishPerGuest = 0;
  let premiumDishPerGuest = 0;
  let totalSelectedDishes = 0;
  let totalAllowedDishes = 0;
  let hasUnlimitedSlots = false;
  let extraDishesCount = 0;
  let foodSubtotal = 0;
  let firstNonVegPlateRate = 0;

  for (let pIdx = 0; pIdx < selectedPackages.length; pIdx++) {
    const curPkg = selectedPackages[pIdx];
    const slabRes = resolveGuestSlab(curPkg, effectiveGuests);
    if (slabRes.rate <= 0) hasUnpricedPackage = true;
    baseRatePerGuest += slabRes.rate;
    if (pIdx === 0) activeSlabLabel = slabRes.label;

    let pkgExtraDishPerGuest = 0;
    let pkgPremiumDishPerGuest = 0;

    for (const slot of curPkg.slots) {
      const hasEligibleDish = config.dishes.some((d) => {
        if (d.categoryId !== slot.categoryId) return false;
        if (!isDishAllowedInPackage(d, curPkg.id)) return false;
        if (!showDietFilter) return true;
        if (selection.context.diet === 'veg') return d.diet === 'veg';
        if (selection.context.diet === 'jain') return d.diet === 'veg' && d.jainAvailable;
        return true;
      });
      if (!hasEligibleDish) continue;

      const unlimited = isUnlimitedSlotLimit(slot.limit);
      const normalizedLimit = unlimited ? null : Math.max(1, Math.round(slot.limit as number));
      if (unlimited) {
        hasUnlimitedSlots = true;
      } else {
        totalAllowedDishes += normalizedLimit as number;
      }

      const slotSelectedDishes = selection.selectedDishIds
        .map((id) => dishMap.get(id))
        .filter((d): d is DishItem =>
          Boolean(d && d.categoryId === slot.categoryId && isDishAllowedInPackage(d, curPkg.id))
        );

      totalSelectedDishes += slotSelectedDishes.length;

      const extraCount =
        !unlimited && config.dishBoundaryMode === 'paid-upgrade'
          ? Math.max(0, slotSelectedDishes.length - (normalizedLimit as number))
          : 0;
      extraDishesCount += extraCount;

      const slotExtraRate = extraCount * slot.extraDishRate;
      const slotPremiumRate = slotSelectedDishes.reduce(
        (sum, d) => sum + (d.premiumUpgradePerGuest ?? 0),
        0
      );

      pkgExtraDishPerGuest += slotExtraRate;
      pkgPremiumDishPerGuest += slotPremiumRate;
      extraDishPerGuest += slotExtraRate;
      premiumDishPerGuest += slotPremiumRate;

      slotBreakdowns.push({
        categoryId: slot.categoryId,
        label: selectedPackages.length > 1 ? `${curPkg.name} · ${slot.label}` : slot.label,
        shortLabel: slot.shortLabel,
        limit: normalizedLimit,
        selectedDishes: slotSelectedDishes,
        extraCount,
        extraDishRate: slot.extraDishRate,
        extraSurchargePerGuest: slotExtraRate,
        premiumSurchargePerGuest: slotPremiumRate,
      });
    }

    const pkgTotalDishSurcharge = pkgExtraDishPerGuest + pkgPremiumDishPerGuest;
    const pkgNonVegAddOn = Math.max(0, curPkg.nonVegRateAddOn ?? 0);
    const pkgNonVegPlateRate = slabRes.rate + pkgNonVegAddOn;
    if (pIdx === 0) firstNonVegPlateRate = pkgNonVegPlateRate;

    if (isSplitDiet) {
      const splitSum = splitVegGuests + splitNonVegGuests;
      const minShortfall = Math.max(0, effectiveGuests - splitSum);
      foodSubtotal +=
        (splitVegGuests + minShortfall) * (slabRes.rate + pkgTotalDishSurcharge) +
        splitNonVegGuests * (pkgNonVegPlateRate + pkgTotalDishSurcharge);
    } else {
      foodSubtotal += effectiveGuests * (slabRes.rate + pkgTotalDishSurcharge);
    }
  }

  if (selectedPackages.length > 1) {
    activeSlabLabel = `${selectedPackages.length} packages · ${activeSlabLabel}`;
  }

  const totalDishSurchargePerGuest = extraDishPerGuest + premiumDishPerGuest;
  const nonVegPlateRate = firstNonVegPlateRate;

  const addOnRes = computeAddOns(effectiveGuests);

  const preTaxSubtotal =
    foodSubtotal +
    addOnRes.perGuestAddOnSubtotal +
    addOnRes.unitAddOnSubtotal +
    addOnRes.fixedFeeSubtotal;

  const taxAmount = config.taxInclusive ? 0 : preTaxSubtotal * config.taxRate;
  const exactTotal = preTaxSubtotal + taxAmount;

  const variance = Math.max(0.01, Math.min(0.25, config.rangeVariance));
  const rangeLow =
    exactTotal > 0 ? roundToNearest500(exactTotal * (1 - variance)) : 0;
  const rangeHigh =
    exactTotal > 0
      ? Math.max(rangeLow + 500, roundToNearest500(exactTotal * (1 + variance)))
      : 0;

  return {
    enteredGuests,
    minGuests,
    effectiveGuests,
    isBelowMinGuests,
    ...(isSplitDiet
      ? {
          isSplitDiet: true,
          vegGuests: splitVegGuests,
          nonVegGuests: splitNonVegGuests,
          nonVegPlateRate,
        }
      : {}),
    bulkOrderMode: false,
    baseRatePerGuest,
    hasUnpricedPackage,
    activeSlabLabel,
    extraDishPerGuest,
    premiumDishPerGuest,
    totalDishSurchargePerGuest,
    foodSubtotal,
    perGuestAddOnRate: addOnRes.perGuestAddOnRate,
    perGuestAddOnSubtotal: addOnRes.perGuestAddOnSubtotal,
    unitAddOnSubtotal: addOnRes.unitAddOnSubtotal,
    fixedFeeSubtotal: addOnRes.fixedFeeSubtotal,
    preTaxSubtotal,
    taxRate: config.taxRate,
    taxInclusive: config.taxInclusive,
    taxAmount,
    exactTotal,
    rangeLow,
    rangeHigh,
    quoteRequiredAddOns: addOnRes.quoteRequiredAddOns,
    selectedFlatAddOns: addOnRes.selectedFlatAddOns,
    selectedPerGuestAddOns: addOnRes.selectedPerGuestAddOns,
    selectedUnitAddOns: addOnRes.selectedUnitAddOns,
    slotBreakdowns,
    totalSelectedDishes,
    totalAllowedDishes,
    ...(hasUnlimitedSlots ? { hasUnlimitedSlots: true } : {}),
    extraDishesCount,
  };
}

export function computeMultiFunctionGrandTotal(
  config: CatererConfig,
  selection: SelectionState
): {
  entries: Array<{ fn: FunctionPlanTab; estimate: EstimateBreakdown; hasItems: boolean }>;
  activeFunctionCount: number;
  grandExactTotal: number;
  grandRangeLow: number;
  grandRangeHigh: number;
} {
  const fns = config.enableLinearWeddingFlow
    ? buildFunctionsFromLinearDays(config, selection)
    : config.enableMultiFunctionMenus
      ? selection.functions ?? []
      : [];
  if (fns.length === 0) {
    const single = calculateEstimate(config, selection);
    return {
      entries: [],
      activeFunctionCount: config.enableLinearWeddingFlow ? 0 : 1,
      grandExactTotal: single.exactTotal,
      grandRangeLow: single.rangeLow,
      grandRangeHigh: single.rangeHigh,
    };
  }
  const activeId = config.enableLinearWeddingFlow
    ? '__linear__'
    : selection.activeFunctionId ?? fns[0].id;
  const entries = fns.map((fn) => {
    const mergedSelection: SelectionState =
      fn.id === activeId
        ? selection
        : {
            ...selection,
            packageId: fn.packageId || selection.packageId,
            selectedPackageIds: fn.selectedPackageIds,
            orderMode: fn.orderMode ?? selection.orderMode,
            selectedDishIds: fn.selectedDishIds,
            bulkQuantities: fn.bulkQuantities ?? {},
            selectedAddOnIds: fn.selectedAddOnIds,
            context: {
              ...selection.context,
              eventDate: fn.date || selection.context.eventDate,
              mealSlot: fn.mealSlot ?? selection.context.mealSlot,
              guestCount: fn.guestCount || selection.context.guestCount,
              diet: fn.diet || selection.context.diet,
              customCategoryDishes: fn.customCategoryDishes,
            },
          };
    const estimate = calculateEstimate(config, mergedSelection);
    const fnCustomCats = Object.values(mergedSelection.context.customCategoryDishes ?? {}).some(
      (arr) => Array.isArray(arr) && arr.length > 0
    );
    const hasItems =
      estimate.totalSelectedDishes > 0 ||
      fnCustomCats ||
      (estimate.totalBulkCount ?? 0) > 0 ||
      estimate.selectedFlatAddOns.length > 0 ||
      estimate.selectedPerGuestAddOns.length > 0 ||
      estimate.selectedUnitAddOns.length > 0 ||
      estimate.quoteRequiredAddOns.length > 0;
    return {
      fn,
      estimate,
      hasItems,
    };
  });
  const activeEntries = entries.filter((e) => e.hasItems);
  return {
    entries,
    activeFunctionCount: activeEntries.length,
    grandExactTotal: activeEntries.reduce((sum, e) => sum + e.estimate.exactTotal, 0),
    grandRangeLow: activeEntries.reduce((sum, e) => sum + e.estimate.rangeLow, 0),
    grandRangeHigh: activeEntries.reduce((sum, e) => sum + e.estimate.rangeHigh, 0),
  };
}
