import { useEffect, useMemo, useState } from 'react';
import { ChevronDown, Minus, Plus, Search, X } from 'lucide-react';
import { formatINR, formatQty } from '../lib/calculator';
import { getSlipStrings } from '../lib/slipI18n';
import type {
  BulkCatalogItem,
  CatererConfig,
  DietPreference,
} from '../types/menuslip';

interface BulkItemSelectorProps {
  config: CatererConfig;
  contextDiet: DietPreference;
  bulkQuantities: Record<string, number>;
  onChangeBulkQuantity: (itemId: string, nextQty: number) => void;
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

export function BulkItemSelector({
  config,
  contextDiet,
  bulkQuantities,
  onChangeBulkQuantity,
}: BulkItemSelectorProps) {
  const strings = getSlipStrings(config.slipLanguage);
  const [showSearch, setShowSearch] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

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
        const match =
          item.name.toLowerCase().includes(normalizedQuery) ||
          item.category.toLowerCase().includes(normalizedQuery) ||
          (item.note ?? '').toLowerCase().includes(normalizedQuery);
        if (!match) continue;
      }
      const cat = item.category.trim() || 'Specials';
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
  }, [items, contextDiet, normalizedQuery]);

  const [openCategory, setOpenCategory] = useState<string | null>(
    () => groupedCategories[0]?.category ?? null
  );

  useEffect(() => {
    if (groupedCategories.length === 0) return;
    if (
      openCategory === null ||
      !groupedCategories.some((g) => g.category === openCategory)
    ) {
      setOpenCategory(groupedCategories[0].category);
    }
  }, [groupedCategories, openCategory]);

  const handleStep = (item: BulkCatalogItem, direction: 1 | -1) => {
    const current = Number(bulkQuantities[item.id] ?? 0);
    const minQty = item.minQty && item.minQty > 0 ? item.minQty : 1;
    const step = item.step && item.step > 0 ? item.step : 1;

    if (direction === 1) {
      const next = current <= 0 ? minQty : Math.round((current + step) * 100) / 100;
      onChangeBulkQuantity(item.id, Math.min(999, next));
    } else {
      const next = Math.round((current - step) * 100) / 100;
      if (next < minQty - 0.001) {
        onChangeBulkQuantity(item.id, 0);
      } else {
        onChangeBulkQuantity(item.id, next);
      }
    }
  };

  return (
    <section aria-labelledby="bulk-menu-heading" className="mx-3.5 mt-5">
      <div className="mb-2 flex items-center justify-between gap-2 px-0.5">
        <h2
          id="bulk-menu-heading"
          className="text-[13px] font-medium text-[var(--ink-secondary)]"
        >
          {strings.bulkMenuHeading}
        </h2>

        {items.length > 4 && (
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
            <span>{showSearch ? 'Close' : 'Search'}</span>
          </button>
        )}
      </div>

      {showSearch && (
        <div className="mb-2.5">
          <input
            type="search"
            autoFocus
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={strings.searchBulkItems}
            aria-label="Search bulk items"
            className="h-[40px] w-full rounded-[6px] border border-[var(--slip-border)] bg-[var(--slip-surface)] px-3.5 text-[14px] text-[var(--ink-primary)] placeholder:text-[var(--ink-secondary)]/70"
          />
        </div>
      )}

      <div className="overflow-hidden rounded-[8px] border border-[var(--slip-border)] bg-[var(--slip-surface)] divide-y divide-[var(--slip-divider)]">
        {groupedCategories.length === 0 ? (
          <div className="px-4 py-8 text-center">
            <p className="text-[14px] text-[var(--ink-secondary)]">
              {normalizedQuery
                ? `No items match "${searchQuery.trim()}"`
                : contextDiet === 'jain'
                  ? 'No Jain bulk items are listed yet.'
                  : contextDiet === 'veg'
                    ? 'No Veg bulk items are listed yet.'
                    : 'No bulk or box items are listed yet.'}
            </p>
            {normalizedQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="mt-2.5 text-[13px] font-medium text-[var(--accent)] hover:underline cursor-pointer"
              >
                Clear search
              </button>
            )}
          </div>
        ) : (
          groupedCategories.map(({ category, items: catItems }) => {
            const selectedInCat = catItems.filter(
              (item) => (bulkQuantities[item.id] ?? 0) > 0
            ).length;
            const isExpanded =
              Boolean(normalizedQuery) ||
              groupedCategories.length === 1 ||
              openCategory === category;

            return (
              <div key={category}>
                <button
                  type="button"
                  onClick={() =>
                    setOpenCategory((prev) => (prev === category ? null : category))
                  }
                  aria-expanded={isExpanded}
                  className="flex min-h-[52px] w-full items-center justify-between gap-3 bg-[var(--slip-surface)] px-4 py-3 text-left transition-colors hover:bg-[var(--slip-highlight)] cursor-pointer"
                >
                  <span className="break-words text-[15px] leading-[1.3] font-medium text-[var(--ink-primary)]">
                    {category}
                  </span>
                  <div className="flex items-center gap-2 shrink-0">
                    <span
                      className={`text-[13px] tabular-nums ${
                        selectedInCat > 0
                          ? 'font-semibold text-[var(--accent)]'
                          : 'text-[var(--ink-secondary)]'
                      }`}
                    >
                      {selectedInCat > 0
                        ? `${selectedInCat} added`
                        : `${catItems.length} ${strings.itemsUnit}`}
                    </span>
                    <ChevronDown
                      className={`h-4 w-4 text-[var(--ink-secondary)] transition-transform ${
                        isExpanded ? 'rotate-180' : ''
                      }`}
                      aria-hidden="true"
                    />
                  </div>
                </button>

                {isExpanded && (
                  <ul className="divide-y divide-[var(--slip-divider)] border-t border-[var(--slip-divider)] bg-[var(--slip-surface)]">
                    {catItems.map((item) => {
                      const qty = Number(bulkQuantities[item.id] ?? 0);
                      const isAdded = qty > 0;
                      const minQty = item.minQty && item.minQty > 0 ? item.minQty : 1;

                      return (
                        <li
                          key={item.id}
                          className={`flex min-h-[56px] items-start justify-between gap-3 px-4 py-3 ${
                            isAdded ? 'bg-[var(--slip-highlight)]' : 'bg-[var(--slip-surface)]'
                          }`}
                        >
                          <div className="flex items-start gap-2.5 min-w-0 flex-1">
                            <BulkDietMark diet={item.diet} />
                            <div className="min-w-0 flex-1">
                              <p
                                className={`break-words text-[14px] leading-[1.35] text-[var(--ink-primary)] ${
                                  isAdded ? 'font-semibold' : 'font-normal'
                                }`}
                              >
                                {item.name}
                              </p>

                              <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[12px] text-[var(--ink-secondary)] tabular-nums">
                                {config.operatingMode === 'A' && item.rate > 0 && (
                                  <span className="font-medium text-[var(--ink-primary)]">
                                    {formatINR(item.rate)}/{item.unitLabel}
                                  </span>
                                )}
                                {config.operatingMode === 'C' && item.rate > 0 && (
                                  <span>
                                    ~{formatINR(item.rate)}/{item.unitLabel}
                                  </span>
                                )}
                                {config.operatingMode === 'B' && (
                                  <span>per {item.unitLabel}</span>
                                )}
                                {minQty > 1 && (
                                  <span>
                                    · {strings.minShort} {formatQty(minQty)} {item.unitLabel}
                                  </span>
                                )}
                                {item.servesHint && <span>· {item.servesHint}</span>}
                              </div>

                              {item.note && (
                                <p className="mt-0.5 line-clamp-2 break-words text-[12px] leading-[1.35] text-[var(--ink-secondary)]">
                                  {item.note}
                                </p>
                              )}
                            </div>
                          </div>

                          <div className="shrink-0 pt-0.5">
                            {isAdded ? (
                              <div className="flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => handleStep(item, -1)}
                                  aria-label={`Decrease ${item.name}`}
                                  className="slip-tap flex h-[32px] w-[32px] items-center justify-center rounded-[6px] border border-[var(--slip-border)] bg-[var(--slip-surface)] text-[var(--ink-primary)] cursor-pointer"
                                >
                                  <Minus className="h-3.5 w-3.5" aria-hidden="true" />
                                </button>
                                <span className="min-w-[44px] text-center text-[13px] font-semibold tabular-nums text-[var(--ink-primary)]">
                                  {formatQty(qty)} {item.unitLabel}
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
                            ) : (
                              <button
                                type="button"
                                onClick={() => handleStep(item, 1)}
                                className="slip-tap inline-flex h-[32px] items-center gap-1 rounded-[6px] border border-[var(--accent)] bg-[var(--slip-surface)] px-3 text-[12.5px] font-medium text-[var(--accent)] hover:bg-[var(--accent-soft)] cursor-pointer"
                              >
                                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                                <span>Add</span>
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
