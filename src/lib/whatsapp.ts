import type {
  CatererConfig,
  DietPreference,
  EstimateBreakdown,
  SelectionState,
} from '../types/menuslip';
import { formatINR, formatQty } from './calculator';
import { configHasNonVegOrEgg } from './urlState';

const MAX_WHATSAPP_ENCODED_LEN = 1850;

export function formatDietLabel(diet: DietPreference): string {
  if (diet === 'veg') return 'Pure Veg';
  if (diet === 'jain') return 'Jain';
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

  const lines: string[] = [];

  lines.push(
    forGroupShare
      ? `*${config.brandName} — Menu Slip (Group Review)*`
      : `*${config.brandName} — Catering Menu Slip*`
  );
  lines.push('');

  // 1. Event details
  lines.push('*Event Details*');
  if (selection.context.eventType) {
    lines.push(`- Occasion: ${selection.context.eventType}`);
  }
  const dateDisplay = formatEventDate(selection.context.eventDate);
  lines.push(
    selection.context.mealSlot
      ? `- Date & Meal: ${dateDisplay} (${selection.context.mealSlot})`
      : `- Date: ${dateDisplay}`
  );
  lines.push(
    `- Area: ${selection.context.locality.trim() || 'To be confirmed'}`
  );
  if (estimate.isSplitDiet) {
    lines.push(
      `- Guests: ${estimate.enteredGuests} pax (${estimate.vegGuests ?? 0} Veg + ${estimate.nonVegGuests ?? 0} Non-Veg)${
        estimate.isBelowMinGuests
          ? ` [Min billing: ${estimate.minGuests} pax]`
          : ''
      }`
    );
  } else {
    lines.push(
      `- Guests: ${estimate.enteredGuests} pax${
        !estimate.bulkOrderMode && estimate.isBelowMinGuests
          ? ` (Minimum billing: ${estimate.minGuests} pax)`
          : ''
      }`
    );
  }
  const hasNonVegOrEgg = configHasNonVegOrEgg(config);
  const effectiveDiet: DietPreference =
    !hasNonVegOrEgg && selection.context.diet === 'veg-nonveg'
      ? 'veg'
      : selection.context.diet;
  lines.push(`- Diet: ${formatDietLabel(effectiveDiet)}`);
  if (selection.context.notes?.trim()) {
    lines.push(`- Notes: ${selection.context.notes.trim()}`);
  }

  // Optional multi-function wedding/event sessions
  const extraSessions = (selection.context.extraSessions ?? []).filter((s) =>
    s.label.trim()
  );
  if (extraSessions.length > 0) {
    lines.push('');
    lines.push('*Additional Functions / Meals*');
    for (const s of extraSessions) {
      const sDate = s.date ? formatEventDate(s.date) : 'Date TBD';
      const sMeal = s.mealSlot ? ` (${s.mealSlot})` : '';
      lines.push(`- ${s.label.trim()}: ${sDate}${sMeal} — ${s.guests} pax`);
    }
  }
  lines.push('');

  // 2 & 3. Either Bulk/By-KG/Box Order OR Per-Plate Package & Dishes
  if (estimate.bulkOrderMode) {
    lines.push('*Order Type:* Bulk / By-KG / Boxes');
    lines.push('');
    lines.push('*Selected Items*');
    const items = estimate.selectedBulkItems ?? [];
    if (items.length === 0) {
      lines.push('- Open (decide on call)');
    } else {
      for (const entry of items) {
        const tags: string[] = [];
        if (entry.item.diet === 'non-veg') tags.push('Non-Veg');
        if (entry.item.diet === 'egg') tags.push('Egg');
        if (selection.context.diet === 'jain' && entry.item.jainAvailable) tags.push('Jain');
        const tagStr = tags.length > 0 ? ` [${tags.join(', ')}]` : '';
        const priceStr =
          config.operatingMode === 'A' ? ` (${formatINR(entry.subtotal)})` : '';
        lines.push(
          `- ${entry.item.name}${tagStr}: ${formatQty(entry.quantity)} ${entry.item.unitLabel}${priceStr}`
        );
      }
    }
  } else {
    if (pkg) {
      lines.push(`*Package:* ${pkg.name} (${pkg.serviceDuration} service)`);
      if (pkg.fixedItems && pkg.fixedItems.length > 0) {
        lines.push(`*Always Included:* ${pkg.fixedItems.join(', ')}`);
      }
      lines.push('');
    }

    lines.push('*Selected Dishes*');
    for (const slot of estimate.slotBreakdowns) {
      const openSlots = Math.max(0, slot.limit - slot.selectedDishes.length);
      const statusNote =
        slot.extraCount > 0
          ? `${slot.selectedDishes.length}/${slot.limit} (+${slot.extraCount} extra)`
          : openSlots > 0
          ? `${slot.selectedDishes.length}/${slot.limit} — ${openSlots} open, decide on call`
          : `${slot.selectedDishes.length}/${slot.limit}`;

      lines.push(`${slot.label} (${statusNote}):`);

      if (slot.selectedDishes.length === 0) {
        lines.push('  - Open (decide on call)');
      } else {
        for (const dish of slot.selectedDishes) {
          const tags: string[] = [];
          if (dish.diet === 'non-veg') tags.push('Non-Veg');
          if (dish.diet === 'egg') tags.push('Egg');
          if (selection.context.diet === 'jain' && dish.jainAvailable) tags.push('Jain');
          if (dish.premiumUpgradePerGuest && config.operatingMode === 'A') {
            tags.push(`+${formatINR(dish.premiumUpgradePerGuest)}/pax`);
          } else if (dish.premiumUpgradePerGuest) {
            tags.push('Premium');
          }
          const suffix = tags.length > 0 ? ` [${tags.join(', ')}]` : '';
          lines.push(`  - ${dish.name}${suffix}`);
        }
      }
    }
  }

  // 4. Add-Ons and Unpriced Requests
  const hasAddOns =
    estimate.selectedFlatAddOns.length > 0 ||
    estimate.selectedPerGuestAddOns.length > 0 ||
    estimate.selectedUnitAddOns.length > 0 ||
    estimate.quoteRequiredAddOns.length > 0;

  if (hasAddOns) {
    lines.push('');
    lines.push('*Setup & Add-Ons*');
    for (const item of estimate.selectedFlatAddOns) {
      lines.push(
        config.operatingMode === 'A' && item.rate
          ? `- ${item.name} (${formatINR(item.rate)} flat)`
          : `- ${item.name}`
      );
    }
    for (const item of estimate.selectedPerGuestAddOns) {
      lines.push(
        config.operatingMode === 'A' && item.rate
          ? `- ${item.name} (+${formatINR(item.rate)}/pax)`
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
      lines.push(`- ${item.name} — Quote Required`);
    }
  }

  // 5. Reference Estimate (Mode A or Mode C only; hidden in Mode B)
  lines.push('');
  if (config.operatingMode === 'A') {
    const unpricedSuffix =
      estimate.quoteRequiredAddOns.length > 0
        ? ' + Transport / Custom Add-Ons (confirmed on call)'
        : '';
    const taxLabel = config.taxInclusive
      ? 'Includes GST'
      : `incl. ${Math.round(config.taxRate * 100)}% GST`;
    lines.push(
      `*Approx. Total:* ${formatINR(estimate.exactTotal)} (${taxLabel})${unpricedSuffix}`
    );
  } else if (config.operatingMode === 'C') {
    const unpricedSuffix =
      estimate.quoteRequiredAddOns.length > 0
        ? ' + Transport / Custom Add-Ons (confirmed on call)'
        : '';
    lines.push(
      `*Approx. Range:* ${formatINR(estimate.rangeLow)} – ${formatINR(estimate.rangeHigh)}${unpricedSuffix}`
    );
  } else {
    lines.push('*Quote Request:* Please share pricing for this selection.');
  }

  if (config.disclaimer) {
    lines.push(`_${config.disclaimer}_`);
  }

  // 6. Editable slip link
  lines.push('');
  lines.push(
    forGroupShare
      ? `Open or edit this slip: ${shareUrl}`
      : `Open / edit slip link: ${shareUrl}`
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
