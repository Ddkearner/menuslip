import {
  resolveSlipSections,
  SLIP_SECTION_PRESETS,
  type ResolvedSlipSections,
  type SlipSectionKey,
} from '../../lib/slipSections';
import type { SlipSections } from '../../types/menuslip';

interface SectionCustomizerCardProps {
  slipSections?: SlipSections;
  onChange: (next: SlipSections) => void;
}

const SECTION_GROUPS: Array<{
  title: string;
  items: Array<{
    key: SlipSectionKey;
    label: string;
    desc: string;
  }>;
}> = [
  {
    title: 'Header & Top Bar',
    items: [
      {
        key: 'showHeader',
        label: 'Header Bar',
        desc: 'Brand name and city at the top of the slip',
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
        desc: 'Show All / Veg / Jain switcher',
      },
      {
        key: 'showOrderModeTabs',
        label: 'Mode Switcher Tabs',
        desc: 'Let customers switch between Packages and Menu items (Hybrid)',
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
        key: 'showBottomBar',
        label: 'Order & WhatsApp Bar',
        desc: 'Hide for a pure read-only digital menu / rate card',
      },
      {
        key: 'showFooter',
        label: 'Footer & Reset',
        desc: 'Show reset link and Menuslip credit at bottom',
      },
    ],
  },
];

function matchesPreset(current: ResolvedSlipSections, preset: ResolvedSlipSections): boolean {
  return (Object.keys(preset) as SlipSectionKey[]).every((k) => current[k] === preset[k]);
}

export function SectionCustomizerCard({
  slipSections,
  onChange,
}: SectionCustomizerCardProps) {
  const resolved = resolveSlipSections(slipSections);

  const toggle = (key: SlipSectionKey) => {
    onChange({
      ...resolved,
      [key]: !resolved[key],
    });
  };

  return (
    <div className="rounded-[18px] border border-[#e0e0e0] bg-white p-5 space-y-4">
      <div>
        <p className="text-[14px] font-semibold text-[#1d1d1f]">
          Section Customizer
        </p>
        <p className="mt-0.5 text-[12px] text-[#7a7a7a]">
          Turn any section on or off. Hide header, packages, guest count, or the bottom bar to fit each customer.
        </p>
      </div>

      {/* Quick Presets */}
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

      {/* Individual Toggle Switches */}
      <div className="grid grid-cols-1 gap-4 border-t border-[#f0f0f0] pt-4 sm:grid-cols-2">
        {SECTION_GROUPS.map((group) => (
          <div key={group.title} className="space-y-2">
            <p className="text-[11.5px] font-semibold uppercase tracking-wide text-[#7a7a7a]">
              {group.title}
            </p>
            <div className="divide-y divide-[#f0f0f0] rounded-[12px] border border-[#ececef] bg-[#fafafc]">
              {group.items.map((item) => {
                const checked = resolved[item.key];
                return (
                  <button
                    key={item.key}
                    type="button"
                    role="switch"
                    aria-checked={checked}
                    onClick={() => toggle(item.key)}
                    className="flex w-full items-center justify-between gap-3 px-3 py-2.5 text-left cursor-pointer hover:bg-[#f2f2f6] first:rounded-t-[11px] last:rounded-b-[11px]"
                  >
                    <span className="min-w-0 flex-1">
                      <span className="block text-[13px] font-medium text-[#1d1d1f]">
                        {item.label}
                      </span>
                      <span className="block text-[11px] leading-[1.3] text-[#6e6e73]">
                        {item.desc}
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
              })}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
