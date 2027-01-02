import { useState } from 'react';
import { Check, Lock, Pencil, Plus, Scale, X } from 'lucide-react';
import { formatINR, resolveGuestSlab } from '../lib/calculator';
import { resolvePackageGuestLock } from '../lib/packageLock';
import { getSlipStrings } from '../lib/slipI18n';
import { isDishAllowedInPackage, isUnlimitedSlotLimit } from '../lib/slipSections';
import type { CatererConfig, DietPreference } from '../types/menuslip';

interface PackageSelectorProps {
  config: CatererConfig;
  selectedPackageId: string;
  selectedPackageIds?: string[];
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
  selectedPackageIds,
  guestCount,
  contextDiet,
  onSelectPackage,
  editHooks,
}: PackageSelectorProps) {
  const strings = getSlipStrings(config.slipLanguage);
  const [showDetails, setShowDetails] = useState(false);
  const [compareOpen, setCompareOpen] = useState(false);

  const isMultiPackage = Boolean(config.allowMultiPackageSelect);
  const selectedIdSet = new Set(
    isMultiPackage && selectedPackageIds && selectedPackageIds.length > 0
      ? selectedPackageIds
      : [selectedPackageId]
  );

  const activePackage =
    config.packages.find((p) => p.id === selectedPackageId) ?? config.packages[0];

  if (!activePackage) {
    return null;
  }

  const showGuestCount = config.slipSections?.showGuestCount !== false;
  const lockInfo = resolvePackageGuestLock(config, guestCount, showGuestCount);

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
          {isMultiPackage && config.packages.length > 1 && (
            <span className="ml-1.5 text-[11.5px] font-normal text-[var(--accent)]">
              · {selectedIdSet.size} selected (pick 1+)
            </span>
          )}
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
          {config.enablePackageCompare && config.packages.length >= 2 && !editHooks && (
            <button
              type="button"
              onClick={() => setCompareOpen(true)}
              className="inline-flex items-center gap-1 text-[12px] font-medium text-[var(--accent)] hover:underline cursor-pointer"
            >
              <Scale className="h-3 w-3" aria-hidden="true" />
              <span>Compare</span>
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

      {lockInfo.active && lockInfo.lockedCount > 0 && !editHooks && (
        <div className="mb-2.5 flex items-start gap-2 rounded-[8px] border border-[var(--slip-border)] bg-[var(--slip-highlight)] px-3 py-2 text-[12px] leading-[1.35] text-[var(--ink-secondary)]">
          <Lock
            className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--accent)]"
            aria-hidden="true"
          />
          <span>
            {config.packageGuestLockNote?.trim() ||
              'Locked packages open automatically once guest count reaches their minimum limit. Choose an available package below for smaller events.'}
          </span>
        </div>
      )}

      {/* Balanced Responsive Package Cards */}
      <div
        className={`grid gap-2.5 ${
          config.packages.length === 1 ? 'grid-cols-1' : 'grid-cols-2'
        }`}
      >
        {config.packages.map((pkg, idx) => {
          const isLocked = !editHooks && lockInfo.lockedIds.has(pkg.id);
          const isSelected = !isLocked && selectedIdSet.has(pkg.id);
          const isOrphanLast =
            config.packages.length > 1 &&
            config.packages.length % 2 === 1 &&
            idx === config.packages.length - 1;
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
              disabled={isLocked}
              aria-disabled={isLocked}
              onClick={() => {
                if (isLocked) return;
                onSelectPackage(pkg.id);
                if (editHooks) editHooks.onEditPackages(pkg.id);
              }}
              aria-pressed={isSelected}
              className={`relative slip-tap flex flex-col justify-between rounded-[8px] px-3.5 py-3 text-left ${
                isLocked ? 'cursor-not-allowed opacity-60' : 'cursor-pointer'
              } ${
                isOrphanLast ? 'col-span-2' : ''
              } ${
                isEditingThis
                  ? 'border-2 border-[#0071e3] bg-[#0071e3]/[0.04]'
                  : isLocked
                    ? 'border border-[var(--slip-border)] bg-[var(--slip-highlight)]/65'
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
                ) : isLocked ? (
                  <span
                    aria-hidden="true"
                    className="mt-0.5 flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-full bg-black/[0.07] text-[var(--ink-secondary)]"
                  >
                    <Lock className="h-2.5 w-2.5" />
                  </span>
                ) : isMultiPackage ? (
                  <span
                    aria-hidden="true"
                    className={`mt-0.5 flex h-[17px] w-[17px] shrink-0 items-center justify-center rounded-[5px] border transition-colors ${
                      isSelected
                        ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-ink)]'
                        : 'border-[var(--ink-secondary)]/35 bg-[var(--slip-surface)]'
                    }`}
                  >
                    {isSelected && <Check className="h-3 w-3 stroke-[3]" />}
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

              {isLocked && (
                <p className="mt-1 inline-flex items-center gap-1 self-start rounded-[5px] bg-black/[0.06] px-1.5 py-0.5 text-[10.5px] font-semibold text-[var(--ink-primary)] tabular-nums">
                  <Lock className="h-2.5 w-2.5 shrink-0" aria-hidden="true" />
                  <span>Min {pkg.minGuests} guests</span>
                </p>
              )}

              {pkg.capacityHint && (
                <p className="mt-0.5 text-[11px] text-[var(--accent)] font-medium">
                  {pkg.capacityHint}
                </p>
              )}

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

      {/* Inline Package Inclusions / Exclusions Preview (opt-in) */}
      {config.showPackageInclusionsInline &&
        (activePackage.inclusions.length > 0 || activePackage.exclusions.length > 0) && (
          <div className="mt-2 rounded-[8px] border border-[var(--slip-border)] bg-[var(--slip-highlight)]/70 px-3.5 py-2.5 text-[12px] leading-[1.45] space-y-1">
            {activePackage.inclusions.length > 0 && (
              <p className="text-[var(--ink-secondary)]">
                <span className="font-semibold text-[var(--ink-primary)]">Included: </span>
                {activePackage.inclusions.join(' · ')}
              </p>
            )}
            {activePackage.exclusions.length > 0 && (
              <p className="text-[var(--ink-secondary)]">
                <span className="font-semibold text-[var(--ink-primary)]">Extra: </span>
                {activePackage.exclusions.join(' · ')}
              </p>
            )}
          </div>
        )}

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

      {/* Side-by-Side Package Comparison Modal (opt-in) */}
      {compareOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Compare Packages"
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 p-3"
          onClick={() => setCompareOpen(false)}
        >
          <div
            className="w-full max-w-[540px] max-h-[85vh] flex flex-col overflow-hidden rounded-t-[14px] sm:rounded-[14px] border border-[var(--slip-border)] bg-[var(--slip-surface)] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[var(--slip-border)] px-4 py-3">
              <h3 className="text-[15px] font-semibold text-[var(--ink-primary)]">
                Compare Packages ({config.packages.length})
              </h3>
              <button
                type="button"
                onClick={() => setCompareOpen(false)}
                aria-label="Close comparison"
                className="flex h-8 w-8 items-center justify-center rounded-full border border-[var(--slip-border)] text-[var(--ink-secondary)] cursor-pointer"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
            <div className="flex-1 overflow-x-auto overflow-y-auto p-3.5">
              <div className="grid gap-2.5" style={{ gridTemplateColumns: `repeat(${Math.min(config.packages.length, 4)}, minmax(155px, 1fr))` }}>
                {config.packages.map((pkg) => {
                  const isPkgLocked = lockInfo.lockedIds.has(pkg.id);
                  const selected = !isPkgLocked && pkg.id === selectedPackageId;
                  const effG = showGuestCount ? Math.max(guestCount, pkg.minGuests) : Math.max(1, pkg.minGuests || 1);
                  const { rate } = resolveGuestSlab(pkg, effG);
                  return (
                    <div
                      key={pkg.id}
                      className={`rounded-[10px] border p-3 space-y-2 text-[12px] ${
                        selected
                          ? 'border-2 border-[var(--accent)] bg-[var(--accent-soft)]/35'
                          : 'border-[var(--slip-border)] bg-[var(--slip-surface)]'
                      }`}
                    >
                      <div>
                        <p className="text-[14px] font-semibold text-[var(--ink-primary)]">
                          {pkg.name}
                        </p>
                        {config.operatingMode !== 'B' && (
                          <p className="mt-0.5 font-semibold text-[var(--accent)] tabular-nums">
                            {rate > 0 ? `${formatINR(rate)}/pax` : 'Custom quote'}
                          </p>
                        )}
                        <p className="text-[11px] text-[var(--ink-secondary)]">
                          Min {pkg.minGuests} guests · {pkg.serviceDuration}
                        </p>
                      </div>

                      <div className="border-t border-[var(--slip-divider)] pt-2 space-y-1 text-[11.5px] text-[var(--ink-secondary)]">
                        {pkg.slots.map((s) => (
                          <div key={s.categoryId} className="flex justify-between gap-1">
                            <span className="truncate">{s.shortLabel || s.label}</span>
                            <span className="shrink-0 font-semibold text-[var(--ink-primary)]">
                              {isUnlimitedSlotLimit(s.limit) ? 'All' : s.limit}
                            </span>
                          </div>
                        ))}
                      </div>

                      {pkg.inclusions.length > 0 && (
                        <div className="border-t border-[var(--slip-divider)] pt-2">
                          <p className="font-semibold text-[var(--ink-primary)]">Included</p>
                          <p className="mt-0.5 text-[11px] text-[var(--ink-secondary)]">
                            {pkg.inclusions.join(', ')}
                          </p>
                        </div>
                      )}

                      <button
                        type="button"
                        disabled={isPkgLocked}
                        onClick={() => {
                          if (isPkgLocked) return;
                          onSelectPackage(pkg.id);
                          setCompareOpen(false);
                        }}
                        className={`w-full h-[34px] rounded-[7px] text-[12px] font-semibold ${
                          isPkgLocked
                            ? 'border border-[var(--slip-border)] bg-[var(--slip-highlight)] text-[var(--ink-secondary)] opacity-70 cursor-not-allowed'
                            : selected
                              ? 'bg-[var(--accent)] text-[var(--accent-ink)] cursor-pointer'
                              : 'border border-[var(--slip-border)] bg-[var(--slip-surface)] text-[var(--ink-primary)] cursor-pointer'
                        }`}
                      >
                        {isPkgLocked
                          ? `Min ${pkg.minGuests} guests`
                          : selected
                            ? 'Selected'
                            : `Choose ${pkg.name}`}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
