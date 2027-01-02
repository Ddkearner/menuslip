import { useEffect, useMemo, useState } from 'react';
import { ArrowRight, Check, ChevronDown, Pencil, Plus, Search, X } from 'lucide-react';
import { formatINR } from '../lib/calculator';
import { getSlipStrings } from '../lib/slipI18n';
import { ShimmerImage } from './ShimmerImage';
import {
  isDishAllowedInPackage,
  isUnlimitedSlotLimit,
  resolveDietOptionLabel,
  resolveSlipSections,
  type ResolvedSlipSections,
} from '../lib/slipSections';
import type {
  CatererConfig,
  DietPreference,
  DishItem,
  EstimateBreakdown,
  PackageDefinition,
} from '../types/menuslip';

interface DishSelectorProps {
  config: CatererConfig;
  activePackage: PackageDefinition;
  selectedPackages?: PackageDefinition[];
  contextDiet: DietPreference;
  selectedDishIds: string[];
  customCategoryDishes?: Record<string, string[]>;
  estimate: EstimateBreakdown;
  sections?: ResolvedSlipSections;
  onToggleDish: (dish: DishItem, targetPkg?: PackageDefinition) => void;
  onChangeCustomCategoryDishes?: (categoryKey: string, nextItems: string[]) => void;
  editHooks?: {
    activeCategoryId?: string | null;
    activeDishId?: string | null;
    onEditCategory: (categoryId: string) => void;
    onEditDish: (dish: DishItem) => void;
    onAddDish: (categoryId: string) => void;
  };
}

function FssaiMark({ diet }: { diet: DishItem['diet'] }) {
  if (diet === 'veg') {
    return (
      <svg
        width="13"
        height="13"
        viewBox="0 0 14 14"
        aria-label="Veg"
        className="mt-[3px] shrink-0"
      >
        <rect
          x="0.75"
          y="0.75"
          width="12.5"
          height="12.5"
          rx="1.5"
          fill="var(--slip-surface)"
          stroke="#1E7E3E"
          strokeWidth="1.2"
        />
        <circle cx="7" cy="7" r="3.2" fill="#1E7E3E" />
      </svg>
    );
  }

  if (diet === 'egg') {
    return (
      <svg
        width="13"
        height="13"
        viewBox="0 0 14 14"
        aria-label="Egg"
        className="mt-[3px] shrink-0"
      >
        <rect
          x="0.75"
          y="0.75"
          width="12.5"
          height="12.5"
          rx="1.5"
          fill="var(--slip-surface)"
          stroke="#9A6700"
          strokeWidth="1.2"
        />
        <circle cx="7" cy="7" r="3.2" fill="#9A6700" />
      </svg>
    );
  }

  return (
    <svg
      width="13"
      height="13"
      viewBox="0 0 14 14"
      aria-label="Non-Veg"
      className="mt-[3px] shrink-0"
    >
      <rect
        x="0.75"
        y="0.75"
        width="12.5"
        height="12.5"
        rx="1.5"
        fill="var(--slip-surface)"
        stroke="#8C3B2B"
        strokeWidth="1.2"
      />
      <polygon points="7,3.3 10.6,10.2 3.4,10.2" fill="#8C3B2B" />
    </svg>
  );
}

export function DishSelector({
  config,
  activePackage,
  selectedPackages,
  contextDiet,
  selectedDishIds,
  customCategoryDishes,
  estimate,
  sections: sectionsProp,
  onToggleDish,
  onChangeCustomCategoryDishes,
  editHooks,
}: DishSelectorProps) {
  const sections = sectionsProp ?? resolveSlipSections(config.slipSections);
  const strings = getSlipStrings(config.slipLanguage);
  const [openSlotId, setOpenSlotId] = useState<string | null>(
    () => activePackage.slots[0]?.categoryId ?? null
  );
  const [collapsedSlots, setCollapsedSlots] = useState<Set<string>>(() => new Set());
  const [collapsedPkgIds, setCollapsedPkgIds] = useState<Set<string>>(() => new Set());
  const [customDrafts, setCustomDrafts] = useState<Record<string, string>>({});
  const [showSearch, setShowSearch] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [strictNoticeSlotId, setStrictNoticeSlotId] = useState<string | null>(null);

  const selectedSet = useMemo(() => new Set(selectedDishIds), [selectedDishIds]);

  const slotBreakdownMap = useMemo(
    () => new Map(estimate.slotBreakdowns.map((s) => [s.categoryId, s])),
    [estimate.slotBreakdowns]
  );

  const extraDishIdSet = useMemo(() => {
    const extras = new Set<string>();
    if (config.dishBoundaryMode !== 'paid-upgrade') return extras;
    for (const slot of estimate.slotBreakdowns) {
      if (isUnlimitedSlotLimit(slot.limit)) continue;
      const numericLimit = slot.limit as number;
      if (slot.selectedDishes.length > numericLimit) {
        slot.selectedDishes.slice(numericLimit).forEach((d) => extras.add(d.id));
      }
    }
    return extras;
  }, [config.dishBoundaryMode, estimate.slotBreakdowns]);

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const matchesFilters = (dish: DishItem) => {
    if (contextDiet === 'veg' && dish.diet !== 'veg') return false;
    if (contextDiet === 'jain' && (dish.diet !== 'veg' || !dish.jainAvailable)) {
      return false;
    }
    if (normalizedQuery) {
      return (
        dish.name.toLowerCase().includes(normalizedQuery) ||
        (dish.note ?? '').toLowerCase().includes(normalizedQuery)
      );
    }
    return true;
  };

  const dietOptionLabel = resolveDietOptionLabel(config, strings.jain);
  const [brokenUrls, setBrokenUrls] = useState<Record<string, true>>({});
  const markBrokenUrl = (url: string) => {
    if (!url) return;
    setBrokenUrls((prev) => (prev[url] ? prev : { ...prev, [url]: true }));
  };

  const effectivePackages = useMemo(
    () => (selectedPackages && selectedPackages.length > 0 ? selectedPackages : [activePackage]),
    [selectedPackages, activePackage]
  );
  const isMultiPkg = effectivePackages.length > 1;

  const visibleSlots = useMemo(() => {
    const out: Array<{
      pkg: PackageDefinition;
      slot: PackageDefinition['slots'][number];
      slotKey: string;
      isFirstOfPkg: boolean;
    }> = [];
    for (const pkg of effectivePackages) {
      let first = true;
      for (const slot of pkg.slots) {
        if (!editHooks) {
          const slotDishes = config.dishes.filter(
            (d) =>
              d.categoryId === slot.categoryId &&
              isDishAllowedInPackage(d, pkg.id)
          );
          const hasMatch = slotDishes.some((d) => {
            if (contextDiet === 'veg') return d.diet === 'veg';
            if (contextDiet === 'jain') return d.diet === 'veg' && d.jainAvailable;
            return true;
          });
          if (!hasMatch) continue;
        }
        out.push({
          pkg,
          slot,
          slotKey: isMultiPkg ? `${pkg.id}::${slot.categoryId}` : slot.categoryId,
          isFirstOfPkg: isMultiPkg && first,
        });
        first = false;
      }
    }
    return out;
  }, [effectivePackages, isMultiPkg, config.dishes, contextDiet, editHooks]);

  // If currently open slot disappears after switching package or diet, open the first visible course
  useEffect(() => {
    if (openSlotId === null) return;
    if (!visibleSlots.some((s) => s.slotKey === openSlotId)) {
      setOpenSlotId(visibleSlots[0]?.slotKey ?? null);
    }
  }, [visibleSlots, openSlotId]);

  const isCompactMultiSlot = visibleSlots.length > 8;

  const slotsWithMatches = visibleSlots
    .map(({ pkg, slot, slotKey, isFirstOfPkg }) => {
      const poolDishes = config.dishes.filter((d) => {
        if (d.categoryId !== slot.categoryId) return false;
        if (!isDishAllowedInPackage(d, pkg.id)) return false;
        if (contextDiet === 'veg') return d.diet === 'veg';
        if (contextDiet === 'jain') return d.diet === 'veg' && d.jainAvailable;
        return true;
      });
      const filteredDishes = normalizedQuery
        ? poolDishes.filter((d) => matchesFilters(d))
        : poolDishes;
      return {
        pkg,
        slot,
        slotKey,
        isFirstOfPkg,
        poolDishes,
        poolCount: poolDishes.length,
        filteredDishes,
      };
    })
    .filter((entry) => !normalizedQuery || entry.filteredDishes.length > 0);

  const handleRowTap = (
    dish: DishItem,
    isSelected: boolean,
    isSlotFull: boolean,
    slotKey: string,
    pkg: PackageDefinition
  ) => {
    if (editHooks) {
      editHooks.onEditDish(dish);
      return;
    }
    if (config.dishBoundaryMode === 'strict' && isSlotFull && !isSelected) {
      setStrictNoticeSlotId(slotKey);
      window.setTimeout(() => {
        setStrictNoticeSlotId((prev) => (prev === slotKey ? null : prev));
      }, 2400);
      return;
    }
    setStrictNoticeSlotId(null);
    onToggleDish(dish, pkg);
  };

  return (
    <section aria-labelledby="dish-heading" className="mx-3.5 mt-5">
      <div className="mb-2 flex items-center justify-between gap-2 px-0.5">
        <h2
          id="dish-heading"
          className="text-[13px] font-medium text-[var(--ink-secondary)]"
        >
          {strings.selectMenuHeading}
        </h2>

        {sections.showSearch && (
          <button
            type="button"
            onClick={() => {
              setShowSearch((prev) => {
                if (prev) setSearchQuery('');
                return !prev;
              });
            }}
            aria-label={showSearch ? 'Close search' : 'Search menu'}
            className="inline-flex h-[28px] items-center gap-1 text-[12px] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] cursor-pointer"
          >
            {showSearch ? (
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <Search className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            <span>{showSearch ? '×' : strings.searchDishes.replace('...', '')}</span>
          </button>
        )}
      </div>

      {sections.showSearch && showSearch && (
        <div className="mb-2.5">
          <input
            type="search"
            autoFocus
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={strings.searchDishes}
            aria-label="Search dish name"
            className="h-[40px] w-full rounded-[6px] border border-[var(--slip-border)] bg-[var(--slip-surface)] px-3.5 text-[14px] text-[var(--ink-primary)] placeholder:text-[var(--ink-secondary)]/70"
          />
        </div>
      )}

      {/* Always Included Fixed Items (single package mode) */}
      {!isMultiPkg && activePackage.fixedItems && activePackage.fixedItems.length > 0 && (
        <div className="mb-2.5 rounded-[8px] border border-[var(--slip-border)] bg-[var(--slip-highlight)] px-3.5 py-2.5">
          <p className="text-[11.5px] font-semibold text-[var(--accent)]">
            {strings.alwaysIncluded} ({activePackage.fixedItems.length})
          </p>
          <p className="mt-1 text-[13px] leading-[1.45] text-[var(--ink-primary)]">
            {activePackage.fixedItems.join(' · ')}
          </p>
        </div>
      )}

      {/* Calm Unified Accordion Menu (or cleanly separated package cards when 2+ packages selected) */}
      {visibleSlots.length === 0 ? (
        <div className="overflow-hidden rounded-[8px] border border-[var(--slip-border)] bg-[var(--slip-surface)] px-4 py-8 text-center">
          <p className="text-[14px] text-[var(--ink-secondary)]">
            {contextDiet === 'jain'
              ? `No ${dietOptionLabel}-tagged dishes are listed in this package yet.`
              : contextDiet === 'veg'
                ? 'No Veg dishes are listed in this package yet.'
                : 'No dishes are listed in this package yet.'}
          </p>
        </div>
      ) : slotsWithMatches.length === 0 ? (
        <div className="overflow-hidden rounded-[8px] border border-[var(--slip-border)] bg-[var(--slip-surface)] px-4 py-8 text-center">
          <p className="text-[14px] text-[var(--ink-secondary)]">
            No dishes match &ldquo;{searchQuery.trim()}&rdquo;
          </p>
          <button
            type="button"
            onClick={() => setSearchQuery('')}
            className="mt-2.5 text-[13px] font-medium text-[var(--accent)] hover:underline cursor-pointer"
          >
            Clear search
          </button>
        </div>
      ) : (
        <div className={isMultiPkg ? 'space-y-4' : ''}>
          {(isMultiPkg
            ? effectivePackages
                .map((pkg) => ({
                  pkg,
                  entries: slotsWithMatches.filter((e) => e.pkg.id === pkg.id),
                }))
                .filter((g) => g.entries.length > 0 || (g.pkg.fixedItems && g.pkg.fixedItems.length > 0))
            : [{ pkg: activePackage, entries: slotsWithMatches }]
          ).map(({ pkg, entries }) => {
            const pkgSelectedCount = entries.reduce((sum, e) => {
              const bd = isMultiPkg
                ? estimate.slotBreakdowns.find(
                    (s) => s.categoryId === e.slot.categoryId && s.label === `${pkg.name} · ${e.slot.label}`
                  ) ?? slotBreakdownMap.get(e.slot.categoryId)
                : slotBreakdownMap.get(e.slot.categoryId);
              return sum + (bd?.selectedDishes.length ?? 0);
            }, 0);

            return (
              <div
                key={pkg.id}
                className="overflow-hidden rounded-[10px] border border-[var(--slip-border)] bg-[var(--slip-surface)]"
              >
                {isMultiPkg && (
                  <button
                    type="button"
                    onClick={() =>
                      setCollapsedPkgIds((prev) => {
                        const next = new Set(prev);
                        if (next.has(pkg.id)) next.delete(pkg.id);
                        else next.add(pkg.id);
                        return next;
                      })
                    }
                    aria-expanded={!collapsedPkgIds.has(pkg.id)}
                    className="flex w-full items-center justify-between gap-2 border-b border-[var(--slip-border)] bg-[var(--slip-highlight)] px-4 py-2.5 text-left cursor-pointer hover:bg-[var(--slip-highlight)]/80"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="h-2 w-2 shrink-0 rounded-full bg-[var(--accent)]" aria-hidden="true" />
                      <span className="truncate text-[13.5px] font-semibold text-[var(--ink-primary)]">
                        {pkg.name}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <span className="rounded-full bg-[var(--slip-surface)] border border-[var(--slip-border)] px-2.5 py-0.5 text-[11.5px] font-medium text-[var(--ink-secondary)] tabular-nums">
                        {pkgSelectedCount} selected
                      </span>
                      <ChevronDown
                        className={`h-4 w-4 text-[var(--ink-secondary)] transition-transform ${
                          collapsedPkgIds.has(pkg.id) ? '' : 'rotate-180'
                        }`}
                        aria-hidden="true"
                      />
                    </div>
                  </button>
                )}

                {(!isMultiPkg || !collapsedPkgIds.has(pkg.id)) && (
                  <>
                {isMultiPkg && pkg.fixedItems && pkg.fixedItems.length > 0 && (
                  <div className="border-b border-[var(--slip-divider)] bg-[var(--slip-highlight)]/60 px-4 py-2">
                    <p className="text-[11px] font-semibold text-[var(--accent)]">
                      {strings.alwaysIncluded} ({pkg.fixedItems.length})
                    </p>
                    <p className="mt-0.5 text-[12.5px] leading-[1.4] text-[var(--ink-primary)]">
                      {pkg.fixedItems.join(' · ')}
                    </p>
                  </div>
                )}

                <div className="divide-y divide-[var(--slip-divider)]">
                  {entries.map(({ slot, slotKey, poolDishes, poolCount, filteredDishes }) => {
            const breakdown = isMultiPkg
              ? estimate.slotBreakdowns.find(
                  (s) => s.categoryId === slot.categoryId && s.label === `${pkg.name} · ${slot.label}`
                ) ?? slotBreakdownMap.get(slot.categoryId)
              : slotBreakdownMap.get(slot.categoryId);
            const selectedCount = breakdown?.selectedDishes.length ?? 0;
            const isCompactMultiSlot = !config.enableDishImages && slotsWithMatches.length > 5;
            const rawSectionThumbUrl =
              (slot.imageUrl || config.sectionImages?.[slot.categoryId] || '').trim();
            const sectionThumbUrl =
              rawSectionThumbUrl && !brokenUrls[rawSectionThumbUrl]
                ? rawSectionThumbUrl
                : '';
            const unlimited = isUnlimitedSlotLimit(slot.limit);
            const numericLimit = unlimited ? 0 : Math.max(1, Math.round(slot.limit as number));
            const isSlotFull = !unlimited && selectedCount >= numericLimit;
            const showStrictReminder = strictNoticeSlotId === slotKey;
            const isExpanded =
              Boolean(normalizedQuery) ||
              (sections.menuExpandAll
                ? !collapsedSlots.has(slotKey)
                : openSlotId === slotKey);
            const collapsedPreview = poolDishes
              .slice(0, 5)
              .map((d) => d.name)
              .join(', ');
            const selectionLabel = unlimited
              ? strings.selectAsMany
              : poolCount > numericLimit
                ? `${strings.chooseAny} ${numericLimit} (${strings.fromItemsPrefix} ${poolCount} ${strings.fromItemsSuffix})`
                : `${strings.chooseExact} ${numericLimit}`;

            return (
              <div key={slotKey}>
                <button
                  type="button"
                  onClick={() => {
                    if (sections.menuExpandAll) {
                      setCollapsedSlots((prev) => {
                        const next = new Set(prev);
                        if (next.has(slotKey)) next.delete(slotKey);
                        else next.add(slotKey);
                        return next;
                      });
                    } else {
                      setOpenSlotId((prev) =>
                        prev === slotKey ? null : slotKey
                      );
                    }
                  }}
                  aria-expanded={isExpanded}
                  className={`flex w-full items-center justify-between gap-3 px-4 text-left transition-colors cursor-pointer ${
                    isExpanded
                      ? 'bg-[var(--accent)] text-[var(--accent-ink)]'
                      : 'bg-[var(--slip-surface)] text-[var(--ink-primary)] hover:bg-[var(--slip-highlight)]'
                  } ${
                    isCompactMultiSlot ? 'min-h-[46px] py-2' : 'min-h-[52px] py-2.5'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0 flex-1">
                    {config.enableDishImages && sectionThumbUrl && (
                      <ShimmerImage
                        src={sectionThumbUrl}
                        wrapperClassName="relative h-[36px] w-[36px] shrink-0 overflow-hidden rounded-[8px] border border-white/30 bg-[var(--slip-highlight)]"
                        onError={() => markBrokenUrl(sectionThumbUrl)}
                      />
                    )}
                    <div className="min-w-0 flex-1">
                      <span
                        className={`line-clamp-2 break-words leading-[1.3] font-semibold ${
                          isExpanded ? 'text-[var(--accent-ink)]' : 'text-[var(--ink-primary)]'
                        } ${
                          isCompactMultiSlot ? 'text-[14px]' : 'text-[15px]'
                        }`}
                      >
                        {slot.shortLabel || slot.label}
                      </span>
                      {!isExpanded && collapsedPreview && (
                        <p className="mt-0.5 truncate text-[11.5px] leading-[1.3] text-[var(--ink-secondary)]">
                          {collapsedPreview}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {editHooks && (
                      <span
                        role="button"
                        tabIndex={0}
                        aria-label={`Edit ${slot.shortLabel || slot.label}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          editHooks.onEditCategory(slot.categoryId);
                        }}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            e.stopPropagation();
                            editHooks.onEditCategory(slot.categoryId);
                          }
                        }}
                        className={`inline-flex h-[26px] items-center gap-1 rounded-[5px] px-2 text-[11px] font-medium cursor-pointer ${
                          editHooks.activeCategoryId === slot.categoryId
                            ? 'bg-[#0071e3] text-white'
                            : isExpanded
                              ? 'bg-white/95 text-[#0071e3] hover:bg-white'
                              : 'bg-[#0071e3]/10 text-[#0071e3] hover:bg-[#0071e3]/20'
                        }`}
                      >
                        <Pencil className="h-2.5 w-2.5" aria-hidden="true" />
                        <span>Edit</span>
                      </span>
                    )}
                    <span
                      className={`inline-flex items-center gap-1 text-[12.5px] font-medium tabular-nums ${
                        isExpanded
                          ? 'text-[var(--accent-ink)]'
                          : isSlotFull || (unlimited && selectedCount > 0)
                            ? 'text-[var(--accent)]'
                            : 'text-[var(--ink-secondary)]'
                      }`}
                    >
                      {isSlotFull && (
                        <Check className="h-3.5 w-3.5 stroke-[2.5]" aria-hidden="true" />
                      )}
                      <span>
                        {unlimited
                          ? selectedCount > 0
                            ? `${selectedCount} ${strings.selectedUnit}`
                            : `${poolCount} ${strings.itemsUnit}`
                          : `${selectedCount}/${numericLimit}`}
                      </span>
                    </span>
                    <ChevronDown
                      className={`h-4 w-4 transition-transform ${
                        isExpanded
                          ? 'rotate-180 text-[var(--accent-ink)]'
                          : 'text-[var(--ink-secondary)]'
                      }`}
                      aria-hidden="true"
                    />
                  </div>
                </button>

                {isExpanded && (
                  <div className="border-t border-[var(--slip-divider)] bg-[var(--slip-highlight)]/35">
                    <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2 text-[12px] text-[var(--ink-secondary)]">
                      <span>{selectionLabel}</span>
                      {editHooks ? (
                        <button
                          type="button"
                          onClick={() => editHooks.onAddDish(slot.categoryId)}
                          className="inline-flex h-[28px] items-center gap-1 rounded-[5px] bg-[#0071e3] px-2.5 text-[11.5px] font-medium text-white hover:bg-[#0077ed] cursor-pointer"
                        >
                          <Plus className="h-3 w-3" aria-hidden="true" />
                          <span>Add dish</span>
                        </button>
                      ) : (
                        !unlimited &&
                        config.dishBoundaryMode === 'paid-upgrade' &&
                        config.operatingMode === 'A' &&
                        slot.extraDishRate > 0 && (
                          <span className="tabular-nums">
                            Extra +{formatINR(slot.extraDishRate)}/person
                          </span>
                        )
                      )}
                    </div>

                    {showStrictReminder && (
                      <p className="px-4 pb-2 text-[12px] font-medium text-[var(--accent)]">
                        Uncheck 1 item to pick another.
                      </p>
                    )}

                    {editHooks && filteredDishes.length === 0 ? (
                      <div className="border-t border-[var(--slip-divider)] bg-[var(--slip-surface)] px-4 py-5 text-center">
                        <p className="text-[13px] text-[var(--ink-secondary)]">
                          No dishes in this section yet.
                        </p>
                        <button
                          type="button"
                          onClick={() => editHooks.onAddDish(slot.categoryId)}
                          className="mt-2 inline-flex h-[34px] items-center gap-1 rounded-[6px] bg-[#0071e3] px-3.5 text-[12.5px] font-medium text-white hover:bg-[#0077ed] cursor-pointer"
                        >
                          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Add first dish</span>
                        </button>
                      </div>
                    ) : (
                    <ul className="divide-y divide-[var(--slip-divider)] border-t border-[var(--slip-divider)] bg-[var(--slip-surface)]">
                      {filteredDishes.map((dish) => {
                        const isSelected = selectedSet.has(dish.id);
                        const isEditingDish = editHooks?.activeDishId === dish.id;
                        const isExtraSelected =
                          isSelected && extraDishIdSet.has(dish.id);
                        const isStrictBlocked =
                          !editHooks &&
                          config.dishBoundaryMode === 'strict' &&
                          isSlotFull &&
                          !isSelected;

                        const rawDishThumbUrl = (dish.imageUrl ?? '').trim();
                        const dishThumbUrl =
                          rawDishThumbUrl && !brokenUrls[rawDishThumbUrl]
                            ? rawDishThumbUrl
                            : sectionThumbUrl;
                        const showSwiggyLayout = Boolean(config.enableDishImages);

                        if (showSwiggyLayout) {
                          return (
                            <li key={dish.id}>
                              <div
                                role="button"
                                tabIndex={0}
                                onClick={() =>
                                  handleRowTap(dish, isSelected, isSlotFull, slotKey, pkg)
                                }
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter' || e.key === ' ') {
                                    e.preventDefault();
                                    handleRowTap(dish, isSelected, isSlotFull, slotKey, pkg);
                                  }
                                }}
                                aria-pressed={editHooks ? undefined : isSelected}
                                className={`slip-tap flex min-h-[48px] w-full items-center justify-between gap-3 px-4 py-2.5 text-left cursor-pointer ${
                                  isEditingDish
                                    ? 'bg-[#0071e3]/[0.08] ring-1 ring-inset ring-[#0071e3]'
                                    : isSelected && !editHooks
                                      ? 'bg-[var(--slip-highlight)]'
                                      : isStrictBlocked
                                        ? 'bg-[var(--slip-surface)] opacity-45'
                                        : editHooks
                                          ? 'bg-[var(--slip-surface)] hover:bg-[#0071e3]/[0.04]'
                                          : 'bg-[var(--slip-surface)]'
                                }`}
                              >
                                {/* Left: inline FSSAI mark + Dish Name + Note (normal compact spacing) */}
                                <div className="flex items-start gap-2.5 min-w-0 flex-1">
                                  <FssaiMark diet={dish.diet} />
                                  <div className="min-w-0 flex-1">
                                    <span
                                      className={`block break-words text-[14px] leading-[1.35] text-[var(--ink-primary)] ${
                                        (isSelected && !editHooks) || isEditingDish
                                          ? 'font-semibold'
                                          : 'font-medium'
                                      }`}
                                    >
                                      {dish.name}
                                    </span>
                                    {(isExtraSelected ||
                                      (dish.premiumUpgradePerGuest && dish.premiumUpgradePerGuest > 0)) && (
                                      <span className="mt-0.5 block text-[11.5px] font-medium tabular-nums text-[var(--accent)]">
                                        {isExtraSelected &&
                                          (config.operatingMode === 'A' && slot.extraDishRate > 0
                                            ? `Extra +${formatINR(slot.extraDishRate)}/pax`
                                            : 'Extra')}
                                        {isExtraSelected &&
                                        dish.premiumUpgradePerGuest &&
                                        dish.premiumUpgradePerGuest > 0
                                          ? ' · '
                                          : ''}
                                        {dish.premiumUpgradePerGuest && dish.premiumUpgradePerGuest > 0
                                          ? config.operatingMode === 'A'
                                            ? `+${formatINR(dish.premiumUpgradePerGuest)}/pax`
                                            : 'Premium'
                                          : ''}
                                      </span>
                                    )}
                                    {dish.note && (
                                      <span className="mt-0.5 block line-clamp-2 break-words text-[12px] leading-[1.35] text-[var(--ink-secondary)]">
                                        {dish.note}
                                      </span>
                                    )}
                                  </div>
                                </div>

                                {/* Right: Compact Thumbnail + ADD / ADDED pill */}
                                {editHooks ? (
                                  <div className="flex items-center gap-2 shrink-0">
                                    {dishThumbUrl && (
                                      <img
                                        src={dishThumbUrl}
                                        alt=""
                                        loading="lazy"
                                        decoding="async"
                                        referrerPolicy="no-referrer"
                                        onError={() => markBrokenUrl(dishThumbUrl)}
                                        className="h-[44px] w-[44px] rounded-[8px] border border-[var(--slip-border)] object-cover"
                                      />
                                    )}
                                    <span
                                      aria-hidden="true"
                                      className={`inline-flex h-[24px] w-[24px] items-center justify-center rounded-full ${
                                        isEditingDish
                                          ? 'bg-[#0071e3] text-white'
                                          : 'text-[#0071e3]/75'
                                      }`}
                                    >
                                      <Pencil className="h-3 w-3" />
                                    </span>
                                  </div>
                                ) : dishThumbUrl ? (
                                  <div className="relative shrink-0 pb-2">
                                    <ShimmerImage
                                      src={dishThumbUrl}
                                      wrapperClassName="relative h-[72px] w-[72px] overflow-hidden rounded-[10px] border border-[var(--slip-border)] bg-[var(--slip-highlight)]"
                                      onError={() => markBrokenUrl(dishThumbUrl)}
                                    />
                                    <span
                                      className={`absolute inset-x-1 bottom-0 inline-flex h-[24px] items-center justify-center gap-1 rounded-[6px] text-[11px] font-bold shadow-sm border ${
                                        isSelected
                                          ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-ink)]'
                                          : 'border-[var(--slip-border)] bg-[var(--slip-surface)] text-[#1E7E3E]'
                                      }`}
                                    >
                                      {isSelected ? (
                                        <>
                                          <Check className="h-3 w-3 stroke-[2.75]" />
                                          <span>ADDED</span>
                                        </>
                                      ) : (
                                        <span>ADD</span>
                                      )}
                                    </span>
                                  </div>
                                ) : (
                                  <span
                                    className={`inline-flex h-[30px] min-w-[68px] shrink-0 items-center justify-center gap-1 rounded-[6px] px-2.5 text-[11.5px] font-bold border ${
                                      isSelected
                                        ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-ink)]'
                                        : 'border-[var(--slip-border)] bg-[var(--slip-surface)] text-[#1E7E3E]'
                                    }`}
                                  >
                                    {isSelected ? (
                                      <>
                                        <Check className="h-3 w-3 stroke-[2.75]" />
                                        <span>ADDED</span>
                                      </>
                                    ) : (
                                      <span>ADD</span>
                                    )}
                                  </span>
                                )}
                              </div>
                            </li>
                          );
                        }

                        return (
                          <li key={dish.id}>
                            <button
                              type="button"
                              onClick={() =>
                                handleRowTap(dish, isSelected, isSlotFull, slotKey, pkg)
                              }
                              aria-pressed={editHooks ? undefined : isSelected}
                              className={`slip-tap flex min-h-[48px] w-full items-start justify-between gap-3 px-4 py-3 text-left cursor-pointer ${
                                isEditingDish
                                  ? 'bg-[#0071e3]/[0.08] ring-1 ring-inset ring-[#0071e3]'
                                  : isSelected && !editHooks
                                    ? 'bg-[var(--slip-highlight)]'
                                    : isStrictBlocked
                                      ? 'bg-[var(--slip-surface)] opacity-45'
                                      : editHooks
                                        ? 'bg-[var(--slip-surface)] hover:bg-[#0071e3]/[0.04]'
                                        : 'bg-[var(--slip-surface)]'
                              }`}
                            >
                              <div className="flex items-start gap-2.5 min-w-0 flex-1">
                                {!editHooks && (
                                  <span
                                    aria-hidden="true"
                                    className={`mt-[1px] flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-[4px] border ${
                                      isSelected
                                        ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-ink)]'
                                        : 'border-[var(--ink-secondary)]/35 bg-[var(--slip-surface)]'
                                    }`}
                                  >
                                    {isSelected && (
                                      <Check className="h-3 w-3 stroke-[2.75]" />
                                    )}
                                  </span>
                                )}

                                <FssaiMark diet={dish.diet} />

                                <div className="min-w-0 flex-1">
                                  <span
                                    className={`block break-words text-[14px] leading-[1.35] text-[var(--ink-primary)] ${
                                      (isSelected && !editHooks) || isEditingDish
                                        ? 'font-semibold'
                                        : 'font-normal'
                                    }`}
                                  >
                                    {dish.name}
                                  </span>
                                  {dish.note && (
                                    <span className="mt-0.5 block line-clamp-2 break-words text-[12px] leading-[1.35] text-[var(--ink-secondary)]">
                                      {dish.note}
                                    </span>
                                  )}
                                </div>
                              </div>

                              {editHooks ? (
                                <span
                                  aria-hidden="true"
                                  className={`mt-[1px] inline-flex h-[24px] w-[24px] shrink-0 items-center justify-center rounded-full ${
                                    isEditingDish
                                      ? 'bg-[#0071e3] text-white'
                                      : 'text-[#0071e3]/75'
                                  }`}
                                >
                                  <Pencil className="h-3 w-3" />
                                </span>
                              ) : (isExtraSelected || dish.premiumUpgradePerGuest) ? (
                                <div className="mt-[1px] shrink-0 text-right tabular-nums">
                                  {isExtraSelected && (
                                    <span className="block text-[12px] font-medium text-[var(--accent)] whitespace-nowrap">
                                      {config.operatingMode === 'A' &&
                                      slot.extraDishRate > 0
                                        ? `+${formatINR(slot.extraDishRate)}`
                                        : 'Extra'}
                                    </span>
                                  )}
                                  {dish.premiumUpgradePerGuest &&
                                    dish.premiumUpgradePerGuest > 0 && (
                                      <span className="block text-[12px] text-[var(--ink-secondary)] whitespace-nowrap">
                                        {config.operatingMode === 'A'
                                          ? `+${formatINR(dish.premiumUpgradePerGuest)}`
                                          : 'Premium'}
                                      </span>
                                    )}
                                </div>
                              ) : null}
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                    )}

                    {!editHooks &&
                      onChangeCustomCategoryDishes &&
                      Boolean(config.allowPerCategoryCustomDishes) &&
                      (!(config.customDishPackageIds && config.customDishPackageIds.length > 0) ||
                        config.customDishPackageIds.includes(pkg.id)) && (() => {
                        const catKey = `${pkg.id}::${slot.categoryId}`;
                        const addedExtras = customCategoryDishes?.[catKey] ?? [];
                        const draftVal = customDrafts[catKey] ?? '';
                        const addExtra = () => {
                          const clean = draftVal.trim().slice(0, 80);
                          if (!clean) return;
                          if (!addedExtras.some((x) => x.toLowerCase() === clean.toLowerCase())) {
                            onChangeCustomCategoryDishes(catKey, [...addedExtras, clean]);
                          }
                          setCustomDrafts((prev) => ({ ...prev, [catKey]: '' }));
                        };
                        return (
                          <div className="border-t border-[var(--slip-divider)] bg-[var(--slip-highlight)]/60 px-4 py-2.5 space-y-2">
                            {addedExtras.length > 0 && (
                              <div className="flex flex-wrap gap-1.5">
                                {addedExtras.map((extraName, idx) => (
                                  <span
                                    key={`${extraName}-${idx}`}
                                    className="inline-flex items-center gap-1 rounded-full border border-[var(--accent)]/35 bg-[var(--slip-surface)] px-2.5 py-1 text-[12px] font-medium text-[var(--ink-primary)]"
                                  >
                                    <Check className="h-3 w-3 text-[var(--accent)]" aria-hidden="true" />
                                    <span>{extraName}</span>
                                    <span className="text-[10.5px] text-[var(--ink-secondary)]">(Extra)</span>
                                    <button
                                      type="button"
                                      aria-label={`Remove ${extraName}`}
                                      onClick={() =>
                                        onChangeCustomCategoryDishes(
                                          catKey,
                                          addedExtras.filter((_, i) => i !== idx)
                                        )
                                      }
                                      className="ml-0.5 text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] cursor-pointer"
                                    >
                                      <X className="h-3 w-3" aria-hidden="true" />
                                    </button>
                                  </span>
                                ))}
                              </div>
                            )}
                            <div className="flex items-center gap-1.5">
                              <input
                                type="text"
                                value={draftVal}
                                maxLength={80}
                                onChange={(e) =>
                                  setCustomDrafts((prev) => ({
                                    ...prev,
                                    [catKey]: e.target.value,
                                  }))
                                }
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') {
                                    e.preventDefault();
                                    addExtra();
                                  }
                                }}
                                placeholder={`+ Add extra ${slot.shortLabel || slot.label} item...`}
                                aria-label={`Add extra item to ${slot.label}`}
                                className="h-[34px] min-w-0 flex-1 rounded-[7px] border border-[var(--slip-border)] bg-[var(--slip-surface)] px-2.5 text-[12.5px] text-[var(--ink-primary)] placeholder:text-[var(--ink-secondary)]/70"
                              />
                              <button
                                type="button"
                                disabled={!draftVal.trim()}
                                onClick={addExtra}
                                className="slip-tap inline-flex h-[34px] shrink-0 items-center gap-1 rounded-[7px] bg-[var(--accent)] px-3 text-[12px] font-medium text-[var(--accent-ink)] cursor-pointer disabled:opacity-40"
                              >
                                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                                <span>Add</span>
                              </button>
                            </div>
                          </div>
                        );
                      })()}

                    {showStrictReminder && !unlimited && (
                      <div className="border-t border-[var(--slip-divider)] bg-[var(--accent-soft)] px-4 py-2 text-[12px] font-medium text-[var(--accent)]">
                        Max {numericLimit} reached — uncheck 1 item to pick another.
                      </div>
                    )}

                    {!normalizedQuery &&
                      !sections.menuExpandAll &&
                      isSlotFull &&
                      (() => {
                        const currentIdx = slotsWithMatches.findIndex(
                          (e) => e.slot.categoryId === slot.categoryId
                        );
                        const isEntryIncomplete = (
                          entry: (typeof slotsWithMatches)[number]
                        ) => {
                          if (isUnlimitedSlotLimit(entry.slot.limit)) return false;
                          const c =
                            slotBreakdownMap.get(entry.slot.categoryId)
                              ?.selectedDishes.length ?? 0;
                          return c < (entry.slot.limit as number);
                        };
                        const nextIncomplete =
                          slotsWithMatches.find(
                            (e, idx) => idx > currentIdx && isEntryIncomplete(e)
                          ) ??
                          slotsWithMatches.find(
                            (e) =>
                              e.slot.categoryId !== slot.categoryId &&
                              isEntryIncomplete(e)
                          );
                        if (!nextIncomplete) return null;
                        return (
                          <div className="border-t border-[var(--slip-divider)] bg-[var(--slip-highlight)] px-4 py-2.5 flex justify-end">
                            <button
                              type="button"
                              onClick={() =>
                                setOpenSlotId(nextIncomplete.slotKey)
                              }
                              className="slip-tap inline-flex items-center gap-1.5 text-[13px] font-medium text-[var(--accent)] hover:underline cursor-pointer"
                            >
                              <span>
                                Next: {nextIncomplete.slot.shortLabel || nextIncomplete.slot.label}
                              </span>
                              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                          </div>
                        );
                      })()}
                  </div>
                )}
              </div>
            );
                  })}
                </div>
                  </>
                )}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
