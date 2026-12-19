import type {
  CatererConfig,
  DietPreference,
  EstimateBreakdown,
  SelectionState,
} from '../types/menuslip';
import { formatINR, formatQty } from './calculator';
import { isUnlimitedSlotLimit, resolveDietOptionLabel } from './slipSections';
import { configHasNonVegOrEgg } from './urlState';

const MAX_WHATSAPP_ENCODED_LEN = 1850;

export function formatDietLabel(
  diet: DietPreference,
  isHindi = false,
  customDietLabel?: string
): string {
  if (isHindi) {
    if (diet === 'veg') return 'शुद्ध शाकाहारी';
    if (diet === 'jain') return customDietLabel?.trim() || 'जैन';
    return 'सभी (शाकाहारी + मांसाहारी)';
  }
  if (diet === 'veg') return 'Pure Veg';
  if (diet === 'jain') return customDietLabel?.trim() || 'Jain';
  return 'All (Veg + Non-Veg)';
}

export function formatEventDate(isoDate: string): string {
  if (!isoDate) return 'To be decided';
  try {
    const parsed = new Date(`${isoDate}T00:00:00`);
    if (Number.isNaN(parsed.getTime())) return isoDate;
    return parsed.toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  } catch {
    return isoDate;
  }
}

export function buildStructuredSummary(
  config: CatererConfig,
  selection: SelectionState,
  estimate: EstimateBreakdown,
  shareUrl: string,
  forGroupShare = false
): string {
  const pkg =
    config.packages.find((p) => p.id === selection.packageId) ?? config.packages[0];
  const isHindi = config.slipLanguage === 'hi';
  const showGuests = config.slipSections?.showGuestCount !== false;
  const showDiet = config.slipSections?.showDietFilter !== false;
  const showCustomDishRequest = config.slipSections?.showCustomDishRequest !== false;
  const dietOptionLabel = resolveDietOptionLabel(config, isHindi ? 'जैन' : 'Jain');

  const lines: string[] = [];

  lines.push(
    forGroupShare
      ? `*${config.brandName} — ${isHindi ? 'मेनू स्लिप (ग्रुप समीक्षा)' : 'Menu Slip (Group Review)'}*`
      : `*${config.brandName} — ${isHindi ? 'ऑर्डर स्लिप' : 'Menu Slip'}*`
  );
  lines.push('');

  // 1. Event details
  const detailLines: string[] = [];
  if (selection.context.eventType) {
    detailLines.push(`- ${isHindi ? 'अवसर' : 'Occasion'}: ${selection.context.eventType}`);
  }
  if (selection.context.eventDate || (!estimate.bulkOrderMode && showGuests)) {
    const dateDisplay = selection.context.eventDate
      ? formatEventDate(selection.context.eventDate)
      : isHindi
        ? 'तय नहीं'
        : 'To be decided';
    if (selection.context.eventDate) {
      detailLines.push(
        selection.context.mealSlot
          ? `- ${isHindi ? 'तारीख और समय' : 'Date & Meal'}: ${dateDisplay} (${selection.context.mealSlot})`
          : `- ${isHindi ? 'तारीख' : 'Date'}: ${dateDisplay}`
      );
    } else {
      detailLines.push(`- ${isHindi ? 'तारीख' : 'Date'}: ${dateDisplay}`);
    }
  }
  if (selection.context.locality.trim() || (!estimate.bulkOrderMode && showGuests)) {
    detailLines.push(
      `- ${isHindi ? 'पता' : 'Area'}: ${selection.context.locality.trim() || (isHindi ? 'तय नहीं' : 'To be confirmed')}`
    );
  }
  if (showGuests) {
    if (estimate.isSplitDiet) {
      detailLines.push(
        `- ${isHindi ? 'मेहमान' : 'Guests'}: ${estimate.enteredGuests} (${estimate.vegGuests ?? 0} ${isHindi ? 'शाकाहारी' : 'Veg'} + ${estimate.nonVegGuests ?? 0} ${isHindi ? 'मांसाहारी' : 'Non-Veg'})${
          estimate.isBelowMinGuests
            ? ` [${isHindi ? 'न्यूनतम' : 'Min billing'}: ${estimate.minGuests}]`
            : ''
        }`
      );
    } else {
      detailLines.push(
        `- ${isHindi ? 'मेहमान' : 'Guests'}: ${estimate.enteredGuests}${
          !estimate.bulkOrderMode && estimate.isBelowMinGuests
            ? ` (${isHindi ? 'न्यूनतम बिलिंग' : 'Minimum billing'}: ${estimate.minGuests})`
            : ''
        }`
      );
    }
  }
  if (showDiet) {
    const hasNonVegOrEgg = configHasNonVegOrEgg(config);
    const effectiveDiet: DietPreference =
      !hasNonVegOrEgg && selection.context.diet === 'veg-nonveg'
        ? 'veg'
        : selection.context.diet;
    detailLines.push(
      `- ${isHindi ? 'भोजन' : 'Diet'}: ${formatDietLabel(effectiveDiet, isHindi, dietOptionLabel)}`
    );
  }
  if (selection.context.notes?.trim()) {
    detailLines.push(`- ${isHindi ? 'विशेष निर्देश' : 'Notes'}: ${selection.context.notes.trim()}`);
  }
  if (detailLines.length > 0) {
    lines.push(isHindi ? '*विवरण*' : '*Event Details*');
    lines.push(...detailLines);
  }

  // Optional multi-function wedding/event sessions
  const extraSessions = (selection.context.extraSessions ?? []).filter((s) =>
    s.label.trim()
  );
  if (extraSessions.length > 0) {
    lines.push('');
    lines.push(isHindi ? '*अन्य समारोह / भोजन*' : '*Additional Functions / Meals*');
    for (const s of extraSessions) {
      const sDate = s.date ? formatEventDate(s.date) : isHindi ? 'तारीख तय नहीं' : 'Date TBD';
      const sMeal = s.mealSlot ? ` (${s.mealSlot})` : '';
      const sGuests = showGuests ? ` — ${s.guests}` : '';
      lines.push(`- ${s.label.trim()}: ${sDate}${sMeal}${sGuests}`);
    }
  }
  if (detailLines.length > 0 || extraSessions.length > 0) {
    lines.push('');
  }

  // 2 & 3. Either Per-Product / Bulk Order OR Per-Plate Package & Dishes
  if (estimate.bulkOrderMode) {
    lines.push(isHindi ? '*चुने गए आइटम*' : '*Selected Items*');
    const items = estimate.selectedBulkItems ?? [];
    if (items.length === 0) {
      lines.push(isHindi ? '- कॉल पर तय करें' : '- Open (decide on call)');
    } else {
      for (const entry of items) {
        const variantStr = entry.variantLabel ? ` (${entry.variantLabel})` : '';
        const tags: string[] = [];
        if (entry.item.diet === 'non-veg') tags.push(isHindi ? 'मांसाहारी' : 'Non-Veg');
        if (entry.item.diet === 'egg') tags.push(isHindi ? 'अंडा' : 'Egg');
        if (showDiet && selection.context.diet === 'jain' && entry.item.jainAvailable) {
          tags.push(dietOptionLabel);
        }
        const tagStr = tags.length > 0 ? ` [${tags.join(', ')}]` : '';
        const hasMrpOnly = Boolean(entry.priceLabel && entry.unitRate === 0);
        const priceStr =
          config.operatingMode === 'A'
            ? hasMrpOnly
              ? ` (${entry.priceLabel})`
              : entry.subtotal > 0
                ? ` (${formatINR(entry.subtotal)})`
                : ''
            : '';
        const unitStr =
          !entry.variantLabel && entry.item.unitLabel.trim()
            ? ` ${entry.item.unitLabel.trim()}`
            : '';
        lines.push(
          `- ${entry.item.name}${variantStr}${tagStr}: ${formatQty(entry.quantity)}${unitStr}${priceStr}`
        );
      }
    }
  } else {
    if (pkg) {
      lines.push(
        isHindi
          ? `*पैकेज:* ${pkg.name} (${pkg.serviceDuration})`
          : `*Package:* ${pkg.name} (${pkg.serviceDuration} service)`
      );
      if (pkg.fixedItems && pkg.fixedItems.length > 0) {
        lines.push(
          isHindi
            ? `*पैकेज में शामिल:* ${pkg.fixedItems.join(', ')}`
            : `*Always Included:* ${pkg.fixedItems.join(', ')}`
        );
      }
      lines.push('');
    }

    lines.push(isHindi ? '*चुने गए व्यंजन*' : '*Selected Dishes*');
    for (const slot of estimate.slotBreakdowns) {
      const unlimited = isUnlimitedSlotLimit(slot.limit);
      const numericLimit = unlimited ? 0 : (slot.limit as number);
      const openSlots = unlimited ? 0 : Math.max(0, numericLimit - slot.selectedDishes.length);
      const statusNote = unlimited
        ? `${slot.selectedDishes.length} ${isHindi ? 'चुने गए' : 'selected'}`
        : slot.extraCount > 0
          ? `${slot.selectedDishes.length}/${numericLimit} (+${slot.extraCount} ${isHindi ? 'अतिरिक्त' : 'extra'})`
          : openSlots > 0
            ? `${slot.selectedDishes.length}/${numericLimit} — ${
                isHindi
                  ? `${openSlots} बाकी, कॉल पर तय करें`
                  : `${openSlots} open, decide on call`
              }`
            : `${slot.selectedDishes.length}/${numericLimit}`;

      lines.push(`${slot.label} (${statusNote}):`);

      if (slot.selectedDishes.length === 0) {
        lines.push(isHindi ? '  - कॉल पर तय करें' : '  - Open (decide on call)');
      } else {
        for (const dish of slot.selectedDishes) {
          const tags: string[] = [];
          if (dish.diet === 'non-veg') tags.push(isHindi ? 'मांसाहारी' : 'Non-Veg');
          if (dish.diet === 'egg') tags.push(isHindi ? 'अंडा' : 'Egg');
          if (showDiet && selection.context.diet === 'jain' && dish.jainAvailable) {
            tags.push(dietOptionLabel);
          }
          if (dish.premiumUpgradePerGuest && config.operatingMode === 'A') {
            tags.push(`+${formatINR(dish.premiumUpgradePerGuest)}/${isHindi ? 'व्यक्ति' : 'pax'}`);
          } else if (dish.premiumUpgradePerGuest) {
            tags.push(isHindi ? 'प्रीमियम' : 'Premium');
          }
          const suffix = tags.length > 0 ? ` [${tags.join(', ')}]` : '';
          lines.push(`  - ${dish.name}${suffix}`);
        }
      }
    }
  }

  // Optional custom / off-menu dish request
  const customDish = selection.context.customDishRequest?.trim();
  if (showCustomDishRequest && customDish) {
    lines.push('');
    lines.push(
      isHindi
        ? `*अन्य / कस्टम व्यंजन अनुरोध:* ${customDish}`
        : `*Other / Custom Dish Request:* ${customDish}`
    );
  }

  // 4. Add-Ons and Unpriced Requests
  const hasAddOns =
    estimate.selectedFlatAddOns.length > 0 ||
    estimate.selectedPerGuestAddOns.length > 0 ||
    estimate.selectedUnitAddOns.length > 0 ||
    estimate.quoteRequiredAddOns.length > 0;

  if (hasAddOns) {
    lines.push('');
    lines.push(isHindi ? '*अतिरिक्त सेवाएं*' : '*Setup & Add-Ons*');
    for (const item of estimate.selectedFlatAddOns) {
      lines.push(
        config.operatingMode === 'A' && item.rate
          ? `- ${item.name} (${formatINR(item.rate)})`
          : `- ${item.name}`
      );
    }
    for (const item of estimate.selectedPerGuestAddOns) {
      lines.push(
        config.operatingMode === 'A' && item.rate
          ? `- ${item.name} (+${formatINR(item.rate)}/${isHindi ? 'व्यक्ति' : 'pax'})`
          : `- ${item.name}`
      );
    }
    for (const entry of estimate.selectedUnitAddOns) {
      lines.push(
        config.operatingMode === 'A'
          ? `- ${entry.item.name} x ${entry.quantity} (${formatINR(entry.subtotal)})`
          : `- ${entry.item.name} x ${entry.quantity}`
      );
    }
    for (const item of estimate.quoteRequiredAddOns) {
      lines.push(`- ${item.name} — ${isHindi ? 'कोटेशन आवश्यक' : 'Quote Required'}`);
    }
  }

  // 5. Reference Estimate (Mode A or Mode C only; hidden in Mode B)
  lines.push('');
  if (config.operatingMode === 'A') {
    const unpricedSuffix =
      estimate.quoteRequiredAddOns.length > 0
        ? isHindi
          ? ' + अन्य सेवाएं (कॉल पर तय)'
          : ' + Transport / Custom Add-Ons (confirmed on call)'
        : '';
    const taxLabel =
      config.taxInclusive
        ? isHindi
          ? ' (GST सहित)'
          : ' (Includes GST)'
        : config.taxRate > 0
          ? isHindi
            ? ` (${Math.round(config.taxRate * 100)}% GST सहित)`
            : ` (incl. ${Math.round(config.taxRate * 100)}% GST)`
          : '';
    const hasMrpLines = (estimate.selectedBulkItems ?? []).some(
      (l) => l.priceLabel && l.unitRate === 0
    );
    const mrpNote = hasMrpLines ? ` + ${isHindi ? 'MRP आइटम' : 'MRP items'}` : '';
    if (estimate.exactTotal > 0) {
      lines.push(
        `*${isHindi ? 'अनुमानित कुल' : 'Approx. Total'}:* ${formatINR(estimate.exactTotal)}${taxLabel}${mrpNote}${unpricedSuffix}`
      );
    } else if (hasMrpLines) {
      lines.push(
        `*${isHindi ? 'अनुमानित कुल' : 'Approx. Total'}:* ${isHindi ? 'MRP के अनुसार' : 'As per MRP'}${unpricedSuffix}`
      );
    } else {
      lines.push(
        isHindi
          ? '*रेट अनुरोध:* कृपया इस चयन के लिए रेट बताएं।'
          : '*Quote Request:* Please share pricing for this selection.'
      );
    }
  } else if (config.operatingMode === 'C') {
    const unpricedSuffix =
      estimate.quoteRequiredAddOns.length > 0
        ? isHindi
          ? ' + अन्य सेवाएं (कॉल पर तय)'
          : ' + Transport / Custom Add-Ons (confirmed on call)'
        : '';
    lines.push(
      `*${isHindi ? 'अनुमानित रेंज' : 'Approx. Range'}:* ${formatINR(estimate.rangeLow)} – ${formatINR(estimate.rangeHigh)}${unpricedSuffix}`
    );
  } else {
    lines.push(
      isHindi
        ? '*रेट अनुरोध:* कृपया इस चयन के लिए रेट बताएं।'
        : '*Quote Request:* Please share pricing for this selection.'
    );
  }

  if (config.disclaimer) {
    lines.push(`_${config.disclaimer}_`);
  }

  // 6. Editable slip link
  lines.push('');
  lines.push(
    forGroupShare
      ? `${isHindi ? 'स्लिप खोलें या बदलें' : 'Open or edit this slip'}: ${shareUrl}`
      : `${isHindi ? 'स्लिप लिंक' : 'Open / edit slip link'}: ${shareUrl}`
  );

  return lines.join('\n');
}

function fitMessageToWhatsAppLimit(message: string): string {
  if (encodeURIComponent(message).length <= MAX_WHATSAPP_ENCODED_LEN) {
    return message;
  }

  const lines = message.split('\n');
  const linkLine = lines[lines.length - 1] ?? '';
  const tailNote = '\n… (open link below for full selection)\n\n' + linkLine;
  const tailEncodedLen = encodeURIComponent(tailNote).length;
  const budget = Math.max(200, MAX_WHATSAPP_ENCODED_LEN - tailEncodedLen);

  const kept: string[] = [];
  for (let i = 0; i < lines.length - 1; i++) {
    const candidate = [...kept, lines[i]].join('\n');
    if (encodeURIComponent(candidate).length > budget) {
      break;
    }
    kept.push(lines[i]);
  }

  const combined = `${kept.join('\n')}${tailNote}`;
  if (encodeURIComponent(combined).length <= MAX_WHATSAPP_ENCODED_LEN) {
    return combined;
  }

  // Extreme fallback if share URL itself is huge
  let trimmed = message;
  while (
    trimmed.length > 100 &&
    encodeURIComponent(trimmed).length > MAX_WHATSAPP_ENCODED_LEN
  ) {
    trimmed = trimmed.slice(0, Math.floor(trimmed.length * 0.85));
  }
  return trimmed;
}

export function normalizeWhatsAppDigits(whatsappNumber: string): string {
  const rawDigits = whatsappNumber.replace(/[^\d]/g, '');
  if (rawDigits.length === 10 && /^[6-9]/.test(rawDigits)) {
    return `91${rawDigits}`;
  }
  return rawDigits;
}

export function buildCatererWhatsAppHref(
  whatsappNumber: string,
  message: string
): string {
  const digits = normalizeWhatsAppDigits(whatsappNumber);
  const safeMessage = fitMessageToWhatsAppLimit(message);
  return `https://wa.me/${digits}?text=${encodeURIComponent(safeMessage)}`;
}

export function buildGroupWhatsAppShareHref(message: string): string {
  const safeMessage = fitMessageToWhatsAppLimit(message);
  return `https://wa.me/?text=${encodeURIComponent(safeMessage)}`;
}
