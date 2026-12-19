import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  ChevronDown,
  Copy,
  ExternalLink,
  MessageCircle,
  Minus,
  Plus,
  RotateCcw,
} from 'lucide-react';
import {
  configHasNonVegOrEgg,
  encodeSelectionToken,
  getDefaultDietForConfig,
} from '../../lib/urlState';
import {
  isDishAllowedInPackage,
  isUnlimitedSlotLimit,
  resolveDietOptionLabel,
} from '../../lib/slipSections';
import { normalizeWhatsAppDigits } from '../../lib/whatsapp';
import type {
  CatererBusiness,
  DietPreference,
  MealSlot,
  OrderMode,
  SelectionState,
} from '../../types/menuslip';

interface StaffPrefillBuilderProps {
  business: CatererBusiness;
}

const ALL_DIET_CHOICES: Array<{ value: DietPreference; label: string }> = [
  { value: 'veg-nonveg', label: 'All (Veg + Non-Veg)' },
  { value: 'veg', label: 'Pure Veg' },
  { value: 'jain', label: 'Jain' },
];

const MEAL_SLOTS: Exclude<MealSlot, ''>[] = [
  'Breakfast',
  'Lunch',
  'Hi-Tea',
  'Dinner',
];

export function StaffPrefillBuilder({ business }: StaffPrefillBuilderProps) {
  const defaultPkgId = business.packages[0]?.id ?? '';
  const defaultDiet = useMemo(
    () => getDefaultDietForConfig(business),
    [business]
  );

  const hasNonVegOrEgg = useMemo(
    () => configHasNonVegOrEgg(business),
    [business]
  );
  const hasJainDishes = useMemo(
    () =>
      business.dishes.some((d) => d.diet === 'veg' && d.jainAvailable) ||
      (business.bulkItems ?? []).some((b) => b.diet === 'veg' && b.jainAvailable),
    [business.dishes, business.bulkItems]
  );
  const dietOptionLabel = resolveDietOptionLabel(business, 'Jain');
  const dietChoices = useMemo(
    () =>
      ALL_DIET_CHOICES.filter((opt) => {
        if (opt.value === 'veg-nonveg') return hasNonVegOrEgg;
        if (opt.value === 'jain') return hasJainDishes;
        return true;
      }).map((opt) =>
        opt.value === 'jain' ? { ...opt, label: dietOptionLabel } : opt
      ),
    [hasNonVegOrEgg, hasJainDishes, dietOptionLabel]
  );

  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [orderMode, setOrderMode] = useState<OrderMode>(() =>
    business.catalogType === 'bulk' ? 'bulk' : 'packages'
  );
  const [guestCount, setGuestCount] = useState(
    String(Math.max(50, business.packages[0]?.minGuests ?? 50))
  );
  const [useSplitDiet, setUseSplitDiet] = useState(false);
  const [vegGuests, setVegGuests] = useState('30');
  const [nonVegGuests, setNonVegGuests] = useState('20');
  const [diet, setDiet] = useState<DietPreference>(defaultDiet);
  const [packageId, setPackageId] = useState(defaultPkgId);
  const [eventType, setEventType] = useState('');
  const [eventDate, setEventDate] = useState('');
  const [mealSlot, setMealSlot] = useState<MealSlot>('');
  const [locality, setLocality] = useState('');
  const [notes, setNotes] = useState('');
  const [selectedDishIds, setSelectedDishIds] = useState<string[]>([]);
  const [selectedAddOnIds, setSelectedAddOnIds] = useState<string[]>([]);
  const [unitQuantities, setUnitQuantities] = useState<Record<string, number>>(
    {}
  );
  const [showDishPicker, setShowDishPicker] = useState(false);
  const [showAddOnPicker, setShowAddOnPicker] = useState(false);
  const [copiedKind, setCopiedKind] = useState<'none' | 'message' | 'link'>(
    'none'
  );

  const activePackage = useMemo(
    () =>
      business.packages.find((p) => p.id === packageId) ?? business.packages[0],
    [business.packages, packageId]
  );

  const eligibleDishesBySlot = useMemo(() => {
    if (!activePackage) return [];
    return activePackage.slots
      .map((slot) => {
        const dishes = business.dishes.filter((d) => {
          if (d.categoryId !== slot.categoryId) return false;
          if (!isDishAllowedInPackage(d, activePackage.id)) return false;
          if (diet === 'veg') return d.diet === 'veg';
          if (diet === 'jain') return d.diet === 'veg' && d.jainAvailable;
          return true;
        });
        return { slot, dishes };
      })
      .filter((entry) => entry.dishes.length > 0);
  }, [activePackage, business.dishes, diet]);

  const parsedGuests = useMemo(() => {
    const num = Number.parseInt(guestCount, 10);
    if (!Number.isFinite(num) || num < 1) return 50;
    return Math.min(2000, num);
  }, [guestCount]);

  const activeUnitCount = useMemo(
    () => Object.values(unitQuantities).filter((q) => q > 0).length,
    [unitQuantities]
  );
  const totalSelectedAddOns = selectedAddOnIds.length + activeUnitCount;

  const effectiveOrderMode: OrderMode =
    business.catalogType === 'bulk'
      ? 'bulk'
      : business.catalogType === 'hybrid'
        ? orderMode
        : 'packages';

  const splitActive =
    Boolean(business.allowSplitDietGuests) &&
    effectiveOrderMode === 'packages' &&
    diet === 'veg-nonveg' &&
    useSplitDiet;

  const parsedVeg = Math.max(0, Math.min(2000, Number.parseInt(vegGuests, 10) || 0));
  const parsedNonVeg = Math.max(
    0,
    Math.min(2000, Number.parseInt(nonVegGuests, 10) || 0)
  );

  const prefilledUrl = useMemo(() => {
    const origin = window.location.origin;
    const base = `${origin}/${business.slug}`;

    if (
      (effectiveOrderMode === 'packages' && selectedDishIds.length > 0) ||
      totalSelectedAddOns > 0
    ) {
      const selection: SelectionState = {
        context: {
          eventType: eventType.trim(),
          eventDate: eventDate.trim(),
          mealSlot,
          locality: locality.trim(),
          notes: notes.trim(),
          guestCount: splitActive
            ? Math.max(1, parsedVeg + parsedNonVeg)
            : parsedGuests,
          diet,
          ...(splitActive
            ? { vegGuests: parsedVeg, nonVegGuests: parsedNonVeg }
            : {}),
        },
        packageId: activePackage?.id ?? defaultPkgId,
        orderMode: effectiveOrderMode,
        selectedDishIds: effectiveOrderMode === 'packages' ? selectedDishIds : [],
        selectedAddOnIds,
        unitAddOnQuantities: unitQuantities,
      };
      const token = encodeSelectionToken(selection);
      return `${base}#s=${token}`;
    }

    const params = new URLSearchParams();
    if (effectiveOrderMode === 'bulk' && business.catalogType === 'hybrid') {
      params.set('mode', 'bulk');
    }
    if (splitActive) {
      params.set('vg', String(parsedVeg));
      params.set('nvg', String(parsedNonVeg));
    } else if (guestCount.trim()) {
      params.set('pax', String(parsedGuests));
    }
    if (diet !== defaultDiet) params.set('diet', diet);
    if (effectiveOrderMode === 'packages' && activePackage?.id) {
      params.set('pkg', activePackage.id);
    }
    if (eventType.trim()) params.set('event', eventType.trim());
    if (eventDate.trim()) params.set('date', eventDate.trim());
    if (mealSlot) params.set('meal', mealSlot);
    if (locality.trim()) params.set('area', locality.trim());
    if (notes.trim()) params.set('notes', notes.trim());

    const qs = params.toString();
    return qs ? `${base}?${qs}` : base;
  }, [
    business.slug,
    business.catalogType,
    effectiveOrderMode,
    splitActive,
    parsedVeg,
    parsedNonVeg,
    selectedDishIds,
    totalSelectedAddOns,
    eventType,
    eventDate,
    mealSlot,
    locality,
    notes,
    parsedGuests,
    diet,
    defaultDiet,
    activePackage,
    defaultPkgId,
    selectedAddOnIds,
    unitQuantities,
    guestCount,
  ]);

  const replyMessage = useMemo(() => {
    const greeting = customerName.trim()
      ? `Hi ${customerName.trim()},`
      : 'Hi,';
    return [
      `${greeting} here is your catering menu slip for ${business.brandName}.`,
      'Your initial details are already filled in — please review, pick your remaining dishes, and send it back on WhatsApp:',
      prefilledUrl,
    ].join('\n\n');
  }, [customerName, business.brandName, prefilledUrl]);

  const normalizedCustomerDigits = useMemo(
    () => normalizeWhatsAppDigits(customerPhone),
    [customerPhone]
  );

  const whatsappShareHref = useMemo(() => {
    const encoded = encodeURIComponent(replyMessage);
    if (normalizedCustomerDigits.length >= 10) {
      return `https://wa.me/${normalizedCustomerDigits}?text=${encoded}`;
    }
    return `https://wa.me/?text=${encoded}`;
  }, [normalizedCustomerDigits, replyMessage]);

  const handleToggleDish = (dishId: string) => {
    setSelectedDishIds((prev) =>
      prev.includes(dishId)
        ? prev.filter((id) => id !== dishId)
        : [...prev, dishId]
    );
  };

  const handleToggleAddOn = (id: string) => {
    setSelectedAddOnIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleChangeUnitQty = (id: string, nextQty: number) => {
    setUnitQuantities((prev) => {
      const updated = { ...prev };
      if (nextQty <= 0) {
        delete updated[id];
      } else {
        updated[id] = nextQty;
      }
      return updated;
    });
  };

  const handlePackageChange = (nextPkgId: string) => {
    setPackageId(nextPkgId);
    const targetPkg = business.packages.find((p) => p.id === nextPkgId);
    if (!targetPkg) return;
    const allowedCats = new Set(targetPkg.slots.map((s) => s.categoryId));
    const dishMap = new Map(business.dishes.map((d) => [d.id, d]));
    setSelectedDishIds((prev) =>
      prev.filter((id) => {
        const d = dishMap.get(id);
        return Boolean(d && allowedCats.has(d.categoryId));
      })
    );
  };

  const copyText = async (text: string, kind: 'message' | 'link') => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKind(kind);
      window.setTimeout(() => setCopiedKind('none'), 2000);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
      setCopiedKind(kind);
      window.setTimeout(() => setCopiedKind('none'), 2000);
    }
  };

  const handleReset = () => {
    setCustomerName('');
    setCustomerPhone('');
    setOrderMode(business.catalogType === 'bulk' ? 'bulk' : 'packages');
    setGuestCount(
      String(Math.max(50, business.packages[0]?.minGuests ?? 50))
    );
    setUseSplitDiet(false);
    setVegGuests('30');
    setNonVegGuests('20');
    setDiet(defaultDiet);
    setPackageId(defaultPkgId);
    setEventType('');
    setEventDate('');
    setMealSlot('');
    setLocality('');
    setNotes('');
    setSelectedDishIds([]);
    setSelectedAddOnIds([]);
    setUnitQuantities({});
  };

  const todayIso = useMemo(() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  }, []);

  const isMobileUa =
    typeof navigator !== 'undefined' &&
    /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);

  return (
    <section className="py-5 sm:py-7">
      <div className="mx-auto max-w-[820px] px-4 space-y-5">
        {!business.isPublished && (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-[14px] border border-[#f5d0a9] bg-[#fff8eb] px-4 py-3 text-[13px] leading-[1.45] text-[#7c4a03]"
          >
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>
              This catering slip is currently set to <strong>Draft</strong>. Customers opening this link will see &ldquo;Not found&rdquo; until you switch it to <strong>Live</strong> in Menu &amp; Prices.
            </span>
          </div>
        )}

        <div className="rounded-[18px] border border-[#e0e0e0] bg-white p-5 sm:p-6 space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="sa-display text-[19px] font-semibold tracking-[-0.015em] text-[#1d1d1f]">
                Pre-fill Customer Slip
              </h2>
              <p className="mt-1 text-[13px] text-[#6e6e73]">
                Fill in whatever the customer already told you on WhatsApp, then send their ready link directly.
              </p>
            </div>
            <button
              type="button"
              onClick={handleReset}
              className="sa-press inline-flex h-[34px] items-center gap-1.5 rounded-full border border-[#e0e0e0] bg-[#fafafc] px-3 text-[12px] text-[#333333] hover:bg-[#f0f0f3] whitespace-nowrap cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Clear</span>
            </button>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-[13px] font-semibold text-[#1d1d1f]">
                Customer Name (optional)
              </label>
              <input
                type="text"
                maxLength={60}
                placeholder="e.g. Rohan"
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                className="mt-1.5 h-[42px] w-full rounded-[10px] border border-[#e0e0e0] bg-white px-3.5 text-[14px]"
              />
            </div>

            <div>
              <label className="block text-[13px] font-semibold text-[#1d1d1f]">
                Customer WhatsApp (optional)
              </label>
              <input
                type="tel"
                maxLength={20}
                placeholder="e.g. 9876543210"
                value={customerPhone}
                onChange={(e) => setCustomerPhone(e.target.value)}
                className="mt-1.5 h-[42px] w-full rounded-[10px] border border-[#e0e0e0] bg-white px-3.5 text-[14px] tabular-nums"
              />
              <p className="mt-1 text-[11px] text-[#7a7a7a]">
                Opens their WhatsApp chat directly — even if unsaved in contacts.
              </p>
            </div>

            {business.catalogType === 'hybrid' && (
              <div className="sm:col-span-2">
                <span className="block text-[13px] font-semibold text-[#1d1d1f]">
                  Order Style
                </span>
                <div className="mt-1.5 grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setOrderMode('packages')}
                    className={`sa-press h-[38px] rounded-[10px] text-[13px] cursor-pointer ${
                      effectiveOrderMode === 'packages'
                        ? 'bg-[#1d1d1f] font-medium text-white'
                        : 'border border-[#e0e0e0] bg-[#fafafc] text-[#333333]'
                    }`}
                  >
                    Per-Plate Packages
                  </button>
                  <button
                    type="button"
                    onClick={() => setOrderMode('bulk')}
                    className={`sa-press h-[38px] rounded-[10px] text-[13px] cursor-pointer ${
                      effectiveOrderMode === 'bulk'
                        ? 'bg-[#1d1d1f] font-medium text-white'
                        : 'border border-[#e0e0e0] bg-[#fafafc] text-[#333333]'
                    }`}
                  >
                    Bulk / KG / Boxes
                  </button>
                </div>
              </div>
            )}

            {!splitActive ? (
              <div>
                <div className="flex items-center justify-between gap-2">
                  <label className="block text-[13px] font-semibold text-[#1d1d1f]">
                    Guests
                  </label>
                  {business.allowSplitDietGuests &&
                    effectiveOrderMode === 'packages' &&
                    diet === 'veg-nonveg' && (
                      <button
                        type="button"
                        onClick={() => setUseSplitDiet(true)}
                        className="text-[11.5px] font-medium text-[#0066cc] hover:underline cursor-pointer"
                      >
                        Split Veg / Non-Veg
                      </button>
                    )}
                </div>
                <input
                  type="number"
                  min={1}
                  max={2000}
                  value={guestCount}
                  onChange={(e) => setGuestCount(e.target.value)}
                  className="mt-1.5 h-[42px] w-full rounded-[10px] border border-[#e0e0e0] bg-white px-3.5 text-[14px] tabular-nums"
                />
              </div>
            ) : (
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[13px] font-semibold text-[#1d1d1f]">
                    Veg + Non-Veg Guests ({parsedVeg + parsedNonVeg})
                  </span>
                  <button
                    type="button"
                    onClick={() => setUseSplitDiet(false)}
                    className="text-[11.5px] font-medium text-[#0066cc] hover:underline cursor-pointer"
                  >
                    Total only
                  </button>
                </div>
                <div className="mt-1.5 grid grid-cols-2 gap-2">
                  <input
                    type="number"
                    min={0}
                    max={2000}
                    placeholder="Veg"
                    aria-label="Veg guests"
                    value={vegGuests}
                    onChange={(e) => setVegGuests(e.target.value)}
                    className="h-[42px] w-full rounded-[10px] border border-[#e0e0e0] bg-white px-3 text-[14px] tabular-nums"
                  />
                  <input
                    type="number"
                    min={0}
                    max={2000}
                    placeholder="Non-Veg"
                    aria-label="Non-Veg guests"
                    value={nonVegGuests}
                    onChange={(e) => setNonVegGuests(e.target.value)}
                    className="h-[42px] w-full rounded-[10px] border border-[#e0e0e0] bg-white px-3 text-[14px] tabular-nums"
                  />
                </div>
              </div>
            )}

            {dietChoices.length > 1 ? (
              <div>
                <label className="block text-[13px] font-semibold text-[#1d1d1f]">
                  Food Preference
                </label>
                <select
                  value={diet}
                  onChange={(e) => {
                    const nextDiet = e.target.value as DietPreference;
                    setDiet(nextDiet);
                    if (nextDiet !== 'veg-nonveg') setUseSplitDiet(false);
                    const dishMap = new Map(business.dishes.map((d) => [d.id, d]));
                    setSelectedDishIds((prev) =>
                      prev.filter((id) => {
                        const d = dishMap.get(id);
                        if (!d) return false;
                        if (nextDiet === 'veg') return d.diet === 'veg';
                        if (nextDiet === 'jain')
                          return d.diet === 'veg' && d.jainAvailable;
                        return true;
                      })
                    );
                  }}
                  className="mt-1.5 h-[42px] w-full rounded-[10px] border border-[#e0e0e0] bg-white px-3 text-[14px]"
                >
                  {dietChoices.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
            ) : (
              <div>
                <span className="block text-[13px] font-semibold text-[#1d1d1f]">
                  Food Preference
                </span>
                <div className="mt-1.5 flex h-[42px] items-center rounded-[10px] border border-[#f0f0f0] bg-[#fafafc] px-3.5 text-[14px] text-[#6e6e73]">
                  Pure Veg
                </div>
              </div>
            )}

            {effectiveOrderMode === 'packages' && business.packages.length > 0 && (
              <div>
                <label className="block text-[13px] font-semibold text-[#1d1d1f]">
                  Package
                </label>
                <select
                  value={packageId}
                  onChange={(e) => handlePackageChange(e.target.value)}
                  className="mt-1.5 h-[42px] w-full rounded-[10px] border border-[#e0e0e0] bg-white px-3 text-[14px]"
                >
                  {business.packages.map((pkg) => (
                    <option key={pkg.id} value={pkg.id}>
                      {pkg.name} (min {pkg.minGuests} pax)
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div>
              <label className="block text-[13px] font-semibold text-[#1d1d1f]">
                Event Date
              </label>
              <input
                type="date"
                min={todayIso}
                value={eventDate}
                onChange={(e) => setEventDate(e.target.value)}
                className="mt-1.5 h-[42px] w-full rounded-[10px] border border-[#e0e0e0] bg-white px-3.5 text-[14px]"
              />
            </div>

            <div className="sm:col-span-2">
              <span className="block text-[13px] font-semibold text-[#1d1d1f]">
                Meal Time (optional)
              </span>
              <div className="mt-1.5 grid grid-cols-4 gap-2">
                {MEAL_SLOTS.map((slot) => {
                  const active = mealSlot === slot;
                  return (
                    <button
                      key={slot}
                      type="button"
                      onClick={() => setMealSlot(active ? '' : slot)}
                      className={`sa-press h-[38px] rounded-[10px] text-[13px] whitespace-nowrap cursor-pointer ${
                        active
                          ? 'bg-[#1d1d1f] font-medium text-white'
                          : 'border border-[#e0e0e0] bg-[#fafafc] text-[#333333] hover:bg-[#f0f0f3]'
                      }`}
                    >
                      {slot}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label className="block text-[13px] font-semibold text-[#1d1d1f]">
                Area / Venue
              </label>
              <input
                type="text"
                maxLength={100}
                placeholder="e.g. Indiranagar"
                value={locality}
                onChange={(e) => setLocality(e.target.value)}
                className="mt-1.5 h-[42px] w-full rounded-[10px] border border-[#e0e0e0] bg-white px-3.5 text-[14px]"
              />
            </div>

            <div>
              <label className="block text-[13px] font-semibold text-[#1d1d1f]">
                Occasion
              </label>
              <input
                type="text"
                maxLength={80}
                placeholder="e.g. Housewarming, Birthday"
                value={eventType}
                onChange={(e) => setEventType(e.target.value)}
                className="mt-1.5 h-[42px] w-full rounded-[10px] border border-[#e0e0e0] bg-white px-3.5 text-[14px]"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-[13px] font-semibold text-[#1d1d1f]">
                Notes / Special Request (optional)
              </label>
              <input
                type="text"
                maxLength={240}
                placeholder="e.g. Less spicy, serving at 1 PM, separate Jain counter"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="mt-1.5 h-[42px] w-full rounded-[10px] border border-[#e0e0e0] bg-white px-3.5 text-[14px]"
              />
            </div>
          </div>

          {/* Optional Dish Pre-selection */}
          {effectiveOrderMode === 'packages' && eligibleDishesBySlot.length > 0 && (
            <div className="border-t border-[#f0f0f0] pt-4">
              <button
                type="button"
                onClick={() => setShowDishPicker((prev) => !prev)}
                aria-expanded={showDishPicker}
                className="flex w-full items-center justify-between text-left cursor-pointer"
              >
                <div>
                  <span className="text-[14px] font-semibold text-[#1d1d1f]">
                    Pre-select Dishes (optional)
                  </span>
                  <span className="ml-2 text-[12px] text-[#6e6e73] tabular-nums">
                    {selectedDishIds.length > 0
                      ? `${selectedDishIds.length} selected`
                      : 'Leave empty for customer to choose'}
                  </span>
                </div>
                <ChevronDown
                  className={`h-4 w-4 text-[#6e6e73] transition-transform ${
                    showDishPicker ? 'rotate-180' : ''
                  }`}
                  aria-hidden="true"
                />
              </button>

              {showDishPicker && (
                <div className="mt-4 space-y-4">
                  {eligibleDishesBySlot.map(({ slot, dishes }) => {
                    const selectedInSlot = dishes.filter((d) =>
                      selectedDishIds.includes(d.id)
                    ).length;
                    const unlimited = isUnlimitedSlotLimit(slot.limit);
                    const overLimit = !unlimited && selectedInSlot > (slot.limit as number);
                    return (
                      <div key={slot.categoryId}>
                        <div className="flex items-center justify-between gap-2">
                          <p className="text-[12px] font-semibold text-[#6e6e73]">
                            {slot.label}
                          </p>
                          <span
                            className={`text-[12px] font-medium tabular-nums ${
                              overLimit
                                ? 'text-[#b42318]'
                                : !unlimited && selectedInSlot === slot.limit
                                  ? 'text-[#0066cc]'
                                  : unlimited && selectedInSlot > 0
                                    ? 'text-[#0066cc]'
                                    : 'text-[#7a7a7a]'
                            }`}
                          >
                            {unlimited
                              ? `${selectedInSlot} selected`
                              : `${selectedInSlot}/${slot.limit}${overLimit ? ' (extra)' : ''}`}
                          </span>
                        </div>
                        <div className="mt-2 grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                          {dishes.map((dish) => {
                            const checked = selectedDishIds.includes(dish.id);
                            return (
                              <label
                                key={dish.id}
                                className={`flex items-start gap-2.5 rounded-[10px] border px-3 py-2 text-[13px] cursor-pointer ${
                                  checked
                                    ? 'border-[#0071e3] bg-[#0071e3]/[0.05] font-medium text-[#1d1d1f]'
                                    : 'border-[#e8e8ed] bg-[#fafafc] text-[#333333]'
                                }`}
                              >
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  onChange={() => handleToggleDish(dish.id)}
                                  className="mt-0.5 h-4 w-4 shrink-0 accent-[#0071e3]"
                                />
                                <span className="break-words leading-[1.35]">
                                  {dish.name}
                                </span>
                              </label>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* Optional Add-Ons Pre-selection */}
          {business.addOns.length > 0 && (
            <div className="border-t border-[#f0f0f0] pt-4">
              <button
                type="button"
                onClick={() => setShowAddOnPicker((prev) => !prev)}
                aria-expanded={showAddOnPicker}
                className="flex w-full items-center justify-between text-left cursor-pointer"
              >
                <div>
                  <span className="text-[14px] font-semibold text-[#1d1d1f]">
                    Pre-select Add-Ons (optional)
                  </span>
                  <span className="ml-2 text-[12px] text-[#6e6e73] tabular-nums">
                    {totalSelectedAddOns > 0
                      ? `${totalSelectedAddOns} selected`
                      : 'Optional extras & counters'}
                  </span>
                </div>
                <ChevronDown
                  className={`h-4 w-4 text-[#6e6e73] transition-transform ${
                    showAddOnPicker ? 'rotate-180' : ''
                  }`}
                  aria-hidden="true"
                />
              </button>

              {showAddOnPicker && (
                <div className="mt-3 space-y-2">
                  {business.addOns.map((item) => {
                    if (item.type === 'unit') {
                      const qty = unitQuantities[item.id] ?? 0;
                      const maxQty = item.maxQuantity ?? 50;
                      return (
                        <div
                          key={item.id}
                          className={`flex items-center justify-between gap-3 rounded-[10px] border px-3 py-2 text-[13px] ${
                            qty > 0
                              ? 'border-[#0071e3] bg-[#0071e3]/[0.05]'
                              : 'border-[#e8e8ed] bg-[#fafafc]'
                          }`}
                        >
                          <span className="min-w-0 break-words font-medium text-[#1d1d1f]">
                            {item.name}
                          </span>
                          <div className="flex shrink-0 items-center gap-1.5">
                            <button
                              type="button"
                              disabled={qty <= 0}
                              onClick={() =>
                                handleChangeUnitQty(item.id, Math.max(0, qty - 1))
                              }
                              aria-label={`Remove ${item.name}`}
                              className="flex h-[28px] w-[28px] items-center justify-center rounded-[6px] border border-[#e0e0e0] bg-white disabled:opacity-35 cursor-pointer"
                            >
                              <Minus className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                            <span className="w-6 text-center font-semibold tabular-nums">
                              {qty}
                            </span>
                            <button
                              type="button"
                              disabled={qty >= maxQty}
                              onClick={() =>
                                handleChangeUnitQty(
                                  item.id,
                                  Math.min(maxQty, qty + 1)
                                )
                              }
                              aria-label={`Add ${item.name}`}
                              className="flex h-[28px] w-[28px] items-center justify-center rounded-[6px] border border-[#e0e0e0] bg-white disabled:opacity-35 cursor-pointer"
                            >
                              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                          </div>
                        </div>
                      );
                    }

                    const checked = selectedAddOnIds.includes(item.id);
                    return (
                      <label
                        key={item.id}
                        className={`flex items-start gap-2.5 rounded-[10px] border px-3 py-2 text-[13px] cursor-pointer ${
                          checked
                            ? 'border-[#0071e3] bg-[#0071e3]/[0.05] font-medium text-[#1d1d1f]'
                            : 'border-[#e8e8ed] bg-[#fafafc] text-[#333333]'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => handleToggleAddOn(item.id)}
                          className="mt-0.5 h-4 w-4 shrink-0 accent-[#0071e3]"
                        />
                        <span className="break-words leading-[1.35]">
                          {item.name}
                        </span>
                      </label>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Ready-to-Send Card */}
        <div className="rounded-[18px] border border-[#e0e0e0] bg-white p-5 sm:p-6 space-y-3.5">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[13px] font-semibold text-[#1d1d1f]">
              Ready WhatsApp Reply
            </p>
            {normalizedCustomerDigits.length >= 10 && (
              <span className="text-[12px] text-[#0066cc] tabular-nums">
                Direct to +{normalizedCustomerDigits}
              </span>
            )}
          </div>

          <div className="rounded-[10px] border border-[#e8e8ed] bg-[#f5f5f7] px-3.5 py-3 text-[12.5px] leading-[1.5] text-[#333333] whitespace-pre-wrap break-words">
            {replyMessage}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <a
              href={whatsappShareHref}
              target={isMobileUa ? undefined : '_blank'}
              rel={isMobileUa ? undefined : 'noopener noreferrer'}
              className="sa-press inline-flex h-[40px] items-center gap-1.5 rounded-full bg-[#0071e3] px-5 text-[13px] font-medium text-white hover:bg-[#0077ed] whitespace-nowrap"
            >
              <MessageCircle className="h-4 w-4" aria-hidden="true" />
              <span>
                {normalizedCustomerDigits.length >= 10
                  ? 'Send Directly on WhatsApp'
                  : 'Send on WhatsApp'}
              </span>
            </a>

            <button
              type="button"
              onClick={() => void copyText(replyMessage, 'message')}
              className="sa-press inline-flex h-[40px] items-center gap-1.5 rounded-full border border-[#0071e3] bg-white px-4 text-[13px] font-medium text-[#0071e3] hover:bg-[#0071e3]/[0.04] whitespace-nowrap cursor-pointer"
            >
              {copiedKind === 'message' ? (
                <>
                  <Check className="h-4 w-4" aria-hidden="true" />
                  <span>Message Copied</span>
                </>
              ) : (
                <>
                  <Copy className="h-4 w-4" aria-hidden="true" />
                  <span>Copy Message + Link</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => void copyText(prefilledUrl, 'link')}
              className="sa-press inline-flex h-[40px] items-center gap-1.5 rounded-full border border-[#e0e0e0] bg-[#fafafc] px-4 text-[13px] font-medium text-[#333333] hover:bg-[#f0f0f3] whitespace-nowrap cursor-pointer"
            >
              {copiedKind === 'link' ? (
                <>
                  <Check className="h-3.5 w-3.5 text-[#0066cc]" aria-hidden="true" />
                  <span className="text-[#0066cc]">Link Copied</span>
                </>
              ) : (
                <span>Copy Link Only</span>
              )}
            </button>

            <a
              href={prefilledUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-[40px] items-center gap-1 px-2 text-[13px] text-[#6e6e73] hover:text-[#1d1d1f] whitespace-nowrap"
            >
              <span>Test Link</span>
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}
