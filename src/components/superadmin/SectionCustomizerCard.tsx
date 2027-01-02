import {
  resolveSlipSections,
  SLIP_SECTION_PRESETS,
  type ResolvedSlipSections,
  type SlipSectionKey,
} from '../../lib/slipSections';
import { normalizeWhatsAppDigits } from '../../lib/whatsapp';
import type {
  HeaderBrandDisplay,
  HeaderCredential,
  HeaderCustomButton,
  HeaderLinksStyle,
  HeaderLogoSize,
  SlipLanguage,
  SlipSections,
} from '../../types/menuslip';
import { HeaderBrandingCard } from './HeaderBrandingCard';
import { HeaderCredentialsEditor } from './HeaderCredentialsEditor';
import { HeaderCustomButtonsEditor } from './HeaderCustomButtonsEditor';

export interface SlipQuickOptions {
  brandName?: string;
  city?: string;
  brandLogoUrl?: string;
  headerBrandDisplay?: HeaderBrandDisplay;
  headerLogoSize?: HeaderLogoSize;
  headerTagline?: string;
  headerLinksStyle?: HeaderLinksStyle;
  headerCustomButtons?: HeaderCustomButton[];
  headerCredentials?: HeaderCredential[];
  isPureVeg?: boolean;
  dietOptionLabel?: string;
  defaultGuestCount?: number;
  lockMinGuests?: boolean;
  slipLanguage?: SlipLanguage;
  whatsappNumber?: string;
  displayPhone?: string;
}

interface SectionCustomizerCardProps {
  slipSections?: SlipSections;
  onChange: (next: SlipSections) => void;
  options?: SlipQuickOptions;
  onChangeOptions?: (patch: Partial<SlipQuickOptions>) => void;
  simplified?: boolean;
  showBrandingTextFields?: boolean;
  hideHeaderEditors?: boolean;
  hideDietAndGuests?: boolean;
  embedded?: boolean;
  previewSurface?: string;
  previewInk?: string;
  previewSubInk?: string;
  previewBorder?: string;
  previewAccent?: string;
}

const SECTION_GROUPS: Array<{
  title: string;
  items: Array<{
    key: SlipSectionKey;
    label: string;
    desc: string;
    hideInSimplified?: boolean;
  }>;
}> = [
  {
    title: 'Header & Top Bar',
    items: [
      {
        key: 'showHeader',
        label: 'Header Bar',
        desc: 'Brand name and logo at the top of the slip',
      },
      {
        key: 'showCityInHeader',
        label: 'City Name in Header',
        desc: 'Show the city name under the brand name or beside the logo',
      },
      {
        key: 'showCredentialsStrip',
        label: 'Licenses & Details Line',
        desc: 'Quiet 1-line summary of licenses, certificates & links (tap to expand)',
      },
      {
        key: 'showPhotosButton',
        label: 'Photos Button',
        desc: 'Show the gallery button inside the header bar',
      },
      {
        key: 'showCallButton',
        label: 'Call Button',
        desc: 'Show the tap-to-call button inside the header bar',
      },
      {
        key: 'showWhatsAppButton',
        label: 'WhatsApp Button',
        desc: 'Show a direct WhatsApp chat button beside Call in the header',
      },
    ],
  },
  {
    title: 'Controls',
    items: [
      {
        key: 'showGuestCount',
        label: 'Guest Count',
        desc: 'Show the guest count stepper card',
      },
      {
        key: 'showDietFilter',
        label: 'Diet Filter',
        desc: 'Show diet preference switcher (auto-hides Non-Veg on Pure Veg menus)',
      },
      {
        key: 'showOrderModeTabs',
        label: 'Mode Switcher Tabs',
        desc: 'Let customers switch between Packages and Menu items (Hybrid)',
        hideInSimplified: true,
      },
    ],
  },
  {
    title: 'Menu & Sections',
    items: [
      {
        key: 'showPackages',
        label: 'Packages Section',
        desc: 'Hide for a clean direct menu without package cards',
      },
      {
        key: 'menuExpandAll',
        label: 'Expand All Categories',
        desc: 'Open every menu category by default (rate-card style)',
      },
      {
        key: 'showSearch',
        label: 'Search Bar Toggle',
        desc: 'Show search button above the menu list',
      },
      {
        key: 'showAddOns',
        label: 'Add-Ons Section',
        desc: 'Show extra services and upgrades accordion',
      },
    ],
  },
  {
    title: 'Bottom Area',
    items: [
      {
        key: 'showCustomDishRequest',
        label: 'Custom Dish Request',
        desc: 'Show an optional off-menu dish request box above Send on WhatsApp',
      },
      {
        key: 'showBottomBar',
        label: 'Order & WhatsApp Bar',
        desc: 'Hide for a pure read-only digital menu / rate card',
      },
      {
        key: 'showFooter',
        label: 'Footer & Reset',
        desc: 'Show reset link and Menuslip credit at bottom',
        hideInSimplified: true,
      },
    ],
  },
];

function matchesPreset(current: ResolvedSlipSections, preset: ResolvedSlipSections): boolean {
  return (Object.keys(preset) as SlipSectionKey[]).every((k) => current[k] === preset[k]);
}

function ToggleRow({
  label,
  desc,
  checked,
  onToggle,
}: {
  label: string;
  desc: string;
  checked: boolean;
  onToggle: () => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={onToggle}
      className="flex w-full items-center justify-between gap-3 px-3 py-2.5 text-left cursor-pointer hover:bg-[#f2f2f6] first:rounded-t-[11px] last:rounded-b-[11px]"
    >
      <span className="min-w-0 flex-1">
        <span className="block text-[13px] font-medium text-[#1d1d1f]">
          {label}
        </span>
        <span className="block text-[11px] leading-[1.3] text-[#6e6e73]">
          {desc}
        </span>
      </span>
      <span
        aria-hidden="true"
        className={`relative inline-flex h-[22px] w-[40px] shrink-0 items-center rounded-full transition-colors ${
          checked ? 'bg-[#0071e3]' : 'bg-[#d1d1d6]'
        }`}
      >
        <span
          className={`inline-block h-[18px] w-[18px] transform rounded-full bg-white shadow-xs transition-transform ${
            checked ? 'translate-x-[20px]' : 'translate-x-[2px]'
          }`}
        />
      </span>
    </button>
  );
}

export function SectionCustomizerCard({
  slipSections,
  onChange,
  options,
  onChangeOptions,
  simplified = false,
  showBrandingTextFields = false,
  hideHeaderEditors = false,
  hideDietAndGuests = false,
  embedded = false,
  previewSurface,
  previewInk,
  previewSubInk,
  previewBorder,
  previewAccent,
}: SectionCustomizerCardProps) {
  const resolved = resolveSlipSections(slipSections);

  const toggle = (key: SlipSectionKey) => {
    onChange({
      ...resolved,
      [key]: !resolved[key],
    });
  };

  const rawWa = normalizeWhatsAppDigits(options?.whatsappNumber ?? '');
  const phoneWa = normalizeWhatsAppDigits(options?.displayPhone ?? '');
  const activeWa =
    rawWa.length >= 6 && !/^0+$/.test(rawWa)
      ? rawWa
      : phoneWa.length >= 6 && !/^0+$/.test(phoneWa)
        ? phoneWa
        : '';

  const previewDietLabel =
    (options?.dietOptionLabel ?? '').trim() ||
    (options?.slipLanguage === 'hi' ? 'जैन' : 'Jain');

  const visibleGroups = SECTION_GROUPS.map((group) => ({
    ...group,
    items: simplified
      ? group.items.filter((item) => !item.hideInSimplified)
      : group.items,
  })).filter((g) => g.items.length > 0);

  const previewCredentials = (options?.headerCredentials ?? []).filter((c) =>
    c.label.trim()
  );
  const previewLinks = (options?.headerCustomButtons ?? []).filter((l) =>
    l.label.trim()
  );
  const previewTagline = (options?.headerTagline ?? '').trim();
  const previewLinksStyle =
    options?.headerLinksStyle ?? (previewLinks.length > 0 ? 'inline' : 'sheet');
  const previewStripText = (() => {
    if (!resolved.showCredentialsStrip) return '';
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

  return (
    <div className={embedded ? 'space-y-5' : 'rounded-[18px] border border-[#e0e0e0] bg-white p-5 space-y-5'}>
      {/* Header Logo & Branding Controls */}
      {!hideHeaderEditors && options && onChangeOptions && (
        <HeaderBrandingCard
          value={{
            brandName: options.brandName,
            city: options.city,
            brandLogoUrl: options.brandLogoUrl,
            headerBrandDisplay: options.headerBrandDisplay,
            headerLogoSize: options.headerLogoSize,
          }}
          onChange={onChangeOptions}
          showTextFields={showBrandingTextFields}
          showCityInHeader={resolved.showCityInHeader}
          previewSurface={previewSurface}
          previewInk={previewInk}
          previewSubInk={previewSubInk}
          previewBorder={previewBorder}
          previewAccent={previewAccent}
          previewStripText={previewStripText}
          previewHasCredentials={previewCredentials.length > 0}
        />
      )}

      {!hideHeaderEditors && options && onChangeOptions && (
        <HeaderCredentialsEditor
          tagline={options.headerTagline}
          onChangeTagline={(nextTagline) =>
            onChangeOptions({ headerTagline: nextTagline })
          }
          credentials={options.headerCredentials}
          onChange={(nextCreds) =>
            onChangeOptions({ headerCredentials: nextCreds })
          }
        />
      )}

      {!hideHeaderEditors && options && onChangeOptions && (
        <HeaderCustomButtonsEditor
          buttons={options.headerCustomButtons}
          onChange={(nextButtons) =>
            onChangeOptions({ headerCustomButtons: nextButtons })
          }
          linksStyle={previewLinksStyle}
          onChangeLinksStyle={(nextStyle) =>
            onChangeOptions({ headerLinksStyle: nextStyle })
          }
        />
      )}

      {/* Diet, Language & Guest Controls — surfaced right here so nobody has to hunt inside Pricing */}
      {!hideDietAndGuests && options && onChangeOptions && (
        <div className="space-y-3 border-b border-[#f0f0f0] pb-5">
          <div>
            <p className="text-[14px] font-semibold text-[#1d1d1f]">
              Diet Tag, Language &amp; Guests
            </p>
            <p className="mt-0.5 text-[12px] text-[#7a7a7a]">
              Rename the special diet tab (for example, replace Jain with Marwadi or Sattvik), set Pure Veg, or lock minimum guests.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {/* Custom Diet Label (e.g., Jain -> Marwadi) */}
            <div className="sm:col-span-2 rounded-[12px] border border-[#ececef] bg-[#fafafc] p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label
                  htmlFor="sc-diet-label-input"
                  className="text-[13px] font-semibold text-[#1d1d1f]"
                >
                  Special Diet Tab Label
                </label>
                <span className="inline-flex items-center gap-1 rounded-[6px] border border-[#e0e0e0] bg-white px-2 py-0.5 text-[11px] text-[#555559]">
                  <span>Preview:</span>
                  <span className="font-medium text-[#1d1d1f]">Veg</span>
                  <span className="text-[#c0c0c5]">|</span>
                  <span className="font-semibold text-[#0071e3]">{previewDietLabel}</span>
                </span>
              </div>
              <p className="mt-0.5 text-[11.5px] text-[#6e6e73]">
                Leave blank for default &ldquo;Jain&rdquo;. Examples: Marwadi, No Onion-Garlic, Sattvik.
              </p>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <input
                  id="sc-diet-label-input"
                  type="text"
                  maxLength={32}
                  placeholder="Default: Jain (or type Marwadi, Sattvik...)"
                  value={options.dietOptionLabel ?? ''}
                  onChange={(e) =>
                    onChangeOptions({ dietOptionLabel: e.target.value })
                  }
                  className="h-[38px] w-full max-w-[320px] rounded-[9px] border border-[#d2d2d7] bg-white px-3 text-[13px] text-[#1d1d1f]"
                />
                {(options.dietOptionLabel ?? '').trim() && (
                  <button
                    type="button"
                    onClick={() => onChangeOptions({ dietOptionLabel: '' })}
                    className="text-[12px] font-medium text-[#0066cc] hover:underline cursor-pointer"
                  >
                    Reset to Jain
                  </button>
                )}
              </div>
            </div>

            <div className="divide-y divide-[#f0f0f0] rounded-[12px] border border-[#ececef] bg-[#fafafc]">
              <ToggleRow
                label="Pure Veg Menu Only"
                desc="Hide All / Non-Veg choices and keep this menu strictly veg"
                checked={Boolean(options.isPureVeg)}
                onToggle={() => onChangeOptions({ isPureVeg: !options.isPureVeg })}
              />
              <ToggleRow
                label="Lock Minimum Guests"
                desc="Stop customers from lowering guests below the package minimum"
                checked={Boolean(options.lockMinGuests)}
                onToggle={() =>
                  onChangeOptions({ lockMinGuests: !options.lockMinGuests })
                }
              />
              <div className="flex items-center justify-between gap-3 px-3 py-2.5">
                <div className="min-w-0">
                  <label
                    htmlFor="sc-default-guests"
                    className="block text-[13px] font-medium text-[#1d1d1f]"
                  >
                    Default Guest Count
                  </label>
                  <p className="text-[11px] leading-[1.3] text-[#6e6e73]">
                    Starting number shown when customers open the slip
                  </p>
                </div>
                <input
                  id="sc-default-guests"
                  type="number"
                  min={1}
                  max={2000}
                  value={options.defaultGuestCount ?? 50}
                  onChange={(e) => {
                    const parsed = Number.parseInt(e.target.value, 10);
                    onChangeOptions({
                      defaultGuestCount: Number.isFinite(parsed)
                        ? Math.max(1, Math.min(2000, parsed))
                        : 50,
                    });
                  }}
                  className="h-[34px] w-[78px] shrink-0 rounded-[8px] border border-[#d2d2d7] bg-white px-2 text-center text-[13px] font-semibold tabular-nums text-[#1d1d1f]"
                />
              </div>
            </div>

            {/* Slip Language */}
            <div className="rounded-[12px] border border-[#ececef] bg-[#fafafc] p-3 flex flex-col justify-between gap-2">
              <div>
                <p className="text-[13px] font-medium text-[#1d1d1f]">
                  Slip Language
                </p>
                <p className="text-[11px] leading-[1.3] text-[#6e6e73]">
                  Labels &amp; buttons shown to customers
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
                  const active = (options.slipLanguage ?? 'en') === lang.id;
                  return (
                    <button
                      key={lang.id}
                      type="button"
                      onClick={() => onChangeOptions({ slipLanguage: lang.id })}
                      className={`h-[34px] rounded-[8px] text-[12.5px] font-medium transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#0071e3] text-white'
                          : 'border border-[#d2d2d7] bg-white text-[#1d1d1f] hover:bg-[#f2f2f6]'
                      }`}
                    >
                      {lang.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}

      <div>
        <p className="text-[14px] font-semibold text-[#1d1d1f]">
          {simplified ? 'Show / Hide Sections' : 'Section Customizer'}
        </p>
        <p className="mt-0.5 text-[12px] text-[#7a7a7a]">
          Turn any section on or off. Hide header, packages, guest count, or the bottom bar to fit each customer.
        </p>
      </div>

      {/* Quick Presets (full list for Superadmin) */}
      {!simplified && (
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {SLIP_SECTION_PRESETS.map((preset) => {
            const active = matchesPreset(resolved, preset.sections);
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => onChange({ ...preset.sections })}
                className={`rounded-[12px] p-2.5 text-left transition-colors cursor-pointer ${
                  active
                    ? 'border-2 border-[#0071e3] bg-[#f5f9ff]'
                    : 'border border-[#e0e0e0] bg-[#fafafc] hover:bg-[#f2f2f5]'
                }`}
              >
                <p className="text-[12.5px] font-semibold text-[#1d1d1f] whitespace-nowrap">
                  {preset.label}
                </p>
                <p className="mt-0.5 text-[11px] leading-[1.3] text-[#6e6e73] line-clamp-2">
                  {preset.hint}
                </p>
              </button>
            );
          })}
        </div>
      )}

      {/* Individual Toggle Switches */}
      <div
        className={`grid grid-cols-1 gap-4 ${
          !simplified ? 'border-t border-[#f0f0f0] pt-4' : ''
        } sm:grid-cols-2`}
      >
        {visibleGroups.map((group) => (
          <div key={group.title} className="space-y-2">
            <p className="text-[11.5px] font-semibold uppercase tracking-wide text-[#7a7a7a]">
              {group.title}
            </p>
            <div className="divide-y divide-[#f0f0f0] rounded-[12px] border border-[#ececef] bg-[#fafafc]">
              {group.items.map((item) => {
                const desc =
                  item.key === 'showWhatsAppButton' && options
                    ? activeWa
                      ? `Shows WhatsApp button beside Call (+${activeWa})`
                      : 'Add a phone / WhatsApp number in Business Info so this button can appear'
                    : item.desc;
                return (
                  <ToggleRow
                    key={item.key}
                    label={item.label}
                    desc={desc}
                    checked={resolved[item.key]}
                    onToggle={() => toggle(item.key)}
                  />
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
