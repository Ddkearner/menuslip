import type { CSSProperties } from 'react';
import type { BusinessType, SlipLayoutVariant, ThemePresetId } from '../types/menuslip';

export type SlipStyleVariant =
  | 'paper'
  | 'apple'
  | 'doodle'
  | 'noir'
  | 'royal'
  | 'zen'
  | 'receipt'
  | 'pastel'
  | 'brutal'
  | 'olive';

export interface SlipThemeDefinition {
  id: ThemePresetId;
  name: string;
  subtitle: string;
  styleVariant: SlipStyleVariant;
  deskBg: string;
  slipSurface: string;
  slipHighlight: string;
  slipBorder: string;
  slipDivider: string;
  inkPrimary: string;
  inkSecondary: string;
  accent: string;
  accentSoft: string;
}

export const SLIP_THEMES: SlipThemeDefinition[] = [
  {
    id: 'forest',
    name: 'Classic Slip',
    subtitle: 'Green & Cream · Default',
    styleVariant: 'paper',
    deskBg: '#F6F4EF',
    slipSurface: '#FFFFFF',
    slipHighlight: '#FAF8F4',
    slipBorder: '#E6E1D8',
    slipDivider: '#EFECE6',
    inkPrimary: '#1C1A18',
    inkSecondary: '#635E57',
    accent: '#1F4D3A',
    accentSoft: '#EBF2EE',
  },
  {
    id: 'apple',
    name: 'iPhone Clean',
    subtitle: 'Apple Blue · Crisp White',
    styleVariant: 'apple',
    deskBg: '#F5F5F7',
    slipSurface: '#FFFFFF',
    slipHighlight: '#F2F7FD',
    slipBorder: '#E5E5EA',
    slipDivider: '#EFEFF4',
    inkPrimary: '#1D1D1F',
    inkSecondary: '#6E6E73',
    accent: '#0071E3',
    accentSoft: '#E8F2FC',
  },
  {
    id: 'doodle',
    name: 'Doodle 3D',
    subtitle: '2D Sketch · Kids 3D',
    styleVariant: 'doodle',
    deskBg: '#FFF8E7',
    slipSurface: '#FFFFFF',
    slipHighlight: '#FFF2C6',
    slipBorder: '#232020',
    slipDivider: '#E9DCC0',
    inkPrimary: '#232020',
    inkSecondary: '#5C534B',
    accent: '#FF5A36',
    accentSoft: '#FFE8DF',
  },
  {
    id: 'noir',
    name: 'Midnight Gold',
    subtitle: 'Fine Dining · Dark',
    styleVariant: 'noir',
    deskBg: '#0E0E11',
    slipSurface: '#18181D',
    slipHighlight: '#212026',
    slipBorder: '#2F2C27',
    slipDivider: '#262421',
    inkPrimary: '#F5F1E8',
    inkSecondary: '#A8A296',
    accent: '#D4AF37',
    accentSoft: '#2A2416',
  },
  {
    id: 'royal',
    name: 'Royal Banquet',
    subtitle: 'Wedding Gold · Maroon',
    styleVariant: 'royal',
    deskBg: '#F9F2E7',
    slipSurface: '#FFFDF9',
    slipHighlight: '#FAF1E2',
    slipBorder: '#CFAF72',
    slipDivider: '#EBDFC8',
    inkPrimary: '#2A181B',
    inkSecondary: '#6E5659',
    accent: '#6E1B2A',
    accentSoft: '#F5E6E9',
  },
  {
    id: 'zen',
    name: 'Kyoto Zen',
    subtitle: 'Flat Stone · Hairline',
    styleVariant: 'zen',
    deskBg: '#F2F0EA',
    slipSurface: '#FAF9F5',
    slipHighlight: '#EFECE4',
    slipBorder: '#D5D0C5',
    slipDivider: '#E4E0D6',
    inkPrimary: '#1E221F',
    inkSecondary: '#626862',
    accent: '#2F4838',
    accentSoft: '#E7EFE9',
  },
  {
    id: 'receipt',
    name: 'Thermal Ticket',
    subtitle: 'Vintage Bistro · Mono',
    styleVariant: 'receipt',
    deskBg: '#EFEAE0',
    slipSurface: '#FCFBF7',
    slipHighlight: '#F4EFE4',
    slipBorder: '#B9B0A0',
    slipDivider: '#D4CCBE',
    inkPrimary: '#1C1B19',
    inkSecondary: '#5E5950',
    accent: '#C43B27',
    accentSoft: '#FBEAE7',
  },
  {
    id: 'pastel',
    name: 'Cloud Bakery',
    subtitle: 'Soft Clay · Rose',
    styleVariant: 'pastel',
    deskBg: '#FAF2F5',
    slipSurface: '#FFFFFF',
    slipHighlight: '#FFF6F9',
    slipBorder: '#F0DCE4',
    slipDivider: '#F5E7ED',
    inkPrimary: '#2D2028',
    inkSecondary: '#7B6572',
    accent: '#C74978',
    accentSoft: '#FBEAF0',
  },
  {
    id: 'brutal',
    name: 'Pop Zine',
    subtitle: 'Street Food · Bold',
    styleVariant: 'brutal',
    deskBg: '#F3F3EE',
    slipSurface: '#FFFFFF',
    slipHighlight: '#E9FF70',
    slipBorder: '#111111',
    slipDivider: '#D6D6CE',
    inkPrimary: '#111111',
    inkSecondary: '#4A4A44',
    accent: '#2244FF',
    accentSoft: '#E4E9FF',
  },
  {
    id: 'olive',
    name: 'Olive Villa',
    subtitle: 'Farm Table · Terracotta',
    styleVariant: 'olive',
    deskBg: '#F5F1E8',
    slipSurface: '#FFFDFA',
    slipHighlight: '#F8F2E6',
    slipBorder: '#DFD5C3',
    slipDivider: '#ECE4D6',
    inkPrimary: '#262A21',
    inkSecondary: '#65695C',
    accent: '#B55131',
    accentSoft: '#F7E9E3',
  },
];

// Graceful mapping for older saved theme IDs
const LEGACY_THEME_MAP: Partial<Record<ThemePresetId, ThemePresetId>> = {
  terracotta: 'olive',
  slate: 'zen',
  saffron: 'royal',
  obsidian: 'noir',
};

const HEX_COLOR_RE = /^#[0-9A-Fa-f]{6}$/;

function blendHexWithWhite(hex: string, whiteRatio = 0.89): string {
  const clean = hex.slice(1);
  const r = Number.parseInt(clean.slice(0, 2), 16);
  const g = Number.parseInt(clean.slice(2, 4), 16);
  const b = Number.parseInt(clean.slice(4, 6), 16);
  const mr = Math.round(r * (1 - whiteRatio) + 255 * whiteRatio);
  const mg = Math.round(g * (1 - whiteRatio) + 255 * whiteRatio);
  const mb = Math.round(b * (1 - whiteRatio) + 255 * whiteRatio);
  return `#${mr.toString(16).padStart(2, '0')}${mg.toString(16).padStart(2, '0')}${mb.toString(16).padStart(2, '0')}`;
}

export function getContrastInkForHex(hex: string): string {
  if (!HEX_COLOR_RE.test(hex)) return '#FFFFFF';
  const clean = hex.slice(1);
  const r = Number.parseInt(clean.slice(0, 2), 16) / 255;
  const g = Number.parseInt(clean.slice(2, 4), 16) / 255;
  const b = Number.parseInt(clean.slice(4, 6), 16) / 255;
  const luminance = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return luminance > 0.56 ? '#181614' : '#FFFFFF';
}

export function resolveSlipTheme(
  presetId?: ThemePresetId,
  customAccent?: string
): SlipThemeDefinition & { accentInk: string } {
  const mappedId = presetId ? LEGACY_THEME_MAP[presetId] ?? presetId : 'forest';
  const base = SLIP_THEMES.find((t) => t.id === mappedId) ?? SLIP_THEMES[0];
  const validCustom =
    customAccent && HEX_COLOR_RE.test(customAccent) ? customAccent : '';

  const accent = validCustom || base.accent;
  const accentSoft = validCustom
    ? base.styleVariant === 'noir'
      ? '#262320'
      : blendHexWithWhite(validCustom, 0.89)
    : base.accentSoft;
  const accentInk = getContrastInkForHex(accent);

  return {
    ...base,
    accent,
    accentSoft,
    accentInk,
  };
}

export function buildSlipThemeVars(
  presetId?: ThemePresetId,
  customAccent?: string
): CSSProperties {
  const t = resolveSlipTheme(presetId, customAccent);
  return {
    '--desk-bg': t.deskBg,
    '--slip-surface': t.slipSurface,
    '--slip-highlight': t.slipHighlight,
    '--slip-border': t.slipBorder,
    '--slip-divider': t.slipDivider,
    '--ink-primary': t.inkPrimary,
    '--ink-secondary': t.inkSecondary,
    '--accent': t.accent,
    '--accent-soft': t.accentSoft,
    '--accent-ink': t.accentInk,
  } as CSSProperties;
}

export interface LayoutVariationOption {
  id: SlipLayoutVariant;
  businessType: BusinessType;
  name: string;
  subtitle: string;
}

export const LAYOUT_VARIATIONS: LayoutVariationOption[] = [
  {
    id: 'catering-classic',
    businessType: 'catering',
    name: 'Classic Slip',
    subtitle: 'Decluttered · Crisp cards · Clean hierarchy',
  },
  {
    id: 'catering-editorial',
    businessType: 'catering',
    name: 'Editorial Atelier',
    subtitle: 'Merged header · Serif display · Spacious 18px corners',
  },
  {
    id: 'catering-liquid-glass',
    businessType: 'catering',
    name: 'Liquid Glass',
    subtitle: 'Real optical glass bending · Specular rim · Frosted aura',
  },
  {
    id: 'tent-showcase',
    businessType: 'tent-decor',
    name: 'Showcase Grid',
    subtitle: 'Work proof slider · Crisp catalog · Clean spacing',
  },
  {
    id: 'tent-atelier',
    businessType: 'tent-decor',
    name: 'Luxury Lookbook',
    subtitle: 'Editorial serif · Merged panels · Hover lift',
  },
  {
    id: 'tent-liquid-glass',
    businessType: 'tent-decor',
    name: 'Liquid Glass',
    subtitle: 'Real optical glass bending · Specular rim · Frosted aura',
  },
];

export function resolveLayoutVariant(
  businessType?: BusinessType,
  raw?: SlipLayoutVariant
): SlipLayoutVariant {
  const isTent = businessType === 'tent-decor';
  if (raw) {
    const match = LAYOUT_VARIATIONS.find((v) => v.id === raw);
    if (match && match.businessType === (isTent ? 'tent-decor' : 'catering')) {
      return raw;
    }
  }
  return isTent ? 'tent-showcase' : 'catering-classic';
}
