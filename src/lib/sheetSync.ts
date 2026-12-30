import type {
  CatererConfig,
  EstimateBreakdown,
  EventContext,
  PackageDefinition,
} from '../types/menuslip';
import { formatINR, formatQty } from './calculator';
import { extractLegacyCustomFields, resolveCustomerFormConfig } from './customerForm';
import { formatDietLabel, formatEventDate } from './whatsapp';

export const GOOGLE_APPS_SCRIPT_CODE = `function doPost(e) {
  try {
    var sheet = SpreadsheetApp.getActiveSpreadsheet().getActiveSheet();
    var raw = (e && e.postData && e.postData.contents) ? e.postData.contents : '{}';
    var data = JSON.parse(raw);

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

export function sendSlipToGoogleSheet(
  config: CatererConfig,
  activePackage: PackageDefinition | undefined,
  context: EventContext,
  estimate: EstimateBreakdown
): void {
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

  const customFieldNotes = extractLegacyCustomFields(
    resolveCustomerFormConfig(config).fields
  )
    .map((f) => {
      const val = (context.customFieldValues?.[f.id] ?? '').trim();
      return val ? `${f.label}: ${val}` : '';
    })
    .filter(Boolean);

  const notesParts = [
    ...customFieldNotes,
    context.notes?.trim() ? `Note: ${context.notes.trim()}` : '',
    context.customDishRequest?.trim() ? `Custom Dish: ${context.customDishRequest.trim()}` : '',
  ]
    .filter(Boolean)
    .join(' | ');

  const bodyStr = JSON.stringify({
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
  });

  // Use sendBeacon first (guaranteed delivery across WhatsApp tab/app redirect)
  if (typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function') {
    try {
      const ok = navigator.sendBeacon(
        webhookUrl,
        new Blob([bodyStr], { type: 'text/plain;charset=utf-8' })
      );
      if (ok) return;
    } catch {
      // Fall through to fetch
    }
  }

  fetch(webhookUrl, {
    method: 'POST',
    mode: 'no-cors',
    keepalive: true,
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: bodyStr,
  }).catch(() => {});
}

export async function testGoogleSheetConnection(
  webhookUrl: string,
  brandName: string
): Promise<void> {
  const cleanUrl = webhookUrl.trim();
  if (!/^https:\/\//i.test(cleanUrl)) {
    throw new Error('Please enter a valid https:// Google Apps Script Web App URL.');
  }
  if (cleanUrl.endsWith('/dev')) {
    throw new Error(
      'You pasted the /dev test URL. Please deploy as Web App and paste the /exec URL.'
    );
  }

  const res = await fetch(cleanUrl, {
    method: 'POST',
    redirect: 'follow',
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

  if (!res.ok) {
    throw new Error(
      `Google Sheet returned HTTP ${res.status}. Make sure Apps Script was saved and deployed with "Who has access: Anyone".`
    );
  }

  const text = await res.text();
  try {
    const parsed = JSON.parse(text) as { ok?: boolean; error?: string };
    if (!parsed.ok) {
      throw new Error(parsed.error || 'Apps Script returned an error.');
    }
  } catch (err) {
    if (err instanceof Error && err.message !== 'Apps Script returned an error.') {
      throw new Error(
        'Script returned HTML instead of JSON. In Apps Script, verify: (1) You saved the script before deploying, and (2) "Who has access" is set to "Anyone".'
      );
    }
    throw err;
  }
}
