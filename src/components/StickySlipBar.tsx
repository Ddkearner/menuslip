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
  return (
    <div className="fixed inset-x-0 bottom-0 z-30 flex justify-center pointer-events-none">
      <div className="pointer-events-auto flex h-[64px] w-full max-w-[480px] items-center justify-between gap-3 border-t border-[var(--slip-border)] bg-[var(--slip-surface)] px-4 sm:border-x">
        <button
          type="button"
          onClick={onOpenReceipt}
          className="min-w-0 flex-1 text-left cursor-pointer"
        >
          <p className="truncate text-[12px] text-[var(--ink-secondary)] tabular-nums">
            {estimate.totalSelectedDishes} dishes · {estimate.enteredGuests} guests
          </p>

          {config.operatingMode === 'A' && (
            <p className="mt-0.5 truncate text-[16px] font-semibold tabular-nums text-[var(--ink-primary)]">
              {formatINR(estimate.exactTotal)}{' '}
              <span className="text-[12px] font-normal text-[var(--ink-secondary)]">
                est.
              </span>
            </p>
          )}

          {config.operatingMode === 'C' && (
            <p className="mt-0.5 truncate text-[15px] font-semibold tabular-nums text-[var(--ink-primary)]">
              {formatINR(estimate.rangeLow)} – {formatINR(estimate.rangeHigh)}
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
          className="slip-tap inline-flex h-[42px] shrink-0 items-center gap-1 rounded-[6px] bg-[var(--accent)] px-4 text-[14px] font-medium text-[var(--accent-ink)] whitespace-nowrap cursor-pointer"
        >
          <span>Review &amp; Send</span>
          <ChevronRight className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
