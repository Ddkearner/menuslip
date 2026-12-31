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
    subtitle: 'Tactile Pills · Elevated',
    styleVariant: 'material',
    deskBg: '#EEF2F8',
    slipSurface: '#FFFFFF',
    slipHighlight: '#F3F6FC',
    slipBorder: '#D8E0EE',
    slipDivider: '#E8ECF4',
    inkPrimary: '#1A1C1E',
    inkSecondary: '#5B6068',
    accent: '#1A73E8',
    accentSoft: '#E8F0FE',
  },
  {
    id: 'bento',
    name: 'Bento Grid',
    subtitle: 'Modular Cards · Scannable',
    styleVariant: 'bento',
    deskBg: '#F4F4F6',
    slipSurface: '#FFFFFF',
    slipHighlight: '#F8F8FA',
    slipBorder: '#E2E2E8',
    slipDivider: '#EEEEF2',
    inkPrimary: '#141417',
    inkSecondary: '#63636E',
    accent: '#2563EB',
    accentSoft: '#EFF4FF',
  },
  {
    id: 'swiss',
    name: 'Swiss Minimal',
    subtitle: 'Strict Grid · Stark Contrast',
    styleVariant: 'swiss',
    deskBg: '#FAFAFA',
    slipSurface: '#FFFFFF',
    slipHighlight: '#F4F4F5',
    slipBorder: '#E4E4E7',
    slipDivider: '#F0F0F2',
    inkPrimary: '#09090B',
    inkSecondary: '#52525B',
    accent: '#18181B',
    accentSoft: '#F4F4F5',
  },
  {
    id: 'utility',
    name: 'Functional Utility',
    subtitle: 'High Contrast · Big Tap Targets',
    styleVariant: 'utility',
    deskBg: '#F3F4F6',
    slipSurface: '#FFFFFF',
    slipHighlight: '#F0FDF4',
    slipBorder: '#1F2937',
    slipDivider: '#D1D5DB',
    inkPrimary: '#0B0C0C',
    inkSecondary: '#4B5563',
    accent: '#00703C',
    accentSoft: '#E6F4EC',
  },
  {
    id: 'editorial',
    name: 'Editorial Flow',
    subtitle: 'Calm Reading · Catalog Clarity',
    styleVariant: 'editorial',
    deskBg: '#FAF9F6',
    slipSurface: '#FFFFFF',
    slipHighlight: '#F7F5F0',
    slipBorder: '#E7E3DA',
    slipDivider: '#F0EDE6',
    inkPrimary: '#1F1E1B',
    inkSecondary: '#66635B',
    accent: '#2F5241',
    accentSoft: '#EDF2EF',
  },
  {
    id: 'fluent',
    name: 'Fluent Layered',
    subtitle: 'Subtle Depth · Crisp Strokes',
    styleVariant: 'fluent',
    deskBg: '#F0F4F8',
    slipSurface: '#FFFFFF',
    slipHighlight: '#F6F9FC',
    slipBorder: '#DCE3EC',
    slipDivider: '#EAF0F6',
    inkPrimary: '#1B1F24',
    inkSecondary: '#57606A',
    accent: '#0F6CBD',
    accentSoft: '#EBF3FC',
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
