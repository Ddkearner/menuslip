import { useEffect, useMemo, useState } from 'react';
import { Check, ChevronDown, Minus, Pencil, Plus, Search, X } from 'lucide-react';
import { formatINR, formatQty } from '../lib/calculator';
import { getSlipStrings } from '../lib/slipI18n';
import { ShimmerImage } from './ShimmerImage';
import {
  buildBulkVariantKey,
  resolveSlipSections,
  type ResolvedSlipSections,
} from '../lib/slipSections';
import type {
  BulkCatalogItem,
  BulkItemVariant,
  CatererConfig,
  DietPreference,
} from '../types/menuslip';

interface BulkItemSelectorProps {
  config: CatererConfig;
  contextDiet: DietPreference;
  bulkQuantities: Record<string, number>;
  customFieldValues?: Record<string, string>;
  sections?: ResolvedSlipSections;
  onChangeBulkQuantity: (itemKey: string, nextQty: number) => void;
  onChangeItemInput?: (itemId: string, nextValue: string) => void;
  editHooks?: {
    activeCategory?: string | null;
    activeItemId?: string | null;
    onEditCategory: (category: string) => void;
    onEditItem: (item: BulkCatalogItem) => void;
    onAddItem: (category: string) => void;
  };
}

function BulkDietMark({ diet }: { diet: BulkCatalogItem['diet'] }) {
  if (diet === 'veg') {
    return (
      <svg width="13" height="13" viewBox="0 0 14 14" aria-label="Veg" className="mt-[3px] shrink-0">
        <rect x="0.75" y="0.75" width="12.5" height="12.5" rx="1.5" fill="var(--slip-surface)" stroke="#1E7E3E" strokeWidth="1.2" />
        <circle cx="7" cy="7" r="3.2" fill="#1E7E3E" />
      </svg>
    );
  }
  if (diet === 'egg') {
    return (
      <svg width="13" height="13" viewBox="0 0 14 14" aria-label="Egg" className="mt-[3px] shrink-0">
        <rect x="0.75" y="0.75" width="12.5" height="12.5" rx="1.5" fill="var(--slip-surface)" stroke="#9A6700" strokeWidth="1.2" />
        <circle cx="7" cy="7" r="3.2" fill="#9A6700" />
      </svg>
    );
  }
  return (
    <svg width="13" height="13" viewBox="0 0 14 14" aria-label="Non-Veg" className="mt-[3px] shrink-0">
      <rect x="0.75" y="0.75" width="12.5" height="12.5" rx="1.5" fill="var(--slip-surface)" stroke="#8C3B2B" strokeWidth="1.2" />
      <polygon points="7,3.3 10.6,10.2 3.4,10.2" fill="#8C3B2B" />
    </svg>
  );
}

function formatPriceText(
  rate: number,
  priceLabel: string | undefined,
  unitLabel: string | undefined,
  mode: CatererConfig['operatingMode']
): string {
  const cleanLabel = priceLabel?.trim();
  if (cleanLabel && rate === 0) return cleanLabel;
  if (mode === 'B') return cleanLabel || (unitLabel ? `/${unitLabel}` : '');
  if (rate <= 0) return cleanLabel || '';
  const prefix = mode === 'C' ? '~' : '';
  const suffix = unitLabel ? `/${unitLabel}` : '';
  return `${prefix}${formatINR(rate)}${suffix}`;
}

export function BulkItemSelector({
  config,
  contextDiet,
  bulkQuantities,
  customFieldValues = {},
  sections: sectionsProp,
  onChangeBulkQuantity,
  onChangeItemInput,
  editHooks,
}: BulkItemSelectorProps) {
  const sections = sectionsProp ?? resolveSlipSections(config.slipSections);
  const strings = getSlipStrings(config.slipLanguage);
  const isInteractiveOrder = sections.showBottomBar;
  const [showSearch, setShowSearch] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [collapsedCategories, setCollapsedCategories] = useState<Set<string>>(() => new Set());
  const [brokenUrls, setBrokenUrls] = useState<Record<string, true>>({});
  const markBrokenUrl = (url: string) => {
    if (!url) return;
    setBrokenUrls((prev) => (prev[url] ? prev : { ...prev, [url]: true }));
  };

  const items = config.bulkItems ?? [];
  const normalizedQuery = searchQuery.trim().toLowerCase();

  const groupedCategories = useMemo(() => {
    const map = new Map<string, BulkCatalogItem[]>();
    for (const item of items) {
      if (contextDiet === 'veg' && item.diet !== 'veg') continue;
      if (contextDiet === 'jain' && (item.diet !== 'veg' || !item.jainAvailable)) {
        continue;
      }
      if (normalizedQuery) {
        const variantMatch = (item.variants ?? []).some((v) =>
          v.label.toLowerCase().includes(normalizedQuery)
        );
        const match =
          item.name.toLowerCase().includes(normalizedQuery) ||
          item.category.toLowerCase().includes(normalizedQuery) ||
          (item.note ?? '').toLowerCase().includes(normalizedQuery) ||
          variantMatch;
        if (!match) continue;
      }
      const cat = item.category.trim() || strings.menuTitle;
      const existing = map.get(cat);
      if (existing) {
        existing.push(item);
      } else {
        map.set(cat, [item]);
      }
    }
    return Array.from(map.entries()).map(([category, catItems]) => ({
      category,
      items: catItems,
    }));
  }, [items, contextDiet, normalizedQuery, strings.menuTitle]);

  const [openCategory, setOpenCategory] = useState<string | null>(
    () => groupedCategories[0]?.category ?? null
  );

  useEffect(() => {
    if (sections.menuExpandAll) return;
    if (openCategory === null) return;
    if (!groupedCategories.some((g) => g.category === openCategory)) {
      setOpenCategory(groupedCategories[0]?.category ?? null);
    }
  }, [groupedCategories, openCategory, sections.menuExpandAll]);

  const toggleCategory = (category: string) => {
    if (sections.menuExpandAll) {
      setCollapsedCategories((prev) => {
        const next = new Set(prev);
        if (next.has(category)) {
          next.delete(category);
        } else {
          next.add(category);
        }
        return next;
      });
      return;
    }
    setOpenCategory((prev) => (prev === category ? null : category));
  };

  const handleStep = (
    item: BulkCatalogItem,
    direction: 1 | -1,
    variant?: BulkItemVariant
  ) => {
    const key = buildBulkVariantKey(item.id, variant?.id);
    const current = Number(bulkQuantities[key] ?? 0);
    const minQty = variant ? 1 : item.minQty && item.minQty > 0 ? item.minQty : 1;
    const step = variant ? 1 : item.step && item.step > 0 ? item.step : 1;

    if (direction === 1) {
      const next = current <= 0 ? minQty : Math.round((current + step) * 100) / 100;
      onChangeBulkQuantity(key, Math.min(999, next));
    } else {
      const next = Math.round((current - step) * 100) / 100;
      if (next < minQty - 0.001) {
        onChangeBulkQuantity(key, 0);
      } else {
        onChangeBulkQuantity(key, next);
      }
    }
  };

  const countSelectedInItem = (item: BulkCatalogItem): number => {
    if (item.variants && item.variants.length > 0) {
      return item.variants.reduce(
        (sum, v) => sum + ((bulkQuantities[buildBulkVariantKey(item.id, v.id)] ?? 0) > 0 ? 1 : 0),
        0
      );
    }
    return (bulkQuantities[item.id] ?? 0) > 0 ? 1 : 0;
  };

  return (
    <section
      aria-labelledby="bulk-menu-heading"
      className={`mx-3.5 ${sections.showHeader || sections.showGuestCount || sections.showDietFilter ? 'mt-5' : 'mt-1'}`}
    >
      <div className="mb-2 flex items-center justify-between gap-2 px-0.5">
        <h2
          id="bulk-menu-heading"
          className="text-[13px] font-medium text-[var(--ink-secondary)]"
        >
          {config.businessType === 'tent-decor'
            ? 'Select Designs & Services'
            : config.catalogType === 'bulk'
              ? strings.directMenuHeading
              : strings.bulkMenuHeading}
        </h2>

        <div className="flex items-center gap-2">
          {editHooks && (
            <button
              type="button"
              onClick={() => editHooks.onAddItem(groupedCategories[0]?.category ?? 'Menu Items')}
              className="inline-flex h-[28px] items-center gap-1 rounded-[5px] bg-[#0071e3] px-2.5 text-[11.5px] font-medium text-white hover:bg-[#0077ed] cursor-pointer"
            >
              <Plus className="h-3 w-3" aria-hidden="true" />
              <span>Add item</span>
            </button>
          )}
          {sections.showSearch && items.length > 4 && (
          <button
            type="button"
            onClick={() => {
              setShowSearch((prev) => {
                if (prev) setSearchQuery('');
                return !prev;
              });
            }}
            aria-label={showSearch ? 'Close search' : 'Search items'}
            className="inline-flex h-[28px] items-center gap-1 text-[12px] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] cursor-pointer"
          >
            {showSearch ? (
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <Search className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            <span>
              {showSearch
                ? '×'
                : (config.catalogType === 'bulk'
                    ? strings.searchMenuShort
                    : strings.searchBulkItems
                  ).replace('...', '')}
            </span>
          </button>
        )}
        </div>
      </div>

      {sections.showSearch && showSearch && (
        <div className="mb-2.5">
          <input
            type="search"
            autoFocus
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={
              config.catalogType === 'bulk'
                ? strings.searchMenuShort
                : strings.searchBulkItems
            }
            aria-label="Search menu items"
            className="h-[40px] w-full rounded-[6px] border border-[var(--slip-border)] bg-[var(--slip-surface)] px-3.5 text-[14px] text-[var(--ink-primary)] placeholder:text-[var(--ink-secondary)]/70"
          />
        </div>
      )}

      <div className="overflow-hidden rounded-[8px] border border-[var(--slip-border)] bg-[var(--slip-surface)] divide-y divide-[var(--slip-divider)]">
        {groupedCategories.length === 0 ? (
          <div className="px-4 py-8 text-center">
            <p className="text-[14px] text-[var(--ink-secondary)]">
              {strings.noItemsFound}
            </p>
            {normalizedQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="mt-2.5 text-[13px] font-medium text-[var(--accent)] hover:underline cursor-pointer"
              >
                {strings.clearSearch}
              </button>
            )}
          </div>
        ) : (
          groupedCategories.map(({ category, items: catItems }) => {
            const selectedInCat = catItems.reduce(
              (sum, item) => sum + (countSelectedInItem(item) > 0 ? 1 : 0),
              0
            );
            const isExpanded =
              Boolean(normalizedQuery) ||
              groupedCategories.length === 1 ||
              (sections.menuExpandAll
                ? !collapsedCategories.has(category)
                : openCategory === category);

            const rawSectionThumbUrl = (config.sectionImages?.[category] ?? '').trim();
          const sectionThumbUrl =
            rawSectionThumbUrl && !brokenUrls[rawSectionThumbUrl]
              ? rawSectionThumbUrl
              : '';

            return (
              <div key={category}>
                <button
                  type="button"
                  onClick={() => toggleCategory(category)}
                  aria-expanded={isExpanded}
                  className={`flex min-h-[50px] w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors cursor-pointer ${
                    isExpanded
                      ? 'bg-[var(--accent)] text-[var(--accent-ink)]'
                      : 'bg-[var(--slip-surface)] text-[var(--ink-primary)] hover:bg-[var(--slip-highlight)]'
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
                    <span
                      className={`break-words text-[15px] leading-[1.3] font-semibold ${
                        isExpanded ? 'text-[var(--accent-ink)]' : 'text-[var(--ink-primary)]'
                      }`}
                    >
                      {category}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {editHooks && (
                      <span
                        role="button"
                        tabIndex={0}
                        onClick={(e) => {
                          e.stopPropagation();
                          editHooks.onEditCategory(category);
                        }}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            e.stopPropagation();
                            editHooks.onEditCategory(category);
                          }
                        }}
                        className={`inline-flex h-[26px] items-center gap-1 rounded-[5px] px-2 text-[11px] font-medium cursor-pointer ${
                          editHooks.activeCategory === category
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
                      className={`text-[12.5px] tabular-nums ${
                        isExpanded
                          ? 'font-medium text-[var(--accent-ink)]'
                          : isInteractiveOrder && selectedInCat > 0
                            ? 'font-semibold text-[var(--accent)]'
                            : 'text-[var(--ink-secondary)]'
                      }`}
                    >
                      {isInteractiveOrder && selectedInCat > 0
                        ? `${selectedInCat}`
                        : `${catItems.length} ${strings.itemsUnit}`}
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
                  <ul className="divide-y divide-[var(--slip-divider)] border-t border-[var(--slip-divider)] bg-[var(--slip-surface)]">
                    {catItems.map((item) => {
                      const hasVariants = Boolean(item.variants && item.variants.length > 0);
                      const minQty = item.minQty && item.minQty > 0 ? item.minQty : 1;

                      if (hasVariants) {
                        const anyAdded = countSelectedInItem(item) > 0;
                        return (
                          <li
                            key={item.id}
                            onClick={
                              editHooks ? () => editHooks.onEditItem(item) : undefined
                            }
                            className={`px-4 py-3 ${
                              editHooks?.activeItemId === item.id
                                ? 'bg-[#0071e3]/[0.08] ring-1 ring-inset ring-[#0071e3] cursor-pointer'
                                : editHooks
                                  ? 'bg-[var(--slip-surface)] hover:bg-[#0071e3]/[0.04] cursor-pointer'
                                  : isInteractiveOrder && anyAdded
                                    ? 'bg-[var(--slip-highlight)]'
                                    : 'bg-[var(--slip-surface)]'
                            }`}
                          >
                            <div className="flex items-start gap-2.5">
                              <BulkDietMark diet={item.diet} />
                              <div className="min-w-0 flex-1">
                                <p
                                  className={`break-words text-[14px] leading-[1.35] text-[var(--ink-primary)] ${
                                    isInteractiveOrder && anyAdded
                                      ? 'font-semibold'
                                      : 'font-medium'
                                  }`}
                                >
                                  {item.name}
                                </p>
                                {item.note && (
                                  <p className="mt-0.5 line-clamp-2 break-words text-[12px] leading-[1.35] text-[var(--ink-secondary)]">
                                    {item.note}
                                  </p>
                                )}

                                {/* Compact variant rows (e.g. Half / Full, 250g / 500g / 1kg) */}
                                <div
                                  className={`mt-2 ${
                                    isInteractiveOrder
                                      ? 'space-y-1.5'
                                      : 'flex flex-wrap items-center gap-x-4 gap-y-1'
                                  }`}
                                >
                                  {(item.variants ?? []).map((variant) => {
                                    const key = buildBulkVariantKey(item.id, variant.id);
                                    const qty = Number(bulkQuantities[key] ?? 0);
                                    const isAdded = qty > 0;
                                    const priceText = formatPriceText(
                                      variant.rate,
                                      variant.priceLabel ?? item.priceLabel,
                                      undefined,
                                      config.operatingMode
                                    );

                                    if (!isInteractiveOrder || editHooks) {
                                      return (
                                        <span
                                          key={variant.id}
                                          className="inline-flex items-baseline gap-1.5 text-[13px] tabular-nums"
                                        >
                                          <span className="text-[var(--ink-secondary)]">
                                            {variant.label}
                                          </span>
                                          {priceText && (
                                            <span className="font-semibold text-[var(--ink-primary)]">
                                              {priceText}
                                            </span>
                                          )}
                                        </span>
                                      );
                                    }

                                    return (
                                      <div
                                        key={variant.id}
                                        className="flex items-center justify-between gap-2"
                                      >
                                        <div className="flex min-w-0 items-baseline gap-2 tabular-nums">
                                          <span className="text-[13px] text-[var(--ink-secondary)]">
                                            {variant.label}
                                          </span>
                                          {priceText && (
                                            <span className="text-[13px] font-semibold text-[var(--ink-primary)]">
                                              {priceText}
                                            </span>
                                          )}
                                        </div>

                                        {isAdded ? (
                                          <div className="flex items-center gap-1.5 shrink-0">
                                            <button
                                              type="button"
                                              onClick={() => handleStep(item, -1, variant)}
                                              aria-label={`Decrease ${item.name} ${variant.label}`}
                                              className="slip-tap flex h-[28px] w-[28px] items-center justify-center rounded-[5px] border border-[var(--slip-border)] bg-[var(--slip-surface)] text-[var(--ink-primary)] cursor-pointer"
                                            >
                                              <Minus className="h-3 w-3" aria-hidden="true" />
                                            </button>
                                            <span className="min-w-[24px] text-center text-[13px] font-semibold tabular-nums text-[var(--ink-primary)]">
                                              {formatQty(qty)}
                                            </span>
                                            <button
                                              type="button"
                                              onClick={() => handleStep(item, 1, variant)}
                                              aria-label={`Increase ${item.name} ${variant.label}`}
                                              className="slip-tap flex h-[28px] w-[28px] items-center justify-center rounded-[5px] border border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-ink)] cursor-pointer"
                                            >
                                              <Plus className="h-3 w-3" aria-hidden="true" />
                                            </button>
                                          </div>
                                        ) : (
                                          <button
                                            type="button"
                                            onClick={() => handleStep(item, 1, variant)}
                                            className="slip-tap inline-flex h-[28px] shrink-0 items-center gap-1 rounded-[5px] border border-[var(--accent)] bg-[var(--slip-surface)] px-2.5 text-[12px] font-medium text-[var(--accent)] hover:bg-[var(--accent-soft)] cursor-pointer whitespace-nowrap"
                                          >
                                            <Plus className="h-3 w-3" aria-hidden="true" />
                                            <span>{strings.addLabel}</span>
                                          </button>
                                        )}
                                      </div>
                                    );
                                  })}
                                </div>
                              </div>
                            </div>
                          </li>
                        );
                      }

                      const qty = Number(bulkQuantities[item.id] ?? 0);
                      const isAdded = qty > 0;
                      const isMrpOnly = Boolean(item.priceLabel?.trim() && item.rate === 0);
                      const priceText = formatPriceText(
                        item.rate,
                        item.priceLabel,
                        item.unitLabel,
                        config.operatingMode
                      );

                      return (
                        <li
                          key={item.id}
                          onClick={
                            editHooks ? () => editHooks.onEditItem(item) : undefined
                          }
                          className={`flex min-h-[52px] items-start justify-between gap-3 px-4 py-3 ${
                            editHooks?.activeItemId === item.id
                              ? 'bg-[#0071e3]/[0.08] ring-1 ring-inset ring-[#0071e3] cursor-pointer'
                              : editHooks
                                ? 'bg-[var(--slip-surface)] hover:bg-[#0071e3]/[0.04] cursor-pointer'
                                : isInteractiveOrder && isAdded
                                  ? 'bg-[var(--slip-highlight)]'
                                  : 'bg-[var(--slip-surface)]'
                          }`}
                        >
                          <div className="flex items-start gap-2.5 min-w-0 flex-1">
                            {config.businessType !== 'tent-decor' && (
                              <BulkDietMark diet={item.diet} />
                            )}
                            <div className="min-w-0 flex-1">
                              <p
                                className={`break-words text-[14px] leading-[1.35] text-[var(--ink-primary)] ${
                                  isInteractiveOrder && isAdded
                                    ? 'font-semibold'
                                    : 'font-normal'
                                }`}
                              >
                                {item.name}
                              </p>

                              {isInteractiveOrder && (
                                <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[12px] text-[var(--ink-secondary)] tabular-nums">
                                  {priceText && (
                                    <span
                                      className={
                                        config.operatingMode === 'A'
                                          ? 'font-medium text-[var(--ink-primary)]'
                                          : ''
                                      }
                                    >
                                      {isMrpOnly ? item.priceLabel : priceText}
                                    </span>
                                  )}
                                  {minQty > 1 && (
                                    <span>
                                      · {strings.minShort} {formatQty(minQty)} {item.unitLabel}
                                    </span>
                                  )}
                                  {item.servesHint && <span>· {item.servesHint}</span>}
                                  {item.capacityHint && (
                                    <span className="text-[var(--accent)] font-medium">
                                      · {item.capacityHint}
                                    </span>
                                  )}
                                </div>
                              )}

                              {item.note && (
                                <p className="mt-0.5 line-clamp-2 break-words text-[12px] leading-[1.35] text-[var(--ink-secondary)]">
                                  {item.note}
                                </p>
                              )}

                              {!editHooks &&
                                isInteractiveOrder &&
                                item.customInputLabel &&
                                onChangeItemInput && (
                                  <div
                                    className="mt-2"
                                    onClick={(e) => e.stopPropagation()}
                                  >
                                    <input
                                      type="text"
                                      maxLength={80}
                                      aria-label={`${item.name} — ${item.customInputLabel}`}
                                      placeholder={
                                        item.customInputPlaceholder || item.customInputLabel
                                      }
                                      value={customFieldValues[`item:${item.id}`] ?? ''}
                                      onChange={(e) => {
                                        const nextVal = e.target.value;
                                        onChangeItemInput(item.id, nextVal);
                                        if (nextVal.trim() && qty === 0) {
                                          onChangeBulkQuantity(item.id, Math.max(1, minQty));
                                        }
                                      }}
                                      className="h-[34px] w-full max-w-[240px] rounded-[6px] border border-[var(--slip-border)] bg-[var(--slip-surface)] px-2.5 text-[14px] sm:text-[12.5px] text-[var(--ink-primary)] placeholder:text-[var(--ink-secondary)]/75 focus:border-[var(--accent)] focus:outline-none"
                                    />
                                  </div>
                                )}
                            </div>
                          </div>

                          <div className="flex items-center gap-2.5 shrink-0 pt-0.5">
                            {config.enableDishImages &&
                              item.imageUrl &&
                              !brokenUrls[item.imageUrl.trim()] && (
                                <ShimmerImage
                                  src={item.imageUrl.trim()}
                                  wrapperClassName="relative h-[64px] w-[64px] overflow-hidden rounded-[10px] border border-[var(--slip-border)] bg-[var(--slip-highlight)]"
                                  onError={() => markBrokenUrl(item.imageUrl!.trim())}
                                />
                              )}
                            {editHooks ? (
                              <div className="flex items-center gap-2">
                                {priceText && (
                                  <span className="text-[13px] font-semibold tabular-nums text-[var(--ink-primary)] whitespace-nowrap">
                                    {isMrpOnly ? item.priceLabel : priceText}
                                  </span>
                                )}
                                <span
                                  aria-hidden="true"
                                  className={`inline-flex h-[24px] w-[24px] items-center justify-center rounded-full ${
                                    editHooks.activeItemId === item.id
                                      ? 'bg-[#0071e3] text-white'
                                      : 'text-[#0071e3]/75'
                                  }`}
                                >
                                  <Pencil className="h-3 w-3" />
                                </span>
                              </div>
                            ) : !isInteractiveOrder ? (
                              <span className="text-[14px] font-semibold tabular-nums text-[var(--ink-primary)] whitespace-nowrap">
                                {isMrpOnly
                                  ? item.priceLabel
                                  : formatPriceText(
                                      item.rate,
                                      item.priceLabel,
                                      undefined,
                                      config.operatingMode
                                    )}
                              </span>
                            ) : isAdded ? (
                              item.customInputLabel?.trim() ? (
                                <button
                                  type="button"
                                  onClick={() => onChangeBulkQuantity(item.id, 0)}
                                  aria-label={`Remove ${item.name}`}
                                  className="slip-tap inline-flex h-[32px] items-center gap-1 rounded-[6px] bg-[var(--accent)] px-3 text-[12.5px] font-medium text-[var(--accent-ink)] cursor-pointer whitespace-nowrap"
                                >
                                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                                  <span>{config.slipLanguage === 'hi' ? 'जोड़ा गया' : 'Added'}</span>
                                </button>
                              ) : (
                                <div className="flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => handleStep(item, -1)}
                                    aria-label={`Decrease ${item.name}`}
                                    className="slip-tap flex h-[32px] w-[32px] items-center justify-center rounded-[6px] border border-[var(--slip-border)] bg-[var(--slip-surface)] text-[var(--ink-primary)] cursor-pointer"
                                  >
                                    <Minus className="h-3.5 w-3.5" aria-hidden="true" />
                                  </button>
                                  <span className="min-w-[40px] text-center text-[13px] font-semibold tabular-nums text-[var(--ink-primary)]">
                                    {formatQty(qty)}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => handleStep(item, 1)}
                                    aria-label={`Increase ${item.name}`}
                                    className="slip-tap flex h-[32px] w-[32px] items-center justify-center rounded-[6px] border border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-ink)] cursor-pointer"
                                  >
                                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                                  </button>
                                </div>
                              )
                            ) : (
                              <button
                                type="button"
                                onClick={() => handleStep(item, 1)}
                                className="slip-tap inline-flex h-[32px] items-center gap-1 rounded-[6px] border border-[var(--accent)] bg-[var(--slip-surface)] px-3 text-[12.5px] font-medium text-[var(--accent)] hover:bg-[var(--accent-soft)] cursor-pointer whitespace-nowrap"
                              >
                                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                                <span>{strings.addLabel}</span>
                              </button>
                            )}
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            );
          })
        )}
      </div>
    </section>
  );
}
