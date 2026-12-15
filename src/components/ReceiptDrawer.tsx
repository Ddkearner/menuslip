import { useEffect } from 'react';
import { Check, Copy, Plus, Share2, Trash2, X } from 'lucide-react';
import { formatINR, formatQty } from '../lib/calculator';
import { getSlipStrings } from '../lib/slipI18n';
import type {
  CatererConfig,
  EstimateBreakdown,
  EventContext,
  EventSession,
  MealSlot,
  PackageDefinition,
} from '../types/menuslip';

const MEAL_SLOTS: Exclude<MealSlot, ''>[] = [
  'Breakfast',
  'Lunch',
  'Hi-Tea',
  'Dinner',
];

interface ReceiptDrawerProps {
  open: boolean;
  config: CatererConfig;
  activePackage?: PackageDefinition;
  context: EventContext;
  estimate: EstimateBreakdown;
  catererWhatsAppHref: string;
  groupShareHref: string;
  copiedState: 'none' | 'link' | 'text';
  onUpdateContext: (patch: Partial<EventContext>) => void;
  onCopyShareLink: () => void;
  onClose: () => void;
}

function getTodayIsoLocal(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function ReceiptDrawer({
  open,
  config,
  activePackage,
  context,
  estimate,
  catererWhatsAppHref,
  groupShareHref,
  copiedState,
  onUpdateContext,
  onCopyShareLink,
  onClose,
}: ReceiptDrawerProps) {
  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [open]);

  if (!open) return null;

  const strings = getSlipStrings(config.slipLanguage);
  const isMobileUa =
    typeof navigator !== 'undefined' &&
    /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
  const waTarget = isMobileUa ? undefined : '_blank';
  const waRel = isMobileUa ? undefined : 'noopener noreferrer';
  const todayIso = getTodayIsoLocal();

  const foodTotal = estimate.foodSubtotal;
  const addOnsTotal =
    estimate.fixedFeeSubtotal +
    estimate.perGuestAddOnSubtotal +
    estimate.unitAddOnSubtotal;
  const hasQuoteItems = estimate.quoteRequiredAddOns.length > 0;
  const hasValidWhatsApp =
    (config.whatsappNumber ?? '').replace(/[^\d]/g, '').length >= 6;

  const enteredGuestLabel = estimate.enteredGuests === 1 ? 'guest' : 'guests';
  const effectiveGuestLabel =
    estimate.effectiveGuests === 1 ? 'guest' : 'guests';

  const selectedAddOnNames = [
    ...estimate.selectedFlatAddOns.map((f) => f.name),
    ...estimate.selectedPerGuestAddOns.map((p) => p.name),
    ...estimate.selectedUnitAddOns.map((u) => `${u.item.name} × ${u.quantity}`),
    ...estimate.quoteRequiredAddOns.map((q) => `${q.name} (Quote)`),
  ];

  const extraSessions = context.extraSessions ?? [];
  const handleAddSession = () => {
    if (extraSessions.length >= 5) return;
    const next: EventSession = {
      id: `sess-${Date.now().toString(36)}`,
      label: '',
      date: context.eventDate || '',
      mealSlot: '',
      guests: context.guestCount || 50,
    };
    onUpdateContext({ extraSessions: [...extraSessions, next] });
  };
  const handleUpdateSession = (id: string, patch: Partial<EventSession>) => {
    onUpdateContext({
      extraSessions: extraSessions.map((s) => (s.id === id ? { ...s, ...patch } : s)),
    });
  };
  const handleRemoveSession = (id: string) => {
    onUpdateContext({
      extraSessions: extraSessions.filter((s) => s.id !== id),
    });
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={strings.reviewSlipTitle}
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        className="flex max-h-[90vh] w-full max-w-[480px] flex-col rounded-t-[10px] border border-[var(--slip-border)] bg-[var(--slip-surface)] text-[var(--ink-primary)] sm:rounded-[10px]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Clean Header */}
        <div className="flex items-center justify-between gap-3 border-b border-[var(--slip-border)] px-4 py-3.5">
          <div className="min-w-0">
            <h2 className="text-[16px] font-semibold text-[var(--ink-primary)]">
              {strings.reviewSlipTitle}
            </h2>
            <p className="truncate text-[13px] text-[var(--ink-secondary)] tabular-nums">
              {estimate.bulkOrderMode
                ? `${strings.bulkBoxesTab} · ${estimate.totalBulkCount ?? 0} ${strings.itemsUnit}`
                : `${activePackage?.name ?? 'Menu'} · ${
                    estimate.isSplitDiet
                      ? `${estimate.vegGuests ?? 0} Veg + ${estimate.nonVegGuests ?? 0} Non-Veg`
                      : `${estimate.enteredGuests} ${enteredGuestLabel}`
                  }`}
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="slip-tap flex h-[34px] w-[34px] shrink-0 items-center justify-center rounded-[6px] border border-[var(--slip-border)] bg-[var(--slip-highlight)] text-[var(--ink-primary)] cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto px-4 py-4 space-y-4">
          {/* Optional Date, Location & Occasion right before sending */}
          <div className="space-y-2.5">
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label
                  htmlFor="review-date"
                  className="block text-[12px] text-[var(--ink-secondary)]"
                >
                  Date (optional)
                </label>
                <input
                  id="review-date"
                  type="date"
                  min={todayIso}
                  value={context.eventDate}
                  onChange={(e) => onUpdateContext({ eventDate: e.target.value })}
                  className="mt-1 h-[38px] w-full rounded-[6px] border border-[var(--slip-border)] bg-[var(--slip-surface)] px-2.5 text-[13px] tabular-nums text-[var(--ink-primary)]"
                />
              </div>
              <div>
                <label
                  htmlFor="review-area"
                  className="block text-[12px] text-[var(--ink-secondary)]"
                >
                  Location (optional)
                </label>
                <input
                  id="review-area"
                  type="text"
                  placeholder="Area or venue"
                  value={context.locality}
                  onChange={(e) => onUpdateContext({ locality: e.target.value })}
                  className="mt-1 h-[38px] w-full rounded-[6px] border border-[var(--slip-border)] bg-[var(--slip-surface)] px-2.5 text-[13px] text-[var(--ink-primary)] placeholder:text-[var(--ink-secondary)]/70"
                />
              </div>
            </div>

            <div>
              <span className="block text-[12px] text-[var(--ink-secondary)]">
                Meal Time (optional)
              </span>
              <div
                role="group"
                aria-label="Meal time"
                className="mt-1 grid grid-cols-4 gap-1.5"
              >
                {MEAL_SLOTS.map((slot) => {
                  const active = context.mealSlot === slot;
                  return (
                    <button
                      key={slot}
                      type="button"
                      aria-pressed={active}
                      onClick={() =>
                        onUpdateContext({ mealSlot: active ? '' : slot })
                      }
                      className={`slip-tap h-[34px] rounded-[6px] text-[12px] whitespace-nowrap cursor-pointer transition-colors ${
                        active
                          ? 'bg-[var(--accent)] font-medium text-[var(--accent-ink)]'
                          : 'border border-[var(--slip-border)] bg-[var(--slip-surface)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                      }`}
                    >
                      {slot}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label
                htmlFor="review-occasion"
                className="block text-[12px] text-[var(--ink-secondary)]"
              >
                Occasion (optional)
              </label>
              <input
                id="review-occasion"
                type="text"
                maxLength={80}
                placeholder="e.g. Housewarming, Birthday, Office Lunch"
                value={context.eventType}
                onChange={(e) => onUpdateContext({ eventType: e.target.value })}
                className="mt-1 h-[38px] w-full rounded-[6px] border border-[var(--slip-border)] bg-[var(--slip-surface)] px-2.5 text-[13px] text-[var(--ink-primary)] placeholder:text-[var(--ink-secondary)]/70"
              />
            </div>

            {/* Optional Multi-Function / Multi-Meal Sessions (Wedding & Multi-Day Caterers) */}
            {config.allowMultiSession && (
              <div className="rounded-[6px] border border-[var(--slip-border)] bg-[var(--slip-highlight)]/60 p-3 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[12px] font-medium text-[var(--ink-primary)]">
                    {strings.additionalFunctions}
                  </span>
                  {extraSessions.length < 5 && (
                    <button
                      type="button"
                      onClick={handleAddSession}
                      className="inline-flex items-center gap-1 text-[12px] font-medium text-[var(--accent)] hover:underline cursor-pointer"
                    >
                      <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{strings.addAnotherFunction}</span>
                    </button>
                  )}
                </div>

                {extraSessions.length > 0 && (
                  <div className="space-y-2">
                    {extraSessions.map((sess) => (
                      <div
                        key={sess.id}
                        className="rounded-[6px] border border-[var(--slip-border)] bg-[var(--slip-surface)] p-2.5 space-y-2"
                      >
                        <div className="flex items-center gap-2">
                          <input
                            type="text"
                            maxLength={40}
                            placeholder="e.g. Mehendi, Sangeet, Reception"
                            value={sess.label}
                            onChange={(e) =>
                              handleUpdateSession(sess.id, { label: e.target.value })
                            }
                            className="h-[34px] flex-1 rounded-[5px] border border-[var(--slip-border)] bg-[var(--slip-surface)] px-2.5 text-[12.5px] text-[var(--ink-primary)]"
                          />
                          <button
                            type="button"
                            onClick={() => handleRemoveSession(sess.id)}
                            aria-label="Remove function"
                            className="flex h-[34px] w-[34px] shrink-0 items-center justify-center rounded-[5px] border border-[var(--slip-border)] text-[var(--ink-secondary)] hover:text-[#9E2A2B] cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </div>
                        <div className="grid grid-cols-3 gap-1.5">
                          <input
                            type="date"
                            min={todayIso}
                            value={sess.date}
                            onChange={(e) =>
                              handleUpdateSession(sess.id, { date: e.target.value })
                            }
                            className="h-[32px] rounded-[5px] border border-[var(--slip-border)] bg-[var(--slip-surface)] px-1.5 text-[11.5px] tabular-nums text-[var(--ink-primary)]"
                          />
                          <select
                            value={sess.mealSlot ?? ''}
                            onChange={(e) =>
                              handleUpdateSession(sess.id, {
                                mealSlot: e.target.value as MealSlot,
                              })
                            }
                            className="h-[32px] rounded-[5px] border border-[var(--slip-border)] bg-[var(--slip-surface)] px-1.5 text-[11.5px] text-[var(--ink-primary)]"
                          >
                            <option value="">Meal</option>
                            {MEAL_SLOTS.map((m) => (
                              <option key={m} value={m}>
                                {m}
                              </option>
                            ))}
                          </select>
                          <input
                            type="number"
                            min={1}
                            max={2000}
                            placeholder="Guests"
                            value={sess.guests}
                            onChange={(e) =>
                              handleUpdateSession(sess.id, {
                                guests: Math.max(
                                  1,
                                  Math.min(2000, Number.parseInt(e.target.value, 10) || 1)
                                ),
                              })
                            }
                            className="h-[32px] rounded-[5px] border border-[var(--slip-border)] bg-[var(--slip-surface)] px-2 text-[12px] tabular-nums text-[var(--ink-primary)]"
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            <div>
              <label
                htmlFor="review-notes"
                className="block text-[12px] text-[var(--ink-secondary)]"
              >
                Special Requests / Notes (optional)
              </label>
              <textarea
                id="review-notes"
                rows={2}
                maxLength={240}
                placeholder="e.g. Serving at 1 PM, less spicy for elders, separate Jain counter"
                value={context.notes ?? ''}
                onChange={(e) => onUpdateContext({ notes: e.target.value })}
                className="mt-1 w-full rounded-[6px] border border-[var(--slip-border)] bg-[var(--slip-surface)] p-2.5 text-[13px] text-[var(--ink-primary)] placeholder:text-[var(--ink-secondary)]/70"
              />
            </div>
          </div>

          {estimate.bulkOrderMode ? (
            <>
              {(estimate.selectedBulkItems?.length ?? 0) === 0 ? (
                <div className="flex items-center justify-between gap-2 rounded-[6px] border border-[var(--accent)]/25 bg-[var(--accent-soft)] px-3 py-2.5 text-[12.5px] leading-[1.4] text-[var(--accent)]">
                  <span>
                    No items picked yet — send an inquiry or pick items first.
                  </span>
                  <button
                    type="button"
                    onClick={onClose}
                    className="shrink-0 font-semibold underline underline-offset-2 cursor-pointer"
                  >
                    Pick items
                  </button>
                </div>
              ) : (
                <div className="divide-y divide-[var(--slip-divider)] border-y border-[var(--slip-divider)] text-[13px]">
                  {(estimate.selectedBulkItems ?? []).map((entry) => (
                    <div
                      key={entry.item.id}
                      className="flex items-center justify-between gap-2 py-2.5"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="font-medium text-[var(--ink-primary)]">
                          {entry.item.name}
                        </p>
                        <p className="text-[12px] text-[var(--ink-secondary)] tabular-nums">
                          {formatQty(entry.quantity)} {entry.item.unitLabel}
                          {config.operatingMode === 'A' && entry.item.rate > 0
                            ? ` × ${formatINR(entry.item.rate)}`
                            : ''}
                        </p>
                      </div>
                      {config.operatingMode === 'A' && entry.subtotal > 0 && (
                        <span className="shrink-0 font-medium tabular-nums text-[var(--ink-primary)]">
                          {formatINR(entry.subtotal)}
                        </span>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </>
          ) : (
            <>
              {estimate.totalSelectedDishes === 0 && (
                <div className="flex items-center justify-between gap-2 rounded-[6px] border border-[var(--accent)]/25 bg-[var(--accent-soft)] px-3 py-2.5 text-[12.5px] leading-[1.4] text-[var(--accent)]">
                  <span>
                    No dishes picked yet — send an inquiry or pick dishes first.
                  </span>
                  <button
                    type="button"
                    onClick={onClose}
                    className="shrink-0 font-semibold underline underline-offset-2 cursor-pointer"
                  >
                    Pick dishes
                  </button>
                </div>
              )}

              {/* Always Included Fixed Items */}
              {activePackage?.fixedItems && activePackage.fixedItems.length > 0 && (
                <div className="rounded-[6px] border border-[var(--slip-border)] bg-[var(--slip-highlight)] px-3 py-2.5 text-[12.5px]">
                  <p className="font-medium text-[var(--accent)]">
                    {strings.alwaysIncluded}
                  </p>
                  <p className="mt-0.5 text-[var(--ink-secondary)]">
                    {activePackage.fixedItems.join(', ')}
                  </p>
                </div>
              )}

              {/* Clean Dish Summary */}
              <div className="divide-y divide-[var(--slip-divider)] border-y border-[var(--slip-divider)] text-[13px]">
                {estimate.slotBreakdowns.map((slot) => (
                  <div key={slot.categoryId} className="py-2.5">
                    <p className="font-medium text-[var(--ink-primary)]">
                      {slot.shortLabel ?? slot.label}{' '}
                      <span className="font-normal text-[var(--ink-secondary)] tabular-nums">
                        ({slot.selectedDishes.length}/{slot.limit})
                      </span>
                    </p>
                    <p className="mt-0.5 text-[var(--ink-secondary)]">
                      {slot.selectedDishes.length > 0
                        ? slot.selectedDishes.map((d) => d.name).join(', ')
                        : 'Not selected'}
                    </p>
                  </div>
                ))}
              </div>
            </>
          )}

          {/* Selected Add-Ons */}
          {selectedAddOnNames.length > 0 && (
            <div className="text-[13px]">
              <p className="font-medium text-[var(--ink-primary)]">
                {strings.addOnsHeading}
              </p>
              <p className="mt-0.5 text-[var(--ink-secondary)]">
                {selectedAddOnNames.join(', ')}
              </p>
            </div>
          )}

          {/* Clean Simple Cost Summary */}
          {config.operatingMode === 'A' && estimate.exactTotal > 0 && (
            <div className="space-y-1.5 border-t border-[var(--slip-border)] pt-3.5 text-[14px] tabular-nums">
              <div className="flex justify-between gap-2 text-[var(--ink-secondary)]">
                <span>
                  {estimate.bulkOrderMode
                    ? `Items (${estimate.totalBulkCount ?? 0})`
                    : estimate.isSplitDiet
                      ? `Food (${estimate.vegGuests ?? 0} Veg + ${estimate.nonVegGuests ?? 0} Non-Veg${
                          estimate.isBelowMinGuests ? ` · min ${estimate.minGuests}` : ''
                        })`
                      : `Food (${estimate.effectiveGuests} ${effectiveGuestLabel}${
                          estimate.isBelowMinGuests ? ' min.' : ''
                        })`}
                </span>
                <span className="shrink-0 text-[var(--ink-primary)]">
                  {formatINR(foodTotal)}
                </span>
              </div>

              {estimate.isSplitDiet &&
                estimate.nonVegPlateRate &&
                estimate.nonVegPlateRate > estimate.baseRatePerGuest && (
                  <p className="text-[12px] text-[var(--ink-secondary)]">
                    Veg {formatINR(estimate.baseRatePerGuest)}/plate · Non-Veg{' '}
                    {formatINR(estimate.nonVegPlateRate)}/plate
                  </p>
                )}

              {!estimate.bulkOrderMode && estimate.isBelowMinGuests && activePackage && (
                <p className="text-[12px] text-[var(--ink-secondary)]">
                  Minimum billing for {activePackage.name} is {estimate.minGuests}{' '}
                  {estimate.minGuests === 1 ? 'guest' : 'guests'}.
                </p>
              )}

              {!estimate.bulkOrderMode && estimate.totalDishSurchargePerGuest > 0 && (
                <p className="text-[12px] text-[var(--ink-secondary)]">
                  Includes +{formatINR(estimate.totalDishSurchargePerGuest)}/person
                  for extra or premium dishes.
                </p>
              )}

              {addOnsTotal > 0 && (
                <div className="flex justify-between text-[var(--ink-secondary)]">
                  <span>{strings.addOnsHeading}</span>
                  <span className="text-[var(--ink-primary)]">
                    {formatINR(addOnsTotal)}
                  </span>
                </div>
              )}

              {!estimate.taxInclusive && (
                <div className="flex justify-between text-[var(--ink-secondary)]">
                  <span>GST ({Math.round(estimate.taxRate * 100)}%)</span>
                  <span className="text-[var(--ink-primary)]">
                    {formatINR(estimate.taxAmount)}
                  </span>
                </div>
              )}

              <div className="flex justify-between border-t border-[var(--slip-divider)] pt-2 text-[16px] font-semibold text-[var(--ink-primary)]">
                <span>
                  {strings.estimateLabel}
                  {estimate.taxInclusive ? (
                    <span className="ml-1.5 text-[11px] font-normal text-[var(--ink-secondary)]">
                      (incl. GST)
                    </span>
                  ) : null}
                </span>
                <span>{formatINR(estimate.exactTotal)}</span>
              </div>

              {hasQuoteItems && (
                <p className="text-[12px] text-[var(--ink-secondary)]">
                  + Quote-on-call add-ons
                </p>
              )}
            </div>
          )}

          {config.operatingMode === 'C' && estimate.rangeHigh > 0 && (
            <div className="rounded-[6px] border border-[var(--slip-border)] bg-[var(--slip-highlight)] px-3.5 py-3 tabular-nums">
              <p className="text-[12px] text-[var(--ink-secondary)]">
                {strings.estimatedRangeLabel}
                {!estimate.bulkOrderMode && estimate.isBelowMinGuests
                  ? ` (min. ${estimate.minGuests} guests)`
                  : ''}
              </p>
              <p className="mt-0.5 text-[18px] font-semibold text-[var(--ink-primary)]">
                {formatINR(estimate.rangeLow)} – {formatINR(estimate.rangeHigh)}
              </p>
              {hasQuoteItems && (
                <p className="mt-1 text-[12px] text-[var(--ink-secondary)]">
                  + Quote-on-call add-ons
                </p>
              )}
            </div>
          )}

          <p className="text-[12px] leading-[1.45] text-[var(--ink-secondary)]">
            {config.disclaimer}
          </p>
        </div>

        {/* One-Tap Footer Actions */}
        <div className="border-t border-[var(--slip-border)] bg-[var(--slip-highlight)] px-4 pt-3.5 pb-[calc(0.875rem+env(safe-area-inset-bottom))] space-y-2">
          {hasValidWhatsApp ? (
            <a
              href={catererWhatsAppHref}
              target={waTarget}
              rel={waRel}
              className="slip-tap flex h-[46px] w-full items-center justify-center rounded-[6px] bg-[var(--accent)] px-4 text-[15px] font-medium text-[var(--accent-ink)]"
            >
              {strings.sendOnWhatsApp}
            </a>
          ) : (
            <button
              type="button"
              onClick={onCopyShareLink}
              className="slip-tap flex h-[46px] w-full items-center justify-center rounded-[6px] bg-[var(--accent)] px-4 text-[15px] font-medium text-[var(--accent-ink)] cursor-pointer"
            >
              {copiedState === 'link' ? strings.copied : strings.copyLink}
            </button>
          )}

          <div className="grid grid-cols-2 gap-2">
            <a
              href={groupShareHref}
              target={waTarget}
              rel={waRel}
              className="slip-tap flex h-[40px] items-center justify-center gap-1.5 rounded-[6px] border border-[var(--slip-border)] bg-[var(--slip-surface)] px-3 text-[13px] font-medium text-[var(--ink-primary)]"
            >
              <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{strings.shareWithFamily}</span>
            </a>

            <button
              type="button"
              onClick={onCopyShareLink}
              className="slip-tap flex h-[40px] items-center justify-center gap-1.5 rounded-[6px] border border-[var(--slip-border)] bg-[var(--slip-surface)] px-3 text-[13px] font-medium text-[var(--ink-primary)] cursor-pointer"
            >
              {copiedState === 'link' ? (
                <>
                  <Check className="h-3.5 w-3.5 text-[var(--accent)]" aria-hidden="true" />
                  <span className="text-[var(--accent)]">{strings.copied}</span>
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{strings.copyLink}</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
