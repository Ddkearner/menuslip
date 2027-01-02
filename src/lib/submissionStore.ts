import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  orderBy,
  query,
  setDoc,
} from 'firebase/firestore';
import { db } from './firebase';
import {
  computeMultiFunctionGrandTotal,
  formatINR,
  formatQty,
  resolveSelectedPackages,
} from './calculator';
import { extractLegacyCustomFields, resolveCustomerFormConfig } from './customerForm';
import { formatDietLabel, formatEventDate } from './whatsapp';
import type {
  CatererConfig,
  EstimateBreakdown,
  EventContext,
  MenuSlipSubmission,
  PackageDefinition,
  SelectionState,
} from '../types/menuslip';

export function generateMenuCode(): string {
  const num = Math.floor(1000 + Math.random() * 9000);
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const c1 = chars[Math.floor(Math.random() * chars.length)];
  const c2 = chars[Math.floor(Math.random() * chars.length)];
  return `MS-${num}${c1}${c2}`;
}

export function buildSubmissionPayload(
  slug: string,
  config: CatererConfig,
  activePackage: PackageDefinition | undefined,
  context: EventContext,
  estimate: EstimateBreakdown,
  code: string,
  selection?: SelectionState
): MenuSlipSubmission {
  const multi = selection ? computeMultiFunctionGrandTotal(config, selection) : null;
  const hasMultiFunctions = Boolean(
    multi &&
      (config.enableLinearWeddingFlow
        ? multi.entries.length >= 1
        : multi.entries.length > 1)
  );
  const guestsText =
    config.enableLinearWeddingFlow ||
    config.slipSections?.showGuestCount === false ||
    config.businessType === 'tent-decor'
      ? ''
      : estimate.isSplitDiet
        ? `${estimate.enteredGuests} (${estimate.vegGuests ?? 0} Veg + ${estimate.nonVegGuests ?? 0} Non-Veg)`
        : `${estimate.enteredGuests} Guests`;

  const effExact = hasMultiFunctions ? multi!.grandExactTotal : estimate.exactTotal;
  const effLow = hasMultiFunctions ? multi!.grandRangeLow : estimate.rangeLow;
  const effHigh = hasMultiFunctions ? multi!.grandRangeHigh : estimate.rangeHigh;

  const estimateText =
    config.operatingMode === 'C' && effHigh > 0
      ? `${formatINR(effLow)} - ${formatINR(effHigh)}`
      : config.operatingMode === 'A' && effExact > 0
        ? formatINR(effExact)
        : '';

  const functionPlans = hasMultiFunctions
    ? multi!.entries
        .filter((e) => e.hasItems)
        .map(({ fn, estimate: fnEst }) => {
          const fnPkgs = resolveSelectedPackages(config, {
            packageId: fn.packageId || selection?.packageId || '',
            selectedPackageIds:
              fn.id === (selection?.activeFunctionId ?? multi!.entries[0]?.fn.id)
                ? selection?.selectedPackageIds
                : fn.selectedPackageIds,
          });
          const fnPkgName = fnPkgs.map((p) => p.name).join(' + ');
          return {
            label: fn.label,
            ...(fn.date ? { date: formatEventDate(fn.date) } : {}),
            ...(fn.mealSlot ? { mealSlot: fn.mealSlot } : {}),
            guests: fnEst.enteredGuests,
            ...(fnPkgName ? { packageName: fnPkgName } : {}),
            estimateText:
              config.operatingMode === 'C' && fnEst.rangeHigh > 0
                ? `${formatINR(fnEst.rangeLow)} - ${formatINR(fnEst.rangeHigh)}`
                : config.operatingMode === 'A' && fnEst.exactTotal > 0
                  ? formatINR(fnEst.exactTotal)
                  : '',
            categories: fnEst.slotBreakdowns
              .map((s) => {
                const fnCustomMap =
                  (fn.id === (selection?.activeFunctionId ?? multi!.entries[0]?.fn.id)
                    ? context.customCategoryDishes
                    : fn.customCategoryDishes) ?? {};
                const extras = Object.entries(fnCustomMap)
                  .filter(([k]) => k === s.categoryId || k.endsWith(`::${s.categoryId}`))
                  .flatMap(([, arr]) => arr);
                return {
                  label: s.label || s.shortLabel || 'Selected Items',
                  dishes: [
                    ...s.selectedDishes.map((d) => ({
                      name: d.name,
                      diet: d.diet,
                      ...(d.imageUrl ? { imageUrl: d.imageUrl } : {}),
                    })),
                    ...extras.map((extraName) => ({
                      name: `${extraName} (Extra)`,
                      diet: 'veg' as const,
                    })),
                  ],
                };
              })
              .filter((c) => c.dishes.length > 0),
            bulkItems: (fnEst.selectedBulkItems ?? []).map((b) => {
              const customSpec = (context.customFieldValues?.[`item:${b.item.id}`] ?? '').trim();
              return {
                label: `${b.item.name}${b.variantLabel ? ` (${b.variantLabel})` : ''}${customSpec ? ` [${customSpec}]` : ''}`,
                quantityText: `${formatQty(b.quantity)} ${b.item.unitLabel}`,
                ...(b.item.imageUrl ? { imageUrl: b.item.imageUrl } : {}),
              };
            }),
          };
        })
    : undefined;

  const singleCustomMap = context.customCategoryDishes ?? {};
  const categories = estimate.slotBreakdowns
    .map((s) => {
      const extras = Object.entries(singleCustomMap)
        .filter(([k]) => k === s.categoryId || k.endsWith(`::${s.categoryId}`))
        .flatMap(([, arr]) => arr);
      return {
        label: s.label || s.shortLabel || 'Selected Items',
        dishes: [
          ...s.selectedDishes.map((d) => ({
            name: d.name,
            diet: d.diet,
            ...(d.imageUrl ? { imageUrl: d.imageUrl } : {}),
          })),
          ...extras.map((extraName) => ({
            name: `${extraName} (Extra)`,
            diet: 'veg' as const,
          })),
        ],
      };
    })
    .filter((c) => c.dishes.length > 0);

  const bulkItems = (estimate.selectedBulkItems ?? []).map((b) => {
    const customSpec = (context.customFieldValues?.[`item:${b.item.id}`] ?? '').trim();
    return {
      label: `${b.item.name}${b.variantLabel ? ` (${b.variantLabel})` : ''}${customSpec ? ` [${customSpec}]` : ''}`,
      quantityText: `${formatQty(b.quantity)} ${b.item.unitLabel}`,
      ...(b.item.imageUrl ? { imageUrl: b.item.imageUrl } : {}),
    };
  });

  const addOns = [
    ...estimate.selectedPerGuestAddOns.map((a) => a.name),
    ...estimate.selectedFlatAddOns.map((a) => a.name),
    ...estimate.selectedUnitAddOns.map((u) => `${u.item.name} x${u.quantity}`),
    ...estimate.quoteRequiredAddOns.map((a) => `${a.name} (Quote)`),
  ];

  const extraFunctions = (context.extraSessions ?? []).map(
    (s) =>
      `${s.label || 'Additional Function'}: ${s.guests} Guests${
        s.date ? ` · ${formatEventDate(s.date)}` : ''
      }${s.mealSlot ? ` (${s.mealSlot})` : ''}`
  );

  const customValues = context.customFieldValues ?? {};
  const customFields = extractLegacyCustomFields(
    resolveCustomerFormConfig(config).fields
  )
    .map((f) => ({
      label: f.label.trim(),
      value: (customValues[f.id] ?? '').trim(),
    }))
    .filter((item) => item.label && item.value);

  return {
    code,
    slug,
    brandName: config.brandName,
    city: config.city,
    headerTagline: config.headerTagline?.trim() || '',
    ...(config.headerCredentials && config.headerCredentials.length > 0
      ? { headerCredentials: config.headerCredentials }
      : {}),
    ...(config.headerCustomButtons && config.headerCustomButtons.length > 0
      ? { headerCustomButtons: config.headerCustomButtons }
      : {}),
    ...(config.isPureVeg ? { isPureVeg: true } : {}),
    ...(config.pdfLetterhead ? { pdfLetterhead: config.pdfLetterhead } : {}),
    displayPhone: config.displayPhone || config.whatsappNumber,
    whatsappNumber: config.whatsappNumber,
    brandLogoUrl:
      config.brandLogoUrl && config.brandLogoUrl !== 'media:logo'
        ? config.brandLogoUrl
        : '',
    eventType: context.eventType.trim(),
    eventDate: context.eventDate ? formatEventDate(context.eventDate) : '',
    mealSlot: context.mealSlot || '',
    locality: context.locality.trim(),
    guestsText,
    dietLabel:
      config.slipSections?.showDietFilter === false || config.businessType === 'tent-decor'
        ? ''
        : formatDietLabel(context.diet, false, config.dietOptionLabel),
    packageName:
      config.enableLinearWeddingFlow ||
      config.slipSections?.showPackages === false ||
      estimate.bulkOrderMode
        ? ''
        : activePackage?.name || '',
    estimateText,
    extraFunctions,
    categories,
    bulkItems,
    addOns,
    customFields,
    customDishRequest: context.customDishRequest?.trim() || '',
    notes: context.notes?.trim() || '',
    disclaimer: config.disclaimer?.trim() || '',
    ...(config.enableHindiPdf ? { enableHindiPdf: true } : {}),
    ...(config.businessType ? { businessType: config.businessType } : {}),
    ...(config.enableEventDaysMultiplier && (context.eventDays ?? 1) > 1
      ? { eventDays: context.eventDays }
      : {}),
    ...(context.selectedThemeSwatch ? { selectedThemeSwatch: context.selectedThemeSwatch } : {}),
    ...(functionPlans && functionPlans.length > 0 ? { functionPlans } : {}),
    ...(config.showBookingTerms && config.bookingTerms
      ? { bookingTerms: config.bookingTerms }
      : {}),
    createdAtMs: Date.now(),
  };
}

export async function saveMenuSubmission(
  submission: MenuSlipSubmission
): Promise<{ saved: boolean; error?: string }> {
  try {
    const cleanSlug = submission.slug.trim();
    const cleanCode = submission.code.trim();
    await setDoc(doc(db, 'caterers', cleanSlug, 'submissions', cleanCode), submission);
    return { saved: true };
  } catch (err) {
    return {
      saved: false,
      error: err instanceof Error ? err.message : 'Could not save submission to cloud.',
    };
  }
}

export async function fetchMenuSubmission(
  slug: string,
  code: string
): Promise<MenuSlipSubmission | null> {
  const cleanSlug = slug.trim();
  const cleanCode = code.trim();
  if (!cleanSlug || !cleanCode) return null;
  const snap = await getDoc(doc(db, 'caterers', cleanSlug, 'submissions', cleanCode));
  if (!snap.exists()) return null;
  return snap.data() as MenuSlipSubmission;
}

export async function listMenuSubmissions(slug: string): Promise<MenuSlipSubmission[]> {
  const cleanSlug = slug.trim();
  if (!cleanSlug) return [];
  const q = query(
    collection(db, 'caterers', cleanSlug, 'submissions'),
    orderBy('createdAtMs', 'desc')
  );
  const snap = await getDocs(q);
  return snap.docs.map((d) => d.data() as MenuSlipSubmission);
}

export async function deleteMenuSubmission(slug: string, code: string): Promise<void> {
  await deleteDoc(doc(db, 'caterers', slug.trim(), 'submissions', code.trim()));
}
