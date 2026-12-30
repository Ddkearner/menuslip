import { useEffect, useState } from 'react';
import {
  Check,
  Copy,
  Eye,
  FileDown,
  FileSpreadsheet,
  Image as ImageIcon,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import { SLIP_SECTION_KEYS, resolveSlipSections, type SlipSectionKey } from '../../lib/slipSections';
import { resolveManagePermissions } from '../../lib/managePermissions';
import { SLIP_THEMES, LAYOUT_VARIATIONS, resolveLayoutVariant, resolveSlipTheme } from '../../lib/themes';
import {
  GOOGLE_APPS_SCRIPT_CODE,
  testGoogleSheetConnection,
} from '../../lib/sheetSync';
import { generateBrandedMenuPdf } from '../../lib/pdfGenerator';
import { deleteMenuSubmission, listMenuSubmissions } from '../../lib/submissionStore';
import type {
  CatererBusiness,
  MenuSlipSubmission,
  SlipLanguage,
  SlipSections,
} from '../../types/menuslip';
import { GalleryEditorSection } from '../superadmin/GalleryEditorSection';
import { HeaderBrandingCard } from '../superadmin/HeaderBrandingCard';
import { HeaderCredentialsEditor } from '../superadmin/HeaderCredentialsEditor';
import { HeaderCustomButtonsEditor } from '../superadmin/HeaderCustomButtonsEditor';
import { CustomInfoFieldsEditor } from '../superadmin/CustomInfoFieldsEditor';
import { UnifiedImageInput } from '../UnifiedImageInput';
import { StaffPrefillBuilder } from './StaffPrefillBuilder';
import {
  AddOnsInspector,
  BulkInspector,
  CategoryInspector,
  DishInspector,
  PackagesInspector,
} from './MenuItemInspectors';
import type { StudioTarget } from './studioTypes';

const inputCls =
  'mt-1 h-[42px] w-full rounded-[10px] border border-[#d2d2d7] bg-white px-3 text-[15px] sm:text-[14px] text-[#1d1d1f] focus:border-[#0071e3] focus:outline-none';
const labelCls = 'block text-[12.5px] font-medium text-[#424245]';

export const SECTION_LABELS: Record<SlipSectionKey, { title: string; hint: string }> = {
  showHeader: { title: 'Header & Logo', hint: 'Top bar with business name and logo' },
  showCityInHeader: { title: 'City Name in Header', hint: 'Show city under your name/logo' },
  showCredentialsStrip: { title: 'Licenses & Details Line', hint: 'Quiet 1-line credentials summary under header' },
  showPhotosButton: { title: 'Photos Button', hint: 'Let customers view your photos' },
  showCallButton: { title: 'Call Button', hint: 'One-tap phone call in header' },
  showWhatsAppButton: { title: 'WhatsApp Button', hint: 'Direct WhatsApp chat in header' },
  showGuestCount: { title: 'Guest Counter', hint: 'Ask customer how many guests' },
  showDietFilter: { title: 'Food Filter (Veg / Jain)', hint: 'Let customers filter menu by diet' },
  showOrderModeTabs: { title: 'Order Style Tabs', hint: 'Switch between Per-Plate & Bulk' },
  showPackages: { title: 'Packages Section', hint: 'Show package cards at top of menu' },
  showAddOns: { title: 'Add-Ons & Extras', hint: 'Optional live counters, staff, etc.' },
  showSearch: { title: 'Dish Search Bar', hint: 'Let customers search menu items' },
  showCustomDishRequest: { title: 'Custom Dish Box', hint: 'Let customers ask for extra dishes' },
  showBottomBar: { title: 'Bottom Price & Send Bar', hint: 'Floating review & WhatsApp button' },
  showFooter: { title: 'Footer & Reset', hint: 'Reset slip link at the bottom' },
  menuExpandAll: { title: 'Keep All Sections Open', hint: 'Show all dishes without collapsing' },
};

function ToggleRow({
  label,
  hint,
  checked,
  onChange,
}: {
  label: string;
  hint?: string;
  checked: boolean;
  onChange: (next: boolean) => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className="flex min-h-[48px] w-full items-center justify-between gap-3 rounded-[12px] border border-[#e5e5ea] bg-[#fafafc] px-3.5 py-2.5 text-left cursor-pointer hover:bg-[#f2f2f6]"
    >
      <div className="min-w-0">
        <p className="text-[14px] font-medium text-[#1d1d1f]">{label}</p>
        {hint && <p className="mt-0.5 text-[12px] text-[#6e6e73]">{hint}</p>}
      </div>
      <span
        aria-hidden="true"
        className={`relative h-[26px] w-[46px] shrink-0 rounded-full transition-colors ${
          checked ? 'bg-[#0071e3]' : 'bg-[#d2d2d7]'
        }`}
      >
        <span
          className={`absolute top-[3px] h-[20px] w-[20px] rounded-full bg-white shadow-sm transition-transform ${
            checked ? 'translate-x-[23px]' : 'translate-x-[3px]'
          }`}
        />
      </span>
    </button>
  );
}

interface PortalInspectorProps {
  business: CatererBusiness;
  target: StudioTarget;
  onUpdateBusiness: (fn: (prev: CatererBusiness) => CatererBusiness) => void;
  onNavigate: (target: StudioTarget) => void;
  onClose: () => void;
  onOpenDishImporter?: (categoryId?: string) => void;
}

export function PortalInspector({
  business,
  target,
  onUpdateBusiness,
  onNavigate,
  onClose,
  onOpenDishImporter,
}: PortalInspectorProps) {
  const sections = resolveSlipSections(business.slipSections);
  const perms = resolveManagePermissions(business.managePermissions);
  const resolvedTheme = resolveSlipTheme(business.themePreset, business.customAccent);
  const [testingSheet, setTestingSheet] = useState(false);
  const [sheetStatus, setSheetStatus] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [copiedScript, setCopiedScript] = useState(false);
  const [submissions, setSubmissions] = useState<MenuSlipSubmission[]>([]);
  const [loadingSubmissions, setLoadingSubmissions] = useState(false);
  const [submissionsError, setSubmissionsError] = useState<string | null>(null);

  const loadSubmissions = async () => {
    setLoadingSubmissions(true);
    setSubmissionsError(null);
    try {
      const rows = await listMenuSubmissions(business.slug);
      setSubmissions(rows);
    } catch (err) {
      setSubmissionsError(
        err instanceof Error ? err.message : 'Could not load received slips.'
      );
    } finally {
      setLoadingSubmissions(false);
    }
  };

  useEffect(() => {
    if (target.kind === 'submissions') {
      void loadSubmissions();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [target.kind, business.slug]);

  const setSection = (key: SlipSectionKey, value: boolean) => {
    onUpdateBusiness((prev) => ({
      ...prev,
      slipSections: {
        ...(prev.slipSections as SlipSections | undefined),
        [key]: value,
      },
    }));
  };

  if (target.kind === 'dish') {
    return (
      <DishInspector
        business={business}
        dishId={target.dishId}
        categoryId={target.categoryId}
        onUpdateBusiness={onUpdateBusiness}
        onNavigate={onNavigate}
        onClose={onClose}
      />
    );
  }

  if (target.kind === 'newDish') {
    return (
      <DishInspector
        business={business}
        categoryId={target.categoryId}
        isNew
        onUpdateBusiness={onUpdateBusiness}
        onNavigate={onNavigate}
        onClose={onClose}
      />
    );
  }

  if (target.kind === 'category') {
    return (
      <CategoryInspector
        business={business}
        categoryId={target.categoryId}
        onUpdateBusiness={onUpdateBusiness}
        onNavigate={onNavigate}
        onOpenDishImporter={onOpenDishImporter}
      />
    );
  }

  if (target.kind === 'packages') {
    return (
      <PackagesInspector
        business={business}
        packageId={target.packageId}
        onUpdateBusiness={onUpdateBusiness}
        onNavigate={onNavigate}
      />
    );
  }

  if (target.kind === 'addons') {
    return (
      <AddOnsInspector
        business={business}
        addOnId={target.addOnId}
        onUpdateBusiness={onUpdateBusiness}
        onNavigate={onNavigate}
      />
    );
  }

  if (target.kind === 'bulkItem') {
    return (
      <BulkInspector
        business={business}
        itemId={target.itemId}
        onUpdateBusiness={onUpdateBusiness}
        onNavigate={onNavigate}
        onClose={onClose}
      />
    );
  }

  if (target.kind === 'newBulkItem') {
    return (
      <BulkInspector
        business={business}
        category={target.category}
        isNew
        onUpdateBusiness={onUpdateBusiness}
        onNavigate={onNavigate}
        onClose={onClose}
      />
    );
  }

  if (target.kind === 'bulkCategory') {
    return (
      <BulkInspector
        business={business}
        category={target.category}
        onUpdateBusiness={onUpdateBusiness}
        onNavigate={onNavigate}
        onClose={onClose}
      />
    );
  }

  if (target.kind === 'header') {
    const previewCredentials = (business.headerCredentials ?? []).filter((c) =>
      c.label.trim()
    );
    const previewLinks = (business.headerCustomButtons ?? []).filter((l) =>
      l.label.trim()
    );
    const previewTagline = (business.headerTagline ?? '').trim();
    const linksStyle =
      business.headerLinksStyle ?? (previewLinks.length > 0 ? 'inline' : 'sheet');
    const previewStripText = (() => {
      if (!sections.showCredentialsStrip) return '';
      if (previewCredentials.length > 0) {
        const shown = previewCredentials.slice(0, 3).map((c) => c.label.trim());
        const rest = previewCredentials.length - shown.length;
        return rest > 0 ? `${shown.join(' · ')} +${rest}` : shown.join(' · ');
      }
      if (previewTagline) return previewTagline;
      if (linksStyle === 'sheet' && previewLinks.length > 0) {
        const shown = previewLinks.slice(0, 3).map((l) => l.label.trim());
        const rest = previewLinks.length - shown.length;
        return rest > 0 ? `${shown.join(' · ')} +${rest}` : shown.join(' · ');
      }
      return '';
    })();

    return (
      <div className="space-y-4">
        <HeaderBrandingCard
          value={{
            brandName: business.brandName,
            city: business.city,
            brandLogoUrl: business.brandLogoUrl,
            headerBrandDisplay: business.headerBrandDisplay,
            headerLogoSize: business.headerLogoSize,
          }}
          showTextFields
          showCityInHeader={sections.showCityInHeader}
          previewSurface={resolvedTheme.slipSurface}
          previewInk={resolvedTheme.inkPrimary}
          previewSubInk={resolvedTheme.inkSecondary}
          previewBorder={resolvedTheme.slipBorder}
          previewAccent={resolvedTheme.accent}
          previewStripText={previewStripText}
          previewHasCredentials={previewCredentials.length > 0}
          onChange={(patch) =>
            onUpdateBusiness((prev) => ({
              ...prev,
              ...patch,
            }))
          }
        />

        {business.businessType === 'tent-decor' && (
          <div className="border-t border-[#ececef] pt-4">
            <UnifiedImageInput
              label="Cover Banner Photo (behind profile header)"
              value={business.headerBannerUrl ?? ''}
              onChange={(url) =>
                onUpdateBusiness((prev) => ({ ...prev, headerBannerUrl: url }))
              }
            />
          </div>
        )}

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label className={labelCls}>Call Phone Number</label>
            <input
              type="tel"
              maxLength={24}
              value={business.displayPhone}
              onChange={(e) =>
                onUpdateBusiness((prev) => ({ ...prev, displayPhone: e.target.value }))
              }
              className={`${inputCls} tabular-nums`}
            />
          </div>
          <div>
            <label className={labelCls}>WhatsApp Number</label>
            <input
              type="tel"
              maxLength={20}
              placeholder="e.g. 919876543210"
              value={business.whatsappNumber}
              onChange={(e) =>
                onUpdateBusiness((prev) => ({
                  ...prev,
                  whatsappNumber: e.target.value.replace(/[^\d+]/g, ''),
                }))
              }
              className={`${inputCls} tabular-nums`}
            />
          </div>
        </div>

        <HeaderCredentialsEditor
          tagline={business.headerTagline}
          onChangeTagline={(nextTagline) =>
            onUpdateBusiness((prev) => ({
              ...prev,
              headerTagline: nextTagline,
            }))
          }
          credentials={business.headerCredentials}
          onChange={(nextCreds) =>
            onUpdateBusiness((prev) => ({
              ...prev,
              headerCredentials: nextCreds,
            }))
          }
        />

        <HeaderCustomButtonsEditor
          buttons={business.headerCustomButtons}
          onChange={(nextButtons) =>
            onUpdateBusiness((prev) => ({
              ...prev,
              headerCustomButtons: nextButtons,
            }))
          }
          linksStyle={linksStyle}
          onChangeLinksStyle={(nextStyle) =>
            onUpdateBusiness((prev) => ({
              ...prev,
              headerLinksStyle: nextStyle,
            }))
          }
        />

        <div className="space-y-2 border-t border-[#ececef] pt-4">
          <p className="text-[13px] font-semibold text-[#1d1d1f]">
            Show or Hide in Header
          </p>
          <ToggleRow
            label="Show Header Bar"
            checked={sections.showHeader}
            onChange={(val) => setSection('showHeader', val)}
          />
          <ToggleRow
            label="Show City Name"
            checked={sections.showCityInHeader}
            onChange={(val) => setSection('showCityInHeader', val)}
          />
          <ToggleRow
            label="Show Licenses & Details Line"
            hint="One quiet hairline row below header"
            checked={sections.showCredentialsStrip}
            onChange={(val) => setSection('showCredentialsStrip', val)}
          />
          <ToggleRow
            label="Show Photos Button"
            checked={sections.showPhotosButton}
            onChange={(val) => setSection('showPhotosButton', val)}
          />
          <ToggleRow
            label="Show Call Button"
            checked={sections.showCallButton}
            onChange={(val) => setSection('showCallButton', val)}
          />
          <ToggleRow
            label="Show WhatsApp Button"
            checked={sections.showWhatsAppButton}
            onChange={(val) => setSection('showWhatsAppButton', val)}
          />
        </div>

        <button
          type="button"
          onClick={() => onNavigate({ kind: 'photos' })}
          className="inline-flex h-[42px] w-full items-center justify-center gap-1.5 rounded-[10px] border border-[#d2d2d7] bg-[#fafafc] text-[13.5px] font-medium text-[#1d1d1f] hover:bg-[#f0f0f3] cursor-pointer"
        >
          <ImageIcon className="h-4 w-4" aria-hidden="true" />
          <span>Manage Photos ({business.gallery.length})</span>
        </button>
      </div>
    );
  }

  if (target.kind === 'controls') {
    const languages: Array<{ id: SlipLanguage; label: string }> = [
      { id: 'en', label: 'English' },
      { id: 'hinglish', label: 'Hinglish' },
      { id: 'hi', label: 'हिंदी' },
    ];

    return (
      <div className="space-y-4">
        <div className="space-y-2">
          <ToggleRow
            label="Ask Guest Count"
            hint="Let customers choose how many guests"
            checked={sections.showGuestCount}
            onChange={(val) => setSection('showGuestCount', val)}
          />
          {sections.showGuestCount && (
            <div className="rounded-[12px] border border-[#e5e5ea] bg-[#fafafc] p-3 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="portal-default-guests"
                  className="text-[13px] font-medium text-[#1d1d1f]"
                >
                  Default Guest Count
                </label>
                <input
                  id="portal-default-guests"
                  type="number"
                  min={1}
                  max={2000}
                  value={business.defaultGuestCount ?? 50}
                  onChange={(e) => {
                    const parsed = Number.parseInt(e.target.value, 10);
                    onUpdateBusiness((prev) => ({
                      ...prev,
                      defaultGuestCount: Number.isFinite(parsed)
                        ? Math.max(1, Math.min(2000, parsed))
                        : 50,
                    }));
                  }}
                  className="h-[36px] w-[86px] rounded-[8px] border border-[#d2d2d7] bg-white px-2.5 text-center text-[14px] font-semibold tabular-nums text-[#1d1d1f] focus:border-[#0071e3] focus:outline-none"
                />
              </div>
              <p className="text-[11.5px] text-[#6e6e73]">
                Starting number customers see when they open your slip.
              </p>
              <div className="flex flex-wrap gap-1.5">
                {[25, 50, 100, 150, 200, 300].map((preset) => {
                  const active = (business.defaultGuestCount ?? 50) === preset;
                  return (
                    <button
                      key={preset}
                      type="button"
                      onClick={() =>
                        onUpdateBusiness((prev) => ({
                          ...prev,
                          defaultGuestCount: preset,
                        }))
                      }
                      className={`h-[28px] rounded-full px-2.5 text-[12px] font-medium tabular-nums cursor-pointer transition-colors ${
                        active
                          ? 'bg-[#0071e3] text-white'
                          : 'border border-[#d2d2d7] bg-white text-[#1d1d1f] hover:bg-[#f0f0f3]'
                      }`}
                    >
                      {preset}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
          {business.businessType !== 'tent-decor' && (
            <>
              <ToggleRow
                label="Lock Minimum Guests"
                hint="Don't let guests go below package minimum"
                checked={Boolean(business.lockMinGuests)}
                onChange={(val) =>
                  onUpdateBusiness((prev) => ({ ...prev, lockMinGuests: val }))
                }
              />
              <ToggleRow
                label="Show Veg / Jain Filter"
                checked={sections.showDietFilter}
                onChange={(val) => setSection('showDietFilter', val)}
              />
            </>
          )}
          {perms.allowDishImages && (
            <ToggleRow
              label="Show Dish & Section Photos"
              hint="Swiggy-style dish & section thumbnails on menu and PDF"
              checked={Boolean(business.enableDishImages)}
              onChange={(val) =>
                onUpdateBusiness((prev) => ({ ...prev, enableDishImages: val }))
              }
            />
          )}
          {business.businessType !== 'tent-decor' && (
            <>
              <ToggleRow
                label="Pure Veg Menu Only"
                hint="Hides Non-Veg & Egg choices completely"
                checked={Boolean(business.isPureVeg)}
                onChange={(val) =>
                  onUpdateBusiness((prev) => ({ ...prev, isPureVeg: val }))
                }
              />
              {!business.isPureVeg && (
                <ToggleRow
                  label="Split Veg & Non-Veg Guests"
                  hint="Let customers enter separate Veg & Non-Veg counts"
                  checked={Boolean(business.allowSplitDietGuests)}
                  onChange={(val) =>
                    onUpdateBusiness((prev) => ({
                      ...prev,
                      allowSplitDietGuests: val,
                    }))
                  }
                />
              )}
            </>
          )}
          {business.catalogType === 'hybrid' && (
            <ToggleRow
              label="Show Per-Plate / Bulk Tabs"
              checked={sections.showOrderModeTabs}
              onChange={(val) => setSection('showOrderModeTabs', val)}
            />
          )}
        </div>

        {business.businessType !== 'tent-decor' && (
          <div className="border-t border-[#ececef] pt-4">
            <label className={labelCls}>Special Diet Tab Label</label>
            <p className="mt-0.5 text-[11.5px] text-[#6e6e73]">
              Leave empty for &ldquo;Jain&rdquo;. Examples: Marwadi, Sattvik, No Onion-Garlic.
            </p>
            <input
              type="text"
              maxLength={32}
              placeholder="Jain"
              value={business.dietOptionLabel ?? ''}
              onChange={(e) =>
                onUpdateBusiness((prev) => ({
                  ...prev,
                  dietOptionLabel: e.target.value,
                }))
              }
              className={inputCls}
            />
          </div>
        )}

        <div className="border-t border-[#ececef] pt-4">
          <span className={labelCls}>Slip Language</span>
          <div className="mt-1.5 grid grid-cols-3 gap-1.5">
            {languages.map((lang) => (
              <button
                key={lang.id}
                type="button"
                onClick={() =>
                  onUpdateBusiness((prev) => ({ ...prev, slipLanguage: lang.id }))
                }
                className={`h-[40px] rounded-[9px] text-[13.5px] font-medium cursor-pointer ${
                  (business.slipLanguage ?? 'en') === lang.id
                    ? 'bg-[#0071e3] text-white'
                    : 'border border-[#d2d2d7] bg-white text-[#1d1d1f]'
                }`}
              >
                {lang.label}
              </button>
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (target.kind === 'bottomBar') {
    return (
      <div className="space-y-4">
        <ToggleRow
          label="Show Bottom Send Bar"
          hint="Shows estimated price and WhatsApp send button"
          checked={sections.showBottomBar}
          onChange={(val) => setSection('showBottomBar', val)}
        />
        {perms.allowPdfMode && (
          <ToggleRow
            label="Branded PDF + Menu Code Mode"
            hint="Customers download an English PDF & send a short Menu Code on WhatsApp instead of a long text message"
            checked={Boolean(business.enablePdfSlip)}
            onChange={(val) =>
              onUpdateBusiness((prev) => ({ ...prev, enablePdfSlip: val }))
            }
          />
        )}
        <ToggleRow
          label="Custom Dish Request Box"
          hint="Let customers type a dish that isn't on your list"
          checked={sections.showCustomDishRequest}
          onChange={(val) => setSection('showCustomDishRequest', val)}
        />
        {perms.allowCustomerForm && (
          <div className="border-t border-[#ececef] pt-4">
            <CustomInfoFieldsEditor
              formConfig={business.customerFormConfig}
              legacyCustomFields={business.customInfoFields}
              onChange={(nextFormConfig, nextLegacyCustomFields) =>
                onUpdateBusiness((prev) => ({
                  ...prev,
                  customerFormConfig: nextFormConfig,
                  customInfoFields: nextLegacyCustomFields,
                }))
              }
            />
          </div>
        )}
        <div className="border-t border-[#ececef] pt-4">
          <label className={labelCls}>Order Note / Disclaimer</label>
          <p className="mt-0.5 text-[11.5px] text-[#6e6e73]">
            Shown at the bottom of the customer's review receipt.
          </p>
          <textarea
            rows={3}
            maxLength={320}
            value={business.disclaimer}
            onChange={(e) =>
              onUpdateBusiness((prev) => ({ ...prev, disclaimer: e.target.value }))
            }
            className="mt-1.5 w-full rounded-[10px] border border-[#d2d2d7] bg-white p-3 text-[14px] text-[#1d1d1f] focus:border-[#0071e3] focus:outline-none"
          />
        </div>
      </div>
    );
  }

  if (target.kind === 'footer') {
    return (
      <div className="space-y-4">
        <ToggleRow
          label="Show Footer"
          hint="Shows Reset slip link at the bottom"
          checked={sections.showFooter}
          onChange={(val) => setSection('showFooter', val)}
        />
        <ToggleRow
          label="Slip is Live"
          hint={
            business.isPublished
              ? 'Customers can open your link right now'
              : 'Hidden as Draft — turn on when ready to share'
          }
          checked={business.isPublished}
          onChange={(val) =>
            onUpdateBusiness((prev) => ({ ...prev, isPublished: val }))
          }
        />
      </div>
    );
  }

  if (target.kind === 'theme') {
    const activeId = resolvedTheme.id;
    const activeLayout = resolveLayoutVariant(
      business.businessType,
      business.layoutVariant
    );
    const layoutOptions = LAYOUT_VARIATIONS.filter(
      (v) => v.businessType === (business.businessType === 'tent-decor' ? 'tent-decor' : 'catering')
    );
    return (
      <div className="space-y-5">
        <div className="space-y-2">
          <span className={labelCls}>Design &amp; Layout Style</span>
          <div className="space-y-2">
            {layoutOptions.map((opt) => {
              const selected = activeLayout === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() =>
                    onUpdateBusiness((prev) => ({
                      ...prev,
                      layoutVariant: opt.id,
                    }))
                  }
                  className={`flex w-full items-center justify-between gap-2 rounded-[12px] border px-3 py-2.5 text-left transition-all cursor-pointer ${
                    selected
                      ? 'border-2 border-[#0071e3] bg-[#0071e3]/[0.04]'
                      : 'border-[#e5e5ea] bg-white hover:border-[#b0b0b5]'
                  }`}
                >
                  <div className="min-w-0">
                    <p className="text-[13px] font-semibold text-[#1d1d1f]">{opt.name}</p>
                    <p className="text-[11px] text-[#6e6e73]">{opt.subtitle}</p>
                  </div>
                  {selected && (
                    <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#0071e3] text-white">
                      <Check className="h-3 w-3" aria-hidden="true" />
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        <div className="border-t border-[#ececef] pt-4">
          <span className={labelCls}>Color Theme</span>
        </div>
        <div className="grid grid-cols-2 gap-2.5">
          {SLIP_THEMES.map((theme) => {
            const active = activeId === theme.id;
            return (
              <button
                key={theme.id}
                type="button"
                onClick={() =>
                  onUpdateBusiness((prev) => ({
                    ...prev,
                    themePreset: theme.id,
                    customAccent: '',
                  }))
                }
                className={`relative rounded-[12px] border p-2.5 text-left transition-all cursor-pointer ${
                  active
                    ? 'border-2 border-[#0071e3] bg-[#0071e3]/[0.04]'
                    : 'border-[#e5e5ea] bg-white hover:border-[#b0b0b5]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1">
                    <span
                      className="h-5 w-5 rounded-full border border-black/10"
                      style={{ backgroundColor: theme.deskBg }}
                    />
                    <span
                      className="h-5 w-5 rounded-full border border-black/10 -ml-2"
                      style={{ backgroundColor: theme.accent }}
                    />
                  </div>
                  {active && (
                    <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#0071e3] text-white">
                      <Check className="h-3 w-3" aria-hidden="true" />
                    </span>
                  )}
                </div>
                <p className="mt-2 truncate text-[13px] font-semibold text-[#1d1d1f]">
                  {theme.name}
                </p>
                <p className="truncate text-[11px] text-[#6e6e73]">{theme.subtitle}</p>
              </button>
            );
          })}
        </div>

        <div className="border-t border-[#ececef] pt-4 space-y-2">
          <label className={labelCls}>Custom Accent Color (optional)</label>
          <div className="flex items-center gap-2.5">
            <input
              type="color"
              aria-label="Pick custom accent color"
              value={
                business.customAccent && /^#[0-9A-Fa-f]{6}$/.test(business.customAccent)
                  ? business.customAccent
                  : resolvedTheme.accent
              }
              onChange={(e) =>
                onUpdateBusiness((prev) => ({ ...prev, customAccent: e.target.value }))
              }
              className="h-[42px] w-[52px] shrink-0 rounded-[9px] border border-[#d2d2d7] bg-white p-1 cursor-pointer"
            />
            <input
              type="text"
              maxLength={7}
              placeholder={resolvedTheme.accent}
              value={business.customAccent ?? ''}
              onChange={(e) =>
                onUpdateBusiness((prev) => ({ ...prev, customAccent: e.target.value }))
              }
              className="h-[42px] flex-1 rounded-[10px] border border-[#d2d2d7] bg-white px-3 text-[14px] font-mono"
            />
            {business.customAccent && (
              <button
                type="button"
                onClick={() =>
                  onUpdateBusiness((prev) => ({ ...prev, customAccent: '' }))
                }
                className="h-[42px] shrink-0 rounded-[10px] border border-[#d2d2d7] px-3 text-[12.5px] font-medium text-[#424245] cursor-pointer"
              >
                Reset
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  if (target.kind === 'photos') {
    return (
      <div className="-mx-4 -my-3">
        <GalleryEditorSection
          photos={business.gallery}
          loadingGallery={false}
          galleryLoadError={null}
          onRetryHydrateGallery={() => {}}
          onChangePhotos={(next) =>
            onUpdateBusiness((prev) => ({
              ...prev,
              gallery: next,
              galleryCount: next.length,
            }))
          }
        />
      </div>
    );
  }

  if (target.kind === 'share') {
    return (
      <div className="-mx-4 -my-3">
        <StaffPrefillBuilder business={business} />
      </div>
    );
  }

  if (target.kind === 'customerForm') {
    if (!perms.allowCustomerForm) {
      return (
        <p className="rounded-[12px] border border-[#e5e5ea] bg-[#fafafc] p-4 text-[13px] text-[#6e6e73]">
          Customer Info Form editing is managed by your MenuSlip admin.
        </p>
      );
    }
    return (
      <div className="space-y-4">
        <CustomInfoFieldsEditor
          formConfig={business.customerFormConfig}
          legacyCustomFields={business.customInfoFields}
          onChange={(nextFormConfig, nextLegacyCustomFields) =>
            onUpdateBusiness((prev) => ({
              ...prev,
              customerFormConfig: nextFormConfig,
              customInfoFields: nextLegacyCustomFields,
            }))
          }
        />
      </div>
    );
  }

  if (target.kind === 'sheets') {
    const webhookUrl = business.sheetWebhookUrl ?? '';
    return (
      <div className="space-y-4">
        <div className="rounded-[12px] border border-[#e5e5ea] bg-[#fafafc] p-3.5 space-y-2">
          <div className="flex items-center gap-2 text-[#1d1d1f]">
            <FileSpreadsheet className="h-4 w-4 text-[#167c3b]" aria-hidden="true" />
            <p className="text-[14px] font-semibold">Auto-Sync Slips to Google Sheet</p>
          </div>
          <p className="text-[12.5px] leading-[1.45] text-[#6e6e73]">
            Whenever a customer clicks <strong>Send on WhatsApp</strong>, their event date, guests, estimate, and selected dishes are automatically added as a new row in your Google Sheet.
          </p>
        </div>

        <div className="space-y-2">
          <label className={labelCls}>Google Apps Script Web App URL</label>
          <input
            type="url"
            maxLength={500}
            placeholder="https://script.google.com/macros/s/.../exec"
            value={webhookUrl}
            onChange={(e) => {
              setSheetStatus(null);
              onUpdateBusiness((prev) => ({
                ...prev,
                sheetWebhookUrl: e.target.value.trim(),
              }));
            }}
            className={inputCls}
          />
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <button
              type="button"
              disabled={testingSheet || !webhookUrl}
              onClick={async () => {
                setTestingSheet(true);
                setSheetStatus(null);
                try {
                  await testGoogleSheetConnection(webhookUrl, business.brandName);
                  setSheetStatus({
                    type: 'ok',
                    text: 'Verified! Test row added to your Google Sheet. Click Save at the top.',
                  });
                } catch (err) {
                  setSheetStatus({
                    type: 'err',
                    text: err instanceof Error ? err.message : 'Test failed.',
                  });
                } finally {
                  setTestingSheet(false);
                }
              }}
              className="inline-flex h-[36px] items-center justify-center rounded-[9px] border border-[#d2d2d7] bg-white px-3.5 text-[12.5px] font-semibold text-[#1d1d1f] hover:bg-[#f2f2f7] disabled:opacity-50 cursor-pointer"
            >
              {testingSheet ? 'Sending...' : 'Test Connection'}
            </button>
            {webhookUrl && (
              <button
                type="button"
                onClick={() => {
                  setSheetStatus(null);
                  onUpdateBusiness((prev) => ({ ...prev, sheetWebhookUrl: '' }));
                }}
                className="inline-flex h-[36px] items-center justify-center rounded-[9px] px-3 text-[12.5px] font-medium text-[#d70015] hover:bg-[#fff2f2] cursor-pointer"
              >
                Disconnect
              </button>
            )}
          </div>
          {sheetStatus && (
            <p
              className={`rounded-[8px] px-3 py-2 text-[12px] font-medium ${
                sheetStatus.type === 'err'
                  ? 'bg-[#fff2f2] text-[#d70015]'
                  : 'bg-[#e8f7ee] text-[#167c3b]'
              }`}
            >
              {sheetStatus.text}
            </p>
          )}
        </div>

        <div className="rounded-[12px] border border-[#e5e5ea] bg-white p-3.5 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[12.5px] font-semibold text-[#1d1d1f]">
              2-Minute Google Sheet Setup
            </p>
            <button
              type="button"
              onClick={async () => {
                await navigator.clipboard.writeText(GOOGLE_APPS_SCRIPT_CODE);
                setCopiedScript(true);
                window.setTimeout(() => setCopiedScript(false), 2500);
              }}
              className="inline-flex h-[30px] items-center gap-1 rounded-[7px] border border-[#d2d2d7] bg-[#fafafc] px-2.5 text-[11.5px] font-semibold text-[#1d1d1f] hover:bg-[#f2f2f7] cursor-pointer"
            >
              {copiedScript ? (
                <>
                  <Check className="h-3.5 w-3.5 text-[#167c3b]" aria-hidden="true" />
                  <span>Copied</span>
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Copy Script</span>
                </>
              )}
            </button>
          </div>
          <ol className="list-decimal pl-4 space-y-1 text-[12px] leading-[1.45] text-[#424245]">
            <li>Open your Google Sheet → <strong>Extensions → Apps Script</strong>.</li>
            <li>Clear existing code, click <strong>Copy Script</strong> above, paste, and save.</li>
            <li>Click <strong>Deploy → New deployment → Web app</strong> (Execute as: <strong>Me</strong>, Access: <strong>Anyone</strong>).</li>
            <li>Paste the Web App URL above, click <strong>Test Connection</strong>, and press <strong>Save</strong>.</li>
          </ol>
        </div>
      </div>
    );
  }

  if (target.kind === 'submissions') {
    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div>
            <p className="text-[14px] font-semibold text-[#1d1d1f]">
              Received Menu Slips ({submissions.length})
            </p>
            <p className="text-[12px] text-[#6e6e73]">
              Every slip submitted with a Menu Code appears here for instant PDF download.
            </p>
          </div>
          <button
            type="button"
            disabled={loadingSubmissions}
            onClick={() => void loadSubmissions()}
            aria-label="Refresh slips"
            className="inline-flex h-[34px] w-[34px] shrink-0 items-center justify-center rounded-[8px] border border-[#d2d2d7] bg-white text-[#1d1d1f] hover:bg-[#f2f2f7] cursor-pointer"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loadingSubmissions ? 'animate-spin' : ''}`} />
          </button>
        </div>

        <ToggleRow
          label="Branded PDF + Menu Code Mode"
          hint="Customers download PDF & send short Menu Code on WhatsApp"
          checked={Boolean(business.enablePdfSlip)}
          onChange={(val) =>
            onUpdateBusiness((prev) => ({ ...prev, enablePdfSlip: val }))
          }
        />

        {submissionsError && (
          <p className="rounded-[8px] bg-[#fff2f2] px-3 py-2 text-[12px] font-medium text-[#d70015]">
            {submissionsError}
          </p>
        )}

        {loadingSubmissions ? (
          <p className="py-6 text-center text-[13px] text-[#6e6e73]">
            Loading submitted slips...
          </p>
        ) : submissions.length === 0 ? (
          <div className="rounded-[12px] border border-dashed border-[#d2d2d7] bg-[#fafafc] p-5 text-center text-[12.5px] text-[#6e6e73]">
            No menu slips received yet. When a customer downloads a PDF or sends a code on WhatsApp, it appears here.
          </div>
        ) : (
          <div className="space-y-2.5">
            {submissions.map((sub) => (
              <div
                key={sub.code}
                className="rounded-[12px] border border-[#e5e5ea] bg-white p-3.5 space-y-2"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="rounded bg-[#f2f2f7] px-2 py-0.5 font-mono text-[12px] font-bold text-[#1d1d1f]">
                        {sub.code}
                      </span>
                      <span className="text-[12px] font-semibold text-[#1d1d1f]">
                        {sub.eventType}
                      </span>
                    </div>
                    <p className="mt-1 text-[12px] text-[#6e6e73]">
                      {sub.eventDate}
                      {sub.mealSlot ? ` (${sub.mealSlot})` : ''} · {sub.guestsText}
                    </p>
                    <p className="text-[12px] font-medium text-[#1d1d1f]">
                      {sub.packageName} · {sub.estimateText}
                    </p>
                    {(sub.customFields ?? []).length > 0 && (
                      <p className="mt-0.5 text-[11.5px] text-[#424245]">
                        {(sub.customFields ?? []).map((cf) => `${cf.label}: ${cf.value}`).join(' · ')}
                      </p>
                    )}
                  </div>

                  <button
                    type="button"
                    aria-label="Delete submission"
                    onClick={async () => {
                      await deleteMenuSubmission(business.slug, sub.code);
                      setSubmissions((prev) => prev.filter((s) => s.code !== sub.code));
                    }}
                    className="p-1.5 text-[#d70015] hover:bg-[#fff2f2] rounded-[7px] cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>

                <div className="flex items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => void generateBrandedMenuPdf(sub)}
                    className="inline-flex h-[32px] items-center gap-1.5 rounded-[8px] bg-[#0071e3] px-3 text-[12px] font-semibold text-white hover:bg-[#0077ed] cursor-pointer"
                  >
                    <FileDown className="h-3.5 w-3.5" />
                    <span>Download PDF</span>
                  </button>
                  <span className="text-[11px] text-[#6e6e73]">
                    {sub.categories.reduce((acc, c) => acc + c.dishes.length, 0)} dishes
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  }

  // Hidden sections / full Show-Hide checklist
  return (
    <div className="space-y-2.5">
      <p className="text-[12.5px] text-[#6e6e73]">
        Turn any part of your slip back on or off with one tap.
      </p>
      {SLIP_SECTION_KEYS.map((key) => {
        const meta = SECTION_LABELS[key];
        const isOn = sections[key];
        return (
          <div
            key={key}
            className="flex items-center justify-between gap-3 rounded-[12px] border border-[#e5e5ea] bg-[#fafafc] px-3.5 py-2.5"
          >
            <div className="min-w-0">
              <p className="text-[14px] font-medium text-[#1d1d1f]">{meta.title}</p>
              <p className="text-[11.5px] text-[#6e6e73]">{meta.hint}</p>
            </div>
            <button
              type="button"
              onClick={() => setSection(key, !isOn)}
              className={`inline-flex h-[34px] shrink-0 items-center gap-1 rounded-[8px] px-3 text-[12.5px] font-medium cursor-pointer ${
                isOn
                  ? 'border border-[#d2d2d7] bg-white text-[#1d1d1f]'
                  : 'bg-[#0071e3] text-white'
              }`}
            >
              {!isOn && <Eye className="h-3.5 w-3.5" aria-hidden="true" />}
              <span>{isOn ? 'Hide' : 'Show'}</span>
            </button>
          </div>
        );
      })}
    </div>
  );
}
