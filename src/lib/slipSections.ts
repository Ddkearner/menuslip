import type { SlipSections } from '../types/menuslip';

export const SLIP_SECTION_KEYS = [
  'showHeader',
  'showPhotosButton',
  'showCallButton',
  'showGuestCount',
  'showDietFilter',
  'showOrderModeTabs',
  'showPackages',
  'showAddOns',
  'showSearch',
  'showBottomBar',
  'showFooter',
  'menuExpandAll',
] as const satisfies ReadonlyArray<keyof SlipSections>;

export type SlipSectionKey = (typeof SLIP_SECTION_KEYS)[number];

export interface ResolvedSlipSections {
  showHeader: boolean;
  showPhotosButton: boolean;
  showCallButton: boolean;
  showGuestCount: boolean;
  showDietFilter: boolean;
  showOrderModeTabs: boolean;
  showPackages: boolean;
  showAddOns: boolean;
  showSearch: boolean;
  showBottomBar: boolean;
  showFooter: boolean;
  menuExpandAll: boolean;
}

export const DEFAULT_SLIP_SECTIONS: ResolvedSlipSections = {
  showHeader: true,
  showPhotosButton: true,
  showCallButton: true,
  showGuestCount: true,
  showDietFilter: true,
  showOrderModeTabs: true,
  showPackages: true,
  showAddOns: true,
  showSearch: true,
  showBottomBar: true,
  showFooter: true,
  menuExpandAll: false,
};

export function resolveSlipSections(raw?: SlipSections): ResolvedSlipSections {
  return {
    showHeader: raw?.showHeader !== false,
    showPhotosButton: raw?.showPhotosButton !== false,
    showCallButton: raw?.showCallButton !== false,
    showGuestCount: raw?.showGuestCount !== false,
    showDietFilter: raw?.showDietFilter !== false,
    showOrderModeTabs: raw?.showOrderModeTabs !== false,
    showPackages: raw?.showPackages !== false,
    showAddOns: raw?.showAddOns !== false,
    showSearch: raw?.showSearch !== false,
    showBottomBar: raw?.showBottomBar !== false,
    showFooter: raw?.showFooter !== false,
    menuExpandAll: raw?.menuExpandAll === true,
  };
}

export function sanitizeSlipSections(raw: unknown): SlipSections {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const input = raw as Record<string, unknown>;
  const out: SlipSections = {};
  for (const key of SLIP_SECTION_KEYS) {
    if (typeof input[key] === 'boolean') {
      out[key] = input[key];
    }
  }
  return out;
}

export function buildBulkVariantKey(itemId: string, variantId?: string): string {
  return variantId ? `${itemId}::${variantId}` : itemId;
}

export function parseBulkVariantKey(key: string): { itemId: string; variantId?: string } {
  const sep = key.indexOf('::');
  if (sep === -1) return { itemId: key };
  const itemId = key.slice(0, sep);
  const variantId = key.slice(sep + 2);
  return { itemId, variantId: variantId || undefined };
}

export const SLIP_SECTION_PRESETS: Array<{
  id: string;
  label: string;
  hint: string;
  sections: ResolvedSlipSections;
}> = [
  {
    id: 'full',
    label: 'Full Slip',
    hint: 'Header, guests, packages, menu, add-ons & WhatsApp bar',
    sections: { ...DEFAULT_SLIP_SECTIONS },
  },
  {
    id: 'menu-only',
    label: 'Menu Only',
    hint: 'Ultra-clean rate card — no header, guests, packages or footer',
    sections: {
      showHeader: false,
      showPhotosButton: false,
      showCallButton: false,
      showGuestCount: false,
      showDietFilter: false,
      showOrderModeTabs: false,
      showPackages: false,
      showAddOns: false,
      showSearch: true,
      showBottomBar: false,
      showFooter: false,
      menuExpandAll: true,
    },
  },
  {
    id: 'direct-order',
    label: 'Direct Menu Order',
    hint: 'Header + expanded per-item menu + WhatsApp send bar',
    sections: {
      showHeader: true,
      showPhotosButton: true,
      showCallButton: true,
      showGuestCount: false,
      showDietFilter: false,
      showOrderModeTabs: false,
      showPackages: false,
      showAddOns: false,
      showSearch: true,
      showBottomBar: true,
      showFooter: false,
      menuExpandAll: true,
    },
  },
  {
    id: 'minimal-package',
    label: 'Clean Packages',
    hint: 'No header or add-ons — guests, packages & menu only',
    sections: {
      showHeader: false,
      showPhotosButton: false,
      showCallButton: false,
      showGuestCount: true,
      showDietFilter: true,
      showOrderModeTabs: false,
      showPackages: true,
      showAddOns: false,
      showSearch: false,
      showBottomBar: true,
      showFooter: false,
      menuExpandAll: false,
    },
  },
];
