import { useMemo, useState } from 'react';
import {
  Calendar,
  Check,
  ChevronDown,
  Minus,
  Pencil,
  Plus,
  Search,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { formatINR, resolveGuestSlab } from '../lib/calculator';
import { getSlipStrings } from '../lib/slipI18n';
import {
  isDishAllowedInPackage,
  isUnlimitedSlotLimit,
  type ResolvedSlipSections,
} from '../lib/slipSections';
import type {
  CatererConfig,
  DietPreference,
  DishItem,
  LinearDayMealPlan,
  LinearDayPlan,
  PackageDefinition,
} from '../types/menuslip';
import { ShimmerImage } from './ShimmerImage';

interface LinearWeddingFlowProps {
  config: CatererConfig;
  days: LinearDayPlan[];
  contextDiet: DietPreference;
  sections: ResolvedSlipSections;
  onChangeDays: (next: LinearDayPlan[]) => void;
}

function addDaysIso(isoDate: string, offset: number): string {
  if (!isoDate) return '';
  try {
    const dt = new Date(`${isoDate}T00:00:00`);
    if (Number.isNaN(dt.getTime())) return '';
    dt.setDate(dt.getDate() + offset);
    const y = dt.getFullYear();
    const m = String(dt.getMonth() + 1).padStart(2, '0');
    const d = String(dt.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  } catch {
    return '';
  }
}

function defaultMealGuests(config: CatererConfig, pkg: PackageDefinition): number {
  if (pkg.minGuests > 1) return pkg.minGuests;
  return Math.max(1, config.defaultGuestCount ?? 50);
}

function FssaiDot({ diet }: { diet: DishItem['diet'] }) {
  const color =
    diet === 'veg' ? '#1E7E3E' : diet === 'egg' ? '#9A6700' : '#B42318';
  return (
    <svg
      width="13"
      height="13"
      viewBox="0 0 14 14"
      aria-hidden="true"
      className="mt-[2px] shrink-0"
    >
      <rect
        x="0.75"
        y="0.75"
        width="12.5"
        height="12.5"
        rx="1.5"
        fill="var(--slip-surface)"
        stroke={color}
        strokeWidth="1.2"
      />
      <circle cx="7" cy="7" r="3.2" fill={color} />
    </svg>
  );
}

export function LinearWeddingFlow({
  config,
  days,
  contextDiet,
  sections,
  onChangeDays,
}: LinearWeddingFlowProps) {
  const strings = getSlipStrings(config.slipLanguage);
  const isHindi = config.slipLanguage === 'hi';
  const isHinglish = config.slipLanguage === 'hinglish';

  // All meals start collapsed by default for calm, diary-style clarity
  const [expandedMealKey, setExpandedMealKey] = useState<string | null>(null);
  const [expandedCatKeys, setExpandedCatKeys] = useState<Record<string, boolean>>({});
  const [mealSearch, setMealSearch] = useState('');
  const [editingDayId, setEditingDayId] = useState<string | null>(null);
  const [editingDayLabel, setEditingDayLabel] = useState('');
  const [customDrafts, setCustomDrafts] = useState<Record<string, string>>({});

  const copy = useMemo(() => {
    if (isHindi) {
      return {
        dayPrefix: 'दिन',
        dateLabel: 'तारीख',
        guestsLabel: 'मेहमान',
        addNextDay: '+ अगला दिन जोड़ें',
        selectHint: 'चुनें',
        editHint: 'बदलें',
        doneBtn: 'हो गया · बंद करें',
        searchPlaceholder: 'डिश खोजें...',
        addExtraPlaceholder: '+ अन्य आइटम लिखें...',
        addBtn: 'जोड़ें',
        pickedWord: 'चुने',
      };
    }
    if (isHinglish) {
      return {
        dayPrefix: 'Day',
        dateLabel: 'Tarikh',
        guestsLabel: 'Guests',
        addNextDay: '+ Agla Din Jodein',
        selectHint: 'Select',
        editHint: 'Edit',
        doneBtn: 'Done · Band Karein',
        searchPlaceholder: 'Dish search karein...',
        addExtraPlaceholder: '+ Extra item likhein...',
        addBtn: 'Add',
        pickedWord: 'selected',
      };
    }
    return {
      dayPrefix: 'Day',
      dateLabel: 'Date',
      guestsLabel: 'Guests',
      addNextDay: '+ Add Next Day',
      selectHint: 'Select',
      editHint: 'Edit',
      doneBtn: 'Done · Close',
      searchPlaceholder: 'Search items...',
      addExtraPlaceholder: '+ Add extra item...',
      addBtn: 'Add',
      pickedWord: 'selected',
    };
  }, [isHindi, isHinglish]);

  const dishAllowsDiet = (d: DishItem): boolean => {
    if (contextDiet === 'veg') return d.diet === 'veg';
    if (contextDiet === 'jain') return d.diet === 'veg' && d.jainAvailable;
    return true;
  };

  const updateDay = (dayId: string, updater: (day: LinearDayPlan) => LinearDayPlan) => {
    onChangeDays(days.map((d) => (d.id === dayId ? updater(d) : d)));
  };

  const ensureMealEntry = (
    day: LinearDayPlan,
    pkg: PackageDefinition
  ): LinearDayMealPlan => {
    return (
      day.meals[pkg.id] ?? {
        packageId: pkg.id,
        guestCount: defaultMealGuests(config, pkg),
        selectedDishIds: [],
      }
    );
  };

  const handleToggleMealExpand = (dayId: string, pkgId: string) => {
    const key = `${dayId}::${pkgId}`;
    setMealSearch('');
    setExpandedMealKey((prev) => (prev === key ? null : key));
  };

  const handleMealGuestChange = (
    dayId: string,
    pkg: PackageDefinition,
    nextCount: number
  ) => {
    const clamped = Math.max(1, Math.min(10000, Math.round(nextCount || 1)));
    updateDay(dayId, (day) => {
      const meal = ensureMealEntry(day, pkg);
      return {
        ...day,
        meals: {
          ...day.meals,
          [pkg.id]: {
            ...meal,
            guestCount: clamped,
          },
        },
      };
    });
  };

  const handleToggleMealDish = (
    dayId: string,
    pkg: PackageDefinition,
    dish: DishItem
  ) => {
    updateDay(dayId, (day) => {
      const meal = ensureMealEntry(day, pkg);
      const exists = meal.selectedDishIds.includes(dish.id);
      if (exists) {
        return {
          ...day,
          meals: {
            ...day.meals,
            [pkg.id]: {
              ...meal,
              selectedDishIds: meal.selectedDishIds.filter((id) => id !== dish.id),
            },
          },
        };
      }

      if (config.dishBoundaryMode === 'strict') {
        const slot = pkg.slots.find((s) => s.categoryId === dish.categoryId);
        if (slot && !isUnlimitedSlotLimit(slot.limit)) {
          const dishMap = new Map(config.dishes.map((d) => [d.id, d]));
          const currentCount = meal.selectedDishIds.filter((id) => {
            const d = dishMap.get(id);
            return (
              d &&
              d.categoryId === dish.categoryId &&
              isDishAllowedInPackage(d, pkg.id)
            );
          }).length;
          if (currentCount >= (slot.limit as number)) {
            return day;
          }
        }
      }

      return {
        ...day,
        meals: {
          ...day.meals,
          [pkg.id]: {
            ...meal,
            selectedDishIds: [...meal.selectedDishIds, dish.id],
          },
        },
      };
    });
  };

  const handleAddCustomItem = (
    dayId: string,
    pkg: PackageDefinition,
    categoryId: string
  ) => {
    const draftKey = `${dayId}::${pkg.id}::${categoryId}`;
    const raw = (customDrafts[draftKey] ?? '').trim().slice(0, 80);
    if (!raw) return;

    updateDay(dayId, (day) => {
      const meal = ensureMealEntry(day, pkg);
      const prevMap = meal.customCategoryDishes ?? {};
      const existingList = prevMap[categoryId] ?? [];
      if (existingList.some((x) => x.toLowerCase() === raw.toLowerCase())) {
        return day;
      }
      return {
        ...day,
        meals: {
          ...day.meals,
          [pkg.id]: {
            ...meal,
            customCategoryDishes: {
              ...prevMap,
              [categoryId]: [...existingList, raw],
            },
          },
        },
      };
    });
    setCustomDrafts((prev) => ({ ...prev, [draftKey]: '' }));
  };

  const handleRemoveCustomItem = (
    dayId: string,
    pkg: PackageDefinition,
    categoryId: string,
    itemIndex: number
  ) => {
    updateDay(dayId, (day) => {
      const meal = ensureMealEntry(day, pkg);
      const prevMap = meal.customCategoryDishes ?? {};
      const nextList = (prevMap[categoryId] ?? []).filter((_, idx) => idx !== itemIndex);
      const nextMap = { ...prevMap };
      if (nextList.length > 0) nextMap[categoryId] = nextList;
      else delete nextMap[categoryId];
      return {
        ...day,
        meals: {
          ...day.meals,
          [pkg.id]: {
            ...meal,
            customCategoryDishes: nextMap,
          },
        },
      };
    });
  };

  const handleAddNextDay = () => {
    const nextNum = days.length + 1;
    const prevDay = days[days.length - 1];
    const nextDate = prevDay?.date ? addDaysIso(prevDay.date, 1) : '';
    const newDay: LinearDayPlan = {
      id: `day-${Date.now().toString(36)}-${nextNum}`,
      label: `${copy.dayPrefix} ${nextNum}`,
      date: nextDate,
      meals: {},
    };
    onChangeDays([...days, newDay]);
    setExpandedMealKey(null);
  };

  const handleRemoveDay = (dayId: string) => {
    if (days.length <= 1) return;
    onChangeDays(days.filter((d) => d.id !== dayId));
  };

  const canAddCustomInPkg = (pkgId: string): boolean => {
    if (!config.allowPerCategoryCustomDishes) return false;
    const allowed = config.customDishPackageIds ?? [];
    return allowed.length === 0 || allowed.includes(pkgId);
  };

  return (
    <section aria-label="Day by day event menu" className="mx-3.5 mt-3.5 space-y-3.5">
      {days.map((day, dayIdx) => {
        const isEditingThisDay = editingDayId === day.id;

        return (
          <div
            key={day.id}
            className="rounded-[10px] border border-[var(--slip-border)] bg-[var(--slip-surface)] overflow-hidden"
          >
            {/* Day Header: Simple Day Label + Date Picker */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--slip-border)] bg-[var(--slip-highlight)] px-3.5 py-2.5">
              <div className="flex items-center gap-2 min-w-0">
                {isEditingThisDay ? (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      const clean = editingDayLabel.trim() || `${copy.dayPrefix} ${dayIdx + 1}`;
                      updateDay(day.id, (d) => ({ ...d, label: clean }));
                      setEditingDayId(null);
                    }}
                    className="inline-flex items-center gap-1"
                  >
                    <input
                      type="text"
                      autoFocus
                      maxLength={28}
                      value={editingDayLabel}
                      onChange={(e) => setEditingDayLabel(e.target.value)}
                      onBlur={() => {
                        const clean = editingDayLabel.trim() || `${copy.dayPrefix} ${dayIdx + 1}`;
                        updateDay(day.id, (d) => ({ ...d, label: clean }));
                        setEditingDayId(null);
                      }}
                      className="h-[30px] w-[140px] rounded-[6px] border border-[var(--accent)] bg-[var(--slip-surface)] px-2 text-[14px] font-semibold text-[var(--ink-primary)] outline-none"
                    />
                    <button
                      type="submit"
                      aria-label="Save day name"
                      className="text-[var(--accent)] cursor-pointer"
                    >
                      <Check className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </form>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setEditingDayId(day.id);
                      setEditingDayLabel(day.label);
                    }}
                    className="inline-flex items-center gap-1.5 text-[15px] font-semibold text-[var(--ink-primary)] cursor-pointer"
                  >
                    <span>{day.label}</span>
                    <Pencil
                      className="h-3 w-3 text-[var(--ink-secondary)] opacity-70"
                      aria-hidden="true"
                    />
                  </button>
                )}
              </div>

              <div className="flex items-center gap-2">
                <label className="inline-flex items-center gap-1.5 rounded-[6px] border border-[var(--slip-border)] bg-[var(--slip-surface)] px-2 py-1 text-[12px] text-[var(--ink-secondary)]">
                  <Calendar className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <input
                    type="date"
                    aria-label={`${day.label} ${copy.dateLabel}`}
                    value={day.date}
                    onChange={(e) =>
                      updateDay(day.id, (d) => ({ ...d, date: e.target.value }))
                    }
                    className="bg-transparent text-[12.5px] font-medium text-[var(--ink-primary)] outline-none"
                  />
                </label>
                {days.length > 1 && (
                  <button
                    type="button"
                    onClick={() => handleRemoveDay(day.id)}
                    aria-label={`Remove ${day.label}`}
                    className="flex h-[30px] w-[30px] items-center justify-center rounded-[6px] text-[var(--ink-secondary)] hover:bg-black/[0.05] hover:text-[#b42318] cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                )}
              </div>
            </div>

            {/* Meals / Functions Checklist Inside This Day (All Collapsed By Default) */}
            <div className="divide-y divide-[var(--slip-divider)]">
              {config.packages.map((pkg) => {
                const mealKey = `${day.id}::${pkg.id}`;
                const isMealOpen = expandedMealKey === mealKey;
                const mealState = ensureMealEntry(day, pkg);
                const customMap = mealState.customCategoryDishes ?? {};
                const customCount = Object.values(customMap).reduce(
                  (sum, arr) => sum + (arr?.length ?? 0),
                  0
                );
                const pickedCount = mealState.selectedDishIds.length + customCount;
                const hasSelection = pickedCount > 0;

                const pkgDishes = config.dishes.filter(
                  (d) => isDishAllowedInPackage(d, pkg.id) && dishAllowsDiet(d)
                );
                const { rate } = resolveGuestSlab(pkg, mealState.guestCount);
                const allowCustomHere = canAddCustomInPkg(pkg.id);

                return (
                  <div key={pkg.id} className="bg-[var(--slip-surface)]">
                    {/* Collapsed/Header Meal Row */}
                    <button
                      type="button"
                      onClick={() => handleToggleMealExpand(day.id, pkg.id)}
                      aria-expanded={isMealOpen}
                      className={`flex min-h-[52px] w-full items-center justify-between gap-2.5 px-3.5 py-2.5 text-left transition-colors cursor-pointer ${
                        isMealOpen
                          ? 'bg-[var(--accent)] text-[var(--accent-ink)]'
                          : 'hover:bg-[var(--slip-highlight)]/65'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          aria-hidden="true"
                          className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border text-[11px] font-bold ${
                            isMealOpen
                              ? 'border-white/70 bg-white/15 text-white'
                              : hasSelection
                                ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-ink)]'
                                : 'border-[var(--ink-secondary)]/35 bg-transparent'
                          }`}
                        >
                          {hasSelection && <Check className="h-3 w-3 stroke-[3]" />}
                        </span>
                        <div className="min-w-0">
                          <p
                            className={`truncate text-[14.5px] font-semibold leading-[1.25] ${
                              isMealOpen ? 'text-white' : 'text-[var(--ink-primary)]'
                            }`}
                          >
                            {pkg.name}
                          </p>
                          {hasSelection ? (
                            <p
                              className={`mt-0.5 truncate text-[12px] font-medium tabular-nums ${
                                isMealOpen ? 'text-white/90' : 'text-[var(--accent)]'
                              }`}
                            >
                              {pickedCount} {copy.pickedWord} · {mealState.guestCount}{' '}
                              {copy.guestsLabel.toLowerCase()}
                            </p>
                          ) : (
                            config.operatingMode === 'A' &&
                            rate > 0 && (
                              <p
                                className={`mt-0.5 truncate text-[11.5px] tabular-nums ${
                                  isMealOpen
                                    ? 'text-white/80'
                                    : 'text-[var(--ink-secondary)]'
                                }`}
                              >
                                {formatINR(rate)}/person
                              </p>
                            )
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <span
                          className={`text-[12px] font-medium ${
                            isMealOpen ? 'text-white/90' : 'text-[var(--ink-secondary)]'
                          }`}
                        >
                          {isMealOpen
                            ? ''
                            : hasSelection
                              ? copy.editHint
                              : copy.selectHint}
                        </span>
                        <ChevronDown
                          className={`h-4 w-4 transition-transform ${
                            isMealOpen
                              ? 'rotate-180 text-white'
                              : 'text-[var(--ink-secondary)]'
                          }`}
                          aria-hidden="true"
                        />
                      </div>
                    </button>

                    {/* Opened Meal Content: Per-Meal Guests + Categories + Dishes */}
                    {isMealOpen && (
                      <div className="border-t border-[var(--slip-border)] bg-[var(--slip-highlight)]/40 px-3 py-3 space-y-3">
                        {/* Inline Per-Meal Guests Box */}
                        <div className="flex items-center justify-between gap-2 rounded-[8px] border border-[var(--slip-border)] bg-[var(--slip-surface)] px-3 py-2">
                          <div className="flex items-center gap-1.5 text-[13px] font-medium text-[var(--ink-primary)]">
                            <Users
                              className="h-4 w-4 text-[var(--accent)] shrink-0"
                              aria-hidden="true"
                            />
                            <span>{copy.guestsLabel}</span>
                          </div>
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              aria-label="Decrease guests"
                              onClick={() =>
                                handleMealGuestChange(
                                  day.id,
                                  pkg,
                                  mealState.guestCount - (mealState.guestCount > 20 ? 10 : 5)
                                )
                              }
                              className="flex h-8 w-8 items-center justify-center rounded-[6px] border border-[var(--slip-border)] bg-[var(--slip-highlight)] text-[var(--ink-primary)] cursor-pointer"
                            >
                              <Minus className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                            <input
                              type="number"
                              min={1}
                              max={10000}
                              aria-label={`${pkg.name} ${copy.guestsLabel}`}
                              value={mealState.guestCount}
                              onChange={(e) => {
                                const parsed = Number.parseInt(e.target.value, 10);
                                if (Number.isFinite(parsed) && parsed >= 1) {
                                  handleMealGuestChange(day.id, pkg, parsed);
                                }
                              }}
                              className="h-8 w-[64px] rounded-[6px] border border-[var(--slip-border)] bg-[var(--slip-surface)] text-center text-[14px] font-semibold tabular-nums text-[var(--ink-primary)]"
                            />
                            <button
                              type="button"
                              aria-label="Increase guests"
                              onClick={() =>
                                handleMealGuestChange(
                                  day.id,
                                  pkg,
                                  mealState.guestCount + 10
                                )
                              }
                              className="flex h-8 w-8 items-center justify-center rounded-[6px] border border-[var(--slip-border)] bg-[var(--accent)] text-[var(--accent-ink)] cursor-pointer"
                            >
                              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                          </div>
                        </div>

                        {pkg.fixedItems && pkg.fixedItems.length > 0 && (
                          <div className="rounded-[7px] border border-[var(--slip-border)] bg-[var(--slip-surface)] px-3 py-2 text-[12px] text-[var(--ink-secondary)]">
                            <span className="font-semibold text-[var(--accent)]">
                              {strings.alwaysIncluded}:{' '}
                            </span>
                            <span>{pkg.fixedItems.join(' · ')}</span>
                          </div>
                        )}

                        {(pkgDishes.length > 15 || sections.showSearch) && (
                          <div className="flex h-[36px] items-center gap-2 rounded-[7px] border border-[var(--slip-border)] bg-[var(--slip-surface)] px-2.5">
                            <Search
                              className="h-3.5 w-3.5 shrink-0 text-[var(--ink-secondary)]"
                              aria-hidden="true"
                            />
                            <input
                              type="text"
                              value={mealSearch}
                              onChange={(e) => setMealSearch(e.target.value)}
                              placeholder={copy.searchPlaceholder}
                              className="w-full bg-transparent text-[13px] text-[var(--ink-primary)] outline-none placeholder:text-[var(--ink-secondary)]/70"
                            />
                            {mealSearch && (
                              <button
                                type="button"
                                onClick={() => setMealSearch('')}
                                className="text-[var(--ink-secondary)] cursor-pointer"
                              >
                                <X className="h-3.5 w-3.5" aria-hidden="true" />
                              </button>
                            )}
                          </div>
                        )}

                        {/* Categories inside this Meal */}
                        <div className="space-y-2">
                          {pkg.slots.map((slot) => {
                            const slotDishesAll = pkgDishes.filter(
                              (d) => d.categoryId === slot.categoryId
                            );
                            const q = mealSearch.trim().toLowerCase();
                            const slotDishes = q
                              ? slotDishesAll.filter((d) =>
                                  d.name.toLowerCase().includes(q)
                                )
                              : slotDishesAll;
                            if (slotDishes.length === 0 && !allowCustomHere) return null;
                            if (q && slotDishes.length === 0) return null;

                            const slotSelected = slotDishesAll.filter((d) =>
                              mealState.selectedDishIds.includes(d.id)
                            ).length;
                            const customList = customMap[slot.categoryId] ?? [];
                            const totalSlotPicked = slotSelected + customList.length;

                            const catKey = `${mealKey}::${slot.categoryId}`;
                            const isCatOpen =
                              Boolean(q) ||
                              Boolean(sections.menuExpandAll) ||
                              pkg.slots.length === 1 ||
                              Boolean(expandedCatKeys[catKey]);

                            return (
                              <div
                                key={slot.categoryId}
                                className="rounded-[8px] border border-[var(--slip-border)] bg-[var(--slip-surface)] overflow-hidden"
                              >
                                <button
                                  type="button"
                                  onClick={() =>
                                    setExpandedCatKeys((prev) => ({
                                      ...prev,
                                      [catKey]: !isCatOpen,
                                    }))
                                  }
                                  aria-expanded={isCatOpen}
                                  className="flex w-full items-center justify-between gap-2 px-3 py-2.5 text-left hover:bg-[var(--slip-highlight)]/60 cursor-pointer"
                                >
                                  <span className="truncate text-[13.5px] font-semibold text-[var(--ink-primary)]">
                                    {slot.label}
                                  </span>
                                  <div className="flex items-center gap-1.5 shrink-0">
                                    <span
                                      className={`rounded-full px-2 py-0.5 text-[11px] font-semibold tabular-nums ${
                                        totalSlotPicked > 0
                                          ? 'bg-[var(--accent)] text-[var(--accent-ink)]'
                                          : 'bg-[var(--slip-highlight)] text-[var(--ink-secondary)]'
                                      }`}
                                    >
                                      {totalSlotPicked > 0
                                        ? !isUnlimitedSlotLimit(slot.limit)
                                          ? `${totalSlotPicked}/${slot.limit}`
                                          : `${totalSlotPicked} ${copy.pickedWord}`
                                        : `${slotDishes.length} items`}
                                    </span>
                                    <ChevronDown
                                      className={`h-3.5 w-3.5 text-[var(--ink-secondary)] transition-transform ${
                                        isCatOpen ? 'rotate-180' : ''
                                      }`}
                                      aria-hidden="true"
                                    />
                                  </div>
                                </button>

                                {isCatOpen && (
                                  <div className="border-t border-[var(--slip-divider)] divide-y divide-[var(--slip-divider)]">
                                    {slotDishes.map((dish) => {
                                      const checked = mealState.selectedDishIds.includes(
                                        dish.id
                                      );
                                      return (
                                        <button
                                          key={dish.id}
                                          type="button"
                                          onClick={() =>
                                            handleToggleMealDish(day.id, pkg, dish)
                                          }
                                          aria-pressed={checked}
                                          className={`flex min-h-[42px] w-full items-center gap-2.5 px-3 py-2 text-left cursor-pointer transition-colors ${
                                            checked ? 'bg-[var(--accent-soft)]/50' : ''
                                          }`}
                                        >
                                          <span
                                            aria-hidden="true"
                                            className={`flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-[4px] border ${
                                              checked
                                                ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-ink)]'
                                                : 'border-[var(--ink-secondary)]/40 bg-[var(--slip-surface)]'
                                            }`}
                                          >
                                            {checked && (
                                              <Check className="h-3 w-3 stroke-[3]" />
                                            )}
                                          </span>

                                          {config.enableDishImages && dish.imageUrl && (
                                            <ShimmerImage
                                              src={dish.imageUrl}
                                              alt={dish.name}
                                              className="h-9 w-9 shrink-0 rounded-[5px] object-cover"
                                            />
                                          )}

                                          <FssaiDot diet={dish.diet} />

                                          <div className="min-w-0 flex-1">
                                            <p className="text-[13.5px] font-medium text-[var(--ink-primary)] leading-[1.3]">
                                              {dish.name}
                                            </p>
                                            {dish.note && (
                                              <p className="text-[11px] text-[var(--ink-secondary)]">
                                                {dish.note}
                                              </p>
                                            )}
                                          </div>
                                        </button>
                                      );
                                    })}

                                    {customList.map((customItem, cIdx) => (
                                      <div
                                        key={`${customItem}-${cIdx}`}
                                        className="flex items-center justify-between gap-2 bg-[var(--accent-soft)]/40 px-3 py-2 text-[13px]"
                                      >
                                        <span className="font-medium text-[var(--ink-primary)]">
                                          • {customItem}{' '}
                                          <span className="text-[11px] text-[var(--accent)]">
                                            (Extra)
                                          </span>
                                        </span>
                                        <button
                                          type="button"
                                          onClick={() =>
                                            handleRemoveCustomItem(
                                              day.id,
                                              pkg,
                                              slot.categoryId,
                                              cIdx
                                            )
                                          }
                                          className="text-[var(--ink-secondary)] hover:text-[#b42318] cursor-pointer"
                                        >
                                          <X className="h-3.5 w-3.5" aria-hidden="true" />
                                        </button>
                                      </div>
                                    ))}

                                    {allowCustomHere && (
                                      <form
                                        onSubmit={(e) => {
                                          e.preventDefault();
                                          handleAddCustomItem(
                                            day.id,
                                            pkg,
                                            slot.categoryId
                                          );
                                        }}
                                        className="flex items-center gap-1.5 bg-[var(--slip-highlight)]/60 px-2.5 py-2"
                                      >
                                        <input
                                          type="text"
                                          maxLength={80}
                                          placeholder={copy.addExtraPlaceholder}
                                          value={
                                            customDrafts[
                                              `${day.id}::${pkg.id}::${slot.categoryId}`
                                            ] ?? ''
                                          }
                                          onChange={(e) =>
                                            setCustomDrafts((prev) => ({
                                              ...prev,
                                              [`${day.id}::${pkg.id}::${slot.categoryId}`]:
                                                e.target.value,
                                            }))
                                          }
                                          className="h-[32px] flex-1 rounded-[6px] border border-[var(--slip-border)] bg-[var(--slip-surface)] px-2.5 text-[12.5px] text-[var(--ink-primary)] outline-none"
                                        />
                                        <button
                                          type="submit"
                                          className="h-[32px] rounded-[6px] bg-[var(--accent)] px-2.5 text-[12px] font-semibold text-[var(--accent-ink)] cursor-pointer"
                                        >
                                          {copy.addBtn}
                                        </button>
                                      </form>
                                    )}
                                  </div>
                                )}
                              </div>
                            );
                          })}
                        </div>

                        <button
                          type="button"
                          onClick={() => setExpandedMealKey(null)}
                          className="w-full h-[36px] rounded-[7px] border border-[var(--slip-border)] bg-[var(--slip-surface)] text-[12.5px] font-semibold text-[var(--ink-primary)] hover:bg-[var(--slip-highlight)] cursor-pointer"
                        >
                          {copy.doneBtn}
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        );
      })}

      {/* Add Next Day Button */}
      {days.length < 10 && (
        <button
          type="button"
          onClick={handleAddNextDay}
          className="slip-tap flex h-[44px] w-full items-center justify-center gap-1.5 rounded-[10px] border border-dashed border-[var(--accent)] bg-[var(--slip-surface)] text-[13.5px] font-semibold text-[var(--accent)] hover:bg-[var(--accent-soft)]/40 cursor-pointer"
        >
          <span>{copy.addNextDay}</span>
          <span className="text-[12px] font-normal opacity-80">
            ({copy.dayPrefix} {days.length + 1})
          </span>
        </button>
      )}
    </section>
  );
}
