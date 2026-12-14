import type {
  AddOnItem,
  CatererConfig,
  DishItem,
  EstimateBreakdown,
  PackageDefinition,
  SelectionState,
  SlotBreakdown,
} from '../types/menuslip';

export function formatINR(amount: number): string {
  const rounded = Math.round(Number.isFinite(amount) ? amount : 0);
  return `₹${rounded.toLocaleString('en-IN')}`;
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

  // Gap fallback: below smallest slab -> smallest slab; otherwise nearest lower slab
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

export function calculateEstimate(
  config: CatererConfig,
  selection: SelectionState
): EstimateBreakdown {
  const enteredGuests = Math.max(1, Math.floor(selection.context.guestCount || 1));
  const pkg =
    config.packages.find((p) => p.id === selection.packageId) ?? config.packages[0];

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

  const minGuests = Math.max(1, pkg.minGuests || 1);
  const effectiveGuests = Math.max(enteredGuests, minGuests);
  const isBelowMinGuests = enteredGuests < minGuests;

  const { rate: baseRatePerGuest, label: activeSlabLabel } = resolveGuestSlab(
    pkg,
    effectiveGuests
  );

  const dishMap = new Map<string, DishItem>(config.dishes.map((d) => [d.id, d]));

  const slotBreakdowns: SlotBreakdown[] = [];
  let extraDishPerGuest = 0;
  let premiumDishPerGuest = 0;
  let totalSelectedDishes = 0;
  let totalAllowedDishes = 0;
  let extraDishesCount = 0;

  for (const slot of pkg.slots) {
    const hasEligibleDish = config.dishes.some((d) => {
      if (d.categoryId !== slot.categoryId) return false;
      if (selection.context.diet === 'veg') return d.diet === 'veg';
      if (selection.context.diet === 'jain') return d.diet === 'veg' && d.jainAvailable;
      return true;
    });
    if (!hasEligibleDish) continue;

    totalAllowedDishes += slot.limit;
    const slotSelectedDishes = selection.selectedDishIds
      .map((id) => dishMap.get(id))
      .filter((d): d is DishItem => Boolean(d && d.categoryId === slot.categoryId));

    totalSelectedDishes += slotSelectedDishes.length;

    const extraCount =
      config.dishBoundaryMode === 'paid-upgrade'
        ? Math.max(0, slotSelectedDishes.length - slot.limit)
        : 0;
    extraDishesCount += extraCount;

    const slotExtraRate = extraCount * slot.extraDishRate;
    const slotPremiumRate = slotSelectedDishes.reduce(
      (sum, d) => sum + (d.premiumUpgradePerGuest ?? 0),
      0
    );

    extraDishPerGuest += slotExtraRate;
    premiumDishPerGuest += slotPremiumRate;

    slotBreakdowns.push({
      categoryId: slot.categoryId,
      label: slot.label,
      shortLabel: slot.shortLabel,
      limit: slot.limit,
      selectedDishes: slotSelectedDishes,
      extraCount,
      extraDishRate: slot.extraDishRate,
      extraSurchargePerGuest: slotExtraRate,
      premiumSurchargePerGuest: slotPremiumRate,
    });
  }

  const totalDishSurchargePerGuest = extraDishPerGuest + premiumDishPerGuest;
  const foodSubtotal =
    effectiveGuests * (baseRatePerGuest + totalDishSurchargePerGuest);

  const selectedFlatAddOns: AddOnItem[] = [];
  const selectedPerGuestAddOns: AddOnItem[] = [];
  const selectedUnitAddOns: Array<{ item: AddOnItem; quantity: number; subtotal: number }> =
    [];
  const quoteRequiredAddOns: AddOnItem[] = [];

  let fixedFeeSubtotal = 0;
  let perGuestAddOnRate = 0;
  let unitAddOnSubtotal = 0;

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

  const perGuestAddOnSubtotal = effectiveGuests * perGuestAddOnRate;
  const preTaxSubtotal =
    foodSubtotal + perGuestAddOnSubtotal + unitAddOnSubtotal + fixedFeeSubtotal;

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
    baseRatePerGuest,
    activeSlabLabel,
    extraDishPerGuest,
    premiumDishPerGuest,
    totalDishSurchargePerGuest,
    foodSubtotal,
    perGuestAddOnRate,
    perGuestAddOnSubtotal,
    unitAddOnSubtotal,
    fixedFeeSubtotal,
    preTaxSubtotal,
    taxRate: config.taxRate,
    taxInclusive: config.taxInclusive,
    taxAmount,
    exactTotal,
    rangeLow,
    rangeHigh,
    quoteRequiredAddOns,
    selectedFlatAddOns,
    selectedPerGuestAddOns,
    selectedUnitAddOns,
    slotBreakdowns,
    totalSelectedDishes,
    totalAllowedDishes,
    extraDishesCount,
  };
}
