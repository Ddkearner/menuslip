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
  const rounded = Math.round(amount);
  return `₹${rounded.toLocaleString('en-IN')}`;
}

export function roundToNearest500(value: number): number {
  return Math.round(value / 500) * 500;
}

export function resolveGuestSlab(
  pkg: PackageDefinition,
  effectiveGuests: number
): { rate: number; label: string } {
  for (const slab of pkg.slabs) {
    const meetsMin = effectiveGuests >= slab.min;
    const meetsMax = slab.max === null || effectiveGuests <= slab.max;
    if (meetsMin && meetsMax) {
      const label =
        slab.max === null ? `${slab.min}+ guests` : `${slab.min}–${slab.max} guests`;
      return { rate: slab.rate, label };
    }
  }
  const fallback = pkg.slabs[0];
  return {
    rate: fallback.rate,
    label:
      fallback.max === null
        ? `${fallback.min}+ guests`
        : `${fallback.min}–${fallback.max} guests`,
  };
}

export function calculateEstimate(
  config: CatererConfig,
  selection: SelectionState
): EstimateBreakdown {
  const pkg =
    config.packages.find((p) => p.id === selection.packageId) ?? config.packages[0];

  const enteredGuests = Math.max(1, Math.floor(selection.context.guestCount || 1));
  const minGuests = pkg.minGuests;
  const effectiveGuests = Math.max(enteredGuests, minGuests);
  const isBelowMinGuests = enteredGuests < minGuests;

  const { rate: baseRatePerGuest, label: activeSlabLabel } = resolveGuestSlab(
    pkg,
    effectiveGuests
  );

  const dishMap = new Map<string, DishItem>(config.dishes.map((d) => [d.id, d]));

  // Preserve selection order per slot so extra dishes beyond the limit are deterministic
  const selectedIdsSet = new Set(selection.selectedDishIds);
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

  // Silence unused check if needed
  void selectedIdsSet;

  const totalDishSurchargePerGuest = extraDishPerGuest + premiumDishPerGuest;

  // Section 5.4: C_food = G_eff * (R_base(G) + E_dish)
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

  // Section 5.4: C_var = G_eff * V_addon
  const perGuestAddOnSubtotal = effectiveGuests * perGuestAddOnRate;

  // Section 5.4: S_sub = C_food + C_var + C_unit + F_fixed
  const preTaxSubtotal =
    foodSubtotal + perGuestAddOnSubtotal + unitAddOnSubtotal + fixedFeeSubtotal;

  // Section 5.5: Tax (GST) rule
  const taxAmount = config.taxInclusive ? 0 : preTaxSubtotal * config.taxRate;
  const exactTotal = preTaxSubtotal + taxAmount;

  // Section 5.6: Mode C Range Rounding Rule (nearest ₹500)
  const variance = Math.max(0.01, Math.min(0.25, config.rangeVariance));
  const rangeLow = roundToNearest500(exactTotal * (1 - variance));
  const rangeHigh = Math.max(
    rangeLow + 500,
    roundToNearest500(exactTotal * (1 + variance))
  );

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
