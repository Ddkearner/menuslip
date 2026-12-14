import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  ChevronDown,
  Copy,
  ExternalLink,
  MessageCircle,
  RotateCcw,
} from 'lucide-react';
import { encodeSelectionToken } from '../../lib/urlState';
import type {
  CatererBusiness,
  DietPreference,
  SelectionState,
} from '../../types/menuslip';

interface StaffPrefillBuilderProps {
  business: CatererBusiness;
}

const DIET_CHOICES: Array<{ value: DietPreference; label: string }> = [
  { value: 'veg-nonveg', label: 'All (Veg + Non-Veg)' },
  { value: 'veg', label: 'Pure Veg' },
  { value: 'jain', label: 'Jain' },
];

export function StaffPrefillBuilder({ business }: StaffPrefillBuilderProps) {
  const defaultPkgId = business.packages[0]?.id ?? '';

  const [customerName, setCustomerName] = useState('');
  const [guestCount, setGuestCount] = useState('50');
  const [diet, setDiet] = useState<DietPreference>('veg-nonveg');
  const [packageId, setPackageId] = useState(defaultPkgId);
  const [eventType, setEventType] = useState('');
  const [eventDate, setEventDate] = useState('');
  const [locality, setLocality] = useState('');
  const [selectedDishIds, setSelectedDishIds] = useState<string[]>([]);
  const [showDishPicker, setShowDishPicker] = useState(false);
  const [copied, setCopied] = useState(false);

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

  const prefilledUrl = useMemo(() => {
    const origin = window.location.origin;
    const base = `${origin}/${business.slug}`;

    if (selectedDishIds.length > 0) {
      const selection: SelectionState = {
        context: {
          eventType: eventType.trim(),
          eventDate: eventDate.trim(),
          locality: locality.trim(),
          guestCount: parsedGuests,
          diet,
        },
        packageId: activePackage?.id ?? defaultPkgId,
        selectedDishIds,
        selectedAddOnIds: [],
        unitAddOnQuantities: {},
      };
      const token = encodeSelectionToken(selection);
      return `${base}#s=${token}`;
    }

    const params = new URLSearchParams();
    if (guestCount.trim()) params.set('pax', String(parsedGuests));
    if (diet !== 'veg-nonveg') params.set('diet', diet);
    if (activePackage?.id) params.set('pkg', activePackage.id);
    if (eventType.trim()) params.set('event', eventType.trim());
    if (eventDate.trim()) params.set('date', eventDate.trim());
    if (locality.trim()) params.set('area', locality.trim());

    const qs = params.toString();
    return qs ? `${base}?${qs}` : base;
  }, [
    business.slug,
    selectedDishIds,
    eventType,
    eventDate,
    locality,
    parsedGuests,
    diet,
    activePackage,
    defaultPkgId,
    guestCount,
  ]);

  const whatsappShareHref = useMemo(() => {
    const greeting = customerName.trim()
      ? `Hi ${customerName.trim()},`
      : 'Hi,';
    const message = [
      `${greeting} here is your pre-filled catering menu slip for ${business.brandName}.`,
      'Your initial details are already filled in — please review, pick your remaining dishes, and send it back on WhatsApp:',
      prefilledUrl,
    ].join('\n\n');
    return `https://wa.me/?text=${encodeURIComponent(message)}`;
  }, [customerName, business.brandName, prefilledUrl]);

  const handleToggleDish = (dishId: string) => {
    setSelectedDishIds((prev) =>
      prev.includes(dishId)
        ? prev.filter((id) => id !== dishId)
        : [...prev, dishId]
    );
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(prefilledUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Ignore
    }
  };

  const handleReset = () => {
    setCustomerName('');
    setGuestCount('50');
    setDiet('veg-nonveg');
    setPackageId(defaultPkgId);
    setEventType('');
    setEventDate('');
    setLocality('');
    setSelectedDishIds([]);
  };

  const todayIso = useMemo(() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  }, []);

  const isMobileUa =
    typeof navigator !== 'undefined' &&
    /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);

  return (
    <section className="py-6 sm:py-8">
      <div className="mx-auto max-w-[820px] px-4 space-y-5">
        {!business.isPublished && (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-[14px] border border-[#f5d0a9] bg-[#fff8eb] px-4 py-3 text-[13px] leading-[1.45] text-[#7c4a03]"
          >
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>
              This catering slip is currently set to <strong>Draft</strong>. Customers opening this link will see &ldquo;Not found&rdquo; until you switch it to <strong>Live</strong> in Menu &amp; Photos.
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
                Enter details the customer shared on WhatsApp. Send the generated link so they only finish what&apos;s left.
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
                Guests
              </label>
              <input
                type="number"
                min={1}
                max={2000}
                value={guestCount}
                onChange={(e) => setGuestCount(e.target.value)}
                className="mt-1.5 h-[42px] w-full rounded-[10px] border border-[#e0e0e0] bg-white px-3.5 text-[14px] tabular-nums"
              />
            </div>

            <div>
              <label className="block text-[13px] font-semibold text-[#1d1d1f]">
                Food Preference
              </label>
              <select
                value={diet}
                onChange={(e) => {
                  const nextDiet = e.target.value as DietPreference;
                  setDiet(nextDiet);
                  const dishMap = new Map(business.dishes.map((d) => [d.id, d]));
                  setSelectedDishIds((prev) =>
                    prev.filter((id) => {
                      const d = dishMap.get(id);
                      if (!d) return false;
                      if (nextDiet === 'veg') return d.diet === 'veg';
                      if (nextDiet === 'jain') return d.diet === 'veg' && d.jainAvailable;
                      return true;
                    })
                  );
                }}
                className="mt-1.5 h-[42px] w-full rounded-[10px] border border-[#e0e0e0] bg-white px-3 text-[14px]"
              >
                {DIET_CHOICES.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            {business.packages.length > 0 && (
              <div>
                <label className="block text-[13px] font-semibold text-[#1d1d1f]">
                  Package
                </label>
                <select
                  value={packageId}
                  onChange={(e) => setPackageId(e.target.value)}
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

            <div className="sm:col-span-2">
              <label className="block text-[13px] font-semibold text-[#1d1d1f]">
                Occasion
              </label>
              <input
                type="text"
                maxLength={80}
                placeholder="e.g. Housewarming, Birthday, Office Lunch"
                value={eventType}
                onChange={(e) => setEventType(e.target.value)}
                className="mt-1.5 h-[42px] w-full rounded-[10px] border border-[#e0e0e0] bg-white px-3.5 text-[14px]"
              />
            </div>
          </div>

          {/* Optional Dish Pre-selection */}
          {eligibleDishesBySlot.length > 0 && (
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
                  {eligibleDishesBySlot.map(({ slot, dishes }) => (
                    <div key={slot.categoryId}>
                      <p className="text-[12px] font-semibold text-[#6e6e73]">
                        {slot.label} (limit {slot.limit})
                      </p>
                      <div className="mt-2 grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                        {dishes.map((dish) => {
                          const checked = selectedDishIds.includes(dish.id);
                          return (
                            <label
                              key={dish.id}
                              className={`flex items-center gap-2.5 rounded-[10px] border px-3 py-2 text-[13px] cursor-pointer ${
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
                              <span className="break-words leading-[1.35]">{dish.name}</span>
                            </label>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Ready-to-Send Link Card */}
        <div className="rounded-[18px] border border-[#e0e0e0] bg-white p-5 sm:p-6 space-y-3.5">
          <p className="text-[13px] font-semibold text-[#1d1d1f]">
            Ready Link for Customer
          </p>

          <div className="rounded-[10px] border border-[#e8e8ed] bg-[#f5f5f7] px-3.5 py-2.5 text-[12px] text-[#333333] break-all select-all">
            {prefilledUrl}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => void handleCopy()}
              className="sa-press inline-flex h-[40px] items-center gap-1.5 rounded-full bg-[#0071e3] px-5 text-[13px] font-medium text-white hover:bg-[#0077ed] whitespace-nowrap cursor-pointer"
            >
              {copied ? (
                <>
                  <Check className="h-4 w-4" aria-hidden="true" />
                  <span>Link Copied</span>
                </>
              ) : (
                <>
                  <Copy className="h-4 w-4" aria-hidden="true" />
                  <span>Copy Pre-filled Link</span>
                </>
              )}
            </button>

            <a
              href={whatsappShareHref}
              target={isMobileUa ? undefined : '_blank'}
              rel={isMobileUa ? undefined : 'noopener noreferrer'}
              className="sa-press inline-flex h-[40px] items-center gap-1.5 rounded-full border border-[#0071e3] bg-white px-4 text-[13px] font-medium text-[#0071e3] hover:bg-[#0071e3]/[0.04] whitespace-nowrap"
            >
              <MessageCircle className="h-4 w-4" aria-hidden="true" />
              <span>Share on WhatsApp</span>
            </a>

            <a
              href={prefilledUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-[40px] items-center gap-1 px-3 text-[13px] text-[#6e6e73] hover:text-[#1d1d1f] whitespace-nowrap"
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
