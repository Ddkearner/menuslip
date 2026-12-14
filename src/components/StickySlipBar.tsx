import { ChevronRight } from 'lucide-react';
import { formatINR } from '../lib/calculator';
import type {
  CatererConfig,
  EstimateBreakdown,
  PackageDefinition,
} from '../types/menuslip';

interface StickySlipBarProps {
  config: CatererConfig;
  activePackage: PackageDefinition;
  estimate: EstimateBreakdown;
  onOpenReceipt: () => void;
}

export function StickySlipBar({
  config,
  activePackage,
  estimate,
  onOpenReceipt,
}: StickySlipBarProps) {
  const dishProgress =
    estimate.totalAllowedDishes > 0
      ? `${estimate.totalSelectedDishes}/${estimate.totalAllowedDishes} dishes`
      : `${estimate.totalSelectedDishes} ${
          estimate.totalSelectedDishes === 1 ? 'dish' : 'dishes'
        }`;
  const guestLabel = estimate.enteredGuests === 1 ? 'guest' : 'guests';
  const perGuestEffective =
    estimate.effectiveGuests > 0 && estimate.exactTotal > 0
      ? Math.round(estimate.exactTotal / estimate.effectiveGuests)
      : 0;

  return (
    <div className="fixed inset-x-0 bottom-0 z-30 flex justify-center pointer-events-none">
      <div className="pointer-events-auto w-full max-w-[480px] border-t border-[var(--slip-border)] bg-[var(--slip-surface)] pb-[env(safe-area-inset-bottom)] sm:border-x">
        <div className="flex min-h-[64px] items-center justify-between gap-2.5 px-3.5 sm:px-4 py-2">
          <button
            type="button"
            onClick={onOpenReceipt}
            className="min-w-0 flex-1 text-left cursor-pointer"
          >
            <p className="truncate text-[12px] text-[var(--ink-secondary)] tabular-nums">
              {dishProgress} · {estimate.enteredGuests} {guestLabel}
              {estimate.isBelowMinGuests && config.operatingMode !== 'B'
                ? ` (min ${estimate.minGuests})`
                : ''}
            </p>

            {config.operatingMode === 'A' && (
              <p className="mt-0.5 truncate text-[15px] sm:text-[16px] font-semibold tabular-nums text-[var(--ink-primary)]">
                {estimate.exactTotal > 0 ? (
                  <>
                    {formatINR(estimate.exactTotal)}{' '}
                    <span className="text-[12px] font-normal text-[var(--ink-secondary)]">
                      est.
                      {perGuestEffective > 0
                        ? ` · ${formatINR(perGuestEffective)}/guest`
                        : ''}
                    </span>
                  </>
                ) : (
                  <span className="text-[14px] font-medium">Custom quote</span>
                )}
              </p>
            )}

            {config.operatingMode === 'C' && (
              <p className="mt-0.5 truncate text-[13.5px] min-[380px]:text-[15px] font-semibold tabular-nums text-[var(--ink-primary)]">
                {estimate.rangeHigh > 0
                  ? `${formatINR(estimate.rangeLow)} – ${formatINR(estimate.rangeHigh)}`
                  : 'Custom quote'}
              </p>
            )}

            {config.operatingMode === 'B' && (
              <p className="mt-0.5 truncate text-[15px] font-semibold text-[var(--ink-primary)]">
                {activePackage.name}
              </p>
            )}
          </button>

          <button
            type="button"
            onClick={onOpenReceipt}
            className="slip-tap inline-flex h-[42px] shrink-0 items-center gap-1 rounded-[6px] bg-[var(--accent)] px-3.5 sm:px-4 text-[14px] font-medium text-[var(--accent-ink)] whitespace-nowrap cursor-pointer"
          >
            <span className="hidden min-[380px]:inline">Review &amp; Send</span>
            <span className="min-[380px]:hidden">Review</span>
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );
}
