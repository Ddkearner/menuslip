import { useEffect, useState } from 'react';
import { Image, Minus, Plus } from 'lucide-react';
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
  restoredFromShare: boolean;
  onUpdateContext: (patch: Partial<EventContext>) => void;
  onOpenPhotos: () => void;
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
  restoredFromShare,
  onUpdateContext,
  onOpenPhotos,
}: SlipHeaderAndEventProps) {
  const [guestInput, setGuestInput] = useState(String(context.guestCount));

  useEffect(() => {
    setGuestInput(String(context.guestCount));
  }, [context.guestCount]);

  const adjustGuests = (delta: number) => {
    const next = Math.max(
      MIN_GUESTS,
      Math.min(MAX_GUESTS, context.guestCount + delta)
    );
    onUpdateContext({ guestCount: next });
  };

  return (
    <header className="space-y-3.5">
      {/* Quiet Top Bar: Brand + Photos + Call */}
      <div className="flex items-center justify-between gap-3 border-b border-[var(--slip-border)] bg-[var(--slip-surface)] px-4 py-3.5">
        <div className="min-w-0">
          <h1 className="font-serif-brand truncate text-[20px] leading-[1.2] font-medium tracking-[-0.01em] text-[var(--ink-primary)]">
            {config.brandName}
          </h1>
          <p className="mt-0.5 text-[12px] text-[var(--ink-secondary)]">
            {config.city}
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {config.gallery.length > 0 && (
            <button
              type="button"
              onClick={onOpenPhotos}
              className="slip-tap inline-flex h-[34px] items-center gap-1.5 rounded-[6px] border border-[var(--slip-border)] bg-[var(--slip-surface)] px-3 text-[13px] font-medium text-[var(--ink-primary)] whitespace-nowrap cursor-pointer"
            >
              <Image className="h-3.5 w-3.5 text-[var(--ink-secondary)]" aria-hidden="true" />
              <span>Photos</span>
            </button>
          )}
          <a
            href={`tel:${config.displayPhone.replace(/\s+/g, '')}`}
            className="slip-tap inline-flex h-[34px] items-center justify-center rounded-[6px] border border-[var(--slip-border)] bg-[var(--slip-surface)] px-3 text-[13px] font-medium text-[var(--ink-primary)] whitespace-nowrap"
          >
            Call
          </a>
        </div>
      </div>

      {restoredFromShare && (
        <div className="mx-3.5 rounded-[8px] border border-[var(--accent)]/25 bg-[var(--accent-soft)] px-3.5 py-2 text-[13px] text-[var(--accent)]">
          Shared menu loaded.
        </div>
      )}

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
                Min {estimate.minGuests} guests
              </p>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => adjustGuests(-5)}
              aria-label="Decrease guests by 5"
              className="slip-tap flex h-[36px] w-[36px] items-center justify-center rounded-[6px] border border-[var(--slip-border)] bg-[var(--slip-highlight)] text-[var(--ink-primary)] cursor-pointer"
            >
              <Minus className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
            <input
              id="slip-guest-input"
              type="text"
              inputMode="numeric"
              pattern="[0-9]*"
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
              onClick={() => adjustGuests(5)}
              aria-label="Increase guests by 5"
              className="slip-tap flex h-[36px] w-[36px] items-center justify-center rounded-[6px] border border-[var(--slip-border)] bg-[var(--slip-highlight)] text-[var(--ink-primary)] cursor-pointer"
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
          <div
            role="group"
            aria-label="Dietary preference"
            className="inline-flex rounded-[6px] bg-[var(--desk-bg)] p-0.5"
          >
            {DIET_OPTIONS.map((opt) => {
              const active = context.diet === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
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
        </div>
      </div>
    </header>
  );
}
