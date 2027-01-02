import type {
  CatererConfig,
  DietPreference,
  EstimateBreakdown,
  MenuSlipSubmission,
  SelectionState,
} from '../types/menuslip';
import {
  computeMultiFunctionGrandTotal,
  formatINR,
  formatQty,
  resolveSelectedPackages,
} from './calculator';
import { extractLegacyCustomFields, resolveCustomerFormConfig } from './customerForm';
import { isUnlimitedSlotLimit, resolveDietOptionLabel } from './slipSections';
import { configHasNonVegOrEgg } from './urlState';

const MAX_WHATSAPP_ENCODED_LEN = 7200;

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
  const selectedPackages = resolveSelectedPackages(config, selection);
  const pkg = selectedPackages[0];
  const pkgDisplayName = selectedPackages.map((p) => p.name).join(' + ');
  const isHindi = config.slipLanguage === 'hi';
  const showGuests = config.slipSections?.showGuestCount !== false;
  const showDiet =
    config.businessType !== 'tent-decor' &&
    config.slipSections?.showDietFilter !== false;
  const showCustomDishRequest = config.slipSections?.showCustomDishRequest !== false;
  const dietOptionLabel = resolveDietOptionLabel(config, isHindi ? 'जैन' : 'Jain');

  const lines: string[] = [];

  lines.push(
    forGroupShare
      ? `*${config.brandName}* (${isHindi ? 'समीक्षा' : 'Group Review'})`
      : `*${config.brandName}*`
  );

  // 1. Essential details only (skip blank/TBD placeholders)
  const detailLines: string[] = [];
  if (selection.context.eventType.trim()) {
    detailLines.push(`${isHindi ? 'अवसर' : 'Occasion'}: ${selection.context.eventType.trim()}`);
  }
  if (selection.context.eventDate) {
    const dateDisplay = formatEventDate(selection.context.eventDate);
    detailLines.push(
      selection.context.mealSlot
        ? `${isHindi ? 'तारीख' : 'Date'}: ${dateDisplay} (${selection.context.mealSlot})`
        : `${isHindi ? 'तारीख' : 'Date'}: ${dateDisplay}`
    );
  } else if (selection.context.mealSlot) {
    detailLines.push(`${isHindi ? 'समय' : 'Meal'}: ${selection.context.mealSlot}`);
  }
  if (selection.context.locality.trim()) {
    detailLines.push(`${isHindi ? 'पता' : 'Location'}: ${selection.context.locality.trim()}`);
  }
  if (showGuests && !config.enableLinearWeddingFlow) {
    if (estimate.isSplitDiet) {
      detailLines.push(
        `${isHindi ? 'मेहमान' : 'Guests'}: ${estimate.enteredGuests} (${estimate.vegGuests ?? 0} ${isHindi ? 'वेज' : 'Veg'} + ${estimate.nonVegGuests ?? 0} ${isHindi ? 'नॉन-वेज' : 'Non-Veg'})${
          estimate.isBelowMinGuests
            ? ` · ${isHindi ? 'न्यूनतम' : 'min'} ${estimate.minGuests}`
            : ''
        }`
      );
    } else {
      detailLines.push(
        `${isHindi ? 'मेहमान' : 'Guests'}: ${estimate.enteredGuests}${
          !estimate.bulkOrderMode && estimate.isBelowMinGuests
            ? ` · ${isHindi ? 'न्यूनतम' : 'min'} ${estimate.minGuests}`
            : ''
        }`
      );
    }
  }
  if (showDiet) {
    const hasNonVegOrEgg = configHasNonVegOrEgg(config);
    const hasJainOption =
      config.dishes.some((d) => d.diet === 'veg' && d.jainAvailable) ||
      (config.bulkItems ?? []).some((b) => b.diet === 'veg' && b.jainAvailable);
    const effectiveDiet: DietPreference =
      !hasNonVegOrEgg && selection.context.diet === 'veg-nonveg'
        ? 'veg'
        : selection.context.diet;
    if (hasNonVegOrEgg || (hasJainOption && effectiveDiet === 'jain')) {
      detailLines.push(
        `${isHindi ? 'भोजन' : 'Diet'}: ${formatDietLabel(effectiveDiet, isHindi, dietOptionLabel)}`
      );
    }
  }
  if (selection.context.notes?.trim()) {
    detailLines.push(`${isHindi ? 'नोट' : 'Note'}: ${selection.context.notes.trim()}`);
  }
  if (config.enableEventDaysMultiplier && (selection.context.eventDays ?? 1) > 1) {
    detailLines.push(
      `${isHindi ? 'दिन' : 'Duration'}: ${selection.context.eventDays} ${isHindi ? 'दिन' : 'Days'}`
    );
  }
  if (selection.context.selectedThemeSwatch) {
    detailLines.push(
      `${isHindi ? 'थीम / रंग' : 'Colour Theme'}: ${selection.context.selectedThemeSwatch}`
    );
  }
  const customFields = extractLegacyCustomFields(resolveCustomerFormConfig(config).fields);
  const customValues = selection.context.customFieldValues ?? {};
  for (const field of customFields) {
    const val = (customValues[field.id] ?? '').trim();
    if (val) {
      detailLines.push(`${field.label}: ${val}`);
    }
  }

  if (detailLines.length > 0) {
    lines.push('');
    lines.push(...detailLines);
  }

  // Optional multi-function sessions
  const extraSessions = (selection.context.extraSessions ?? []).filter((s) =>
    s.label.trim()
  );
  if (extraSessions.length > 0) {
    lines.push('');
    lines.push(isHindi ? '*अन्य समारोह*' : '*Other Functions*');
    for (const s of extraSessions) {
      const parts = [s.label.trim()];
      if (s.date) parts.push(formatEventDate(s.date));
      if (s.mealSlot) parts.push(s.mealSlot);
      if (showGuests) parts.push(`${s.guests} ${isHindi ? 'मेहमान' : 'guests'}`);
      lines.push(`- ${parts.join(' · ')}`);
    }
  }

  // 2. Selected items (multi-function / linear wedding OR bulk/direct OR single package)
  const multi = computeMultiFunctionGrandTotal(config, selection);
  const useMultiEntries = config.enableLinearWeddingFlow
    ? multi.entries.length >= 1
    : multi.entries.length > 1;
  if (useMultiEntries) {
    for (const { fn, estimate: fnEst, hasItems } of multi.entries) {
      if (!hasItems) continue;
      lines.push('');
      const metaParts = [
        fn.date ? formatEventDate(fn.date) : '',
        fn.mealSlot || '',
        showGuests ? `${fnEst.enteredGuests} ${isHindi ? 'मेहमान' : 'guests'}` : '',
      ].filter(Boolean);
      lines.push(
        `*=== ${fn.label}${metaParts.length > 0 ? ` (${metaParts.join(' · ')})` : ''} ===*`
      );
      if (fnEst.bulkOrderMode) {
        for (const entry of fnEst.selectedBulkItems ?? []) {
          const customSpec = (selection.context.customFieldValues?.[`item:${entry.item.id}`] ?? '').trim();
          const hasCustomInput = Boolean(entry.item.customInputLabel?.trim());
          if (hasCustomInput) {
            lines.push(
              `- ${entry.item.name}${entry.variantLabel ? ` (${entry.variantLabel})` : ''}${customSpec ? `: ${customSpec}` : ''}`
            );
          } else {
            lines.push(
              `- ${entry.item.name}${entry.variantLabel ? ` (${entry.variantLabel})` : ''}${customSpec ? ` [${customSpec}]` : ''} × ${formatQty(entry.quantity)}`
            );
          }
        }
      } else {
        const fnPkgs = resolveSelectedPackages(config, {
          packageId: fn.packageId || selection.packageId,
          selectedPackageIds:
            fn.id === (selection.activeFunctionId ?? multi.entries[0]?.fn.id)
              ? selection.selectedPackageIds
              : fn.selectedPackageIds ?? selection.selectedPackageIds,
        });
        if (!config.enableLinearWeddingFlow && fnPkgs.length > 0) {
          lines.push(
            `*${isHindi ? 'पैकेज' : 'Package'}:* ${fnPkgs.map((p) => p.name).join(' + ')}`
          );
        }
        for (const slot of fnEst.slotBreakdowns) {
          const fnCustomMap =
            (fn.id === (selection.activeFunctionId ?? multi.entries[0]?.fn.id) &&
            !config.enableLinearWeddingFlow
              ? selection.context.customCategoryDishes
              : fn.customCategoryDishes) ?? {};
          const extras = Object.entries(fnCustomMap)
            .filter(([k]) => k === slot.categoryId || k.endsWith(`::${slot.categoryId}`))
            .flatMap(([, arr]) => arr);
          if (slot.selectedDishes.length === 0 && extras.length === 0) continue;
          const names = [
            ...slot.selectedDishes.map((d) => d.name),
            ...extras.map((x) => `${x} (Extra)`),
          ];
          lines.push(`*${slot.label}:* ${names.join(', ')}`);
        }
      }
      if (config.operatingMode === 'A' && fnEst.exactTotal > 0) {
        lines.push(`Subtotal: ${formatINR(fnEst.exactTotal)}`);
      }
    }
    if (config.operatingMode === 'A' && multi.grandExactTotal > 0) {
      const fnCount = multi.activeFunctionCount || multi.entries.length;
      lines.push('');
      lines.push(`*Grand Total (${fnCount} functions):* ${formatINR(multi.grandExactTotal)}`);
    } else if (config.operatingMode === 'C' && multi.grandRangeHigh > 0) {
      lines.push('');
      lines.push(
        `*Combined Estimate:* ${formatINR(multi.grandRangeLow)} – ${formatINR(multi.grandRangeHigh)}`
      );
    }
  } else if (estimate.bulkOrderMode) {
    const items = estimate.selectedBulkItems ?? [];
    lines.push('');
    if (items.length === 0) {
      lines.push(isHindi ? 'अभी कोई आइटम नहीं चुना गया।' : 'No items selected yet.');
    } else {
      lines.push(isHindi ? '*आइटम*' : '*Items*');
      for (const entry of items) {
        const variantStr = entry.variantLabel ? ` (${entry.variantLabel})` : '';
        const tags: string[] = [];
        if (entry.item.diet === 'non-veg') tags.push(isHindi ? 'नॉन-वेज' : 'Non-Veg');
        if (entry.item.diet === 'egg') tags.push(isHindi ? 'अंडा' : 'Egg');
        if (showDiet && selection.context.diet === 'jain' && entry.item.jainAvailable) {
          tags.push(dietOptionLabel);
        }
        const tagStr = tags.length > 0 ? ` [${tags.join(', ')}]` : '';
        const hasMrpOnly = Boolean(entry.priceLabel && entry.unitRate === 0);
        const priceStr =
          config.operatingMode === 'A'
            ? hasMrpOnly
              ? ` · ${entry.priceLabel}`
              : entry.subtotal > 0
                ? ` · ${formatINR(entry.subtotal)}`
                : ''
            : '';
        const unitStr =
          !entry.variantLabel && entry.item.unitLabel.trim()
            ? ` ${entry.item.unitLabel.trim()}`
            : '';
        const customSpec = (selection.context.customFieldValues?.[`item:${entry.item.id}`] ?? '').trim();
        const hasCustomInput = Boolean(entry.item.customInputLabel?.trim());
        if (hasCustomInput) {
          const specStr = customSpec ? `: ${customSpec}` : '';
          lines.push(
            `- ${entry.item.name}${variantStr}${tagStr}${specStr}${priceStr}`
          );
        } else {
          const specStr = customSpec ? ` [${customSpec}]` : '';
          lines.push(
            `- ${entry.item.name}${variantStr}${specStr}${tagStr} × ${formatQty(entry.quantity)}${unitStr}${priceStr}`
          );
        }
      }
    }
  } else {
    if (pkg) {
      lines.push('');
      lines.push(`*${isHindi ? 'पैकेज' : 'Package'}:* ${pkgDisplayName}`);
    }

    const customCatMap = selection.context.customCategoryDishes ?? {};
    const chosenSlots = estimate.slotBreakdowns.filter((s) => {
      if (s.selectedDishes.length > 0) return true;
      return Object.entries(customCatMap).some(
        ([k, arr]) =>
          (k === s.categoryId || k.endsWith(`::${s.categoryId}`)) &&
          Array.isArray(arr) &&
          arr.length > 0
      );
    });
    if (chosenSlots.length === 0) {
      lines.push('');
      lines.push(isHindi ? 'अभी कोई व्यंजन नहीं चुना गया।' : 'No dishes selected yet.');
    } else {
      for (const slot of chosenSlots) {
        const extras = Object.entries(customCatMap)
          .filter(([k]) => k === slot.categoryId || k.endsWith(`::${slot.categoryId}`))
          .flatMap(([, arr]) => arr);
        const totalInSlot = slot.selectedDishes.length + extras.length;
        const unlimited = isUnlimitedSlotLimit(slot.limit);
        const numericLimit = unlimited ? 0 : (slot.limit as number);
        const headerSuffix = unlimited
          ? ''
          : slot.extraCount > 0
            ? ` (${totalInSlot}/${numericLimit}, +${slot.extraCount})`
            : totalInSlot < numericLimit
              ? ` (${totalInSlot}/${numericLimit})`
              : '';
        lines.push('');
        lines.push(`*${slot.label}${headerSuffix}*`);
        for (const dish of slot.selectedDishes) {
          const tags: string[] = [];
          if (dish.diet === 'non-veg') tags.push(isHindi ? 'नॉन-वेज' : 'Non-Veg');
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
          lines.push(`- ${dish.name}${suffix}`);
        }
        for (const extraName of extras) {
          lines.push(`- ${extraName} [${isHindi ? 'अतिरिक्त' : 'Extra'}]`);
        }
      }
    }
  }

  // Optional custom / off-menu dish request
  const customDish = selection.context.customDishRequest?.trim();
  if (showCustomDishRequest && customDish) {
    lines.push('');
    lines.push(`*${isHindi ? 'अन्य अनुरोध' : 'Custom Request'}:* ${customDish}`);
  }

  // 3. Add-Ons (only if selected)
  const hasAddOns =
    estimate.selectedFlatAddOns.length > 0 ||
    estimate.selectedPerGuestAddOns.length > 0 ||
    estimate.selectedUnitAddOns.length > 0 ||
    estimate.quoteRequiredAddOns.length > 0;

  if (hasAddOns) {
    lines.push('');
    lines.push(isHindi ? '*ऐड-ऑन*' : '*Add-Ons*');
    for (const item of estimate.selectedFlatAddOns) {
      lines.push(
        config.operatingMode === 'A' && item.rate
          ? `- ${item.name} · ${formatINR(item.rate)}`
          : `- ${item.name}`
      );
    }
    for (const item of estimate.selectedPerGuestAddOns) {
      lines.push(
        config.operatingMode === 'A' && item.rate
          ? `- ${item.name} · +${formatINR(item.rate)}/${isHindi ? 'व्यक्ति' : 'pax'}`
          : `- ${item.name}`
      );
    }
    for (const entry of estimate.selectedUnitAddOns) {
      lines.push(
        config.operatingMode === 'A'
          ? `- ${entry.item.name} × ${entry.quantity} · ${formatINR(entry.subtotal)}`
          : `- ${entry.item.name} × ${entry.quantity}`
      );
    }
    for (const item of estimate.quoteRequiredAddOns) {
      lines.push(`- ${item.name} (${isHindi ? 'रेट तय करें' : 'quote'})`);
    }
  }

  // 4. Concise estimate or quote line
  lines.push('');
  if (config.operatingMode === 'A') {
    const unpricedSuffix =
      estimate.quoteRequiredAddOns.length > 0
        ? isHindi
          ? ' + अन्य सेवाएं'
          : ' + quote items'
        : '';
    const taxLabel = config.taxInclusive
      ? isHindi
        ? ' (GST सहित)'
        : ' (incl. GST)'
      : config.taxRate > 0
        ? isHindi
          ? ` (GST ${Math.round(config.taxRate * 100)}%)`
          : ` (incl. ${Math.round(config.taxRate * 100)}% GST)`
        : '';
    const hasMrpLines = (estimate.selectedBulkItems ?? []).some(
      (l) => l.priceLabel && l.unitRate === 0
    );
    const mrpNote = hasMrpLines ? ` + ${isHindi ? 'MRP' : 'MRP items'}` : '';
    if (estimate.exactTotal > 0) {
      const unpricedPkgSuffix = estimate.hasUnpricedPackage
        ? isHindi
          ? ' + कस्टम रेट'
          : ' + custom quote'
        : '';
      lines.push(
        `*${isHindi ? 'अनुमानित कुल' : 'Est. Total'}:* ${formatINR(estimate.exactTotal)}${taxLabel}${mrpNote}${unpricedPkgSuffix}${unpricedSuffix}`
      );
    } else if (hasMrpLines) {
      lines.push(
        `*${isHindi ? 'कुल' : 'Total'}:* ${isHindi ? 'MRP के अनुसार' : 'As per MRP'}${unpricedSuffix}`
      );
    } else {
      lines.push(isHindi ? '*रेट:* कृपया रेट बताएं।' : '*Quote:* Please share rate.');
    }
  } else if (config.operatingMode === 'C' && estimate.rangeHigh > 0) {
    const unpricedSuffix =
      estimate.quoteRequiredAddOns.length > 0
        ? isHindi
          ? ' + अन्य सेवाएं'
          : ' + quote items'
        : '';
    lines.push(
      `*${isHindi ? 'अनुमानित रेंज' : 'Est. Range'}:* ${formatINR(estimate.rangeLow)} – ${formatINR(estimate.rangeHigh)}${unpricedSuffix}`
    );
  } else {
    lines.push(isHindi ? '*रेट:* कृपया रेट बताएं।' : '*Quote:* Please share rate.');
  }

  // 5. Direct link (only for family/group review, not the final caterer message)
  if (forGroupShare && shareUrl.trim()) {
    lines.push('');
    lines.push(`${isHindi ? 'लिंक' : 'Link'}: ${shareUrl}`);
  }

  return lines.join('\n');
}

function fitMessageToWhatsAppLimit(message: string): string {
  if (encodeURIComponent(message).length <= MAX_WHATSAPP_ENCODED_LEN) {
    return message;
  }

  const lines = message.split('\n');
  const lastLine = lines[lines.length - 1] ?? '';
  const hasLinkTail = /^(Link|लिंक):\s*https?:\/\//i.test(lastLine.trim());
  const tailNote = hasLinkTail
    ? '\n… (open link below for remaining items)\n\n' + lastLine
    : '\n… (remaining items in PDF)';
  const limitIdx = hasLinkTail ? lines.length - 1 : lines.length;
  const tailEncodedLen = encodeURIComponent(tailNote).length;
  const budget = Math.max(200, MAX_WHATSAPP_ENCODED_LEN - tailEncodedLen);

  const kept: string[] = [];
  for (let i = 0; i < limitIdx; i++) {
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

  if (!hasLinkTail) {
    return combined;
  }

  // Extreme fallback if share URL itself is huge: drop query string from link line
  const baseUrlLine = lastLine.split('?')[0] ?? lastLine;
  const cleanTail = `\n… (full selection attached)\n\n${baseUrlLine}`;
  const cleanBudget = Math.max(200, MAX_WHATSAPP_ENCODED_LEN - encodeURIComponent(cleanTail).length);
  const safeKept: string[] = [];
  for (let i = 0; i < lines.length - 1; i++) {
    const candidate = [...safeKept, lines[i]].join('\n');
    if (encodeURIComponent(candidate).length > cleanBudget) {
      break;
    }
    safeKept.push(lines[i]);
  }
  return `${safeKept.join('\n')}${cleanTail}`;
}

export function buildPdfCodeWhatsAppHref(
  whatsappNumber: string,
  submission: MenuSlipSubmission,
  _codeLookupUrl?: string
): string {
  const digits = normalizeWhatsAppDigits(whatsappNumber);
  const occasionLine = [
    submission.eventType,
    submission.eventDate,
    submission.mealSlot ? `(${submission.mealSlot})` : '',
  ]
    .filter(Boolean)
    .join(' · ');
  const detailLines = [
    occasionLine ? `Occasion: ${occasionLine}` : '',
    submission.guestsText ? `Guests: ${submission.guestsText}` : '',
    submission.locality ? `Location: ${submission.locality}` : '',
    ...(submission.customFields ?? []).map((cf) => `${cf.label}: ${cf.value}`),
    submission.estimateText ? `Estimate: ${submission.estimateText}` : '',
  ].filter(Boolean);

  const lines = [
    `*${submission.brandName}*`,
    `I have selected the menu. This is the code: *${submission.code}*`,
    ...(detailLines.length > 0 ? ['', ...detailLines] : []),
  ];

  return `https://wa.me/${digits}?text=${encodeURIComponent(lines.join('\n'))}`;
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
