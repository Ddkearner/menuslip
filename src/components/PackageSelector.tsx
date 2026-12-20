import { useState } from 'react';
import { Pencil, Plus } from 'lucide-react';
import { formatINR, resolveGuestSlab } from '../lib/calculator';
import { getSlipStrings } from '../lib/slipI18n';
import { isDishAllowedInPackage, isUnlimitedSlotLimit } from '../lib/slipSections';
import type { CatererConfig, DietPreference } from '../types/menuslip';

interface PackageSelectorProps {
  config: CatererConfig;
  selectedPackageId: string;
  guestCount: number;
  contextDiet: DietPreference;
  onSelectPackage: (packageId: string) => void;
  editHooks?: {
    activePackageId?: string | null;
    isSectionActive?: boolean;
    onEditPackages: (packageId?: string) => void;
  };
}

export function PackageSelector({
  config,
  selectedPackageId,
  guestCount,
  contextDiet,
  onSelectPackage,
  editHooks,
}: PackageSelectorProps) {
  const strings = getSlipStrings(config.slipLanguage);
  const [showDetails, setShowDetails] = useState(false);

  const activePackage =
    config.packages.find((p) => p.id === selectedPackageId) ?? config.packages[0];

  if (!activePackage) {
    return null;
  }

  const taxNote = config.taxInclusive
    ? 'GST included'
    : `GST (${Math.round(config.taxRate * 100)}%)`;

  const hasDetailsContent =
    activePackage.inclusions.length > 0 ||
    activePackage.exclusions.length > 0 ||
    (config.operatingMode === 'A' && activePackage.slabs.length > 0);

  return (
    <section aria-labelledby="pkg-heading" className="mx-3.5 mt-5">
      <div className="mb-2 flex items-center justify-between gap-2 px-0.5">
        <h2
          id="pkg-heading"
          className="text-[13px] font-medium text-[var(--ink-secondary)]"
        >
          {strings.packageHeading}
        </h2>
        <div className="flex items-center gap-2">
          {editHooks && (
            <button
              type="button"
              onClick={() => editHooks.onEditPackages()}
              className={`inline-flex items-center gap-1 rounded-[5px] px-2 py-0.5 text-[11px] font-medium transition-colors cursor-pointer ${
                editHooks.isSectionActive && !editHooks.activePackageId
                  ? 'bg-[#0071e3] text-white'
                  : 'bg-[#0071e3]/10 text-[#0071e3] hover:bg-[#0071e3]/20'
              }`}
            >
              <Plus className="h-3 w-3" aria-hidden="true" />
              <span>Manage packages</span>
            </button>
          )}
          {hasDetailsContent && !editHooks && (
            <button
              type="button"
              onClick={() => setShowDetails((prev) => !prev)}
              aria-expanded={showDetails}
              className="text-[12px] font-medium text-[var(--accent)] hover:underline cursor-pointer"
            >
              {showDetails ? 'Hide details' : 'Details'}
            </button>
          )}
        </div>
      </div>

      {/* Balanced Responsive Package Cards */}
      <div
        className={`grid gap-2.5 ${
          config.packages.length === 1 ? 'grid-cols-1' : 'grid-cols-2'
        }`}
      >
        {config.packages.map((pkg, idx) => {
          const isSelected = pkg.id === selectedPackageId;
          const isOrphanLast =
            config.packages.length > 1 &&
            config.packages.length % 2 === 1 &&
            idx === config.packages.length - 1;
          const showGuestCount = config.slipSections?.showGuestCount !== false;
          const effectiveGuests = showGuestCount
            ? Math.max(guestCount, pkg.minGuests)
            : Math.max(1, pkg.minGuests || 1);
          const { rate } = resolveGuestSlab(pkg, effectiveGuests);
          const lowestSlabRate =
            pkg.slabs.length > 0
              ? Math.min(...pkg.slabs.map((s) => s.rate))
              : rate;

          let totalDishes = 0;
          let hasUnlimitedSlot = false;
          for (const s of pkg.slots) {
            const hasEligible = config.dishes.some((d) => {
              if (d.categoryId !== s.categoryId) return false;
              if (!isDishAllowedInPackage(d, pkg.id)) return false;
              if (contextDiet === 'veg') return d.diet === 'veg';
              if (contextDiet === 'jain') return d.diet === 'veg' && d.jainAvailable;
              return true;
            });
            if (!hasEligible) continue;
            if (isUnlimitedSlotLimit(s.limit)) {
              hasUnlimitedSlot = true;
            } else {
              totalDishes += Math.max(1, Math.round(s.limit as number));
            }
          }

          const isEditingThis =
            Boolean(editHooks) && editHooks?.activePackageId === pkg.id;

          return (
            <button
              key={pkg.id}
              type="button"
              onClick={() => {
                onSelectPackage(pkg.id);
                if (editHooks) editHooks.onEditPackages(pkg.id);
              }}
              aria-pressed={isSelected}
              className={`relative slip-tap flex flex-col justify-between rounded-[8px] px-3.5 py-3 text-left cursor-pointer ${
                isOrphanLast ? 'col-span-2' : ''
              } ${
                isEditingThis
                  ? 'border-2 border-[#0071e3] bg-[#0071e3]/[0.04]'
                  : isSelected
                    ? editHooks
                      ? 'border-2 border-[var(--accent)] bg-[var(--slip-surface)] hover:border-[#0071e3]'
                      : 'border-2 border-[var(--accent)] bg-[var(--slip-surface)]'
                    : editHooks
                      ? 'border border-dashed border-[#0071e3]/45 bg-[var(--slip-surface)] hover:border-[#0071e3]'
                      : 'border border-[var(--slip-border)] bg-[var(--slip-surface)]'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <span className="line-clamp-2 break-words text-[15px] leading-[1.25] font-semibold text-[var(--ink-primary)]">
                  {pkg.name}
                </span>
                {editHooks ? (
                  <span
                    aria-hidden="true"
                    className={`mt-0.5 flex h-[20px] w-[20px] shrink-0 items-center justify-center rounded-full ${
                      isEditingThis
                        ? 'bg-[#0071e3] text-white'
                        : 'bg-[#0071e3]/10 text-[#0071e3]'
                    }`}
                  >
                    <Pencil className="h-2.5 w-2.5" />
                  </span>
                ) : (
                  <span
                  aria-hidden="true"
                  className={`mt-0.5 flex h-[16px] w-[16px] shrink-0 items-center justify-center rounded-full border ${
                    isSelected
                      ? 'border-[var(--accent)] bg-[var(--slip-surface)]'
                      : 'border-[var(--ink-secondary)]/35 bg-[var(--slip-surface)]'
                  }`}
                >
                  {isSelected && (
                    <span className="h-[8px] w-[8px] rounded-full bg-[var(--accent)]" />
                  )}
                </span>
                )}
              </div>

              {config.operatingMode === 'A' && (
                <p className="mt-1.5 text-[15px] font-semibold tabular-nums text-[var(--ink-primary)]">
                  {rate > 0 ? (
                    <>
                      {formatINR(rate)}
                      <span className="text-[12px] font-normal text-[var(--ink-secondary)]">
                        /person
                      </span>
                    </>
                  ) : (
                    <span className="text-[13px] font-medium text-[var(--ink-secondary)]">
                      Custom quote
                    </span>
                  )}
                </p>
              )}

              {config.operatingMode === 'C' && (
                <p className="mt-1.5 text-[13px] font-medium tabular-nums text-[var(--ink-primary)]">
                  {lowestSlabRate > 0
                    ? `~${formatINR(lowestSlabRate)}/person`
                    : 'Custom quote'}
                </p>
              )}

              <p className="mt-1 text-[12px] text-[var(--ink-secondary)] tabular-nums">
                {hasUnlimitedSlot
                  ? totalDishes > 0
                    ? `${totalDishes}+ ${strings.dishesUnit}`
                    : strings.freePickLabel
                  : `${totalDishes} ${totalDishes === 1 ? strings.dishSingular : strings.dishesUnit}`}
                {pkg.fixedItems && pkg.fixedItems.length > 0
                  ? ` + ${pkg.fixedItems.length} fixed`
                  : ''}
              </p>

              {config.operatingMode === 'A' &&
                config.allowSplitDietGuests &&
                contextDiet === 'veg-nonveg' &&
                pkg.nonVegRateAddOn &&
                pkg.nonVegRateAddOn > 0 && (
                  <p className="mt-0.5 text-[11px] text-[var(--ink-secondary)] tabular-nums">
                    Non-Veg +{formatINR(pkg.nonVegRateAddOn)}{strings.perPlate}
                  </p>
                )}
            </button>
          );
        })}
      </div>

      {/* Expandable Details Only When Requested */}
      {showDetails && hasDetailsContent && (
        <div className="mt-2.5 space-y-2.5 rounded-[8px] border border-[var(--slip-border)] bg-[var(--slip-surface)] px-4 py-3 text-[13px] leading-[1.5]">
          {activePackage.inclusions.length > 0 && (
            <p className="text-[var(--ink-secondary)]">
              <span className="font-medium text-[var(--ink-primary)]">
                Included:{' '}
              </span>
              {activePackage.inclusions.join(' · ')}
            </p>
          )}

          {activePackage.exclusions.length > 0 && (
            <p className="text-[var(--ink-secondary)]">
              <span className="font-medium text-[var(--ink-primary)]">
                Not included:{' '}
              </span>
              {activePackage.exclusions.join(' · ')}
              {!config.taxInclusive ? ` · ${taxNote}` : ''}
            </p>
          )}

          {config.operatingMode === 'A' && activePackage.slabs.length > 0 && (
            <div className="border-t border-[var(--slip-divider)] pt-2.5 space-y-1 text-[12px] tabular-nums text-[var(--ink-secondary)]">
              {activePackage.slabs.map((slab, idx) => (
                <div key={idx} className="flex justify-between">
                  <span>
                    {slab.max === null
                      ? `${slab.min}+ guests`
                      : `${slab.min}–${slab.max} guests`}
                  </span>
                  <span className="font-medium text-[var(--ink-primary)]">
                    {formatINR(slab.rate)}/person
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
