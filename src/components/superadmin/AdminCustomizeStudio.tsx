import { useEffect, useState } from 'react';
import {
  ChevronDown,
  Palette,
  Plus,
  Power,
  ShieldCheck,
  SlidersHorizontal,
  Trash2,
} from 'lucide-react';
import { resolveManagePermissions } from '../../lib/managePermissions';
import { resolveSlipTheme, SLIP_THEMES } from '../../lib/themes';
import type {
  CatererBusiness,
  ClientReview,
  ThemeSwatchOption,
  TrustStat,
} from '../../types/menuslip';
import { LiveSlipCanvas } from '../portal/LiveSlipCanvas';
import { UnifiedImageInput } from '../UnifiedImageInput';
import { CustomInfoFieldsEditor } from './CustomInfoFieldsEditor';
import { SectionCustomizerCard } from './SectionCustomizerCard';

interface AdminCustomizeStudioProps {
  business: CatererBusiness;
  onChange: (next: CatererBusiness) => void;
  onSelectBulkTab?: () => void;
}

type FeatureScope = 'common' | 'catering' | 'tent';

interface FeatureDef {
  id: string;
  title: string;
  desc: string;
  scope: FeatureScope;
  isOn: (b: CatererBusiness) => boolean;
  toggle: (b: CatererBusiness, next: boolean) => CatererBusiness;
}

const FEATURES: FeatureDef[] = [
  // Common features
  {
    id: 'enablePdfSlip',
    title: 'Branded PDF + Menu Code Mode',
    desc: 'Clients download branded PDF & send a short Menu Code on WhatsApp.',
    scope: 'common',
    isOn: (b) => Boolean(b.enablePdfSlip),
    toggle: (b, v) => ({ ...b, enablePdfSlip: v }),
  },
  {
    id: 'enableDishImages',
    title: 'Item & Section Photos (Swiggy-style)',
    desc: 'Lazy-loaded dish/item & section thumbnails on slip and in PDFs.',
    scope: 'common',
    isOn: (b) => Boolean(b.enableDishImages),
    toggle: (b, v) => ({ ...b, enableDishImages: v }),
  },
  {
    id: 'enableHindiPdf',
    title: 'Regional Language PDF Rendering',
    desc: 'Crisp Hindi, Gujarati, Marathi, Tamil, Telugu, Bengali & Punjabi PDFs.',
    scope: 'common',
    isOn: (b) => Boolean(b.enableHindiPdf),
    toggle: (b, v) => ({ ...b, enableHindiPdf: v }),
  },
  {
    id: 'enableTrustProof',
    title: 'Trust Proof: Maps, Reel & Reviews',
    desc: 'Show Google Maps link, setup video reel, stats & client reviews.',
    scope: 'common',
    isOn: (b) => Boolean(b.enableTrustProof),
    toggle: (b, v) => ({ ...b, enableTrustProof: v }),
  },
  {
    id: 'showBookingTerms',
    title: 'Booking Terms Banner (Included vs Extra)',
    desc: 'Clear Included vs Extra charges banner right on the slip.',
    scope: 'common',
    isOn: (b) => Boolean(b.showBookingTerms),
    toggle: (b, v) => ({ ...b, showBookingTerms: v }),
  },
  {
    id: 'enableBookingConfirmation',
    title: 'Post-Send Confirmation Card',
    desc: 'Show reference code & callback SLA after client sends inquiry.',
    scope: 'common',
    isOn: (b) => Boolean(b.enableBookingConfirmation),
    toggle: (b, v) => ({ ...b, enableBookingConfirmation: v }),
  },
  {
    id: 'enableAdvanceUpi',
    title: 'Optional Advance UPI Token / QR',
    desc: 'Show UPI ID / QR inside Review drawer after selection.',
    scope: 'common',
    isOn: (b) => Boolean(b.enableAdvanceUpi),
    toggle: (b, v) => ({ ...b, enableAdvanceUpi: v }),
  },

  // Catering features
  {
    id: 'enableMultiFunctionMenus',
    title: 'Separate Menus per Event / Day',
    desc: 'Tabs for Haldi, Sangeet, Breakfast, Lunch, Dinner with per-function dates.',
    scope: 'catering',
    isOn: (b) => Boolean(b.enableMultiFunctionMenus),
    toggle: (b, v) => ({ ...b, enableMultiFunctionMenus: v }),
  },
  {
    id: 'allowMultiPackageSelect',
    title: 'Combine 2+ Packages Together',
    desc: 'Tick & combine multiple packages inside the same event.',
    scope: 'catering',
    isOn: (b) => Boolean(b.allowMultiPackageSelect),
    toggle: (b, v) => ({ ...b, allowMultiPackageSelect: v }),
  },
  {
    id: 'allowPerCategoryCustomDishes',
    title: 'Allow Extra Custom Dish per Category',
    desc: 'Adds "+ Add extra item" inside Breakfast, Shakes, Starters, etc.',
    scope: 'catering',
    isOn: (b) => Boolean(b.allowPerCategoryCustomDishes),
    toggle: (b, v) => ({ ...b, allowPerCategoryCustomDishes: v }),
  },
  {
    id: 'allowSplitDietGuests',
    title: 'Split Veg / Non-Veg Guest Count',
    desc: 'Enter Veg + Non-Veg plate counts separately.',
    scope: 'catering',
    isOn: (b) => Boolean(b.allowSplitDietGuests),
    toggle: (b, v) => ({ ...b, allowSplitDietGuests: v }),
  },
  {
    id: 'showPackageInclusionsInline',
    title: 'Inline Included / Extra Summary',
    desc: 'Show inclusions & exclusions right under package cards.',
    scope: 'catering',
    isOn: (b) => Boolean(b.showPackageInclusionsInline),
    toggle: (b, v) => ({ ...b, showPackageInclusionsInline: v }),
  },
  {
    id: 'enablePackageCompare',
    title: 'Side-by-Side Package Compare',
    desc: 'Compare package rates, limits & inclusions in one modal.',
    scope: 'catering',
    isOn: (b) => Boolean(b.enablePackageCompare),
    toggle: (b, v) => ({ ...b, enablePackageCompare: v }),
  },
  {
    id: 'allowMultiSession',
    title: 'Extra Function Notes (Legacy Simple)',
    desc: 'Simple extra event notes inside Review Drawer.',
    scope: 'catering',
    isOn: (b) => Boolean(b.allowMultiSession),
    toggle: (b, v) => ({ ...b, allowMultiSession: v }),
  },

  // Tent & Decor features
  {
    id: 'enableEventDaysMultiplier',
    title: 'Multi-Day Duration Multiplier',
    desc: 'Multiply tent, lighting & setup rental rates by Event Days.',
    scope: 'tent',
    isOn: (b) => Boolean(b.enableEventDaysMultiplier),
    toggle: (b, v) => ({ ...b, enableEventDaysMultiplier: v }),
  },
  {
    id: 'enableThemeSwatches',
    title: 'Visual Colour / Decor Swatches',
    desc: 'Let clients pick colour & theme combinations with real setup photos.',
    scope: 'tent',
    isOn: (b) => Boolean(b.enableThemeSwatches),
    toggle: (b, v) => ({ ...b, enableThemeSwatches: v }),
  },
];

const inputCls =
  'h-[34px] w-full rounded-[8px] border border-[#d2d2d7] bg-white px-2.5 text-[12.5px] text-[#1d1d1f] focus:border-[#0071e3] focus:outline-none';

export function AdminCustomizeStudio({
  business,
  onChange,
  onSelectBulkTab,
}: AdminCustomizeStudioProps) {
  const isTent = (business.businessType ?? 'catering') === 'tent-decor';
  const resolvedTheme = resolveSlipTheme(business.themePreset, business.customAccent);

  const [showOtherIcpOff, setShowOtherIcpOff] = useState(false);
  const [openToolDrawer, setOpenToolDrawer] = useState<
    null | 'theme' | 'sections' | 'form' | 'permissions' | 'banner'
  >(null);
  const [presetDraft, setPresetDraft] = useState(() =>
    (business.presetFunctionLabels ?? []).join(', ')
  );

  useEffect(() => {
    setPresetDraft((business.presetFunctionLabels ?? []).join(', '));
  }, [business.slug]);

  const offFeatures = FEATURES.filter((f) => !f.isOn(business));
  const onFeatures = FEATURES.filter((f) => f.isOn(business));

  const primaryOff = offFeatures.filter((f) =>
    isTent ? f.scope !== 'catering' : f.scope !== 'tent'
  );
  const otherIcpOff = offFeatures.filter((f) =>
    isTent ? f.scope === 'catering' : f.scope === 'tent'
  );

  const stats: TrustStat[] = business.trustStats ?? [];
  const reviews: ClientReview[] = business.clientReviews ?? [];
  const swatches: ThemeSwatchOption[] = business.themeSwatches ?? [];

  const renderActiveConfigBody = (id: string) => {
    if (id === 'enableMultiFunctionMenus') {
      return (
        <div className="mt-2.5 space-y-1.5 border-t border-[#ececef] pt-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="text-[11.5px] font-medium text-[#555559]">
              Pre-defined Function Tabs (optional)
            </label>
            <button
              type="button"
              onClick={() => {
                const preset = [
                  'Breakfast',
                  'Menu',
                  'Lunch',
                  'Hi-Tea',
                  'Dinner',
                  'Haldi',
                  'Mehndi',
                  'Ladies Sangeet',
                ];
                setPresetDraft(preset.join(', '));
                onChange({ ...business, presetFunctionLabels: preset });
              }}
              className="text-[11px] font-medium text-[#0066cc] hover:underline cursor-pointer"
            >
              + Fill Meal &amp; Wedding Preset
            </button>
          </div>
          <input
            type="text"
            value={presetDraft}
            onChange={(e) => {
              const raw = e.target.value;
              setPresetDraft(raw);
              const labels = raw
                .split(',')
                .map((s) => s.trim().slice(0, 32))
                .filter(Boolean)
                .slice(0, 20);
              onChange({ ...business, presetFunctionLabels: labels });
            }}
            onBlur={() =>
              setPresetDraft((business.presetFunctionLabels ?? []).join(', '))
            }
            placeholder="Breakfast, Menu, Lunch, Hi-Tea, Dinner, Haldi..."
            className={inputCls}
          />
        </div>
      );
    }

    if (id === 'allowPerCategoryCustomDishes' && business.packages.length > 0) {
      return (
        <div className="mt-2.5 space-y-1.5 border-t border-[#ececef] pt-2.5">
          <p className="text-[11.5px] font-medium text-[#555559]">
            Apply to packages (leave unchecked for All):
          </p>
          <div className="flex flex-wrap gap-1.5">
            {business.packages.map((pkg) => {
              const selected = (business.customDishPackageIds ?? []).includes(pkg.id);
              return (
                <button
                  key={pkg.id}
                  type="button"
                  onClick={() => {
                    const prev = business.customDishPackageIds ?? [];
                    const next = selected
                      ? prev.filter((x) => x !== pkg.id)
                      : [...prev, pkg.id];
                    onChange({ ...business, customDishPackageIds: next });
                  }}
                  className={`rounded-full border px-2.5 py-0.5 text-[11px] font-medium cursor-pointer ${
                    selected
                      ? 'border-[#0066cc] bg-[#0066cc] text-white'
                      : 'border-[#d2d2d7] bg-white text-[#1d1d1f]'
                  }`}
                >
                  {pkg.name}
                </button>
              );
            })}
          </div>
        </div>
      );
    }

    if (id === 'enableTrustProof') {
      return (
        <div className="mt-2.5 space-y-2.5 border-t border-[#ececef] pt-2.5">
          <div className="grid grid-cols-1 gap-2">
            <input
              type="url"
              value={business.googleMapsUrl ?? ''}
              onChange={(e) => onChange({ ...business, googleMapsUrl: e.target.value })}
              placeholder="Google Maps URL (https://maps.google.com/...)"
              className={inputCls}
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                type="url"
                value={business.videoReelUrl ?? ''}
                onChange={(e) => onChange({ ...business, videoReelUrl: e.target.value })}
                placeholder="Video / Reel URL"
                className={inputCls}
              />
              <input
                type="text"
                value={business.videoReelLabel ?? ''}
                onChange={(e) => onChange({ ...business, videoReelLabel: e.target.value })}
                placeholder="Button label (e.g. Watch Setup)"
                className={inputCls}
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-[11.5px] font-semibold text-[#555559]">
                Trust Badges ({stats.length}/4)
              </span>
              {stats.length < 4 && (
                <button
                  type="button"
                  onClick={() =>
                    onChange({
                      ...business,
                      trustStats: [...stats, { value: '', label: '' }],
                    })
                  }
                  className="inline-flex items-center gap-0.5 text-[11px] font-medium text-[#0066cc] cursor-pointer"
                >
                  <Plus className="h-3 w-3" /> Add
                </button>
              )}
            </div>
            {stats.map((st, idx) => (
              <div key={idx} className="flex items-center gap-1.5">
                <input
                  type="text"
                  value={st.value}
                  onChange={(e) =>
                    onChange({
                      ...business,
                      trustStats: stats.map((s, i) =>
                        i === idx ? { ...s, value: e.target.value } : s
                      ),
                    })
                  }
                  placeholder="18+ yrs"
                  className={inputCls}
                />
                <input
                  type="text"
                  value={st.label}
                  onChange={(e) =>
                    onChange({
                      ...business,
                      trustStats: stats.map((s, i) =>
                        i === idx ? { ...s, label: e.target.value } : s
                      ),
                    })
                  }
                  placeholder="experience"
                  className={inputCls}
                />
                <button
                  type="button"
                  onClick={() =>
                    onChange({
                      ...business,
                      trustStats: stats.filter((_, i) => i !== idx),
                    })
                  }
                  className="p-1 text-[#b42318] cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-[11.5px] font-semibold text-[#555559]">
                Client Reviews ({reviews.length}/6)
              </span>
              {reviews.length < 6 && (
                <button
                  type="button"
                  onClick={() =>
                    onChange({
                      ...business,
                      clientReviews: [
                        ...reviews,
                        {
                          id: `rev-${Date.now().toString(36)}`,
                          author: '',
                          eventTag: '',
                          rating: 5,
                          quote: '',
                        },
                      ],
                    })
                  }
                  className="inline-flex items-center gap-0.5 text-[11px] font-medium text-[#0066cc] cursor-pointer"
                >
                  <Plus className="h-3 w-3" /> Add
                </button>
              )}
            </div>
            {reviews.map((rev, idx) => (
              <div
                key={rev.id}
                className="rounded-[8px] border border-[#e5e5ea] bg-white p-2 space-y-1.5"
              >
                <div className="flex items-center gap-1.5">
                  <input
                    type="text"
                    value={rev.author}
                    onChange={(e) =>
                      onChange({
                        ...business,
                        clientReviews: reviews.map((r, i) =>
                          i === idx ? { ...r, author: e.target.value } : r
                        ),
                      })
                    }
                    placeholder="Client name"
                    className={inputCls}
                  />
                  <button
                    type="button"
                    onClick={() =>
                      onChange({
                        ...business,
                        clientReviews: reviews.filter((_, i) => i !== idx),
                      })
                    }
                    className="p-1 text-[#b42318] cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
                <input
                  type="text"
                  value={rev.quote}
                  onChange={(e) =>
                    onChange({
                      ...business,
                      clientReviews: reviews.map((r, i) =>
                        i === idx ? { ...r, quote: e.target.value } : r
                      ),
                    })
                  }
                  placeholder="Short review quote..."
                  className={inputCls}
                />
              </div>
            ))}
          </div>
        </div>
      );
    }

    if (id === 'enableThemeSwatches') {
      return (
        <div className="mt-2.5 space-y-2 border-t border-[#ececef] pt-2.5">
          <div className="flex items-center justify-between">
            <span className="text-[11.5px] font-medium text-[#555559]">
              Colour / Decor Swatches ({swatches.length}/8)
            </span>
            {swatches.length < 8 && (
              <button
                type="button"
                onClick={() =>
                  onChange({
                    ...business,
                    themeSwatches: [
                      ...swatches,
                      {
                        id: `sw-${Date.now().toString(36)}`,
                        label: '',
                        primaryHex: '#93C572',
                        secondaryHex: '#E5AA70',
                        photoUrl: '',
                      },
                    ],
                  })
                }
                className="inline-flex items-center gap-0.5 text-[11px] font-medium text-[#0066cc] cursor-pointer"
              >
                <Plus className="h-3 w-3" /> Add Swatch
              </button>
            )}
          </div>
          {swatches.map((sw, idx) => (
            <div
              key={sw.id}
              className="rounded-[8px] border border-[#e5e5ea] bg-white p-2 space-y-1.5"
            >
              <div className="flex items-center gap-1.5">
                <input
                  type="color"
                  value={sw.primaryHex}
                  onChange={(e) =>
                    onChange({
                      ...business,
                      themeSwatches: swatches.map((s, i) =>
                        i === idx ? { ...s, primaryHex: e.target.value } : s
                      ),
                    })
                  }
                  className="h-[30px] w-[30px] shrink-0 rounded border border-[#d2d2d7]"
                />
                <input
                  type="color"
                  value={sw.secondaryHex || '#ffffff'}
                  onChange={(e) =>
                    onChange({
                      ...business,
                      themeSwatches: swatches.map((s, i) =>
                        i === idx ? { ...s, secondaryHex: e.target.value } : s
                      ),
                    })
                  }
                  className="h-[30px] w-[30px] shrink-0 rounded border border-[#d2d2d7]"
                />
                <input
                  type="text"
                  value={sw.label}
                  onChange={(e) =>
                    onChange({
                      ...business,
                      themeSwatches: swatches.map((s, i) =>
                        i === idx ? { ...s, label: e.target.value } : s
                      ),
                    })
                  }
                  placeholder="e.g. Pista & Fawn"
                  className={inputCls}
                />
                <button
                  type="button"
                  onClick={() =>
                    onChange({
                      ...business,
                      themeSwatches: swatches.filter((_, i) => i !== idx),
                    })
                  }
                  className="p-1 text-[#b42318] cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
              <UnifiedImageInput
                label="Real Setup Photo (optional)"
                value={sw.photoUrl ?? ''}
                onChange={(url) =>
                  onChange({
                    ...business,
                    themeSwatches: swatches.map((s, i) =>
                      i === idx ? { ...s, photoUrl: url } : s
                    ),
                  })
                }
              />
            </div>
          ))}
        </div>
      );
    }

    if (id === 'showBookingTerms') {
      return (
        <div className="mt-2.5 space-y-2 border-t border-[#ececef] pt-2.5">
          <textarea
            rows={2}
            value={business.bookingTerms?.included ?? ''}
            onChange={(e) =>
              onChange({
                ...business,
                bookingTerms: {
                  ...(business.bookingTerms ?? {}),
                  included: e.target.value,
                },
              })
            }
            placeholder="Included: Crockery, Waiters, Buffet Setup..."
            className="w-full rounded-[8px] border border-[#d2d2d7] bg-white p-2 text-[12px]"
          />
          <textarea
            rows={2}
            value={business.bookingTerms?.excluded ?? ''}
            onChange={(e) =>
              onChange({
                ...business,
                bookingTerms: {
                  ...(business.bookingTerms ?? {}),
                  excluded: e.target.value,
                },
              })
            }
            placeholder="Extra / Excluded: Transport, Generator, GST..."
            className="w-full rounded-[8px] border border-[#d2d2d7] bg-white p-2 text-[12px]"
          />
        </div>
      );
    }

    if (id === 'enableBookingConfirmation') {
      return (
        <div className="mt-2.5 grid grid-cols-1 gap-2 border-t border-[#ececef] pt-2.5">
          <input
            type="text"
            value={business.responseSlaLabel ?? ''}
            onChange={(e) =>
              onChange({ ...business, responseSlaLabel: e.target.value })
            }
            placeholder="Callback SLA (e.g. Callback within 2 hours)"
            className={inputCls}
          />
          <input
            type="text"
            value={business.confirmationNote ?? ''}
            onChange={(e) =>
              onChange({ ...business, confirmationNote: e.target.value })
            }
            placeholder="Confirmation message..."
            className={inputCls}
          />
        </div>
      );
    }

    if (id === 'enableAdvanceUpi') {
      return (
        <div className="mt-2.5 space-y-2 border-t border-[#ececef] pt-2.5">
          <input
            type="text"
            value={business.upiId ?? ''}
            onChange={(e) => onChange({ ...business, upiId: e.target.value })}
            placeholder="UPI ID (e.g. business@okicici)"
            className={inputCls}
          />
          <div className="grid grid-cols-2 gap-2">
            <input
              type="text"
              value={business.upiPayeeName ?? ''}
              onChange={(e) =>
                onChange({ ...business, upiPayeeName: e.target.value })
              }
              placeholder="Payee Name"
              className={inputCls}
            />
            <input
              type="text"
              value={business.upiTokenLabel ?? ''}
              onChange={(e) =>
                onChange({ ...business, upiTokenLabel: e.target.value })
              }
              placeholder="Token Label (₹2,000)"
              className={inputCls}
            />
          </div>
          <UnifiedImageInput
            label="UPI QR Code Image (optional)"
            value={business.upiQrUrl ?? ''}
            onChange={(url) => onChange({ ...business, upiQrUrl: url })}
          />
        </div>
      );
    }

    return null;
  };

  return (
    <section className="py-3 px-3 sm:px-5">
      <div className="mx-auto max-w-[1440px] grid grid-cols-1 gap-4 lg:h-[calc(100vh-124px)] lg:grid-cols-[340px_minmax(0,400px)_minmax(0,1fr)] lg:overflow-hidden items-start">
        {/* LEFT COLUMN: Layout/Theme/Form at Top + Off Features Below */}
        <aside className="space-y-3 lg:h-full lg:overflow-y-auto lg:pr-1 pb-6">
          {/* Business Type (ICP) */}
          <div className="rounded-[16px] border border-[#e0e0e0] bg-white p-4 space-y-2.5">
            <p className="text-[12px] font-semibold uppercase tracking-wide text-[#6e6e73]">
              Business Type
            </p>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => onChange({ ...business, businessType: 'catering' })}
                className={`rounded-[10px] p-2.5 text-left cursor-pointer transition-colors ${
                  !isTent
                    ? 'border-2 border-[#0071e3] bg-[#f5f9ff]'
                    : 'border border-[#e0e0e0] bg-[#fafafc]'
                }`}
              >
                <p className="text-[12.5px] font-semibold text-[#1d1d1f]">Catering</p>
                <p className="text-[11px] text-[#6e6e73]">Menus &amp; Plates</p>
              </button>
              <button
                type="button"
                onClick={() => {
                  onChange({
                    ...business,
                    businessType: 'tent-decor',
                    catalogType: 'bulk',
                    isPureVeg: false,
                    slipSections: {
                      ...(business.slipSections ?? {}),
                      showDietFilter: false,
                      showGuestCount: false,
                    },
                  });
                  onSelectBulkTab?.();
                }}
                className={`rounded-[10px] p-2.5 text-left cursor-pointer transition-colors ${
                  isTent
                    ? 'border-2 border-[#0071e3] bg-[#f5f9ff]'
                    : 'border border-[#e0e0e0] bg-[#fafafc]'
                }`}
              >
                <p className="text-[12.5px] font-semibold text-[#1d1d1f]">Tent &amp; Decor</p>
                <p className="text-[11px] text-[#6e6e73]">Setups &amp; Rentals</p>
              </button>
            </div>
          </div>

          {/* Layout, Theme, Form & Permissions (Pinned Near Top!) */}
          <div className="rounded-[16px] border border-[#e0e0e0] bg-white p-3 space-y-1.5">
            <p className="px-1 text-[11.5px] font-semibold uppercase tracking-wide text-[#6e6e73]">
              Layout, Theme &amp; Access
            </p>
            {(
              [
                { id: 'sections', label: 'Sections, Header & Language', icon: SlidersHorizontal },
                { id: 'theme', label: 'Theme & Brand Color', icon: Palette },
                { id: 'form', label: 'Customer Inquiry Form', icon: SlidersHorizontal },
                { id: 'banner', label: 'Cover Banner Photo', icon: SlidersHorizontal },
                { id: 'permissions', label: '/manage Client Permissions', icon: ShieldCheck },
              ] as const
            ).map((drawer) => {
              const Icon = drawer.icon;
              const isOpen = openToolDrawer === drawer.id;
              return (
                <div key={drawer.id} className="rounded-[10px] border border-[#ececef] overflow-hidden">
                  <button
                    type="button"
                    onClick={() => setOpenToolDrawer(isOpen ? null : drawer.id)}
                    className="flex w-full items-center justify-between bg-[#fafafc] px-3 py-2 text-[12.5px] font-medium text-[#1d1d1f] hover:bg-[#f2f2f6] cursor-pointer"
                  >
                    <span className="inline-flex items-center gap-1.5">
                      <Icon className="h-3.5 w-3.5 text-[#0066cc]" />
                      <span>{drawer.label}</span>
                    </span>
                    <ChevronDown
                      className={`h-3.5 w-3.5 text-[#6e6e73] transition-transform ${
                        isOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>
                  {isOpen && (
                    <div className="border-t border-[#ececef] bg-white p-3">
                      {drawer.id === 'theme' && (
                        <div className="space-y-2.5">
                          <div className="flex items-center justify-between">
                            <span className="text-[12px] text-[#555559]">Accent Color</span>
                            <input
                              type="color"
                              value={resolvedTheme.accent}
                              onChange={(e) =>
                                onChange({ ...business, customAccent: e.target.value })
                              }
                              className="h-[28px] w-[36px] rounded border border-[#d2d2d7]"
                            />
                          </div>
                          <div className="grid grid-cols-2 gap-1.5">
                            {SLIP_THEMES.map((t) => {
                              const active = (business.themePreset ?? 'forest') === t.id;
                              return (
                                <button
                                  key={t.id}
                                  type="button"
                                  onClick={() =>
                                    onChange({
                                      ...business,
                                      themePreset: t.id,
                                      customAccent: '',
                                    })
                                  }
                                  className={`rounded-[8px] px-2.5 py-1.5 text-left text-[11.5px] cursor-pointer ${
                                    active
                                      ? 'border-2 border-[#0071e3] bg-[#f5f9ff] font-semibold'
                                      : 'border border-[#e0e0e0] bg-[#fafafc]'
                                  }`}
                                >
                                  {t.name}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      )}

                      {drawer.id === 'banner' && (
                        <UnifiedImageInput
                          label="Header Cover Banner"
                          value={business.headerBannerUrl ?? ''}
                          onChange={(url) =>
                            onChange({ ...business, headerBannerUrl: url })
                          }
                        />
                      )}

                      {drawer.id === 'form' && (
                        <CustomInfoFieldsEditor
                          formConfig={business.customerFormConfig}
                          legacyCustomFields={business.customInfoFields}
                          onChange={(nextFormConfig, nextLegacyCustomFields) =>
                            onChange({
                              ...business,
                              customerFormConfig: nextFormConfig,
                              customInfoFields: nextLegacyCustomFields,
                            })
                          }
                        />
                      )}

                      {drawer.id === 'sections' && (
                        <SectionCustomizerCard
                          simplified={false}
                          showBrandingTextFields={false}
                          slipSections={business.slipSections}
                          onChange={(nextSections) =>
                            onChange({ ...business, slipSections: nextSections })
                          }
                          previewSurface={resolvedTheme.slipSurface}
                          previewInk={resolvedTheme.inkPrimary}
                          previewSubInk={resolvedTheme.inkSecondary}
                          previewBorder={resolvedTheme.slipBorder}
                          previewAccent={resolvedTheme.accent}
                          options={{
                            brandName: business.brandName,
                            city: business.city,
                            brandLogoUrl: business.brandLogoUrl,
                            headerBrandDisplay: business.headerBrandDisplay,
                            headerLogoSize: business.headerLogoSize,
                            headerTagline: business.headerTagline,
                            headerLinksStyle: business.headerLinksStyle,
                            headerCustomButtons: business.headerCustomButtons,
                            headerCredentials: business.headerCredentials,
                            isPureVeg: business.isPureVeg,
                            dietOptionLabel: business.dietOptionLabel,
                            defaultGuestCount: business.defaultGuestCount,
                            lockMinGuests: business.lockMinGuests,
                            slipLanguage: business.slipLanguage,
                            whatsappNumber: business.whatsappNumber,
                            displayPhone: business.displayPhone,
                          }}
                          onChangeOptions={(patch) =>
                            onChange({
                              ...business,
                              ...patch,
                            })
                          }
                        />
                      )}

                      {drawer.id === 'permissions' && (
                        <div className="grid grid-cols-1 gap-1.5">
                          {(
                            [
                              { key: 'allowDishImages', label: 'Dish & Section Photo Editor' },
                              { key: 'allowPdfMode', label: 'Branded PDF + Menu Code' },
                              { key: 'allowCustomerForm', label: 'Customer Info Form Builder' },
                              { key: 'allowGoogleSheet', label: 'Google Sheet Sync' },
                              { key: 'allowBulkImport', label: 'Bulk Dish Importer' },
                              { key: 'allowPackages', label: 'Packages & Limits' },
                              { key: 'allowAddOns', label: 'Add-Ons & Extras' },
                              { key: 'allowTheme', label: 'Visual Style & Colors' },
                              { key: 'allowGallery', label: 'Photos / Gallery' },
                              { key: 'allowStaffShare', label: 'Share Pre-filled Link' },
                              { key: 'allowMultiFunctionMenus', label: 'Separate Menus per Event' },
                              { key: 'allowMultiPackageSelect', label: 'Combine 2+ Packages' },
                              { key: 'allowTrustProof', label: 'Trust Proof, Maps & Reviews' },
                              { key: 'allowPackageCompare', label: 'Compare & Inline Inclusions' },
                              { key: 'allowEventDays', label: 'Event Days Multiplier' },
                              { key: 'allowThemeSwatches', label: 'Colour / Decor Swatches' },
                              { key: 'allowBookingTerms', label: 'Booking Terms Banner' },
                              { key: 'allowAdvanceUpi', label: 'Advance UPI Token / QR' },
                            ] as const
                          ).map((item) => {
                            const resolvedPerms = resolveManagePermissions(
                              business.managePermissions
                            );
                            return (
                              <label
                                key={item.key}
                                className="flex items-center gap-2 rounded-[8px] border border-[#ececef] bg-[#fafafc] px-2.5 py-1.5 text-[12px] text-[#1d1d1f] cursor-pointer"
                              >
                                <input
                                  type="checkbox"
                                  checked={resolvedPerms[item.key]}
                                  onChange={(e) =>
                                    onChange({
                                      ...business,
                                      managePermissions: {
                                        ...resolvedPerms,
                                        [item.key]: e.target.checked,
                                      },
                                    })
                                  }
                                  className="h-3.5 w-3.5 shrink-0 accent-[#0066cc]"
                                />
                                <span>{item.label}</span>
                              </label>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* OFF Features (Available to Turn On) */}
          <div className="rounded-[16px] border border-[#e0e0e0] bg-white p-4 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <p className="text-[12px] font-semibold uppercase tracking-wide text-[#6e6e73]">
                Off Features ({offFeatures.length})
              </p>
              <span className="text-[11px] text-[#86868b]">Click + to turn on</span>
            </div>

            {primaryOff.length === 0 ? (
              <p className="rounded-[10px] bg-[#f5f5f7] px-3 py-2 text-[12px] text-[#6e6e73]">
                All primary features are active on the right.
              </p>
            ) : (
              <div className="space-y-1.5">
                {primaryOff.map((f) => (
                  <div
                    key={f.id}
                    className="flex items-center justify-between gap-2 rounded-[10px] border border-[#ececef] bg-[#fafafc] px-3 py-2"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-[12.5px] font-semibold text-[#1d1d1f]">
                        {f.title}
                      </p>
                      <p className="line-clamp-1 text-[11px] text-[#6e6e73]">{f.desc}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onChange(f.toggle(business, true))}
                      className="sa-press inline-flex h-[28px] shrink-0 items-center gap-1 rounded-full bg-[#0066cc] px-2.5 text-[11.5px] font-medium text-white cursor-pointer"
                    >
                      <Plus className="h-3 w-3" />
                      <span>On</span>
                    </button>
                  </div>
                ))}
              </div>
            )}

            {/* Collapsed Other-ICP Features (never deleted, just folded!) */}
            {otherIcpOff.length > 0 && (
              <div className="border-t border-[#ececef] pt-2">
                <button
                  type="button"
                  onClick={() => setShowOtherIcpOff((v) => !v)}
                  className="flex w-full items-center justify-between rounded-[8px] px-2 py-1.5 text-[12px] font-medium text-[#555559] hover:bg-[#f5f5f7] cursor-pointer"
                >
                  <span>
                    {isTent
                      ? `Catering Features (${otherIcpOff.length} collapsed)`
                      : `Tent & Decor Features (${otherIcpOff.length} collapsed)`}
                  </span>
                  <ChevronDown
                    className={`h-3.5 w-3.5 transition-transform ${
                      showOtherIcpOff ? 'rotate-180' : ''
                    }`}
                  />
                </button>
                {showOtherIcpOff && (
                  <div className="mt-1.5 space-y-1.5">
                    {otherIcpOff.map((f) => (
                      <div
                        key={f.id}
                        className="flex items-center justify-between gap-2 rounded-[10px] border border-[#ececef] bg-[#fafafc] px-3 py-2"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-[12.5px] font-semibold text-[#1d1d1f]">
                            {f.title}
                          </p>
                          <p className="line-clamp-1 text-[11px] text-[#6e6e73]">{f.desc}</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => onChange(f.toggle(business, true))}
                          className="sa-press inline-flex h-[28px] shrink-0 items-center gap-1 rounded-full border border-[#d2d2d7] bg-white px-2.5 text-[11.5px] font-medium text-[#1d1d1f] cursor-pointer"
                        >
                          <Plus className="h-3 w-3" />
                          <span>On</span>
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </aside>

        {/* CENTER COLUMN: Live Phone Preview (Fixed in Viewport, Independent Scroll) */}
        <div className="lg:h-full flex flex-col items-center justify-start">
          <div className="mb-1.5 flex items-center gap-2 text-[11.5px] font-medium text-[#6e6e73] shrink-0">
            <span className="h-2 w-2 rounded-full bg-[#167c3b]" />
            <span>Live Customer Phone Preview</span>
          </div>
          <div className="w-full max-w-[390px] flex-1 min-h-0 rounded-[28px] border-[6px] border-[#1d1d1f] bg-[#f5f5f7] shadow-lg overflow-y-auto">
            <LiveSlipCanvas
              business={business}
              editMode={false}
              previewWidth="phone"
              activeTarget={null}
              onSelectTarget={() => {}}
            />
          </div>
        </div>

        {/* RIGHT COLUMN: Enabled / Working Now Features (Independent Scroll) */}
        <aside className="space-y-3 lg:h-full lg:overflow-y-auto lg:pl-1 pb-6">
          <div className="rounded-[16px] border border-[#e0e0e0] bg-white p-4 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <p className="text-[12px] font-semibold uppercase tracking-wide text-[#167c3b]">
                Working Now ({onFeatures.length} Active)
              </p>
              <span className="text-[11px] text-[#6e6e73]">
                Live on customer link
              </span>
            </div>

            {onFeatures.length === 0 ? (
              <div className="rounded-[12px] border border-dashed border-[#d2d2d7] bg-[#fafafc] p-4 text-center text-[12.5px] text-[#6e6e73]">
                No extra add-on features turned on yet. Click <strong>+ On</strong> on the left to enable any feature.
              </div>
            ) : (
              <div className="space-y-2.5">
                {onFeatures.map((f) => (
                  <div
                    key={f.id}
                    className="rounded-[12px] border border-[#167c3b]/30 bg-[#f6fcf8] p-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="h-2 w-2 shrink-0 rounded-full bg-[#167c3b]" />
                          <p className="text-[13px] font-semibold text-[#1d1d1f]">
                            {f.title}
                          </p>
                        </div>
                        <p className="mt-0.5 text-[11.5px] text-[#6e6e73]">{f.desc}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => onChange(f.toggle(business, false))}
                        title="Turn off feature"
                        className="sa-press inline-flex h-[28px] shrink-0 items-center gap-1 rounded-full border border-[#d2d2d7] bg-white px-2.5 text-[11px] font-medium text-[#555559] hover:text-[#b42318] cursor-pointer"
                      >
                        <Power className="h-3 w-3" />
                        <span>Off</span>
                      </button>
                    </div>
                    {renderActiveConfigBody(f.id)}
                  </div>
                ))}
              </div>
            )}
          </div>
        </aside>
      </div>
    </section>
  );
}
