import { ChevronRight } from 'lucide-react';
import { computeMultiFunctionGrandTotal, formatINR } from '../lib/calculator';
import { getSlipStrings } from '../lib/slipI18n';
import { resolveSlipSections, type ResolvedSlipSections } from '../lib/slipSections';
import type {
  CatererConfig,
  EstimateBreakdown,
  PackageDefinition,
} from '../types/menuslip';

interface StickySlipBarProps {
  config: CatererConfig;
  activePackage?: PackageDefinition;
  estimate: EstimateBreakdown;
  multiFunctionSummary?: ReturnType<typeof computeMultiFunctionGrandTotal>;
  sections?: ResolvedSlipSections;
  onOpenReceipt: () => void;
}

export function StickySlipBar({
  config,
  activePackage,
  estimate,
  multiFunctionSummary,
  sections: sectionsProp,
  onOpenReceipt,
}: StickySlipBarProps) {
  const isLinearFlow = Boolean(config.enableLinearWeddingFlow);
  const hasMultiFn = Boolean(
    multiFunctionSummary &&
      (isLinearFlow
        ? multiFunctionSummary.entries.length >= 1
        : multiFunctionSummary.entries.length > 1)
  );
  const effExactTotal = hasMultiFn ? multiFunctionSummary!.grandExactTotal : estimate.exactTotal;
  const effRangeLow = hasMultiFn ? multiFunctionSummary!.grandRangeLow : estimate.rangeLow;
  const effRangeHigh = hasMultiFn ? multiFunctionSummary!.grandRangeHigh : estimate.rangeHigh;
  const sections = sectionsProp ?? resolveSlipSections(config.slipSections);
  const strings = getSlipStrings(config.slipLanguage);
  const linearTotalDishes = isLinearFlow
    ? (multiFunctionSummary?.entries ?? []).reduce(
        (sum, e) => sum + e.estimate.totalSelectedDishes,
        0
      )
    : 0;
  const dishProgress = isLinearFlow
    ? `${linearTotalDishes} ${
        linearTotalDishes === 1 ? strings.itemSingular : strings.itemsUnit
      }${
        (multiFunctionSummary?.activeFunctionCount ?? 0) > 0
          ? ` · ${multiFunctionSummary!.activeFunctionCount} ${
              multiFunctionSummary!.activeFunctionCount === 1 ? 'function' : 'functions'
            }`
          : ''
      }`
    : estimate.bulkOrderMode
      ? `${estimate.totalBulkCount ?? 0} ${
          (estimate.totalBulkCount ?? 0) === 1 ? strings.itemSingular : strings.itemsUnit
        }`
      : !estimate.hasUnlimitedSlots && estimate.totalAllowedDishes > 0
        ? `${estimate.totalSelectedDishes}/${estimate.totalAllowedDishes} ${strings.dishesUnit}`
        : `${estimate.totalSelectedDishes} ${strings.selectedUnit}`;
  const guestLabel =
    estimate.enteredGuests === 1 ? strings.guestSingular : strings.guestsPlural;
  const perGuestEffective =
    sections.showGuestCount &&
    !estimate.bulkOrderMode &&
    estimate.effectiveGuests > 0 &&
    estimate.exactTotal > 0
      ? Math.round(estimate.exactTotal / estimate.effectiveGuests)
      : 0;
  const hasMrpOnlyItems = (estimate.selectedBulkItems ?? []).some(
    (entry) => Boolean(entry.priceLabel && entry.unitRate === 0)
  );
  const mrpSampleLabel =
    (estimate.selectedBulkItems ?? []).find((e) => e.priceLabel && e.unitRate === 0)
      ?.priceLabel ?? 'MRP';
  const showGuestMeta = sections.showGuestCount;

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
              {dishProgress}
              {showGuestMeta && !isLinearFlow &&
                (!estimate.bulkOrderMode ? (
                  <>
                    {' '}
                    ·{' '}
                    {estimate.isSplitDiet
                      ? `${estimate.vegGuests ?? 0}V + ${estimate.nonVegGuests ?? 0}NV`
                      : `${estimate.enteredGuests} ${guestLabel}`}
                    {estimate.isBelowMinGuests && config.operatingMode !== 'B'
                      ? ` (${strings.minShort.toLowerCase()} ${estimate.minGuests})`
                      : ''}
                  </>
                ) : (
                  <>
                    {' '}
                    · {estimate.enteredGuests} {guestLabel}
                  </>
                ))}
            </p>

            {config.operatingMode === 'A' && (
              <p className="mt-0.5 truncate text-[15px] sm:text-[16px] font-semibold tabular-nums text-[var(--ink-primary)]">
                {effExactTotal > 0 ? (
                  <>
                    {formatINR(effExactTotal)}{' '}
                    <span className="text-[12px] font-normal text-[var(--ink-secondary)]">
                      {hasMultiFn
                        ? `total · ${multiFunctionSummary!.activeFunctionCount || 0} functions`
                        : strings.estShort}
                      {estimate.hasUnpricedPackage ? ' + custom quote' : ''}
                      {!hasMultiFn && hasMrpOnlyItems ? ` + ${mrpSampleLabel}` : ''}
                      {!hasMultiFn && perGuestEffective > 0
                        ? ` · ${formatINR(perGuestEffective)}/${strings.guestSingular}`
                        : ''}
                    </span>
                  </>
                ) : hasMrpOnlyItems ? (
                  <span className="text-[14px] font-semibold">{mrpSampleLabel}</span>
                ) : (
                  <span className="text-[14px] font-medium">
                    {estimate.bulkOrderMode
                      ? strings.addItemsToEstimate
                      : strings.customQuoteLabel}
                  </span>
                )}
              </p>
            )}

            {config.operatingMode === 'C' && (
              <p className="mt-0.5 truncate text-[13.5px] min-[380px]:text-[15px] font-semibold tabular-nums text-[var(--ink-primary)]">
                {effRangeHigh > 0
                  ? `${formatINR(effRangeLow)} – ${formatINR(effRangeHigh)}`
                  : hasMrpOnlyItems
                    ? mrpSampleLabel
                    : estimate.bulkOrderMode
                      ? strings.addItemsToEstimate
                      : strings.customQuoteLabel}
              </p>
            )}

            {config.operatingMode === 'B' && (
              <p className="mt-0.5 truncate text-[15px] font-semibold text-[var(--ink-primary)]">
                {isLinearFlow
                  ? hasMultiFn
                    ? multiFunctionSummary!.entries.map((e) => e.fn.label).join(' · ')
                    : strings.customQuoteLabel
                  : estimate.bulkOrderMode
                    ? config.catalogType === 'bulk'
                      ? strings.directMenuTab
                      : strings.bulkBoxesTab
                    : activePackage?.name ?? strings.customQuoteLabel}
              </p>
            )}
          </button>

          <button
            type="button"
            onClick={onOpenReceipt}
            className="slip-tap inline-flex h-[42px] shrink-0 items-center gap-1 rounded-[6px] bg-[var(--accent)] px-3.5 sm:px-4 text-[14px] font-medium text-[var(--accent-ink)] whitespace-nowrap cursor-pointer"
          >
            <span className="hidden min-[380px]:inline">{strings.reviewAndSend}</span>
            <span className="min-[380px]:hidden">{strings.reviewShort}</span>
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );
}
