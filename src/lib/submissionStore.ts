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
import { formatINR, formatQty } from './calculator';
import { extractLegacyCustomFields, resolveCustomerFormConfig } from './customerForm';
import { formatDietLabel, formatEventDate } from './whatsapp';
import type {
  CatererConfig,
  EstimateBreakdown,
  EventContext,
  MenuSlipSubmission,
  PackageDefinition,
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
  code: string
): MenuSlipSubmission {
  const guestsText = estimate.isSplitDiet
    ? `${estimate.enteredGuests} (${estimate.vegGuests ?? 0} Veg + ${estimate.nonVegGuests ?? 0} Non-Veg)`
    : `${estimate.enteredGuests} Guests`;

  const estimateText =
    config.operatingMode === 'C'
      ? `${formatINR(estimate.rangeLow)} - ${formatINR(estimate.rangeHigh)}`
      : config.operatingMode === 'A' && estimate.exactTotal > 0
        ? formatINR(estimate.exactTotal)
        : 'Rate on Request';

  const categories = estimate.slotBreakdowns
    .filter((s) => s.selectedDishes.length > 0)
    .map((s) => ({
      label: s.label || s.shortLabel || 'Selected Items',
      dishes: s.selectedDishes.map((d) => ({
        name: d.name,
        diet: d.diet,
        ...(d.imageUrl ? { imageUrl: d.imageUrl } : {}),
      })),
    }));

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
    displayPhone: config.displayPhone || config.whatsappNumber,
    whatsappNumber: config.whatsappNumber,
    brandLogoUrl:
      config.brandLogoUrl && config.brandLogoUrl !== 'media:logo'
        ? config.brandLogoUrl
        : '',
    eventType: context.eventType.trim() || 'Catering Event',
    eventDate: context.eventDate ? formatEventDate(context.eventDate) : 'To be decided',
    mealSlot: context.mealSlot || '',
    locality: context.locality.trim(),
    guestsText,
    dietLabel: formatDietLabel(context.diet, false, config.dietOptionLabel),
    packageName: estimate.bulkOrderMode
      ? 'Bulk / Individual Order'
      : activePackage?.name || 'Custom Package',
    estimateText,
    extraFunctions,
    categories,
    bulkItems,
    addOns,
    customFields,
    customDishRequest: context.customDishRequest?.trim() || '',
    notes: context.notes?.trim() || '',
    disclaimer: config.disclaimer?.trim() || '',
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
