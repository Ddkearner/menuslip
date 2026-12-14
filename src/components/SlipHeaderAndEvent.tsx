import { useEffect, useState } from 'react';
import { Calendar, Image, Minus, Plus } from 'lucide-react';
import { formatEventDate } from '../lib/whatsapp';
import type {
  CatererConfig,
  DietPreference,
  EstimateBreakdown,
  EventContext,
} from '../types/menuslip';

interface SlipHeaderAndEventProps {
  config: CatererConfig;
  context: EventContext;
  estimate: EstimateBreakdown;
  onUpdateContext: (patch: Partial<EventContext>) => void;
  onOpenPhotos: () => void;
  onOpenEventDetails?: () => void;
}

const DIET_OPTIONS: Array<{ value: DietPreference; label: string }> = [
  { value: 'veg-nonveg', label: 'All' },
  { value: 'veg', label: 'Veg' },
  { value: 'jain', label: 'Jain' },
];

const MIN_GUESTS = 1;
const MAX_GUESTS = 2000;

export function SlipHeaderAndEvent({
  config,
  context,
  estimate,
  onUpdateContext,
  onOpenPhotos,
  onOpenEventDetails,
}: SlipHeaderAndEventProps) {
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

  const hasNonVegOrEgg = config.dishes.some(
    (d) => d.diet === 'non-veg' || d.diet === 'egg'
  );
  const hasJainDishes = config.dishes.some(
    (d) => d.diet === 'veg' && d.jainAvailable
  );

  const availableDietOptions = DIET_OPTIONS.filter((opt) => {
    if (opt.value === 'veg-nonveg') return hasNonVegOrEgg;
    if (opt.value === 'jain') return hasJainDishes;
    return true;
  });

  const canDecreaseGuests = context.guestCount > MIN_GUESTS;
  const canIncreaseGuests = context.guestCount < MAX_GUESTS;

  return (
    <header className="space-y-3.5">
      {/* Quiet Top Bar: Brand + Photos + Call */}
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

        <div className="flex items-center gap-2 shrink-0 pt-0.5">
          {Math.max(config.gallery.length, config.galleryCount ?? 0) > 0 && (
            <button
              type="button"
              onClick={onOpenPhotos}
              className="slip-tap inline-flex h-[34px] items-center gap-1.5 rounded-[6px] border border-[var(--slip-border)] bg-[var(--slip-surface)] px-2.5 sm:px-3 text-[13px] font-medium text-[var(--ink-primary)] whitespace-nowrap cursor-pointer"
            >
              <Image className="h-3.5 w-3.5 text-[var(--ink-secondary)]" aria-hidden="true" />
              <span>Photos</span>
            </button>
          )}
          {hasCallablePhone && (
            <a
              href={`tel:${config.displayPhone.replace(/\s+/g, '')}`}
              className="slip-tap inline-flex h-[34px] items-center justify-center rounded-[6px] border border-[var(--slip-border)] bg-[var(--slip-surface)] px-2.5 sm:px-3 text-[13px] font-medium text-[var(--ink-primary)] whitespace-nowrap"
            >
              Call
            </a>
          )}
        </div>
      </div>

      {/* Calm 2-Row Card: Guests & Diet */}
      <div className="mx-3.5 rounded-[8px] border border-[var(--slip-border)] bg-[var(--slip-surface)] px-4 py-3.5">
        <div className="flex items-center justify-between gap-3">
          <div>
            <label
              htmlFor="slip-guest-input"
              className="text-[15px] font-medium text-[var(--ink-primary)]"
            >
              Guests
            </label>
            {estimate.isBelowMinGuests && (
              <p className="text-[11px] text-[var(--ink-secondary)] tabular-nums">
                Min {estimate.minGuests} guests billed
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

        {/* Unified Segmented Diet Control */}
        <div className="mt-3.5 flex items-center justify-between gap-3 border-t border-[var(--slip-divider)] pt-3.5">
          <span className="text-[15px] font-medium text-[var(--ink-primary)]">
            Food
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
                    onClick={() => onUpdateContext({ diet: opt.value })}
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
              {!hasNonVegOrEgg ? 'Pure Veg' : 'All'}
            </span>
          )}
        </div>

        {/* Quiet Prefilled Event Summary (only shown when date, meal, area, or occasion is filled) */}
        {(context.eventDate ||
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
              Edit
            </span>
          </button>
        )}
      </div>
    </header>
  );
}
