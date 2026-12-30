import { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronRight, EyeOff, Pencil } from 'lucide-react';
import { AddOnSelector } from '../AddOnSelector';
import { BulkItemSelector } from '../BulkItemSelector';
import { DishSelector } from '../DishSelector';
import { PackageSelector } from '../PackageSelector';
import { ReceiptDrawer } from '../ReceiptDrawer';
import { SlipHeaderAndEvent } from '../SlipHeaderAndEvent';
import { calculateEstimate, formatINR, isBulkOrderActive } from '../../lib/calculator';
import { getSlipStrings } from '../../lib/slipI18n';
import {
  isDishAllowedInPackage,
  isUnlimitedSlotLimit,
  resolveSlipSections,
} from '../../lib/slipSections';
import { ensureThemeFontLoaded } from '../../lib/themeFonts';
import { buildSlipThemeVars, resolveLayoutVariant, resolveSlipTheme } from '../../lib/themes';
import { LiquidGlassFilter } from '../LiquidGlassFilter';
import { getDefaultDietForConfig, getDefaultSelection } from '../../lib/urlState';
import {
  buildCatererWhatsAppHref,
  buildGroupWhatsAppShareHref,
  buildStructuredSummary,
} from '../../lib/whatsapp';
import type {
  CatererBusiness,
  DishItem,
  EventContext,
  OrderMode,
  SelectionState,
} from '../../types/menuslip';
import type { StudioTarget } from './studioTypes';

interface LiveSlipCanvasProps {
  business: CatererBusiness;
  editMode: boolean;
  previewWidth: 'phone' | 'wide';
  activeTarget: StudioTarget | null;
  onSelectTarget: (target: StudioTarget) => void;
}

export function LiveSlipCanvas({
  business,
  editMode,
  previewWidth,
  activeTarget,
  onSelectTarget,
}: LiveSlipCanvasProps) {
  const [selection, setSelection] = useState<SelectionState>(() =>
    getDefaultSelection(business)
  );
  const [receiptOpen, setReceiptOpen] = useState(false);
  const [copiedState, setCopiedState] = useState<'none' | 'link' | 'text'>('none');
  const dishMemoryRef = useRef<string[]>(selection.selectedDishIds);

  // Keep preview selection valid as user edits packages/dishes/bulk items live
  useEffect(() => {
    setSelection((prev) => {
      const validPkg = business.packages.some((p) => p.id === prev.packageId)
        ? prev.packageId
        : (business.packages[0]?.id ?? '');
      const validDishSet = new Set(business.dishes.map((d) => d.id));
      const validAddOnSet = new Set(business.addOns.map((a) => a.id));
      const nextDishes = prev.selectedDishIds.filter((id) => validDishSet.has(id));
      const nextAddOns = prev.selectedAddOnIds.filter((id) => validAddOnSet.has(id));
      const nextOrderMode: OrderMode =
        business.catalogType === 'bulk'
          ? 'bulk'
          : business.catalogType === 'hybrid'
            ? prev.orderMode ?? 'packages'
            : 'packages';
      if (
        validPkg === prev.packageId &&
        nextOrderMode === (prev.orderMode ?? 'packages') &&
        nextDishes.length === prev.selectedDishIds.length &&
        nextAddOns.length === prev.selectedAddOnIds.length
      ) {
        return prev;
      }
      return {
        ...prev,
        packageId: validPkg,
        orderMode: nextOrderMode,
        selectedDishIds: nextDishes,
        selectedAddOnIds: nextAddOns,
      };
    });
  }, [business]);

  const defaultGuestRef = useRef<number>(business.defaultGuestCount ?? 50);
  useEffect(() => {
    const nextDefault =
      typeof business.defaultGuestCount === 'number' &&
      Number.isFinite(business.defaultGuestCount)
        ? Math.max(1, Math.min(2000, Math.round(business.defaultGuestCount)))
        : 50;
    if (defaultGuestRef.current === nextDefault) return;
    defaultGuestRef.current = nextDefault;
    setSelection((prev) => ({
      ...prev,
      context: {
        ...prev.context,
        guestCount: nextDefault,
      },
    }));
  }, [business.defaultGuestCount]);

  const resolvedTheme = useMemo(
    () => resolveSlipTheme(business.themePreset, business.customAccent),
    [business.themePreset, business.customAccent]
  );

  const themeVars = useMemo(
    () => buildSlipThemeVars(business.themePreset, business.customAccent),
    [business.themePreset, business.customAccent]
  );

  useEffect(() => {
    ensureThemeFontLoaded(resolvedTheme.styleVariant);
  }, [resolvedTheme.styleVariant]);

  const sections = useMemo(
    () => resolveSlipSections(business.slipSections),
    [business.slipSections]
  );

  const effectiveSelection = useMemo<SelectionState>(() => {
    const defaultDiet = getDefaultDietForConfig(business);
    const hasBulkItems = (business.bulkItems?.length ?? 0) > 0;
    let nextOrderMode: OrderMode = selection.orderMode ?? 'packages';
    if (business.catalogType === 'bulk') {
      nextOrderMode = 'bulk';
    } else if (business.catalogType === 'hybrid') {
      if (!sections.showPackages && hasBulkItems) {
        nextOrderMode = 'bulk';
      } else if (!sections.showOrderModeTabs && sections.showPackages) {
        nextOrderMode = 'packages';
      }
    } else {
      nextOrderMode = 'packages';
    }

    const nextContext: EventContext = {
      ...selection.context,
      diet: sections.showDietFilter ? selection.context.diet : defaultDiet,
      guestCount: sections.showGuestCount ? selection.context.guestCount : 1,
      customDishRequest: sections.showCustomDishRequest
        ? selection.context.customDishRequest ?? ''
        : '',
    };

    return {
      ...selection,
      orderMode: nextOrderMode,
      context: nextContext,
      selectedAddOnIds: sections.showAddOns ? selection.selectedAddOnIds : [],
      unitAddOnQuantities: sections.showAddOns ? selection.unitAddOnQuantities : {},
    };
  }, [business, selection, sections]);

  const activePackage = useMemo(
    () =>
      business.packages.find((p) => p.id === effectiveSelection.packageId) ??
      business.packages[0],
    [business.packages, effectiveSelection.packageId]
  );

  const estimate = useMemo(
    () => calculateEstimate(business, effectiveSelection),
    [business, effectiveSelection]
  );

  const shareUrl = `${window.location.origin}/${business.slug}`;
  const catererSummary = useMemo(
    () =>
      buildStructuredSummary(
        business,
        effectiveSelection,
        estimate,
        shareUrl,
        false
      ),
    [business, effectiveSelection, estimate, shareUrl]
  );
  const groupSummary = useMemo(
    () =>
      buildStructuredSummary(
        business,
        effectiveSelection,
        estimate,
        shareUrl,
        true
      ),
    [business, effectiveSelection, estimate, shareUrl]
  );

  const handleUpdateContext = (patch: Partial<EventContext>) => {
    setSelection((prev) => ({
      ...prev,
      context: { ...prev.context, ...patch },
    }));
  };

  const handleSelectPackage = (packageId: string) => {
    const targetPkg = business.packages.find((p) => p.id === packageId);
    if (!targetPkg) return;
    setSelection((prev) => ({
      ...prev,
      packageId,
      context:
        business.lockMinGuests &&
        sections.showGuestCount &&
        (prev.orderMode ?? 'packages') !== 'bulk' &&
        prev.context.guestCount < targetPkg.minGuests
          ? { ...prev.context, guestCount: Math.max(1, targetPkg.minGuests) }
          : prev.context,
    }));
  };

  const handleToggleDish = (dish: DishItem) => {
    if (!activePackage) return;
    if (!isDishAllowedInPackage(dish, activePackage.id)) return;
    setSelection((prev) => {
      const exists = prev.selectedDishIds.includes(dish.id);
      if (exists) {
        dishMemoryRef.current = dishMemoryRef.current.filter((id) => id !== dish.id);
        return {
          ...prev,
          selectedDishIds: prev.selectedDishIds.filter((id) => id !== dish.id),
        };
      }
      if (business.dishBoundaryMode === 'strict') {
        const slot = activePackage.slots.find((s) => s.categoryId === dish.categoryId);
        if (slot && !isUnlimitedSlotLimit(slot.limit)) {
          const dishMap = new Map(business.dishes.map((d) => [d.id, d]));
          const count = prev.selectedDishIds.filter((id) => {
            const d = dishMap.get(id);
            return d && d.categoryId === dish.categoryId && isDishAllowedInPackage(d, activePackage.id);
          }).length;
          if (count >= (slot.limit as number)) return prev;
        }
      }
      return {
        ...prev,
        selectedDishIds: [...prev.selectedDishIds, dish.id],
      };
    });
  };

  const handleChangeBulkQuantity = (itemKey: string, nextQty: number) => {
    setSelection((prev) => {
      const updated = { ...(prev.bulkQuantities ?? {}) };
      if (nextQty <= 0) delete updated[itemKey];
      else updated[itemKey] = nextQty;
      return { ...prev, bulkQuantities: updated };
    });
  };

  const handleToggleAddOn = (id: string) => {
    setSelection((prev) => ({
      ...prev,
      selectedAddOnIds: prev.selectedAddOnIds.includes(id)
        ? prev.selectedAddOnIds.filter((x) => x !== id)
        : [...prev.selectedAddOnIds, id],
    }));
  };

  const handleChangeUnitQuantity = (id: string, nextQty: number) => {
    setSelection((prev) => {
      const updated = { ...prev.unitAddOnQuantities };
      if (nextQty <= 0) delete updated[id];
      else updated[id] = nextQty;
      return { ...prev, unitAddOnQuantities: updated };
    });
  };

  const handleCopyShareLink = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedState('link');
      window.setTimeout(() => setCopiedState('none'), 2000);
    } catch {
      // ignore
    }
  };

  const strings = getSlipStrings(business.slipLanguage);
  const bulkModeActive = isBulkOrderActive(business, effectiveSelection);
  const currentOrderMode: OrderMode = bulkModeActive ? 'bulk' : 'packages';
  const variantClass =
    resolvedTheme.styleVariant === 'paper'
      ? ''
      : `slip-theme-${resolvedTheme.styleVariant}`;

  const showAnyTopSection =
    sections.showHeader ||
    (sections.showOrderModeTabs &&
      business.catalogType === 'hybrid' &&
      (business.bulkItems?.length ?? 0) > 0) ||
    sections.showGuestCount ||
    sections.showDietFilter;

  const widthClass =
    previewWidth === 'wide' ? 'max-w-[480px]' : 'max-w-[400px]';

  const dishProgress = estimate.bulkOrderMode
    ? `${estimate.totalBulkCount ?? 0} ${
        (estimate.totalBulkCount ?? 0) === 1 ? strings.itemSingular : strings.itemsUnit
      }`
    : !estimate.hasUnlimitedSlots && estimate.totalAllowedDishes > 0
      ? `${estimate.totalSelectedDishes}/${estimate.totalAllowedDishes} ${strings.dishesUnit}`
      : `${estimate.totalSelectedDishes} ${strings.selectedUnit}`;

  const guestLabel =
    estimate.enteredGuests === 1 ? strings.guestSingular : strings.guestsPlural;

  const layoutClass = `slip-layout-${resolveLayoutVariant(
    business.businessType,
    business.layoutVariant
  )}`;

  return (
    <div className="flex w-full justify-center px-2 py-4 sm:px-6 sm:py-6">
      <LiquidGlassFilter />
      <div
        style={themeVars}
        className={`relative w-full ${widthClass} overflow-hidden rounded-[18px] border border-[#d2d2d7] bg-[var(--desk-bg)] text-[var(--ink-primary)] shadow-[0_8px_32px_rgba(0,0,0,0.08)] transition-all duration-200 ${variantClass} ${layoutClass}`}
      >
        {/* Decorative theme top bars matching real CustomerSlipView */}
        {resolvedTheme.styleVariant === 'doodle' && (
          <div
            aria-hidden="true"
            className="flex h-[22px] items-center justify-between overflow-hidden border-b-2 border-[#232020] bg-[#FFD84D] px-4"
          >
            <svg width="88" height="14" viewBox="0 0 88 14" fill="none">
              <path
                d="M2 9C8 3 14 3 20 9C26 15 32 3 38 9C44 15 50 3 56 9C62 15 68 3 74 9C78 13 82 9 86 6"
                stroke="#232020"
                strokeWidth="2.2"
                strokeLinecap="round"
              />
            </svg>
          </div>
        )}
        {resolvedTheme.styleVariant === 'royal' && (
          <div
            aria-hidden="true"
            className="h-[5px] w-full bg-gradient-to-r from-[#6E1B2A] via-[#D4AF37] to-[#6E1B2A]"
          />
        )}
        {resolvedTheme.styleVariant === 'brutal' && (
          <div
            aria-hidden="true"
            className="h-[8px] w-full border-b-2 border-[#111111] bg-[#E9FF70]"
          />
        )}

        {/* Quiet hint inside Edit mode */}
        {editMode && (
          <div className="flex items-center justify-between gap-2 border-b border-[#0071e3]/15 bg-[#0071e3]/[0.06] px-3.5 py-2 text-[11.5px] font-medium text-[#005bb5]">
            <span>Tap any part of your slip to edit it</span>
            <button
              type="button"
              onClick={() => onSelectTarget({ kind: 'theme' })}
              className="shrink-0 underline underline-offset-2 cursor-pointer"
            >
              Change look
            </button>
          </div>
        )}

        {/* Main scrollable slip body */}
        <div className={sections.showBottomBar ? 'pb-4' : 'pb-6'}>
          {!sections.showHeader && editMode && (
            <button
              type="button"
              onClick={() => onSelectTarget({ kind: 'header' })}
              className="mx-3.5 mt-3 flex w-[calc(100%-28px)] items-center justify-between rounded-[8px] border border-dashed border-[#0071e3]/45 bg-white/80 px-3.5 py-2 text-[12px] font-medium text-[#0071e3] cursor-pointer"
            >
              <span className="inline-flex items-center gap-1.5">
                <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Header is hidden</span>
              </span>
              <span>Show</span>
            </button>
          )}

          {showAnyTopSection && (
            <SlipHeaderAndEvent
              config={business}
              context={effectiveSelection.context}
              orderMode={currentOrderMode}
              estimate={estimate}
              sections={sections}
              onUpdateContext={handleUpdateContext}
              onChangeOrderMode={(mode) =>
                setSelection((prev) => ({ ...prev, orderMode: mode }))
              }
              onOpenPhotos={() => onSelectTarget({ kind: 'photos' })}
              onOpenEventDetails={
                !editMode && sections.showBottomBar
                  ? () => setReceiptOpen(true)
                  : undefined
              }
              editHooks={
                editMode
                  ? {
                      activeSection:
                        activeTarget?.kind === 'header'
                          ? 'header'
                          : activeTarget?.kind === 'controls'
                            ? 'controls'
                            : null,
                      onEditHeader: () => onSelectTarget({ kind: 'header' }),
                      onEditControls: () => onSelectTarget({ kind: 'controls' }),
                    }
                  : undefined
              }
            />
          )}

          <main className={!showAnyTopSection ? 'pt-3.5' : undefined}>
            {bulkModeActive ? (
              <BulkItemSelector
                config={business}
                contextDiet={effectiveSelection.context.diet}
                bulkQuantities={effectiveSelection.bulkQuantities ?? {}}
                sections={sections}
                onChangeBulkQuantity={handleChangeBulkQuantity}
                editHooks={
                  editMode
                    ? {
                        activeCategory:
                          activeTarget?.kind === 'bulkCategory'
                            ? activeTarget.category
                            : null,
                        activeItemId:
                          activeTarget?.kind === 'bulkItem'
                            ? activeTarget.itemId
                            : null,
                        onEditCategory: (category) =>
                          onSelectTarget({ kind: 'bulkCategory', category }),
                        onEditItem: (item) =>
                          onSelectTarget({ kind: 'bulkItem', itemId: item.id }),
                        onAddItem: (category) =>
                          onSelectTarget({ kind: 'newBulkItem', category }),
                      }
                    : undefined
                }
              />
            ) : activePackage ? (
              <>
                {sections.showPackages ? (
                  <PackageSelector
                    config={business}
                    selectedPackageId={effectiveSelection.packageId}
                    guestCount={effectiveSelection.context.guestCount}
                    contextDiet={effectiveSelection.context.diet}
                    onSelectPackage={handleSelectPackage}
                    editHooks={
                      editMode
                        ? {
                            isSectionActive: activeTarget?.kind === 'packages',
                            activePackageId:
                              activeTarget?.kind === 'packages'
                                ? activeTarget.packageId ?? null
                                : null,
                            onEditPackages: (packageId) =>
                              onSelectTarget({ kind: 'packages', packageId }),
                          }
                        : undefined
                    }
                  />
                ) : editMode ? (
                  <button
                    type="button"
                    onClick={() => onSelectTarget({ kind: 'packages' })}
                    className="mx-3.5 mt-4 flex w-[calc(100%-28px)] items-center justify-between rounded-[8px] border border-dashed border-[#0071e3]/45 bg-white/80 px-3.5 py-2 text-[12px] font-medium text-[#0071e3] cursor-pointer"
                  >
                    <span className="inline-flex items-center gap-1.5">
                      <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Packages are hidden</span>
                    </span>
                    <span>Show</span>
                  </button>
                ) : null}

                <DishSelector
                  config={business}
                  activePackage={activePackage}
                  contextDiet={effectiveSelection.context.diet}
                  selectedDishIds={effectiveSelection.selectedDishIds}
                  estimate={estimate}
                  sections={sections}
                  onToggleDish={handleToggleDish}
                  editHooks={
                    editMode
                      ? {
                          activeCategoryId:
                            activeTarget?.kind === 'category' ||
                            activeTarget?.kind === 'newDish'
                              ? activeTarget.categoryId
                              : null,
                          activeDishId:
                            activeTarget?.kind === 'dish'
                              ? activeTarget.dishId
                              : null,
                          onEditCategory: (categoryId) =>
                            onSelectTarget({ kind: 'category', categoryId }),
                          onEditDish: (dish) =>
                            onSelectTarget({
                              kind: 'dish',
                              dishId: dish.id,
                              categoryId: dish.categoryId,
                            }),
                          onAddDish: (categoryId) =>
                            onSelectTarget({ kind: 'newDish', categoryId }),
                        }
                      : undefined
                  }
                />
              </>
            ) : (
              editMode && (
                <div className="mx-3.5 mt-4 rounded-[10px] border border-dashed border-[#0071e3]/50 bg-white px-4 py-6 text-center">
                  <p className="text-[13.5px] font-medium text-[#1d1d1f]">
                    No packages yet
                  </p>
                  <button
                    type="button"
                    onClick={() => onSelectTarget({ kind: 'packages' })}
                    className="mt-2.5 inline-flex h-[36px] items-center rounded-[8px] bg-[#0071e3] px-4 text-[13px] font-medium text-white cursor-pointer"
                  >
                    Add your first package
                  </button>
                </div>
              )
            )}

            {sections.showAddOns ? (
              <AddOnSelector
                config={business}
                selectedAddOnIds={effectiveSelection.selectedAddOnIds}
                unitQuantities={effectiveSelection.unitAddOnQuantities}
                onToggleAddOn={handleToggleAddOn}
                onChangeUnitQuantity={handleChangeUnitQuantity}
                editHooks={
                  editMode
                    ? {
                        isSectionActive: activeTarget?.kind === 'addons',
                        activeAddOnId:
                          activeTarget?.kind === 'addons'
                            ? activeTarget.addOnId ?? null
                            : null,
                        onEditAddOns: (addOnId) =>
                          onSelectTarget({ kind: 'addons', addOnId }),
                      }
                    : undefined
                }
              />
            ) : editMode ? (
              <button
                type="button"
                onClick={() => onSelectTarget({ kind: 'addons' })}
                className="mx-3.5 mt-4 flex w-[calc(100%-28px)] items-center justify-between rounded-[8px] border border-dashed border-[#0071e3]/45 bg-white/80 px-3.5 py-2 text-[12px] font-medium text-[#0071e3] cursor-pointer"
              >
                <span className="inline-flex items-center gap-1.5">
                  <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Add-ons are hidden</span>
                </span>
                <span>Show</span>
              </button>
            ) : null}
          </main>

          {/* Footer block */}
          {sections.showFooter ? (
            <footer
              onClick={
                editMode ? () => onSelectTarget({ kind: 'footer' }) : undefined
              }
              className={`mx-3.5 mt-5 px-2 pt-2.5 pb-2 text-[12px] text-[var(--ink-secondary)] ${
                editMode
                  ? `rounded-[8px] border border-dashed cursor-pointer ${
                      activeTarget?.kind === 'footer'
                        ? 'border-[#0071e3] bg-[#0071e3]/[0.05]'
                        : 'border-[#0071e3]/35 hover:border-[#0071e3]'
                    }`
                  : ''
              }`}
            >
              <div className="flex items-center justify-between gap-3">
                <span>{strings.resetSlip}</span>
                <span className="inline-flex items-center gap-1.5">
                  {editMode && (
                    <span className="inline-flex items-center gap-0.5 text-[11px] font-medium text-[#0071e3]">
                      <Pencil className="h-2.5 w-2.5" aria-hidden="true" />
                      <span>Edit</span>
                    </span>
                  )}
                  <span>Menuslip</span>
                </span>
              </div>
            </footer>
          ) : editMode ? (
            <button
              type="button"
              onClick={() => onSelectTarget({ kind: 'footer' })}
              className="mx-3.5 mt-4 flex w-[calc(100%-28px)] items-center justify-between rounded-[8px] border border-dashed border-[#0071e3]/45 bg-white/80 px-3.5 py-2 text-[12px] font-medium text-[#0071e3] cursor-pointer"
            >
              <span className="inline-flex items-center gap-1.5">
                <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Footer is hidden</span>
              </span>
              <span>Show</span>
            </button>
          ) : null}
        </div>

        {/* Frame-scoped Sticky Bottom Bar (never overlaps studio chrome) */}
        {sections.showBottomBar && (
          <div
            onClick={
              editMode ? () => onSelectTarget({ kind: 'bottomBar' }) : undefined
            }
            className={`relative border-t border-[var(--slip-border)] bg-[var(--slip-surface)] ${
              editMode
                ? `cursor-pointer transition-all ${
                    activeTarget?.kind === 'bottomBar'
                      ? 'ring-2 ring-inset ring-[#0071e3]'
                      : 'hover:ring-1 hover:ring-inset hover:ring-[#0071e3]/50'
                  }`
                : ''
            }`}
          >
            {editMode && (
              <span className="absolute right-2 -top-2.5 inline-flex items-center gap-1 rounded-[5px] bg-[#1d1d1f]/85 px-2 py-0.5 text-[10px] font-medium text-white">
                <Pencil className="h-2.5 w-2.5" aria-hidden="true" />
                <span>Edit bottom bar</span>
              </span>
            )}
            <div className="flex min-h-[62px] items-center justify-between gap-2.5 px-3.5 py-2">
              <button
                type="button"
                onClick={() =>
                  editMode
                    ? onSelectTarget({ kind: 'bottomBar' })
                    : setReceiptOpen(true)
                }
                className="min-w-0 flex-1 text-left cursor-pointer"
              >
                <p className="truncate text-[12px] text-[var(--ink-secondary)] tabular-nums">
                  {dishProgress}
                  {sections.showGuestCount
                    ? ` · ${estimate.enteredGuests} ${guestLabel}`
                    : ''}
                </p>
                <p className="mt-0.5 truncate text-[15px] font-semibold tabular-nums text-[var(--ink-primary)]">
                  {business.operatingMode === 'A'
                    ? estimate.exactTotal > 0
                      ? `${formatINR(estimate.exactTotal)} ${strings.estShort}`
                      : strings.customQuoteLabel
                    : business.operatingMode === 'C'
                      ? estimate.rangeHigh > 0
                        ? `${formatINR(estimate.rangeLow)} – ${formatINR(estimate.rangeHigh)}`
                        : strings.customQuoteLabel
                      : activePackage?.name ?? strings.customQuoteLabel}
                </p>
              </button>
              <button
                type="button"
                onClick={() =>
                  editMode
                    ? onSelectTarget({ kind: 'bottomBar' })
                    : setReceiptOpen(true)
                }
                className="slip-tap inline-flex h-[40px] shrink-0 items-center gap-1 rounded-[6px] bg-[var(--accent)] px-3.5 text-[13.5px] font-medium text-[var(--accent-ink)] whitespace-nowrap cursor-pointer"
              >
                <span>{strings.reviewAndSend}</span>
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        )}

        {/* Real interactive ReceiptDrawer only in Preview / Test Mode */}
        {!editMode && (
          <ReceiptDrawer
            open={sections.showBottomBar && receiptOpen}
            config={business}
            activePackage={activePackage}
            context={effectiveSelection.context}
            estimate={estimate}
            sections={sections}
            catererWhatsAppHref={buildCatererWhatsAppHref(
              business.whatsappNumber,
              catererSummary
            )}
            groupShareHref={buildGroupWhatsAppShareHref(groupSummary)}
            copiedState={copiedState}
            onUpdateContext={handleUpdateContext}
            onCopyShareLink={() => void handleCopyShareLink()}
            onClose={() => setReceiptOpen(false)}
          />
        )}
      </div>
    </div>
  );
}
