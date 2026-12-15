import { useState } from 'react';
import { Check, ChevronDown, Minus, Plus } from 'lucide-react';
import { formatINR } from '../lib/calculator';
import { getSlipStrings } from '../lib/slipI18n';
import type { CatererConfig } from '../types/menuslip';

interface AddOnSelectorProps {
  config: CatererConfig;
  selectedAddOnIds: string[];
  unitQuantities: Record<string, number>;
  onToggleAddOn: (id: string) => void;
  onChangeUnitQuantity: (id: string, nextQty: number) => void;
}

export function AddOnSelector({
  config,
  selectedAddOnIds,
  unitQuantities,
  onToggleAddOn,
  onChangeUnitQuantity,
}: AddOnSelectorProps) {
  const strings = getSlipStrings(config.slipLanguage);
  const [expanded, setExpanded] = useState(false);

  if (config.addOns.length === 0) return null;

  const selectedUnitCount = Object.values(unitQuantities).filter(
    (qty) => qty > 0
  ).length;
  const totalSelected = selectedAddOnIds.length + selectedUnitCount;

  return (
    <section aria-labelledby="addons-heading" className="mx-3.5 mt-4">
      <div className="overflow-hidden rounded-[8px] border border-[var(--slip-border)] bg-[var(--slip-surface)]">
        <button
          type="button"
          onClick={() => setExpanded((prev) => !prev)}
          aria-expanded={expanded}
          className="flex min-h-[54px] w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-[var(--slip-highlight)] cursor-pointer"
        >
          <span
            id="addons-heading"
            className="text-[15px] font-medium text-[var(--ink-primary)]"
          >
            {strings.addOnsHeading}
          </span>
          <div className="flex items-center gap-2 shrink-0">
            <span
              className={`text-[13px] tabular-nums ${
                totalSelected > 0
                  ? 'font-medium text-[var(--accent)]'
                  : 'text-[var(--ink-secondary)]'
              }`}
            >
              {totalSelected > 0 ? `${totalSelected} added` : 'Optional'}
            </span>
            <ChevronDown
              className={`h-4 w-4 text-[var(--ink-secondary)] transition-transform ${
                expanded ? 'rotate-180' : ''
              }`}
              aria-hidden="true"
            />
          </div>
        </button>

        {expanded && (
          <ul className="divide-y divide-[var(--slip-divider)] border-t border-[var(--slip-divider)]">
            {config.addOns.map((item) => {
              if (item.type === 'unit') {
                const qty = unitQuantities[item.id] ?? 0;
                const maxQty = item.maxQuantity ?? 100;
                return (
                  <li
                    key={item.id}
                    className={`flex min-h-[48px] items-start justify-between gap-3 px-4 py-3 ${
                      qty > 0 ? 'bg-[var(--slip-highlight)]' : 'bg-[var(--slip-surface)]'
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <p
                        className={`break-words text-[14px] leading-[1.35] text-[var(--ink-primary)] ${
                          qty > 0 ? 'font-semibold' : 'font-normal'
                        }`}
                      >
                        {item.name}
                      </p>
                      {item.detail && (
                        <p className="mt-0.5 line-clamp-2 break-words text-[12px] leading-[1.35] text-[var(--ink-secondary)]">
                          {item.detail}
                        </p>
                      )}
                      {config.operatingMode === 'A' && item.rate && item.rate > 0 ? (
                        <p className="mt-0.5 text-[12px] text-[var(--ink-secondary)] tabular-nums">
                          {formatINR(item.rate)} / {item.unitLabel ?? 'unit'}
                        </p>
                      ) : null}
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        disabled={qty <= 0}
                        onClick={() =>
                          onChangeUnitQuantity(item.id, Math.max(0, qty - 1))
                        }
                        aria-label={`Remove one ${item.name}`}
                        className="slip-tap flex h-[32px] w-[32px] items-center justify-center rounded-[6px] border border-[var(--slip-border)] bg-[var(--slip-highlight)] text-[var(--ink-primary)] disabled:opacity-35 cursor-pointer disabled:cursor-not-allowed"
                      >
                        <Minus className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                      <span className="w-6 text-center text-[14px] font-semibold tabular-nums text-[var(--ink-primary)]">
                        {qty}
                      </span>
                      <button
                        type="button"
                        disabled={qty >= maxQty}
                        onClick={() =>
                          onChangeUnitQuantity(
                            item.id,
                            Math.min(maxQty, qty + 1)
                          )
                        }
                        aria-label={`Add one ${item.name}`}
                        className="slip-tap flex h-[32px] w-[32px] items-center justify-center rounded-[6px] border border-[var(--slip-border)] bg-[var(--slip-highlight)] text-[var(--ink-primary)] disabled:opacity-35 cursor-pointer disabled:cursor-not-allowed"
                      >
                        <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </li>
                );
              }

              const isSelected = selectedAddOnIds.includes(item.id);

              let rightLabel = '';
              if (item.type === 'quote') {
                rightLabel = 'Quote';
              } else if (config.operatingMode === 'A' && item.rate) {
                rightLabel =
                  item.type === 'per-guest'
                    ? `+${formatINR(item.rate)}/person`
                    : formatINR(item.rate);
              }

              return (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => onToggleAddOn(item.id)}
                    aria-pressed={isSelected}
                    className={`slip-tap flex min-h-[48px] w-full items-start justify-between gap-3 px-4 py-3 text-left cursor-pointer ${
                      isSelected ? 'bg-[var(--slip-highlight)]' : 'bg-[var(--slip-surface)]'
                    }`}
                  >
                    <div className="flex items-start gap-2.5 min-w-0 flex-1">
                      <span
                        aria-hidden="true"
                        className={`mt-[1px] flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-[4px] border ${
                          isSelected
                            ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-ink)]'
                            : 'border-[var(--ink-secondary)]/40 bg-[var(--slip-surface)]'
                        }`}
                      >
                        {isSelected && (
                          <Check className="h-3 w-3 stroke-[2.75]" />
                        )}
                      </span>
                      <div className="min-w-0 flex-1">
                        <span
                          className={`block break-words text-[14px] leading-[1.35] text-[var(--ink-primary)] ${
                            isSelected ? 'font-semibold' : 'font-normal'
                          }`}
                        >
                          {item.name}
                        </span>
                        {item.detail && (
                          <span className="mt-0.5 block line-clamp-2 break-words text-[12px] leading-[1.35] text-[var(--ink-secondary)]">
                            {item.detail}
                          </span>
                        )}
                      </div>
                    </div>

                    {rightLabel && (
                      <span className="mt-[1px] shrink-0 text-[12px] font-medium tabular-nums text-[var(--ink-secondary)] whitespace-nowrap">
                        {rightLabel}
                      </span>
                    )}
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </section>
  );
}
