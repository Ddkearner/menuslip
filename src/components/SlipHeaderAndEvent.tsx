import { useEffect, useState } from 'react';
import { Calendar, Image, Minus, Plus } from 'lucide-react';
import { getSlipStrings } from '../lib/slipI18n';
import { configHasNonVegOrEgg } from '../lib/urlState';
import { formatEventDate } from '../lib/whatsapp';
import { resolveSlipSections, type ResolvedSlipSections } from '../lib/slipSections';
import type {
  CatererConfig,
  DietPreference,
  EstimateBreakdown,
  EventContext,
  OrderMode,
} from '../types/menuslip';

interface SlipHeaderAndEventProps {
  config: CatererConfig;
  context: EventContext;
  orderMode: OrderMode;
  estimate: EstimateBreakdown;
  sections?: ResolvedSlipSections;
  onUpdateContext: (patch: Partial<EventContext>) => void;
  onChangeOrderMode: (mode: OrderMode) => void;
  onOpenPhotos: () => void;
  onOpenEventDetails?: () => void;
}

const MIN_GUESTS = 1;
const MAX_GUESTS = 2000;

export function SlipHeaderAndEvent({
  config,
  context,
  orderMode,
  estimate,
  sections: sectionsProp,
  onUpdateContext,
  onChangeOrderMode,
  onOpenPhotos,
  onOpenEventDetails,
}: SlipHeaderAndEventProps) {
  const sections = sectionsProp ?? resolveSlipSections(config.slipSections);
  const strings = getSlipStrings(config.slipLanguage);
  const [guestInput, setGuestInput] = useState(String(context.guestCount));

  useEffect(() => {
    setGuestInput(String(context.guestCount));
  }, [context.guestCount]);

  const adjustGuests = (delta: number) => {
    let next: number;
    if (delta > 0 && context.guestCount < 5) {
      next = 5;
    } else if (delta < 0 && context.guestCount <= 5) {
      next = Math.max(MIN_GUESTS, context.guestCount - 1);
    } else {
      next = context.guestCount + delta;
    }
    next = Math.max(MIN_GUESTS, Math.min(MAX_GUESTS, next));
    onUpdateContext({ guestCount: next });
  };

  const hasCallablePhone =
    (config.displayPhone ?? '').replace(/[^\d+]/g, '').length >= 6;

  const hasNonVegOrEgg = configHasNonVegOrEgg(config);
  const hasJainDishes =
    config.dishes.some((d) => d.diet === 'veg' && d.jainAvailable) ||
    (config.bulkItems ?? []).some((b) => b.diet === 'veg' && b.jainAvailable);

  const dietOptions: Array<{ value: DietPreference; label: string }> = [
    { value: 'veg-nonveg', label: strings.allDiet },
    { value: 'veg', label: strings.vegDiet },
    { value: 'jain', label: strings.jain },
  ];

  const availableDietOptions = dietOptions.filter((opt) => {
    if (opt.value === 'veg-nonveg') return hasNonVegOrEgg;
    if (opt.value === 'jain') return hasJainDishes;
    return true;
  });

  const canOfferSplitDiet = Boolean(
    config.allowSplitDietGuests &&
      !estimate.bulkOrderMode &&
      hasNonVegOrEgg &&
      context.diet === 'veg-nonveg'
  );
  const isSplitActive =
    canOfferSplitDiet &&
    (context.vegGuests !== undefined || context.nonVegGuests !== undefined);

  const vegCount = context.vegGuests ?? 0;
  const nonVegCount = context.nonVegGuests ?? 0;

  const handleEnableSplit = () => {
    const total = Math.max(1, context.guestCount);
    const defaultVeg = Math.round(total * 0.6);
    const defaultNonVeg = Math.max(0, total - defaultVeg);
    onUpdateContext({
      vegGuests: defaultVeg,
      nonVegGuests: defaultNonVeg,
      guestCount: Math.max(1, defaultVeg + defaultNonVeg),
    });
  };

  const handleDisableSplit = () => {
    const total = Math.max(1, vegCount + nonVegCount || context.guestCount);
    onUpdateContext({
      vegGuests: undefined,
      nonVegGuests: undefined,
      guestCount: total,
    });
  };

  const updateSplitCount = (kind: 'veg' | 'nonveg', nextVal: number) => {
    const clamped = Math.max(0, Math.min(MAX_GUESTS, Math.round(nextVal)));
    const nextVeg = kind === 'veg' ? clamped : vegCount;
    const nextNonVeg = kind === 'nonveg' ? clamped : nonVegCount;
    onUpdateContext({
      vegGuests: nextVeg,
      nonVegGuests: nextNonVeg,
      guestCount: Math.max(1, nextVeg + nextNonVeg),
    });
  };

  const canDecreaseGuests = context.guestCount > MIN_GUESTS;
  const canIncreaseGuests = context.guestCount < MAX_GUESTS;

  const showControlsCard = sections.showGuestCount || sections.showDietFilter;
  const showModeTabs =
    sections.showOrderModeTabs &&
    config.catalogType === 'hybrid' &&
    (config.bulkItems?.length ?? 0) > 0;

  return (
    <header className="space-y-3.5">
      {/* Quiet Top Bar: Brand + Photos + Call */}
      {sections.showHeader && (
        <div className="flex items-start justify-between gap-3 border-b border-[var(--slip-border)] bg-[var(--slip-surface)] px-4 py-3.5">
          <div className="min-w-0 flex-1">
            <h1 className="font-serif-brand line-clamp-2 break-words text-[18px] sm:text-[20px] leading-[1.2] font-medium tracking-[-0.01em] text-[var(--ink-primary)]">
              {config.brandName}
            </h1>
            {config.city && (
              <p className="mt-0.5 truncate text-[12px] text-[var(--ink-secondary)]">
                {config.city}
              </p>
            )}
          </div>

          {(sections.showPhotosButton || sections.showCallButton) && (
            <div className="flex items-center gap-2 shrink-0 pt-0.5">
              {sections.showPhotosButton &&
                Math.max(config.gallery.length, config.galleryCount ?? 0) > 0 && (
                  <button
                    type="button"
                    onClick={onOpenPhotos}
                    className="slip-tap inline-flex h-[34px] items-center gap-1.5 rounded-[6px] border border-[var(--slip-border)] bg-[var(--slip-surface)] px-2.5 sm:px-3 text-[13px] font-medium text-[var(--ink-primary)] whitespace-nowrap cursor-pointer"
                  >
                    <Image className="h-3.5 w-3.5 text-[var(--ink-secondary)]" aria-hidden="true" />
                    <span>{strings.photos}</span>
                  </button>
                )}
              {sections.showCallButton && hasCallablePhone && (
                <a
                  href={`tel:${config.displayPhone.replace(/\s+/g, '')}`}
                  className="slip-tap inline-flex h-[34px] items-center justify-center rounded-[6px] border border-[var(--slip-border)] bg-[var(--slip-surface)] px-2.5 sm:px-3 text-[13px] font-medium text-[var(--ink-primary)] whitespace-nowrap"
                >
                  {strings.call}
                </a>
              )}
            </div>
          )}
        </div>
      )}

      {/* Hybrid Order Mode Switcher */}
      {showModeTabs && (
        <div className={`mx-3.5 ${!sections.showHeader ? 'pt-3.5' : ''}`}>
          <div
            role="tablist"
            aria-label="Order style"
            className="grid grid-cols-2 rounded-[8px] border border-[var(--slip-border)] bg-[var(--slip-surface)] p-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={orderMode === 'packages'}
              onClick={() => onChangeOrderMode('packages')}
              className={`slip-tap h-[36px] rounded-[6px] text-[13px] font-medium transition-colors cursor-pointer ${
                orderMode === 'packages'
                  ? 'bg-[var(--accent)] text-[var(--accent-ink)]'
                  : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
              }`}
            >
              {strings.perPlateTab}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={orderMode === 'bulk'}
              onClick={() => onChangeOrderMode('bulk')}
              className={`slip-tap h-[36px] rounded-[6px] text-[13px] font-medium transition-colors cursor-pointer ${
                orderMode === 'bulk'
                  ? 'bg-[var(--accent)] text-[var(--accent-ink)]'
                  : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
              }`}
            >
              {strings.bulkBoxesTab}
            </button>
          </div>
        </div>
      )}

      {/* Calm 2-Row Card: Guests & Diet */}
      {showControlsCard && (
        <div
          className={`mx-3.5 rounded-[8px] border border-[var(--slip-border)] bg-[var(--slip-surface)] px-4 py-3.5 ${
            !sections.showHeader && !showModeTabs ? 'mt-3.5' : ''
          }`}
        >
        {sections.showGuestCount && (!isSplitActive ? (
          <div className="flex items-center justify-between gap-3">
            <div>
              <label
                htmlFor="slip-guest-input"
                className="text-[15px] font-medium text-[var(--ink-primary)]"
              >
                {strings.guests}
              </label>
              {estimate.isBelowMinGuests && !estimate.bulkOrderMode && (
                <p className="text-[11px] text-[var(--ink-secondary)] tabular-nums">
                  {strings.minShort} {estimate.minGuests} {strings.guestsBilled}
                </p>
              )}
              {estimate.bulkOrderMode && (
                <p className="text-[11px] text-[var(--ink-secondary)]">
                  {strings.forReference}
                </p>
              )}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={!canDecreaseGuests}
                onClick={() => adjustGuests(-5)}
                aria-label="Decrease guests"
                className="slip-tap flex h-[36px] w-[36px] items-center justify-center rounded-[6px] border border-[var(--slip-border)] bg-[var(--slip-highlight)] text-[var(--ink-primary)] cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed"
              >
                <Minus className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
              <input
                id="slip-guest-input"
                type="text"
                inputMode="numeric"
                pattern="[0-9]*"
                enterKeyHint="done"
                aria-label="Number of guests"
                value={guestInput}
                onChange={(e) => {
                  const digitsOnly = e.target.value.replace(/[^\d]/g, '').slice(0, 4);
                  setGuestInput(digitsOnly);
                  if (digitsOnly === '') return;
                  const parsed = Number.parseInt(digitsOnly, 10);
                  if (Number.isFinite(parsed) && parsed >= MIN_GUESTS) {
                    const clamped = Math.min(MAX_GUESTS, parsed);
                    onUpdateContext({ guestCount: clamped });
                  }
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.currentTarget.blur();
                  }
                }}
                onBlur={() => {
                  const parsed = Number.parseInt(guestInput, 10);
                  if (!Number.isFinite(parsed) || parsed < MIN_GUESTS) {
                    setGuestInput(String(context.guestCount));
                  } else {
                    const clamped = Math.min(MAX_GUESTS, parsed);
                    onUpdateContext({ guestCount: clamped });
                    setGuestInput(String(clamped));
                  }
                }}
                className="h-[36px] w-[64px] rounded-[6px] border border-[var(--slip-border)] bg-[var(--slip-surface)] text-center text-[15px] font-semibold tabular-nums text-[var(--ink-primary)]"
              />
              <button
                type="button"
                disabled={!canIncreaseGuests}
                onClick={() => adjustGuests(5)}
                aria-label="Increase guests"
                className="slip-tap flex h-[36px] w-[36px] items-center justify-center rounded-[6px] border border-[var(--slip-border)] bg-[var(--slip-highlight)] text-[var(--ink-primary)] cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>
        ) : (
          /* Split Veg + Non-Veg Guest Steppers */
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[14px] font-medium text-[var(--ink-primary)] tabular-nums">
                {strings.guests}: {estimate.enteredGuests}
                {estimate.isBelowMinGuests && (
                  <span className="ml-1.5 text-[11px] font-normal text-[var(--ink-secondary)]">
                    ({strings.minShort} {estimate.minGuests})
                  </span>
                )}
              </span>
              <button
                type="button"
                onClick={handleDisableSplit}
                className="text-[12px] font-medium text-[var(--accent)] hover:underline cursor-pointer"
              >
                {strings.singleCount}
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div className="rounded-[6px] border border-[var(--slip-border)] bg-[var(--slip-highlight)]/60 p-2">
                <span className="block text-[11.5px] font-medium text-[#1E7E3E]">
                  {strings.vegGuests}
                </span>
                <div className="mt-1.5 flex items-center justify-between gap-1">
                  <button
                    type="button"
                    disabled={vegCount <= 0}
                    onClick={() => updateSplitCount('veg', vegCount - 5)}
                    aria-label="Decrease veg guests"
                    className="slip-tap flex h-[30px] w-[30px] items-center justify-center rounded-[5px] border border-[var(--slip-border)] bg-[var(--slip-surface)] text-[var(--ink-primary)] disabled:opacity-35 cursor-pointer"
                  >
                    <Minus className="h-3 w-3" aria-hidden="true" />
                  </button>
                  <input
                    type="number"
                    min={0}
                    max={MAX_GUESTS}
                    aria-label="Veg guest count"
                    value={vegCount}
                    onChange={(e) =>
                      updateSplitCount('veg', Number.parseInt(e.target.value, 10) || 0)
                    }
                    className="h-[30px] w-[46px] rounded-[5px] border border-[var(--slip-border)] bg-[var(--slip-surface)] text-center text-[14px] font-semibold tabular-nums text-[var(--ink-primary)]"
                  />
                  <button
                    type="button"
                    onClick={() => updateSplitCount('veg', vegCount + 5)}
                    aria-label="Increase veg guests"
                    className="slip-tap flex h-[30px] w-[30px] items-center justify-center rounded-[5px] border border-[var(--slip-border)] bg-[var(--slip-surface)] text-[var(--ink-primary)] cursor-pointer"
                  >
                    <Plus className="h-3 w-3" aria-hidden="true" />
                  </button>
                </div>
              </div>

              <div className="rounded-[6px] border border-[var(--slip-border)] bg-[var(--slip-highlight)]/60 p-2">
                <span className="block text-[11.5px] font-medium text-[#8C3B2B]">
                  {strings.nonVegGuests}
                </span>
                <div className="mt-1.5 flex items-center justify-between gap-1">
                  <button
                    type="button"
                    disabled={nonVegCount <= 0}
                    onClick={() => updateSplitCount('nonveg', nonVegCount - 5)}
                    aria-label="Decrease non-veg guests"
                    className="slip-tap flex h-[30px] w-[30px] items-center justify-center rounded-[5px] border border-[var(--slip-border)] bg-[var(--slip-surface)] text-[var(--ink-primary)] disabled:opacity-35 cursor-pointer"
                  >
                    <Minus className="h-3 w-3" aria-hidden="true" />
                  </button>
                  <input
                    type="number"
                    min={0}
                    max={MAX_GUESTS}
                    aria-label="Non-veg guest count"
                    value={nonVegCount}
                    onChange={(e) =>
                      updateSplitCount('nonveg', Number.parseInt(e.target.value, 10) || 0)
                    }
                    className="h-[30px] w-[46px] rounded-[5px] border border-[var(--slip-border)] bg-[var(--slip-surface)] text-center text-[14px] font-semibold tabular-nums text-[var(--ink-primary)]"
                  />
                  <button
                    type="button"
                    onClick={() => updateSplitCount('nonveg', nonVegCount + 5)}
                    aria-label="Increase non-veg guests"
                    className="slip-tap flex h-[30px] w-[30px] items-center justify-center rounded-[5px] border border-[var(--slip-border)] bg-[var(--slip-surface)] text-[var(--ink-primary)] cursor-pointer"
                  >
                    <Plus className="h-3 w-3" aria-hidden="true" />
                  </button>
                </div>
              </div>
            </div>
          </div>
        ))}

        {/* Unified Segmented Diet Control */}
        {sections.showDietFilter && (
          <div
            className={`flex items-center justify-between gap-3 ${
              sections.showGuestCount
                ? 'mt-3.5 border-t border-[var(--slip-divider)] pt-3.5'
                : ''
            }`}
          >
            <span className="text-[15px] font-medium text-[var(--ink-primary)]">
              {strings.food}
            </span>
            {availableDietOptions.length > 1 ? (
              <div
                role="group"
                aria-label="Dietary preference"
                className="inline-flex rounded-[6px] border border-[var(--slip-border)] bg-[var(--desk-bg)] p-0.5"
              >
                {availableDietOptions.map((opt) => {
                  const active = context.diet === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      aria-pressed={active}
                      onClick={() =>
                        onUpdateContext({
                          diet: opt.value,
                          ...(opt.value !== 'veg-nonveg'
                            ? { vegGuests: undefined, nonVegGuests: undefined }
                            : {}),
                        })
                      }
                      className={`slip-tap h-[32px] rounded-[5px] px-3 text-[13px] whitespace-nowrap cursor-pointer ${
                        active
                          ? 'bg-[var(--slip-surface)] font-semibold text-[var(--accent)] shadow-xs'
                          : 'text-[var(--ink-secondary)]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            ) : (
              <span className="text-[13px] font-medium text-[var(--ink-secondary)]">
                {!hasNonVegOrEgg ? strings.pureVeg : strings.allDiet}
              </span>
            )}
          </div>
        )}

        {/* Quiet 1-tap toggle to split Veg / Non-Veg plates when enabled by caterer */}
        {sections.showGuestCount && canOfferSplitDiet && !isSplitActive && (
          <div className="mt-2.5 flex justify-end">
            <button
              type="button"
              onClick={handleEnableSplit}
              className="text-[12px] font-medium text-[var(--accent)] hover:underline cursor-pointer"
            >
              + {strings.splitVegNonVeg}
            </button>
          </div>
        )}

        {/* Quiet Prefilled Event Summary (only shown when date, meal, area, or occasion is filled) */}
        {onOpenEventDetails &&
          (context.eventDate ||
            context.mealSlot ||
            context.locality.trim() ||
            context.eventType.trim()) && (
            <button
              type="button"
              onClick={onOpenEventDetails}
              className="mt-3 flex w-full items-center justify-between gap-2 border-t border-[var(--slip-divider)] pt-3 text-left text-[12.5px] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] cursor-pointer"
            >
              <span className="flex min-w-0 items-center gap-1.5 truncate">
                <Calendar className="h-3.5 w-3.5 shrink-0 opacity-75" aria-hidden="true" />
                <span className="truncate">
                  {[
                    context.eventDate ? formatEventDate(context.eventDate) : '',
                    context.mealSlot || '',
                    context.locality.trim(),
                    context.eventType.trim(),
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </span>
              </span>
              <span className="shrink-0 font-medium text-[var(--accent)]">
                {strings.editLabel}
              </span>
            </button>
          )}
        </div>
      )}
    </header>
  );
}
