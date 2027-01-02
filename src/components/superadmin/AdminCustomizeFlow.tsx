import { useEffect, useState } from 'react';
import { ChevronDown, Plus, Trash2 } from 'lucide-react';
import { resolveManagePermissions } from '../../lib/managePermissions';
import { resolveSlipSections } from '../../lib/slipSections';
import { resolveSlipTheme } from '../../lib/themes';
import type {
  CatererBusiness,
  ClientReview,
  SlipLanguage,
  ThemeSwatchOption,
  TrustStat,
} from '../../types/menuslip';
import { UnifiedImageInput } from '../UnifiedImageInput';
import { CustomInfoFieldsEditor } from './CustomInfoFieldsEditor';
import { HeaderBrandingCard } from './HeaderBrandingCard';
import { HeaderCredentialsEditor } from './HeaderCredentialsEditor';
import { HeaderCustomButtonsEditor } from './HeaderCustomButtonsEditor';
import { PdfLetterheadEditor } from './PdfLetterheadEditor';
import { SectionCustomizerCard } from './SectionCustomizerCard';

interface AdminCustomizeFlowProps {
  business: CatererBusiness;
  onChange: (next: CatererBusiness) => void;
  onSwitchMenuSubTab?: (tab: 'dishes' | 'bulk') => void;
}

type ChapterId = 'header' | 'menu' | 'pdf' | 'form' | 'trust';

const inputCls =
  'h-[36px] w-full rounded-[9px] border border-[#d2d2d7] bg-white px-2.5 text-[13px] text-[#1d1d1f] focus:border-[#0071e3] focus:outline-none';

function ChapterCard({
  num,
  title,
  subtitle,
  badge,
  open,
  onToggle,
  children,
}: {
  num: string;
  title: string;
  subtitle: string;
  badge?: string;
  open: boolean;
  onToggle: () => void;
  children: React.ReactNode;
}) {
  return (
    <div className="rounded-[18px] border border-[#e0e0e0] bg-white overflow-hidden">
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        className="flex w-full items-center justify-between gap-3 px-5 py-4 text-left hover:bg-[#fafafc] cursor-pointer"
      >
        <div className="flex items-start gap-3 min-w-0">
          <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#1d1d1f] text-[12px] font-semibold text-white">
            {num}
          </span>
          <div className="min-w-0">
            <p className="text-[14.5px] font-semibold text-[#1d1d1f]">{title}</p>
            <p className="mt-0.5 text-[12px] text-[#6e6e73]">{subtitle}</p>
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {badge && (
            <span className="rounded-full bg-[#e8f2ff] px-2.5 py-0.5 text-[11.5px] font-semibold text-[#0066cc]">
              {badge}
            </span>
          )}
          <ChevronDown
            className={`h-4 w-4 text-[#6e6e73] transition-transform ${open ? 'rotate-180' : ''}`}
            aria-hidden="true"
          />
        </div>
      </button>
      {open && (
        <div className="border-t border-[#f0f0f0] p-4 sm:p-5 space-y-2.5 bg-[#fafafc]/60">
          {children}
        </div>
      )}
    </div>
  );
}

function SubSection({
  title,
  hint,
  badge,
  defaultOpen = false,
  children,
}: {
  title: string;
  hint?: string;
  badge?: string;
  defaultOpen?: boolean;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="rounded-[13px] border border-[#e5e5ea] bg-white overflow-hidden">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left hover:bg-[#fafafc] cursor-pointer"
      >
        <div className="min-w-0">
          <p className="text-[13.5px] font-semibold text-[#1d1d1f]">{title}</p>
          {hint && <p className="mt-0.5 text-[11.5px] text-[#6e6e73]">{hint}</p>}
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {badge && (
            <span className="rounded-full bg-[#f5f5f7] px-2 py-0.5 text-[11px] font-semibold text-[#424245]">
              {badge}
            </span>
          )}
          <ChevronDown
            className={`h-4 w-4 text-[#6e6e73] transition-transform ${open ? 'rotate-180' : ''}`}
            aria-hidden="true"
          />
        </div>
      </button>
      {open && <div className="border-t border-[#f0f0f0] p-4 space-y-3">{children}</div>}
    </div>
  );
}

export function AdminCustomizeFlow({
  business,
  onChange,
  onSwitchMenuSubTab,
}: AdminCustomizeFlowProps) {
  const isTentDecor = (business.businessType ?? 'catering') === 'tent-decor';
  const [openChapter, setOpenChapter] = useState<ChapterId | null>(null);
  const [presetDraft, setPresetDraft] = useState(() =>
    (business.presetFunctionLabels ?? []).join(', ')
  );

  useEffect(() => {
    setPresetDraft((business.presetFunctionLabels ?? []).join(', '));
  }, [business.slug]);

  const toggleChapter = (id: ChapterId) =>
    setOpenChapter((prev) => (prev === id ? null : id));

  const resolvedTheme = resolveSlipTheme(
    business.themePreset,
    business.customAccent
  );
  const resolvedSections = resolveSlipSections(business.slipSections);
  const previewCredentials = (business.headerCredentials ?? []).filter((c) =>
    c.label.trim()
  );
  const previewLinks = (business.headerCustomButtons ?? []).filter((l) =>
    l.label.trim()
  );
  const previewTagline = (business.headerTagline ?? '').trim();
  const previewLinksStyle =
    business.headerLinksStyle ?? (previewLinks.length > 0 ? 'inline' : 'sheet');
  const previewStripText = (() => {
    if (!resolvedSections.showCredentialsStrip) return '';
    if (previewCredentials.length > 0) {
      const shown = previewCredentials.slice(0, 3).map((c) => c.label.trim());
      const rest = previewCredentials.length - shown.length;
      return rest > 0 ? `${shown.join(' · ')} +${rest}` : shown.join(' · ');
    }
    if (previewTagline) return previewTagline;
    if (previewLinksStyle === 'sheet' && previewLinks.length > 0) {
      const shown = previewLinks.slice(0, 3).map((l) => l.label.trim());
      const rest = previewLinks.length - shown.length;
      return rest > 0 ? `${shown.join(' · ')} +${rest}` : shown.join(' · ');
    }
    return '';
  })();

  const updateStat = (idx: number, patch: Partial<TrustStat>) => {
    const next = [...(business.trustStats ?? [])];
    next[idx] = { ...next[idx], ...patch };
    onChange({ ...business, trustStats: next });
  };

  const updateReview = (idx: number, patch: Partial<ClientReview>) => {
    const next = [...(business.clientReviews ?? [])];
    next[idx] = { ...next[idx], ...patch };
    onChange({ ...business, clientReviews: next });
  };

  const updateSwatch = (idx: number, patch: Partial<ThemeSwatchOption>) => {
    const next = [...(business.themeSwatches ?? [])];
    next[idx] = { ...next[idx], ...patch };
    onChange({ ...business, themeSwatches: next });
  };

  const headerCount = [
    business.brandLogoUrl ? '1' : '',
    previewCredentials.length > 0 ? '1' : '',
    previewLinks.length > 0 ? '1' : '',
    business.headerBannerUrl ? '1' : '',
  ].filter(Boolean).length;

  const cateringCount = [
    business.enableLinearWeddingFlow,
    business.enableMultiFunctionMenus,
    business.allowMultiPackageSelect,
    business.strictPackageMinGuests,
    business.allowPerCategoryCustomDishes,
    business.showPackageInclusionsInline,
    business.enablePackageCompare,
  ].filter(Boolean).length;

  const tentCount = [
    business.enableEventDaysMultiplier,
    business.enableThemeSwatches,
  ].filter(Boolean).length;

  const menuCount =
    (business.enableDishImages ? 1 : 0) +
    (business.isPureVeg ? 1 : 0) +
    (business.allowSplitDietGuests ? 1 : 0) +
    cateringCount +
    tentCount;

  const pdfBadge = business.enablePdfSlip
    ? `PDF ON · ${business.pdfLetterhead?.showQrCode === false ? 'No QR' : 'QR ON'}`
    : 'PDF Off';

  const formFieldCount = (business.customerFormConfig?.fields ?? []).filter(
    (f) => f.enabled
  ).length;

  const resolvedPerms = resolveManagePermissions(business.managePermissions);
  const permCount = Object.values(resolvedPerms).filter(Boolean).length;
  const trustExtrasCount = [
    business.enableTrustProof,
    business.showBookingTerms,
    business.enableAdvanceUpi,
  ].filter(Boolean).length;

  const previewDietLabel =
    (business.dietOptionLabel ?? '').trim() ||
    (business.slipLanguage === 'hi' ? 'जैन' : 'Jain');

  return (
    <div className="space-y-3">
      {/* Business Type Switcher */}
      <div className="rounded-[18px] border border-[#e0e0e0] bg-white p-5 space-y-3">
        <div>
          <p className="text-[14px] font-semibold text-[#1d1d1f]">Business Type</p>
          <p className="mt-0.5 text-[12px] text-[#7a7a7a]">
            Everything below is neatly collapsed — open only the section you want to adjust.
          </p>
        </div>
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          {(
            [
              {
                id: 'catering' as const,
                title: 'Catering Business',
                desc: 'Per-plate packages, bulk food, Veg/Jain filters & guest counters',
              },
              {
                id: 'tent-decor' as const,
                title: 'Tent & Decoration',
                desc: 'Setup photo slider, decor designs, custom sizes & inquiry form',
              },
            ]
          ).map((opt) => {
            const active = (business.businessType ?? 'catering') === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => {
                  if (opt.id === 'tent-decor') {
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
                    onSwitchMenuSubTab?.('bulk');
                  } else {
                    onChange({ ...business, businessType: 'catering' });
                  }
                }}
                className={`rounded-[14px] p-3.5 text-left cursor-pointer transition-colors ${
                  active
                    ? 'border-2 border-[#0071e3] bg-white'
                    : 'border border-[#e0e0e0] bg-[#fafafc]'
                }`}
              >
                <p className="text-[14px] font-semibold text-[#1d1d1f]">{opt.title}</p>
                <p className="mt-1 text-[12px] leading-[1.35] text-[#6e6e73]">
                  {opt.desc}
                </p>
              </button>
            );
          })}
        </div>
      </div>

      {/* 1. HEADER, LOGO, LICENSES & SOCIAL LINKS */}
      <ChapterCard
        num="1"
        title="Header, Logo, Licenses & Social Links"
        subtitle="Logo, tagline, FSSAI / MSME numbers, Instagram / Maps links & cover banner."
        badge={headerCount > 0 ? `${headerCount} set` : undefined}
        open={openChapter === 'header'}
        onToggle={() => toggleChapter('header')}
      >
        <SubSection
          title="Logo & Brand Display"
          hint="Upload logo and choose logo + name layout."
          badge={business.brandLogoUrl ? 'Logo set' : undefined}
        >
          <HeaderBrandingCard
            value={{
              brandName: business.brandName,
              city: business.city,
              brandLogoUrl: business.brandLogoUrl,
              headerBrandDisplay: business.headerBrandDisplay,
              headerLogoSize: business.headerLogoSize,
            }}
            onChange={(patch) => onChange({ ...business, ...patch })}
            showCityInHeader={resolvedSections.showCityInHeader}
            previewSurface={resolvedTheme.slipSurface}
            previewInk={resolvedTheme.inkPrimary}
            previewSubInk={resolvedTheme.inkSecondary}
            previewBorder={resolvedTheme.slipBorder}
            previewAccent={resolvedTheme.accent}
            previewStripText={previewStripText}
            previewHasCredentials={previewCredentials.length > 0}
          />
        </SubSection>

        <SubSection
          title="Tagline & Licenses (FSSAI / MSME)"
          hint="Shown in slip header and also printed on A4 PDF letterhead."
          badge={previewCredentials.length > 0 ? `${previewCredentials.length} added` : undefined}
        >
          <HeaderCredentialsEditor
            tagline={business.headerTagline}
            onChangeTagline={(nextTagline) =>
              onChange({ ...business, headerTagline: nextTagline })
            }
            credentials={business.headerCredentials}
            onChange={(nextCreds) =>
              onChange({ ...business, headerCredentials: nextCreds })
            }
          />
        </SubSection>

        <SubSection
          title="Social, Maps & Brochure Links"
          hint="Instagram, Google Maps, Website or YouTube buttons."
          badge={previewLinks.length > 0 ? `${previewLinks.length} links` : undefined}
        >
          <HeaderCustomButtonsEditor
            buttons={business.headerCustomButtons}
            onChange={(nextButtons) =>
              onChange({ ...business, headerCustomButtons: nextButtons })
            }
            linksStyle={previewLinksStyle}
            onChangeLinksStyle={(nextStyle) =>
              onChange({ ...business, headerLinksStyle: nextStyle })
            }
          />
        </SubSection>

        <SubSection
          title="Profile Cover Banner"
          hint="Optional hero image behind profile header (great for Tent & Decor)."
          badge={business.headerBannerUrl ? 'Set' : undefined}
        >
          <UnifiedImageInput
            label="Header Cover Banner URL or Upload"
            value={business.headerBannerUrl ?? ''}
            onChange={(url) => onChange({ ...business, headerBannerUrl: url })}
          />
        </SubSection>
      </ChapterCard>

      {/* 2. MENU RULES, DIET, GUESTS & EVENT OPTIONS */}
      <ChapterCard
        num="2"
        title="Menu Rules, Diet, Guests & Event Options"
        subtitle={
          isTentDecor
            ? 'Photos, language, multi-day rental pricing & colour/decor swatches.'
            : 'Photos, Veg/Jain tags, guests, multi-function tabs, combined packages & custom dishes.'
        }
        badge={menuCount > 0 ? `${menuCount} active` : undefined}
        open={openChapter === 'menu'}
        onToggle={() => toggleChapter('menu')}
      >
        <SubSection
          title="Photos, Diet, Guest Count & Language"
          hint="Item photos, Pure Veg / Marwadi / Jain tab, default guests & slip language."
          badge={business.enableDishImages ? 'Photos ON' : undefined}
        >
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <label className="flex items-start gap-2.5 rounded-[12px] border border-[#ececef] bg-[#fafafc] p-3 cursor-pointer">
              <input
                type="checkbox"
                checked={Boolean(business.enableDishImages)}
                onChange={(e) =>
                  onChange({ ...business, enableDishImages: e.target.checked })
                }
                className="mt-0.5 h-4 w-4 shrink-0 accent-[#0066cc]"
              />
              <span>
                <span className="block text-[13px] font-semibold text-[#1d1d1f]">
                  Item &amp; Category Photos
                </span>
                <span className="block text-[11.5px] text-[#6e6e73]">
                  Show thumbnails on the slip and inside downloaded PDFs.
                </span>
              </span>
            </label>

            {!isTentDecor && (
              <label className="flex items-start gap-2.5 rounded-[12px] border border-[#ececef] bg-[#fafafc] p-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(business.allowSplitDietGuests)}
                  onChange={(e) =>
                    onChange({
                      ...business,
                      allowSplitDietGuests: e.target.checked,
                    })
                  }
                  className="mt-0.5 h-4 w-4 shrink-0 accent-[#0066cc]"
                />
                <span>
                  <span className="block text-[13px] font-semibold text-[#1d1d1f]">
                    Separate Veg &amp; Non-Veg Guest Count
                  </span>
                  <span className="block text-[11.5px] text-[#6e6e73]">
                    Let clients enter Veg + Non-Veg plates separately.
                  </span>
                </span>
              </label>
            )}
          </div>

          <div className="grid grid-cols-1 gap-3 pt-2 sm:grid-cols-2">
            {!isTentDecor && (
              <div className="sm:col-span-2 rounded-[12px] border border-[#ececef] bg-[#fafafc] p-3 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="text-[13px] font-semibold text-[#1d1d1f]">
                    Special Diet Tab Label
                  </label>
                  <span className="rounded-[6px] border border-[#e0e0e0] bg-white px-2 py-0.5 text-[11px] text-[#555559]">
                    Preview: Veg | <strong className="text-[#0071e3]">{previewDietLabel}</strong>
                  </span>
                </div>
                <input
                  type="text"
                  maxLength={32}
                  placeholder="Default: Jain (or type Marwadi, Sattvik...)"
                  value={business.dietOptionLabel ?? ''}
                  onChange={(e) =>
                    onChange({ ...business, dietOptionLabel: e.target.value })
                  }
                  className="h-[36px] w-full max-w-[320px] rounded-[9px] border border-[#d2d2d7] bg-white px-3 text-[13px] text-[#1d1d1f]"
                />
              </div>
            )}

            <div className="divide-y divide-[#f0f0f0] rounded-[12px] border border-[#ececef] bg-[#fafafc]">
              {!isTentDecor && (
                <label className="flex items-center justify-between gap-3 px-3 py-2.5 cursor-pointer">
                  <span className="text-[13px] font-medium text-[#1d1d1f]">
                    Pure Veg Menu Only
                  </span>
                  <input
                    type="checkbox"
                    checked={Boolean(business.isPureVeg)}
                    onChange={(e) =>
                      onChange({ ...business, isPureVeg: e.target.checked })
                    }
                    className="h-4 w-4 accent-[#0066cc]"
                  />
                </label>
              )}
              <label className="flex items-center justify-between gap-3 px-3 py-2.5 cursor-pointer">
                <span className="text-[13px] font-medium text-[#1d1d1f]">
                  Lock Minimum Guests
                </span>
                <input
                  type="checkbox"
                  checked={Boolean(business.lockMinGuests)}
                  onChange={(e) =>
                    onChange({ ...business, lockMinGuests: e.target.checked })
                  }
                  className="h-4 w-4 accent-[#0066cc]"
                />
              </label>
              <div className="flex items-center justify-between gap-3 px-3 py-2.5">
                <span className="text-[13px] font-medium text-[#1d1d1f]">
                  Default Guest Count
                </span>
                <input
                  type="number"
                  min={1}
                  max={2000}
                  value={business.defaultGuestCount ?? 50}
                  onChange={(e) => {
                    const parsed = Number.parseInt(e.target.value, 10);
                    onChange({
                      ...business,
                      defaultGuestCount: Number.isFinite(parsed)
                        ? Math.max(1, Math.min(2000, parsed))
                        : 50,
                    });
                  }}
                  className="h-[34px] w-[78px] rounded-[8px] border border-[#d2d2d7] bg-white px-2 text-center text-[13px] font-semibold tabular-nums"
                />
              </div>
            </div>

            <div className="rounded-[12px] border border-[#ececef] bg-[#fafafc] p-3 flex flex-col justify-between gap-2">
              <div>
                <p className="text-[13px] font-medium text-[#1d1d1f]">Slip Language</p>
                <p className="text-[11px] text-[#6e6e73]">
                  Buttons &amp; customer-facing labels
                </p>
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {(
                  [
                    { id: 'en', label: 'English' },
                    { id: 'hinglish', label: 'Hinglish' },
                    { id: 'hi', label: 'हिन्दी' },
                  ] as Array<{ id: SlipLanguage; label: string }>
                ).map((lang) => {
                  const active = (business.slipLanguage ?? 'en') === lang.id;
                  return (
                    <button
                      key={lang.id}
                      type="button"
                      onClick={() => onChange({ ...business, slipLanguage: lang.id })}
                      className={`h-[34px] rounded-[8px] text-[12.5px] font-medium cursor-pointer ${
                        active
                          ? 'bg-[#0071e3] text-white'
                          : 'border border-[#d2d2d7] bg-white text-[#1d1d1f]'
                      }`}
                    >
                      {lang.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </SubSection>

        <SubSection
          title="Catering & Package Options"
          hint="Multi-function tabs, combine 2+ packages, custom add-on dish boxes & compare."
          badge={cateringCount > 0 ? `${cateringCount} on` : undefined}
        >
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <label className="flex items-start gap-2.5 rounded-[12px] border border-[#0071e3]/35 bg-[#f5f9ff] p-3 cursor-pointer sm:col-span-2">
              <input
                type="checkbox"
                checked={Boolean(business.enableLinearWeddingFlow)}
                onChange={(e) =>
                  onChange({
                    ...business,
                    enableLinearWeddingFlow: e.target.checked,
                  })
                }
                className="mt-0.5 h-4 w-4 shrink-0 accent-[#0066cc]"
              />
              <span>
                <span className="block text-[13px] font-semibold text-[#1d1d1f]">
                  Simple Day-by-Day Wedding Scroll Flow (Tier-2 / Tier-3 Mode)
                </span>
                <span className="block text-[11.5px] text-[#555559]">
                  Replaces Multi-Function tabs &amp; Package grid with a diary-style scroll list: Day 1 (Date) → tap Meals (Breakfast, Lunch, Dinner) with per-meal Guests &amp; dishes → + Add Next Day.
                </span>
              </span>
            </label>

            {!business.enableLinearWeddingFlow && (
            <div className="rounded-[12px] border border-[#ececef] bg-[#fafafc] p-3 space-y-2 sm:col-span-2">
              <label className="flex items-start gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(business.enableMultiFunctionMenus)}
                  onChange={(e) =>
                    onChange({
                      ...business,
                      enableMultiFunctionMenus: e.target.checked,
                    })
                  }
                  className="mt-0.5 h-4 w-4 shrink-0 accent-[#0066cc]"
                />
                <span>
                  <span className="block text-[13px] font-semibold text-[#1d1d1f]">
                    Separate Menus per Event / Day (Breakfast, Lunch, Haldi...)
                  </span>
                  <span className="block text-[11.5px] text-[#6e6e73]">
                    Customer selects separate menus for each meal or event tab.
                  </span>
                </span>
              </label>

              {business.enableMultiFunctionMenus && (
                <div className="pl-6 space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[11.5px] font-medium text-[#555559]">
                      Pre-defined Function Tabs (optional)
                    </span>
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
                    placeholder="Breakfast, Lunch, Hi-Tea, Dinner, Haldi, Mehndi..."
                    className={inputCls}
                  />
                </div>
              )}
            </div>
            )}

            {!business.enableMultiFunctionMenus && (
              <label className="flex items-start gap-2.5 rounded-[12px] border border-[#ececef] bg-[#fafafc] p-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(business.allowMultiSession)}
                  onChange={(e) =>
                    onChange({
                      ...business,
                      allowMultiSession: e.target.checked,
                    })
                  }
                  className="mt-0.5 h-4 w-4 shrink-0 accent-[#0066cc]"
                />
                <span>
                  <span className="block text-[13px] font-semibold text-[#1d1d1f]">
                    Simple Extra Function Notes
                  </span>
                  <span className="block text-[11.5px] text-[#6e6e73]">
                    Quick date &amp; guest note inside Review &amp; Send.
                  </span>
                </span>
              </label>
            )}

            <label className="flex items-start gap-2.5 rounded-[12px] border border-[#ececef] bg-[#fafafc] p-3 cursor-pointer">
              <input
                type="checkbox"
                checked={Boolean(business.allowMultiPackageSelect)}
                onChange={(e) =>
                  onChange({
                    ...business,
                    allowMultiPackageSelect: e.target.checked,
                  })
                }
                className="mt-0.5 h-4 w-4 shrink-0 accent-[#0066cc]"
              />
              <span>
                <span className="block text-[13px] font-semibold text-[#1d1d1f]">
                  Combine 2+ Packages Together
                </span>
                <span className="block text-[11.5px] text-[#6e6e73]">
                  Let clients pick multiple packages inside one event.
                </span>
              </span>
            </label>

            {business.packages.length > 0 && (
              <div className="rounded-[12px] border border-[#ececef] bg-[#fafafc] p-3 space-y-2.5 sm:col-span-2">
                <label className="flex items-start gap-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(business.strictPackageMinGuests)}
                    onChange={(e) =>
                      onChange({
                        ...business,
                        strictPackageMinGuests: e.target.checked,
                      })
                    }
                    className="mt-0.5 h-4 w-4 shrink-0 accent-[#0066cc]"
                  />
                  <span>
                    <span className="block text-[13px] font-semibold text-[#1d1d1f]">
                      Lock Packages Below Min Guests (e.g. 200+ Only)
                    </span>
                    <span className="block text-[11.5px] text-[#6e6e73]">
                      Packages stay visible, but remain locked until Guests reach each package&apos;s Min Guests. Smaller events auto-select an open / Custom package.
                    </span>
                  </span>
                </label>

                {business.strictPackageMinGuests && (
                  <div className="pl-6 space-y-2.5">
                    <input
                      type="text"
                      maxLength={180}
                      placeholder="Optional notice (e.g. Min 200 guests required for fixed packages — pick Complete Custom Menu below 200)"
                      value={business.packageGuestLockNote ?? ''}
                      onChange={(e) =>
                        onChange({
                          ...business,
                          packageGuestLockNote: e.target.value,
                        })
                      }
                      className={inputCls}
                    />

                    <div className="rounded-[10px] border border-[#e5e5ea] bg-white p-2.5 space-y-1.5">
                      <p className="text-[11.5px] font-semibold text-[#424245]">
                        Quick Min Guests per Package (set Custom package to 1, others to 200):
                      </p>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                        {business.packages.map((pkg, pIdx) => (
                          <div
                            key={pkg.id}
                            className="flex items-center justify-between gap-2 rounded-[8px] border border-[#ececef] bg-[#fafafc] px-2.5 py-1.5"
                          >
                            <span className="truncate text-[12px] font-medium text-[#1d1d1f]">
                              {pkg.name}
                            </span>
                            <input
                              type="number"
                              min={1}
                              max={2000}
                              value={pkg.minGuests}
                              onChange={(e) => {
                                const parsed = Number.parseInt(e.target.value, 10);
                                const nextMin = Number.isFinite(parsed)
                                  ? Math.max(1, Math.min(2000, parsed))
                                  : 1;
                                const nextPkgs = business.packages.map((p, idx) =>
                                  idx === pIdx ? { ...p, minGuests: nextMin } : p
                                );
                                onChange({ ...business, packages: nextPkgs });
                              }}
                              className="h-[28px] w-[66px] shrink-0 rounded-[6px] border border-[#d2d2d7] bg-white px-1.5 text-center text-[12px] font-semibold tabular-nums"
                            />
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}

            {business.packages.length > 0 && (
              <>
                <label className="flex items-start gap-2.5 rounded-[12px] border border-[#ececef] bg-[#fafafc] p-3 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(business.showPackageInclusionsInline)}
                    onChange={(e) =>
                      onChange({
                        ...business,
                        showPackageInclusionsInline: e.target.checked,
                      })
                    }
                    className="mt-0.5 h-4 w-4 shrink-0 accent-[#0066cc]"
                  />
                  <span>
                    <span className="block text-[13px] font-semibold text-[#1d1d1f]">
                      Show Package Inclusions on Cards
                    </span>
                    <span className="block text-[11.5px] text-[#6e6e73]">
                      Show included &amp; extra points below cards.
                    </span>
                  </span>
                </label>

                <label className="flex items-start gap-2.5 rounded-[12px] border border-[#ececef] bg-[#fafafc] p-3 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(business.enablePackageCompare)}
                    onChange={(e) =>
                      onChange({
                        ...business,
                        enablePackageCompare: e.target.checked,
                      })
                    }
                    className="mt-0.5 h-4 w-4 shrink-0 accent-[#0066cc]"
                  />
                  <span>
                    <span className="block text-[13px] font-semibold text-[#1d1d1f]">
                      Compare Packages Button
                    </span>
                    <span className="block text-[11.5px] text-[#6e6e73]">
                      Side-by-side rates &amp; slot limits modal.
                    </span>
                  </span>
                </label>

                <div className="rounded-[12px] border border-[#ececef] bg-[#fafafc] p-3 space-y-2 sm:col-span-2">
                  <label className="flex items-start gap-2.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(business.allowPerCategoryCustomDishes)}
                      onChange={(e) =>
                        onChange({
                          ...business,
                          allowPerCategoryCustomDishes: e.target.checked,
                        })
                      }
                      className="mt-0.5 h-4 w-4 shrink-0 accent-[#0066cc]"
                    />
                    <span>
                      <span className="block text-[13px] font-semibold text-[#1d1d1f]">
                        Allow Extra Custom Dish Inside Each Category
                      </span>
                      <span className="block text-[11.5px] text-[#6e6e73]">
                        Adds &ldquo;+ Add extra item&rdquo; inside every open category.
                      </span>
                    </span>
                  </label>
                  {business.allowPerCategoryCustomDishes && (
                    <div className="flex flex-wrap gap-1.5 pl-6">
                      {business.packages.map((pkg) => {
                        const selected = (
                          business.customDishPackageIds ?? []
                        ).includes(pkg.id);
                        return (
                          <button
                            key={pkg.id}
                            type="button"
                            onClick={() => {
                              const prev = business.customDishPackageIds ?? [];
                              const next = selected
                                ? prev.filter((id) => id !== pkg.id)
                                : [...prev, pkg.id];
                              onChange({
                                ...business,
                                customDishPackageIds: next,
                              });
                            }}
                            className={`rounded-full border px-2.5 py-1 text-[11.5px] font-medium cursor-pointer ${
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
                  )}
                </div>
              </>
            )}
          </div>
        </SubSection>

        <SubSection
          title="Tent, Rental & Decor Options"
          hint="Multi-day rental pricing & visual colour/decor swatches."
          badge={tentCount > 0 ? `${tentCount} on` : undefined}
        >
          <label className="flex items-start gap-2.5 rounded-[12px] border border-[#ececef] bg-[#fafafc] p-3 cursor-pointer">
            <input
              type="checkbox"
              checked={Boolean(business.enableEventDaysMultiplier)}
              onChange={(e) =>
                onChange({
                  ...business,
                  enableEventDaysMultiplier: e.target.checked,
                })
              }
              className="mt-0.5 h-4 w-4 shrink-0 accent-[#0066cc]"
            />
            <span>
              <span className="block text-[13px] font-semibold text-[#1d1d1f]">
                Multi-Day Rental Multiplier
              </span>
              <span className="block text-[11.5px] text-[#6e6e73]">
                Multiply daily rental rates by number of Event Days.
              </span>
            </span>
          </label>

          <div className="rounded-[12px] border border-[#ececef] bg-[#fafafc] p-3 space-y-2.5">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={Boolean(business.enableThemeSwatches)}
                onChange={(e) =>
                  onChange({
                    ...business,
                    enableThemeSwatches: e.target.checked,
                  })
                }
                className="h-4 w-4 accent-[#0066cc]"
              />
              <span className="text-[13px] font-semibold text-[#1d1d1f]">
                Visual Colour / Decor Swatches
              </span>
            </label>
            {business.enableThemeSwatches && (
              <div className="space-y-2.5 pt-1">
                {(business.themeSwatches ?? []).map((sw, idx) => (
                  <div
                    key={sw.id}
                    className="rounded-[10px] border border-[#e5e5ea] bg-white p-2.5 space-y-2"
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        type="color"
                        value={sw.primaryHex}
                        onChange={(e) =>
                          updateSwatch(idx, { primaryHex: e.target.value })
                        }
                        className="h-[34px] w-[42px] rounded-[7px] border border-[#d2d2d7] bg-white p-0.5 cursor-pointer"
                      />
                      <input
                        type="color"
                        value={sw.secondaryHex || sw.primaryHex}
                        onChange={(e) =>
                          updateSwatch(idx, { secondaryHex: e.target.value })
                        }
                        className="h-[34px] w-[42px] rounded-[7px] border border-[#d2d2d7] bg-white p-0.5 cursor-pointer"
                      />
                      <input
                        type="text"
                        maxLength={48}
                        placeholder="Swatch name (e.g. Pista & Fawn)"
                        value={sw.label}
                        onChange={(e) =>
                          updateSwatch(idx, { label: e.target.value })
                        }
                        className={`${inputCls} flex-1 min-w-[140px]`}
                      />
                      <button
                        type="button"
                        onClick={() =>
                          onChange({
                            ...business,
                            themeSwatches: (business.themeSwatches ?? []).filter(
                              (_, i) => i !== idx
                            ),
                          })
                        }
                        className="p-1.5 text-[#d70015] cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <UnifiedImageInput
                      label="Real Setup Photo (optional)"
                      value={sw.photoUrl ?? ''}
                      onChange={(url) => updateSwatch(idx, { photoUrl: url })}
                    />
                  </div>
                ))}
                {(business.themeSwatches?.length ?? 0) < 12 && (
                  <button
                    type="button"
                    onClick={() =>
                      onChange({
                        ...business,
                        themeSwatches: [
                          ...(business.themeSwatches ?? []),
                          {
                            id: `sw-${Date.now().toString(36)}`,
                            label: '',
                            primaryHex: '#93C572',
                            secondaryHex: '#E5AA70',
                          },
                        ],
                      })
                    }
                    className="inline-flex items-center gap-1 text-[12px] font-semibold text-[#0071e3] cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5" /> Add Colour Swatch
                  </button>
                )}
              </div>
            )}
          </div>
        </SubSection>
      </ChapterCard>

      {/* 3. A4 PDF LETTERHEAD, LIVE QR CODE & WHATSAPP SLIP */}
      <ChapterCard
        num="3"
        title="A4 PDF Letterhead, QR Code & WhatsApp Slip"
        subtitle="Enable PDF downloads + customize letterhead phones, office address, scannable QR code, social handles & watermark."
        badge={pdfBadge}
        open={openChapter === 'pdf'}
        onToggle={() => toggleChapter('pdf')}
      >
        <SubSection
          title="PDF Download, Language & Post-Send Card"
          hint="Turn on Branded PDF + Menu Code, Regional script rendering & confirmation badge."
          badge={business.enablePdfSlip ? 'ON' : 'OFF'}
        >
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <label className="flex items-start gap-2.5 rounded-[12px] border border-[#ececef] bg-[#fafafc] p-3 cursor-pointer">
              <input
                type="checkbox"
                checked={Boolean(business.enablePdfSlip)}
                onChange={(e) =>
                  onChange({ ...business, enablePdfSlip: e.target.checked })
                }
                className="mt-0.5 h-4 w-4 shrink-0 accent-[#0066cc]"
              />
              <span>
                <span className="block text-[13px] font-semibold text-[#1d1d1f]">
                  Branded A4 PDF + Slip Code
                </span>
                <span className="block text-[11.5px] text-[#6e6e73]">
                  Clients download A4 letterhead PDF &amp; send short code on WhatsApp.
                </span>
              </span>
            </label>

            <label className="flex items-start gap-2.5 rounded-[12px] border border-[#ececef] bg-[#fafafc] p-3 cursor-pointer">
              <input
                type="checkbox"
                checked={Boolean(business.enableHindiPdf)}
                onChange={(e) =>
                  onChange({ ...business, enableHindiPdf: e.target.checked })
                }
                className="mt-0.5 h-4 w-4 shrink-0 accent-[#0066cc]"
              />
              <span>
                <span className="block text-[13px] font-semibold text-[#1d1d1f]">
                  Regional Language PDF (Hindi / Gujarati...)
                </span>
                <span className="block text-[11.5px] text-[#6e6e73]">
                  Enable crisp Indian script text rendering inside downloaded PDFs.
                </span>
              </span>
            </label>

            <div className="rounded-[12px] border border-[#ececef] bg-[#fafafc] p-3 space-y-2 sm:col-span-2">
              <label className="flex items-start gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(business.enableBookingConfirmation)}
                  onChange={(e) =>
                    onChange({
                      ...business,
                      enableBookingConfirmation: e.target.checked,
                    })
                  }
                  className="mt-0.5 h-4 w-4 shrink-0 accent-[#0066cc]"
                />
                <span>
                  <span className="block text-[13px] font-semibold text-[#1d1d1f]">
                    Post-Send Confirmation Card
                  </span>
                  <span className="block text-[11.5px] text-[#6e6e73]">
                    Show reference number &amp; callback badge after inquiry send.
                  </span>
                </span>
              </label>
              {business.enableBookingConfirmation && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pl-6">
                  <input
                    type="text"
                    maxLength={80}
                    placeholder="Response badge (e.g. Replies in 30 mins)"
                    value={business.responseSlaLabel ?? ''}
                    onChange={(e) =>
                      onChange({ ...business, responseSlaLabel: e.target.value })
                    }
                    className={inputCls}
                  />
                  <input
                    type="text"
                    maxLength={300}
                    placeholder="Message shown after inquiry sent"
                    value={business.confirmationNote ?? ''}
                    onChange={(e) =>
                      onChange({ ...business, confirmationNote: e.target.value })
                    }
                    className={inputCls}
                  />
                </div>
              )}
            </div>
          </div>
        </SubSection>

        <SubSection
          title="Letterhead Styling, Phones, Address, Live QR & Watermark"
          hint="Customize brand color, serif/sans font, phones, office address, scannable QR code & social handles."
          badge={business.pdfLetterhead?.showQrCode === false ? 'Custom' : 'QR ON'}
        >
          <PdfLetterheadEditor business={business} onChange={onChange} embedded />
        </SubSection>
      </ChapterCard>

      {/* 4. CUSTOMER INFO FORM & SHOW / HIDE SECTIONS */}
      <ChapterCard
        num="4"
        title="Customer Info Form & Show/Hide Page Sections"
        subtitle="Customize fields customer fills (Name, Mobile, Date, Venue) and toggle page blocks."
        badge={`${formFieldCount} fields`}
        open={openChapter === 'form'}
        onToggle={() => toggleChapter('form')}
      >
        <SubSection
          title="Customer Information Form Builder"
          hint="Control field order, required toggles, dropdowns & default expand/collapse."
          badge={`${formFieldCount} on`}
        >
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
        </SubSection>

        <SubSection
          title="Page Visibility & Layout Presets"
          hint="Quick presets or turn Header, Guest Count, Packages, Search & Bottom Bar on/off."
        >
          <SectionCustomizerCard
            embedded
            hideHeaderEditors
            hideDietAndGuests
            slipSections={business.slipSections}
            onChange={(nextSections) =>
              onChange({ ...business, slipSections: nextSections })
            }
            options={{
              whatsappNumber: business.whatsappNumber,
              displayPhone: business.displayPhone,
            }}
          />
        </SubSection>
      </ChapterCard>

      {/* 5. TRUST PROOF, BOOKING TERMS, ADVANCE UPI & /manage ACCESS */}
      <ChapterCard
        num="5"
        title="Trust Proof, Terms, Advance UPI & /manage Access"
        subtitle="Google Maps, reviews, Included vs Extra terms, advance payment QR & client portal access."
        badge={`${permCount} /manage · ${trustExtrasCount} extras`}
        open={openChapter === 'trust'}
        onToggle={() => toggleChapter('trust')}
      >
        <SubSection
          title="Trust Proof: Maps, Reel, Stats & Reviews"
          hint="Add Google Maps link, reel video, experience badges & client reviews."
          badge={business.enableTrustProof ? 'ON' : undefined}
        >
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={Boolean(business.enableTrustProof)}
              onChange={(e) =>
                onChange({ ...business, enableTrustProof: e.target.checked })
              }
              className="h-4 w-4 accent-[#0066cc]"
            />
            <span className="text-[13px] font-semibold text-[#1d1d1f]">
              Show Trust Proof Block
            </span>
          </label>
          {business.enableTrustProof && (
            <div className="space-y-3 pt-1">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <input
                  type="url"
                  maxLength={500}
                  placeholder="Google Maps link"
                  value={business.googleMapsUrl ?? ''}
                  onChange={(e) =>
                    onChange({ ...business, googleMapsUrl: e.target.value })
                  }
                  className={inputCls}
                />
                <input
                  type="url"
                  maxLength={500}
                  placeholder="Video / Reel URL"
                  value={business.videoReelUrl ?? ''}
                  onChange={(e) =>
                    onChange({ ...business, videoReelUrl: e.target.value })
                  }
                  className={inputCls}
                />
                <input
                  type="text"
                  maxLength={60}
                  placeholder="Reel Button Label"
                  value={business.videoReelLabel ?? ''}
                  onChange={(e) =>
                    onChange({ ...business, videoReelLabel: e.target.value })
                  }
                  className={inputCls}
                />
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-[12px] font-medium text-[#424245]">
                    Trust Badges (e.g. 18+ Years)
                  </span>
                  {(business.trustStats?.length ?? 0) < 4 && (
                    <button
                      type="button"
                      onClick={() =>
                        onChange({
                          ...business,
                          trustStats: [
                            ...(business.trustStats ?? []),
                            { value: '', label: '' },
                          ],
                        })
                      }
                      className="inline-flex items-center gap-1 text-[11.5px] font-semibold text-[#0071e3] cursor-pointer"
                    >
                      <Plus className="h-3 w-3" /> Add Stat
                    </button>
                  )}
                </div>
                {(business.trustStats ?? []).map((st, idx) => (
                  <div key={idx} className="flex items-center gap-2">
                    <input
                      type="text"
                      maxLength={24}
                      placeholder="18+ Years"
                      value={st.value}
                      onChange={(e) => updateStat(idx, { value: e.target.value })}
                      className={`${inputCls} max-w-[120px]`}
                    />
                    <input
                      type="text"
                      maxLength={40}
                      placeholder="Experience"
                      value={st.label}
                      onChange={(e) => updateStat(idx, { label: e.target.value })}
                      className={inputCls}
                    />
                    <button
                      type="button"
                      onClick={() =>
                        onChange({
                          ...business,
                          trustStats: (business.trustStats ?? []).filter(
                            (_, i) => i !== idx
                          ),
                        })
                      }
                      className="p-1.5 text-[#d70015] cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-[12px] font-medium text-[#424245]">
                    Client Reviews
                  </span>
                  {(business.clientReviews?.length ?? 0) < 6 && (
                    <button
                      type="button"
                      onClick={() =>
                        onChange({
                          ...business,
                          clientReviews: [
                            ...(business.clientReviews ?? []),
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
                      className="inline-flex items-center gap-1 text-[11.5px] font-semibold text-[#0071e3] cursor-pointer"
                    >
                      <Plus className="h-3 w-3" /> Add Review
                    </button>
                  )}
                </div>
                {(business.clientReviews ?? []).map((rev, idx) => (
                  <div
                    key={rev.id}
                    className="rounded-[10px] border border-[#e5e5ea] bg-white p-2.5 space-y-2"
                  >
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        maxLength={50}
                        placeholder="Client Name"
                        value={rev.author}
                        onChange={(e) =>
                          updateReview(idx, { author: e.target.value })
                        }
                        className={inputCls}
                      />
                      <input
                        type="text"
                        maxLength={50}
                        placeholder="Event (Wedding · Jaipur)"
                        value={rev.eventTag ?? ''}
                        onChange={(e) =>
                          updateReview(idx, { eventTag: e.target.value })
                        }
                        className={inputCls}
                      />
                      <button
                        type="button"
                        onClick={() =>
                          onChange({
                            ...business,
                            clientReviews: (business.clientReviews ?? []).filter(
                              (_, i) => i !== idx
                            ),
                          })
                        }
                        className="p-1.5 text-[#d70015] cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <input
                      type="text"
                      maxLength={240}
                      placeholder="Short client review quote"
                      value={rev.quote}
                      onChange={(e) =>
                        updateReview(idx, { quote: e.target.value })
                      }
                      className={inputCls}
                    />
                  </div>
                ))}
              </div>
            </div>
          )}
        </SubSection>

        <SubSection
          title="Booking Terms & Advance Token UPI"
          hint="Show Included vs Extra banner and optional Advance Token UPI QR after submit."
          badge={
            business.showBookingTerms || business.enableAdvanceUpi ? 'Set' : undefined
          }
        >
          <div className="space-y-3">
            <div className="rounded-[12px] border border-[#e5e5ea] bg-[#fafafc] p-3 space-y-2">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(business.showBookingTerms)}
                  onChange={(e) =>
                    onChange({ ...business, showBookingTerms: e.target.checked })
                  }
                  className="h-4 w-4 accent-[#0066cc]"
                />
                <span className="text-[13px] font-semibold text-[#1d1d1f]">
                  Booking Terms Banner (Included vs Extra)
                </span>
              </label>
              {business.showBookingTerms && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <input
                    type="text"
                    maxLength={240}
                    placeholder="Included (e.g. Installation, Waiters, Mineral Water)"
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
                    className={inputCls}
                  />
                  <input
                    type="text"
                    maxLength={240}
                    placeholder="Extra (e.g. Diesel, Outstation transport, Gas)"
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
                    className={inputCls}
                  />
                </div>
              )}
            </div>

            <div className="rounded-[12px] border border-[#e5e5ea] bg-[#fafafc] p-3 space-y-2">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(business.enableAdvanceUpi)}
                  onChange={(e) =>
                    onChange({ ...business, enableAdvanceUpi: e.target.checked })
                  }
                  className="h-4 w-4 accent-[#0066cc]"
                />
                <span className="text-[13px] font-semibold text-[#1d1d1f]">
                  Advance Token UPI / QR After Submit
                </span>
              </label>
              {business.enableAdvanceUpi && (
                <div className="space-y-2.5 pt-1">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <input
                      type="text"
                      maxLength={100}
                      placeholder="UPI ID"
                      value={business.upiId ?? ''}
                      onChange={(e) =>
                        onChange({ ...business, upiId: e.target.value })
                      }
                      className={inputCls}
                    />
                    <input
                      type="text"
                      maxLength={80}
                      placeholder="Payee Name"
                      value={business.upiPayeeName ?? ''}
                      onChange={(e) =>
                        onChange({ ...business, upiPayeeName: e.target.value })
                      }
                      className={inputCls}
                    />
                    <input
                      type="text"
                      maxLength={80}
                      placeholder="Token label (e.g. Token ₹5,000)"
                      value={business.upiTokenLabel ?? ''}
                      onChange={(e) =>
                        onChange({ ...business, upiTokenLabel: e.target.value })
                      }
                      className={inputCls}
                    />
                  </div>
                  <UnifiedImageInput
                    label="UPI QR Code Image (optional)"
                    value={business.upiQrUrl ?? ''}
                    onChange={(url) => onChange({ ...business, upiQrUrl: url })}
                  />
                </div>
              )}
            </div>
          </div>
        </SubSection>

        <SubSection
          title="Client /manage Access Control"
          hint="Choose which features the client owner can edit at /:slug/manage."
          badge={`${permCount} allowed`}
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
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
                { key: 'allowMultiFunctionMenus', label: 'Multi-Function Menus' },
                { key: 'allowTrustProof', label: 'Trust Proof, Maps & Reviews' },
                { key: 'allowPackageCompare', label: 'Compare & Inline Inclusions' },
                { key: 'allowEventDays', label: 'Event Days Multiplier' },
                { key: 'allowThemeSwatches', label: 'Colour / Decor Swatches' },
                { key: 'allowBookingTerms', label: 'Booking Terms Banner' },
                { key: 'allowAdvanceUpi', label: 'Advance UPI Token / QR' },
              ] as const
            ).map((item) => {
              const checked = resolvedPerms[item.key];
              return (
                <label
                  key={item.key}
                  className="flex items-center gap-2 rounded-[10px] border border-[#ececef] bg-[#fafafc] px-3 py-2 text-[12.5px] font-medium text-[#1d1d1f] cursor-pointer"
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={(e) =>
                      onChange({
                        ...business,
                        managePermissions: {
                          ...resolvedPerms,
                          [item.key]: e.target.checked,
                        },
                      })
                    }
                    className="h-4 w-4 shrink-0 accent-[#0066cc]"
                  />
                  <span>{item.label}</span>
                </label>
              );
            })}
          </div>
        </SubSection>
      </ChapterCard>
    </div>
  );
}
