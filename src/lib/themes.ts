import type { CSSProperties } from 'react';
import type { ThemePresetId } from '../types/menuslip';

export type SlipStyleVariant =
  | 'apple'
  | 'material'
  | 'bento'
  | 'swiss'
  | 'utility'
  | 'editorial'
  | 'fluent';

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
    id: 'apple',
    name: 'iPhone Clean',
    subtitle: 'Cupertino · Primary Style',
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
    id: 'material',
    name: 'Material Design 3',
    subtitle: 'Tonal Cards · Pill Controls',
    styleVariant: 'material',
    deskBg: '#E9EEF6',
    slipSurface: '#FFFFFF',
    slipHighlight: '#EDF2FA',
    slipBorder: '#D3DCEB',
    slipDivider: '#E4EAF3',
    inkPrimary: '#1A1C1E',
    inkSecondary: '#5B6068',
    accent: '#0B57D0',
    accentSoft: '#D3E3FD',
  },
  {
    id: 'bento',
    name: 'Bento Grid',
    subtitle: 'Detached Tiles · Scannable',
    styleVariant: 'bento',
    deskBg: '#ECEDF0',
    slipSurface: '#FFFFFF',
    slipHighlight: '#F7F8FA',
    slipBorder: '#D6D8E0',
    slipDivider: '#EAECEF',
    inkPrimary: '#141417',
    inkSecondary: '#5F626E',
    accent: '#2563EB',
    accentSoft: '#DBEAFE',
  },
  {
    id: 'swiss',
    name: 'Swiss Minimal',
    subtitle: 'Zero Radius · Sharp Grid',
    styleVariant: 'swiss',
    deskBg: '#FFFFFF',
    slipSurface: '#FFFFFF',
    slipHighlight: '#F4F4F5',
    slipBorder: '#D4D4D8',
    slipDivider: '#E4E4E7',
    inkPrimary: '#09090B',
    inkSecondary: '#52525B',
    accent: '#09090B',
    accentSoft: '#F4F4F5',
  },
  {
    id: 'utility',
    name: 'Functional Utility',
    subtitle: '2px Borders · Big Tap Targets',
    styleVariant: 'utility',
    deskBg: '#F3F4F6',
    slipSurface: '#FFFFFF',
    slipHighlight: '#ECFDF5',
    slipBorder: '#111827',
    slipDivider: '#D1D5DB',
    inkPrimary: '#0B0C0C',
    inkSecondary: '#374151',
    accent: '#00703C',
    accentSoft: '#D1FAE5',
  },
  {
    id: 'editorial',
    name: 'Editorial Flow',
    subtitle: 'Warm Serif · Airy Reading',
    styleVariant: 'editorial',
    deskBg: '#F8F5EE',
    slipSurface: '#FFFEFA',
    slipHighlight: '#F4EFE4',
    slipBorder: '#E5DEC9',
    slipDivider: '#ECE6D8',
    inkPrimary: '#1F1E1B',
    inkSecondary: '#666158',
    accent: '#2F5241',
    accentSoft: '#E6EFEA',
  },
  {
    id: 'fluent',
    name: 'Fluent Layered',
    subtitle: 'Acrylic Depth · Accent Rail',
    styleVariant: 'fluent',
    deskBg: '#E6ECF3',
    slipSurface: '#FFFFFF',
    slipHighlight: '#F3F7FB',
    slipBorder: '#CFD8E3',
    slipDivider: '#E2E9F1',
    inkPrimary: '#1B1F24',
    inkSecondary: '#57606A',
    accent: '#0F6CBD',
    accentSoft: '#DFEEFA',
  },
];

// Graceful mapping for older saved theme IDs onto the 7 proven UI styles
const LEGACY_THEME_MAP: Partial<Record<ThemePresetId, ThemePresetId>> = {
  forest: 'editorial',
  doodle: 'bento',
  noir: 'swiss',
  royal: 'editorial',
  zen: 'fluent',
  receipt: 'utility',
  pastel: 'material',
  brutal: 'utility',
  olive: 'editorial',
  spring: 'apple',
  summer: 'material',
  autumn: 'editorial',
  winter: 'fluent',
  terracotta: 'editorial',
  slate: 'fluent',
  saffron: 'material',
  obsidian: 'swiss',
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
  const mappedId = presetId ? LEGACY_THEME_MAP[presetId] ?? presetId : 'apple';
  const base = SLIP_THEMES.find((t) => t.id === mappedId) ?? SLIP_THEMES[0];
  const validCustom =
    customAccent && HEX_COLOR_RE.test(customAccent) ? customAccent : '';

  const accent = validCustom || base.accent;
  const accentSoft = validCustom
    ? blendHexWithWhite(validCustom, 0.89)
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
