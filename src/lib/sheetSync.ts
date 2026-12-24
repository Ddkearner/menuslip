import type {
  CatererConfig,
  EstimateBreakdown,
  EventContext,
  PackageDefinition,
} from '../types/menuslip';
import { formatINR, formatQty } from './calculator';
import { formatDietLabel, formatEventDate } from './whatsapp';

export const GOOGLE_APPS_SCRIPT_CODE = `function doPost(e) {
  try {
    var sheet = SpreadsheetApp.getActiveSpreadsheet().getActiveSheet();
    var data = JSON.parse(e.postData.contents || '{}');

    if (sheet.getLastRow() === 0) {
      sheet.appendRow([
        'Timestamp',
        'Business',
        'Event Date',
        'Meal Slot',
        'Occasion',
        'Location',
        'Guests',
        'Diet',
        'Package / Mode',
        'Estimate',
        'Selected Dishes',
        'Bulk Items',
        'Add-Ons',
        'Extra Functions',
        'Notes / Custom Dish'
      ]);
    }

    sheet.appendRow([
      data.timestamp || new Date().toISOString(),
      data.brandName || '',
      data.eventDate || '',
      data.mealSlot || '',
      data.eventType || '',
      data.locality || '',
      data.guests || '',
      data.diet || '',
      data.packageName || '',
      data.estimate || '',
      data.selectedDishes || '',
      data.bulkItems || '',
      data.addOns || '',
      data.extraFunctions || '',
      data.notes || ''
    ]);

    return ContentService
      .createTextOutput(JSON.stringify({ ok: true }))
      .setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService
      .createTextOutput(JSON.stringify({ ok: false, error: String(err) }))
      .setMimeType(ContentService.MimeType.JSON);
  }
}`;

export function isValidSheetWebhookUrl(url: string): boolean {
  const trimmed = url.trim();
  return !trimmed || /^https:\/\/[^\s]+$/i.test(trimmed);
}

export async function sendSlipToGoogleSheet(
  config: CatererConfig,
  activePackage: PackageDefinition | undefined,
  context: EventContext,
  estimate: EstimateBreakdown
): Promise<void> {
  const webhookUrl = (config.sheetWebhookUrl ?? '').trim();
  if (!webhookUrl || !/^https:\/\//i.test(webhookUrl)) return;

  const dishesText = estimate.slotBreakdowns
    .filter((s) => s.selectedDishes.length > 0)
    .map((s) => `${s.shortLabel || s.label}: ${s.selectedDishes.map((d) => d.name).join(', ')}`)
    .join(' | ');

  const bulkText = (estimate.selectedBulkItems ?? [])
    .map(
      (b) =>
        `${b.item.name}${b.variantLabel ? ` (${b.variantLabel})` : ''} x ${formatQty(b.quantity)} ${b.item.unitLabel}`
    )
    .join(', ');

  const addOnsList = [
    ...estimate.selectedPerGuestAddOns.map((a) => a.name),
    ...estimate.selectedFlatAddOns.map((a) => a.name),
    ...estimate.selectedUnitAddOns.map((u) => `${u.item.name} x${u.quantity}`),
    ...estimate.quoteRequiredAddOns.map((a) => `${a.name} (Quote)`),
  ].join(', ');

  const extraSessionsText = (context.extraSessions ?? [])
    .map((s) => `${s.label || 'Function'} (${s.guests} guests${s.date ? `, ${formatEventDate(s.date)}` : ''})`)
    .join(' | ');

  const estimateSummary =
    config.operatingMode === 'C'
      ? `${formatINR(estimate.rangeLow)} - ${formatINR(estimate.rangeHigh)}`
      : formatINR(estimate.exactTotal);

  const guestsText = estimate.isSplitDiet
    ? `${estimate.enteredGuests} (${estimate.vegGuests ?? 0} Veg + ${estimate.nonVegGuests ?? 0} Non-Veg)`
    : String(estimate.enteredGuests);

  const notesParts = [
    context.notes?.trim() ? `Note: ${context.notes.trim()}` : '',
    context.customDishRequest?.trim() ? `Custom Dish: ${context.customDishRequest.trim()}` : '',
  ]
    .filter(Boolean)
    .join(' | ');

  const payload = {
    timestamp: new Date().toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' }),
    brandName: config.brandName,
    eventDate: context.eventDate ? formatEventDate(context.eventDate) : 'TBD',
    mealSlot: context.mealSlot || '',
    eventType: context.eventType.trim(),
    locality: context.locality.trim(),
    guests: guestsText,
    diet: formatDietLabel(context.diet, false, config.dietOptionLabel),
    packageName: estimate.bulkOrderMode
      ? 'Bulk Order'
      : activePackage?.name || 'Package',
    estimate: estimateSummary,
    selectedDishes: dishesText,
    bulkItems: bulkText,
    addOns: addOnsList,
    extraFunctions: extraSessionsText,
    notes: notesParts,
  };

  try {
    await fetch(webhookUrl, {
      method: 'POST',
      mode: 'no-cors',
      keepalive: true,
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(payload),
    });
  } catch {
    // Non-blocking: never prevent WhatsApp from opening
  }
}

export async function testGoogleSheetConnection(
  webhookUrl: string,
  brandName: string
): Promise<void> {
  const cleanUrl = webhookUrl.trim();
  if (!/^https:\/\//i.test(cleanUrl)) {
    throw new Error('Please enter a valid https:// Google Apps Script Web App URL.');
  }

  await fetch(cleanUrl, {
    method: 'POST',
    mode: 'no-cors',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify({
      timestamp: new Date().toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' }),
      brandName,
      eventDate: formatEventDate(new Date().toISOString().slice(0, 10)),
      mealSlot: 'Dinner',
      eventType: 'Test MenuSlip Sync',
      locality: 'Sample Venue',
      guests: '250',
      diet: 'Pure Veg',
      packageName: 'Sample Package',
      estimate: '₹1,25,000',
      selectedDishes: 'Starters: Paneer Tikka, Haryali Tikki',
      bulkItems: '',
      addOns: 'Live Chaat Counter',
      extraFunctions: '',
      notes: 'Test row sent from MenuSlip /:slug/manage',
    }),
  });
}
