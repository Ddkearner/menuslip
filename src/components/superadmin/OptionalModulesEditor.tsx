import { useEffect, useState } from 'react';
import { ChevronDown, Plus, Trash2 } from 'lucide-react';
import { resolveManagePermissions } from '../../lib/managePermissions';
import { UnifiedImageInput } from '../UnifiedImageInput';
import { PdfLetterheadEditor } from './PdfLetterheadEditor';
import type {
  CatererBusiness,
  ClientReview,
  ThemeSwatchOption,
  TrustStat,
} from '../../types/menuslip';

interface OptionalModulesEditorProps {
  business: CatererBusiness;
  onChange: (next: CatererBusiness) => void;
  isAdmin?: boolean;
}

const inputCls =
  'h-[36px] w-full rounded-[9px] border border-[#d2d2d7] bg-white px-2.5 text-[13px] text-[#1d1d1f] focus:border-[#0071e3] focus:outline-none';

export function OptionalModulesEditor({
  business,
  onChange,
  isAdmin = true,
}: OptionalModulesEditorProps) {
  const perms = resolveManagePermissions(business.managePermissions);
  const canTrust = isAdmin || perms.allowTrustProof;
  const canMultiFn = isAdmin || perms.allowMultiFunctionMenus;
  const canCompare = isAdmin || perms.allowPackageCompare;
  const canDays = isAdmin || perms.allowEventDays;
  const canSwatches = isAdmin || perms.allowThemeSwatches;
  const canTerms = isAdmin || perms.allowBookingTerms;
  const canUpi = isAdmin || perms.allowAdvanceUpi;
  const [presetDraft, setPresetDraft] = useState(() =>
    (business.presetFunctionLabels ?? []).join(', ')
  );
  const isTentDecor = business.businessType === 'tent-decor';
  const [cateringOpen, setCateringOpen] = useState(!isTentDecor);
  const [tentOpen, setTentOpen] = useState(isTentDecor);
  const [trustGroupOpen, setTrustGroupOpen] = useState(false);

  useEffect(() => {
    setCateringOpen(!isTentDecor);
    setTentOpen(isTentDecor);
  }, [isTentDecor]);

  useEffect(() => {
    setPresetDraft((business.presetFunctionLabels ?? []).join(', '));
  }, [business.slug]);

  if (
    !canTrust &&
    !canMultiFn &&
    !canCompare &&
    !canDays &&
    !canSwatches &&
    !canTerms &&
    !canUpi
  ) {
    return null;
  }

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

  const cateringActiveCount = [
    business.enableMultiFunctionMenus,
    business.allowMultiPackageSelect,
    business.allowPerCategoryCustomDishes,
    business.showPackageInclusionsInline,
    business.enablePackageCompare,
  ].filter(Boolean).length;

  const tentActiveCount = [
    business.enableEventDaysMultiplier,
    business.enableThemeSwatches,
  ].filter(Boolean).length;

  const trustActiveCount = [
    business.enableHindiPdf,
    business.enableBookingConfirmation,
    business.enableTrustProof,
    business.showBookingTerms,
    business.enableAdvanceUpi,
  ].filter(Boolean).length;

  return (
    <div className="space-y-3">
      {/* 1. Catering & Menu Features (expanded for Catering, collapsed for Tent) */}
      {(canMultiFn || canCompare || business.packages.length > 0) && (
        <div className="rounded-[18px] border border-[#e0e0e0] bg-white overflow-hidden">
          <button
            type="button"
            onClick={() => setCateringOpen((v) => !v)}
            aria-expanded={cateringOpen}
            className="flex w-full items-center justify-between gap-3 px-5 py-4 text-left hover:bg-[#fafafc] cursor-pointer"
          >
            <div>
              <p className="text-[14px] font-semibold text-[#1d1d1f]">
                Catering &amp; Package Options
              </p>
              <p className="mt-0.5 text-[12px] text-[#6e6e73]">
                {isTentDecor
                  ? 'Collapsed for Tent & Decor — open if this client also does catering.'
                  : 'Event tabs, combined packages, extra dish boxes & package compare.'}
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {cateringActiveCount > 0 && (
                <span className="rounded-full bg-[#e8f2ff] px-2.5 py-0.5 text-[11.5px] font-semibold text-[#0066cc]">
                  {cateringActiveCount} on
                </span>
              )}
              <ChevronDown
                className={`h-4 w-4 text-[#6e6e73] transition-transform ${cateringOpen ? 'rotate-180' : ''}`}
                aria-hidden="true"
              />
            </div>
          </button>

          {cateringOpen && (
            <div className="border-t border-[#f0f0f0] p-5 pt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
        {canMultiFn && (
          <div className="rounded-[12px] border border-[#ececef] bg-[#fafafc] p-3 space-y-2.5 sm:col-span-2">
            <label className="flex items-start gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={Boolean(business.enableMultiFunctionMenus)}
                onChange={(e) =>
                  onChange({ ...business, enableMultiFunctionMenus: e.target.checked })
                }
                className="mt-0.5 h-4 w-4 shrink-0 accent-[#0066cc]"
              />
              <span>
                <span className="block text-[13px] font-semibold text-[#1d1d1f]">
                  Separate Menus per Event / Day
                </span>
                <span className="block text-[11.5px] text-[#6e6e73]">
                  Add tabs for multiple events or meals (Haldi, Sangeet, Day 1 Lunch, Dinner).
                </span>
              </span>
            </label>

            {business.enableMultiFunctionMenus && (
              <div className="pl-6 space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="text-[11.5px] font-medium text-[#555559]">
                    Pre-defined Function Tabs (optional · leave empty for default)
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
                      onChange({
                        ...business,
                        presetFunctionLabels: preset,
                      });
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
                  placeholder="e.g. Breakfast, Menu, Lunch, Hi-Tea, Dinner, Haldi, Mehndi, Ladies Sangeet"
                  className="h-[36px] w-full rounded-[8px] border border-[#d2d2d7] bg-white px-3 text-[12.5px] text-[#1d1d1f] placeholder:text-[#86868b]"
                />
                <p className="text-[11px] text-[#86868b]">
                  Comma-separated. When set, these tabs show permanently as soon as the customer opens the link (they can still rename, remove, or add up to 20).
                </p>
              </div>
            )}
          </div>
        )}

        <label className="flex items-start gap-2.5 rounded-[12px] border border-[#ececef] bg-[#fafafc] p-3 cursor-pointer">
          <input
            type="checkbox"
            checked={Boolean(business.allowMultiPackageSelect)}
            onChange={(e) =>
              onChange({ ...business, allowMultiPackageSelect: e.target.checked })
            }
            className="mt-0.5 h-4 w-4 shrink-0 accent-[#0066cc]"
          />
          <span>
            <span className="block text-[13px] font-semibold text-[#1d1d1f]">
              Combine 2+ Packages Together
            </span>
            <span className="block text-[11.5px] text-[#6e6e73]">
              Let clients tick &amp; combine multiple packages inside the same event (e.g. Buffet + Hi-Tea).
            </span>
          </span>
        </label>

        {business.packages.length > 0 && (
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
                  Adds an &ldquo;+ Add extra item&rdquo; box inside Breakfast, Welcome Drink, Shakes, etc. so clients can type items not listed in the menu.
                </span>
              </span>
            </label>

            {business.allowPerCategoryCustomDishes && (
              <div className="pl-6 space-y-1.5">
                <p className="text-[11.5px] font-medium text-[#555559]">
                  Apply to packages (leave all unchecked for All Packages):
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
                            ? prev.filter((id) => id !== pkg.id)
                            : [...prev, pkg.id];
                          onChange({ ...business, customDishPackageIds: next });
                        }}
                        className={`rounded-full border px-2.5 py-1 text-[11.5px] font-medium transition-colors cursor-pointer ${
                          selected
                            ? 'border-[#0066cc] bg-[#0066cc] text-white'
                            : 'border-[#d2d2d7] bg-white text-[#1d1d1f] hover:bg-[#f0f0f3]'
                        }`}
                      >
                        {pkg.name}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}

        {canCompare && (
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
                  Show what&apos;s included &amp; extra right under package cards.
                </span>
              </span>
            </label>

            <label className="flex items-start gap-2.5 rounded-[12px] border border-[#ececef] bg-[#fafafc] p-3 cursor-pointer">
              <input
                type="checkbox"
                checked={Boolean(business.enablePackageCompare)}
                onChange={(e) =>
                  onChange({ ...business, enablePackageCompare: e.target.checked })
                }
                className="mt-0.5 h-4 w-4 shrink-0 accent-[#0066cc]"
              />
              <span>
                <span className="block text-[13px] font-semibold text-[#1d1d1f]">
                  Compare Packages Button
                </span>
                <span className="block text-[11.5px] text-[#6e6e73]">
                  Let families compare package rates, limits &amp; inclusions side-by-side.
                </span>
              </span>
            </label>
          </>
        )}
            </div>
          )}
        </div>
      )}

      {/* 2. Tent, Rental & Decor Features (expanded for Tent, collapsed for Catering) */}
      {(canDays || canSwatches) && (
        <div className="rounded-[18px] border border-[#e0e0e0] bg-white overflow-hidden">
          <button
            type="button"
            onClick={() => setTentOpen((v) => !v)}
            aria-expanded={tentOpen}
            className="flex w-full items-center justify-between gap-3 px-5 py-4 text-left hover:bg-[#fafafc] cursor-pointer"
          >
            <div>
              <p className="text-[14px] font-semibold text-[#1d1d1f]">
                Tent, Rental &amp; Decor Options
              </p>
              <p className="mt-0.5 text-[12px] text-[#6e6e73]">
                {isTentDecor
                  ? 'Multi-day rental pricing & visual colour/setup swatches.'
                  : 'Collapsed for Catering — open if this client also rents tents or decor.'}
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {tentActiveCount > 0 && (
                <span className="rounded-full bg-[#e8f2ff] px-2.5 py-0.5 text-[11.5px] font-semibold text-[#0066cc]">
                  {tentActiveCount} on
                </span>
              )}
              <ChevronDown
                className={`h-4 w-4 text-[#6e6e73] transition-transform ${tentOpen ? 'rotate-180' : ''}`}
                aria-hidden="true"
              />
            </div>
          </button>

          {tentOpen && (
            <div className="border-t border-[#f0f0f0] p-5 pt-4 space-y-3">
              {canDays && (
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
                      Multiply tent, lighting &amp; setup rates by number of Event Days.
                    </span>
                  </span>
                </label>
              )}
            </div>
          )}
        </div>
      )}

      {/* 3. A4 PDF Letterhead & QR Branding (Admin only) */}
      {isAdmin && <PdfLetterheadEditor business={business} onChange={onChange} />}

      {/* 4. Trust Proof, PDF Language, Booking Terms & UPI (collapsed by default to stay clean) */}
      <div className="rounded-[18px] border border-[#e0e0e0] bg-white overflow-hidden">
        <button
          type="button"
          onClick={() => setTrustGroupOpen((v) => !v)}
          aria-expanded={trustGroupOpen}
          className="flex w-full items-center justify-between gap-3 px-5 py-4 text-left hover:bg-[#fafafc] cursor-pointer"
        >
          <div>
            <p className="text-[14px] font-semibold text-[#1d1d1f]">
              PDF Language, Trust Proof, Terms &amp; Advance Payment
            </p>
            <p className="mt-0.5 text-[12px] text-[#6e6e73]">
              Regional language PDFs, Google Maps, reviews, booking terms &amp; UPI QR.
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {trustActiveCount > 0 && (
              <span className="rounded-full bg-[#e8f2ff] px-2.5 py-0.5 text-[11.5px] font-semibold text-[#0066cc]">
                {trustActiveCount} on
              </span>
            )}
            <ChevronDown
              className={`h-4 w-4 text-[#6e6e73] transition-transform ${trustGroupOpen ? 'rotate-180' : ''}`}
              aria-hidden="true"
            />
          </div>
        </button>

        {trustGroupOpen && (
          <div className="border-t border-[#f0f0f0] p-5 pt-4 space-y-3">
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {isAdmin && (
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
                      Regional Language PDF (Hindi / Gujarati / etc.)
                    </span>
                    <span className="block text-[11.5px] text-[#6e6e73]">
                      Enable crisp Indian script rendering when downloading PDFs.
                    </span>
                  </span>
                </label>
              )}

              {isAdmin && (
                <label className="flex items-start gap-2.5 rounded-[12px] border border-[#ececef] bg-[#fafafc] p-3 cursor-pointer">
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
                      Show reference code &amp; callback badge after inquiry send.
                    </span>
                  </span>
                </label>
              )}
            </div>

      {/* Confirmation Details */}
      {business.enableBookingConfirmation && (
        <div className="rounded-[12px] border border-[#e5e5ea] bg-[#fafafc] p-3.5 space-y-2.5">
          <p className="text-[12.5px] font-semibold text-[#1d1d1f]">
            Confirmation Card Copy
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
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
        </div>
      )}

      {/* Trust Proof Section */}
      {canTrust && (
        <div className="rounded-[12px] border border-[#e5e5ea] bg-[#fafafc] p-3.5 space-y-3">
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
              Trust Proof: Google Maps, Setup Reel, Stats &amp; Reviews
            </span>
          </label>

          {business.enableTrustProof && (
            <div className="space-y-3 pt-1">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <input
                  type="url"
                  maxLength={500}
                  placeholder="Google Maps link (https://maps...)"
                  value={business.googleMapsUrl ?? ''}
                  onChange={(e) =>
                    onChange({ ...business, googleMapsUrl: e.target.value })
                  }
                  className={inputCls}
                />
                <input
                  type="url"
                  maxLength={500}
                  placeholder="Video / Reel URL (YouTube / IG)"
                  value={business.videoReelUrl ?? ''}
                  onChange={(e) =>
                    onChange({ ...business, videoReelUrl: e.target.value })
                  }
                  className={inputCls}
                />
                <input
                  type="text"
                  maxLength={60}
                  placeholder="Reel Button Label (Watch Reel)"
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
                    Trust Badges (e.g. 18+ / Years, 1,200+ / Events)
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
                        onChange={(e) => updateReview(idx, { author: e.target.value })}
                        className={inputCls}
                      />
                      <input
                        type="text"
                        maxLength={50}
                        placeholder="Event (Wedding · Jaipur)"
                        value={rev.eventTag ?? ''}
                        onChange={(e) => updateReview(idx, { eventTag: e.target.value })}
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
                      onChange={(e) => updateReview(idx, { quote: e.target.value })}
                      className={inputCls}
                    />
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Visual Colour / Decor Swatches */}
      {canSwatches && (
        <div className="rounded-[12px] border border-[#e5e5ea] bg-[#fafafc] p-3.5 space-y-2.5">
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={Boolean(business.enableThemeSwatches)}
              onChange={(e) =>
                onChange({ ...business, enableThemeSwatches: e.target.checked })
              }
              className="h-4 w-4 accent-[#0066cc]"
            />
            <span className="text-[13px] font-semibold text-[#1d1d1f]">
              Visual Colour / Decor Swatches
            </span>
          </label>
          {business.enableThemeSwatches && (
            <div className="space-y-3 pt-1">
              {(business.themeSwatches ?? []).map((sw, idx) => (
                <div
                  key={sw.id}
                  className="rounded-[10px] border border-[#e5e5ea] bg-white p-3 space-y-2.5"
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      type="color"
                      value={sw.primaryHex}
                      onChange={(e) => updateSwatch(idx, { primaryHex: e.target.value })}
                      className="h-[34px] w-[42px] rounded-[7px] border border-[#d2d2d7] bg-white p-0.5 cursor-pointer"
                    />
                    <input
                      type="color"
                      value={sw.secondaryHex || sw.primaryHex}
                      onChange={(e) => updateSwatch(idx, { secondaryHex: e.target.value })}
                      className="h-[34px] w-[42px] rounded-[7px] border border-[#d2d2d7] bg-white p-0.5 cursor-pointer"
                    />
                    <input
                      type="text"
                      maxLength={48}
                      placeholder="Swatch / Theme name (e.g. Pista & Fawn)"
                      value={sw.label}
                      onChange={(e) => updateSwatch(idx, { label: e.target.value })}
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
                    label="Real Setup Photo (optional · visual proof)"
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
      )}

      {/* Booking Terms */}
      {canTerms && (
        <div className="rounded-[12px] border border-[#e5e5ea] bg-[#fafafc] p-3.5 space-y-2.5">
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
      )}

      {/* Optional Advance UPI Token */}
      {canUpi && (
        <div className="rounded-[12px] border border-[#e5e5ea] bg-[#fafafc] p-3.5 space-y-2.5">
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
              Optional Advance Token UPI / QR After Submit
            </span>
          </label>
          {business.enableAdvanceUpi && (
            <div className="space-y-2.5 pt-1">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <input
                  type="text"
                  maxLength={100}
                  placeholder="UPI ID (e.g. business@okicici)"
                  value={business.upiId ?? ''}
                  onChange={(e) => onChange({ ...business, upiId: e.target.value })}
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
                  placeholder="Token label (e.g. Booking Token ₹5,000)"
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
      )}
          </div>
        )}
      </div>
    </div>
  );
}
