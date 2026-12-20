import type { CatererConfig, DishItem, SlipSections } from '../types/menuslip';

export const SLIP_SECTION_KEYS = [
  'showHeader',
  'showCityInHeader',
  'showCredentialsStrip',
  'showPhotosButton',
  'showCallButton',
  'showWhatsAppButton',
  'showGuestCount',
  'showDietFilter',
  'showOrderModeTabs',
  'showPackages',
  'showAddOns',
  'showSearch',
  'showCustomDishRequest',
  'showBottomBar',
  'showFooter',
  'menuExpandAll',
] as const satisfies ReadonlyArray<keyof SlipSections>;

export type SlipSectionKey = (typeof SLIP_SECTION_KEYS)[number];

export interface ResolvedSlipSections {
  showHeader: boolean;
  showCityInHeader: boolean;
  showCredentialsStrip: boolean;
  showPhotosButton: boolean;
  showCallButton: boolean;
  showWhatsAppButton: boolean;
  showGuestCount: boolean;
  showDietFilter: boolean;
  showOrderModeTabs: boolean;
  showPackages: boolean;
  showAddOns: boolean;
  showSearch: boolean;
  showCustomDishRequest: boolean;
  showBottomBar: boolean;
  showFooter: boolean;
  menuExpandAll: boolean;
}

export const DEFAULT_SLIP_SECTIONS: ResolvedSlipSections = {
  showHeader: true,
  showCityInHeader: true,
  showCredentialsStrip: true,
  showPhotosButton: true,
  showCallButton: true,
  showWhatsAppButton: true,
  showGuestCount: true,
  showDietFilter: true,
  showOrderModeTabs: true,
  showPackages: true,
  showAddOns: true,
  showSearch: true,
  showCustomDishRequest: true,
  showBottomBar: true,
  showFooter: true,
  menuExpandAll: false,
};

export function resolveSlipSections(raw?: SlipSections): ResolvedSlipSections {
  return {
    showHeader: raw?.showHeader !== false,
    showCityInHeader: raw?.showCityInHeader !== false,
    showCredentialsStrip: raw?.showCredentialsStrip !== false,
    showPhotosButton: raw?.showPhotosButton !== false,
    showCallButton: raw?.showCallButton !== false,
    showWhatsAppButton: raw?.showWhatsAppButton !== false,
    showGuestCount: raw?.showGuestCount !== false,
    showDietFilter: raw?.showDietFilter !== false,
    showOrderModeTabs: raw?.showOrderModeTabs !== false,
    showPackages: raw?.showPackages !== false,
    showAddOns: raw?.showAddOns !== false,
    showSearch: raw?.showSearch !== false,
    showCustomDishRequest: raw?.showCustomDishRequest !== false,
    showBottomBar: raw?.showBottomBar !== false,
    showFooter: raw?.showFooter !== false,
    menuExpandAll: raw?.menuExpandAll === true,
  };
}

export function isUnlimitedSlotLimit(limit?: number | null): boolean {
  return limit === null || limit === undefined || !Number.isFinite(limit) || limit <= 0;
}

export function isDishAllowedInPackage(
  dish: Pick<DishItem, 'packageIds'>,
  packageId: string
): boolean {
  if (!dish.packageIds || dish.packageIds.length === 0) return true;
  if (!packageId) return true;
  return dish.packageIds.includes(packageId);
}

export function resolveDietOptionLabel(
  config: Pick<CatererConfig, 'dietOptionLabel'>,
  fallbackLabel: string
): string {
  const custom = (config.dietOptionLabel ?? '').trim();
  return custom ? custom.slice(0, 32) : fallbackLabel;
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
      showCityInHeader: false,
      showCredentialsStrip: false,
      showPhotosButton: false,
      showCallButton: false,
      showWhatsAppButton: false,
      showGuestCount: false,
      showDietFilter: false,
      showOrderModeTabs: false,
      showPackages: false,
      showAddOns: false,
      showSearch: true,
      showCustomDishRequest: false,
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
      showCityInHeader: true,
      showCredentialsStrip: true,
      showPhotosButton: true,
      showCallButton: true,
      showWhatsAppButton: true,
      showGuestCount: false,
      showDietFilter: false,
      showOrderModeTabs: false,
      showPackages: false,
      showAddOns: false,
      showSearch: true,
      showCustomDishRequest: true,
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
      showCityInHeader: false,
      showCredentialsStrip: false,
      showPhotosButton: false,
      showCallButton: false,
      showWhatsAppButton: false,
      showGuestCount: true,
      showDietFilter: true,
      showOrderModeTabs: false,
      showPackages: true,
      showAddOns: false,
      showSearch: false,
      showCustomDishRequest: true,
      showBottomBar: true,
      showFooter: false,
      menuExpandAll: false,
    },
  },
];
