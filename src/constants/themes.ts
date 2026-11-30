/**
 * JStream Theme System - 2-axis theme palette (themeMode × themeFlavor)
 *
 * Theme Modes: 'dark' | 'light'
 * Theme Flavors: 'default' | 'emerald' | 'ocean' | 'rose' | 'violet' | 'amber'
 *
 * Default flavor preserves the exact original JStream dark/light colors.
 * Other flavors are high-contrast paired palettes that adapt between modes.
 */

export type ThemeMode = 'dark' | 'light';
export type ThemeFlavor = 'default' | 'emerald' | 'ocean' | 'rose' | 'violet' | 'amber';

export interface ThemePalette {
  // Core semantic colors
  bg: string;
  canvas: string;
  surface: string;
  surfaceElevated: string;
  surfaceCard: string;
  surfaceHover: string;
  border: string;
  hairline: string;
  hairlineHover: string;
  text: string;
  textPrimary: string;
  textSecondary: string;
  textMuted: string;
  textDim: string;
  primary: string;
  onPrimary: string;
  accent: string;
  onAccent: string;
  error: string;
  // Semantic accent variants for UI elements
  accentHover: string;
  accentActive: string;
  accentSubtle: string;
  accentBorder: string;
}

export interface ThemeFlavorDefinition {
  id: ThemeFlavor;
  name: string;
  description: string;
  // Color preview for settings UI
  previewColors: {
    dark: { primary: string; accent: string; bg: string; onAccent: string };
    light: { primary: string; accent: string; bg: string; onAccent: string };
  };
  dark: ThemePalette;
  light: ThemePalette;
}

/**
 * DEFAULT FLAVOR - Preserves exact original JStream colors
 * These values match the current index.css exactly
 */
const defaultDark: ThemePalette = {
  bg: '#141414',
  canvas: '#141414',
  surface: '#1E1E1E',
  surfaceElevated: '#262626',
  surfaceCard: '#1E1E1E',
  surfaceHover: '#282828',
  border: '#2E2E2E',
  hairline: '#2E2E2E',
  hairlineHover: 'rgba(255, 255, 255, 0.16)',
  text: '#F4F4F2',
  textPrimary: '#F4F4F2',
  textSecondary: '#9A9A9A',
  textMuted: '#9A9A9A',
  textDim: '#666666',
  primary: '#F4F4F2',
  onPrimary: '#141414',
  accent: '#F4F4F2',
  onAccent: '#141414',
  error: '#E5484D',
  accentHover: '#FFFFFF',
  accentActive: '#E0E0E0',
  accentSubtle: 'rgba(244, 244, 242, 0.12)',
  accentBorder: 'rgba(244, 244, 242, 0.3)',
};

const defaultLight: ThemePalette = {
  bg: '#F7F7F5',
  canvas: '#F7F7F5',
  surface: '#FFFFFF',
  surfaceElevated: '#F0F0EC',
  surfaceCard: '#FFFFFF',
  surfaceHover: '#F0F0EC',
  border: '#E2E2DF',
  hairline: '#E2E2DF',
  hairlineHover: 'rgba(0, 0, 0, 0.16)',
  text: '#1C1C1C',
  textPrimary: '#1C1C1C',
  textSecondary: '#686865',
  textMuted: '#686865',
  textDim: '#9E9E9A',
  primary: '#1C1C1C',
  onPrimary: '#F7F7F5',
  accent: '#1C1C1C',
  onAccent: '#F7F7F5',
  error: '#E5484D',
  accentHover: '#000000',
  accentActive: '#333333',
  accentSubtle: 'rgba(28, 28, 28, 0.1)',
  accentBorder: 'rgba(28, 28, 28, 0.25)',
};

/**
 * EMERALD FLAVOR - Rich teal/emerald palette
 * Dark: Crisp emerald on neutral near-black
 * Light: Vibrant emerald on warm white
 */
const emeraldDark: ThemePalette = {
  bg: '#0B0B0B',
  canvas: '#0B0B0B',
  surface: '#121212',
  surfaceElevated: '#1A1A1A',
  surfaceCard: '#121212',
  surfaceHover: '#1E1E1E',
  border: '#2A2A2A',
  hairline: '#2A2A2A',
  hairlineHover: 'rgba(52, 211, 153, 0.3)',
  text: '#FFFFFF',
  textPrimary: '#FFFFFF',
  textSecondary: '#A3A3A3',
  textMuted: '#A3A3A3',
  textDim: '#6B6B6B',
  primary: '#34D399',
  onPrimary: '#051D10',
  accent: '#34D399',
  onAccent: '#051D10',
  error: '#F87171',
  accentHover: '#6EE7B7',
  accentActive: '#059669',
  accentSubtle: 'rgba(52, 211, 153, 0.12)',
  accentBorder: 'rgba(52, 211, 153, 0.3)',
};

const emeraldLight: ThemePalette = {
  bg: '#F0FDF4',
  canvas: '#F0FDF4',
  surface: '#FFFFFF',
  surfaceElevated: '#DCFCE7',
  surfaceCard: '#FFFFFF',
  surfaceHover: '#E8F5E9',
  border: '#BBF7D0',
  hairline: '#BBF7D0',
  hairlineHover: 'rgba(22, 101, 52, 0.25)',
  text: '#064E2E',
  textPrimary: '#064E2E',
  textSecondary: '#166534',
  textMuted: '#166534',
  textDim: '#4ADE80',
  primary: '#059669',
  onPrimary: '#F0FDF4',
  accent: '#059669',
  onAccent: '#F0FDF4',
  error: '#DC2626',
  accentHover: '#047857',
  accentActive: '#065F46',
  accentSubtle: 'rgba(5, 150, 105, 0.1)',
  accentBorder: 'rgba(5, 150, 105, 0.25)',
};

/**
 * OCEAN FLAVOR - Deep blue/cyan palette
 * Dark: Crisp cyan on neutral near-black
 * Light: Crisp cyan on clean white
 */
const oceanDark: ThemePalette = {
  bg: '#0B0B0B',
  canvas: '#0B0B0B',
  surface: '#121212',
  surfaceElevated: '#1A1A1A',
  surfaceCard: '#121212',
  surfaceHover: '#1E1E1E',
  border: '#2A2A2A',
  hairline: '#2A2A2A',
  hairlineHover: 'rgba(34, 211, 238, 0.3)',
  text: '#FFFFFF',
  textPrimary: '#FFFFFF',
  textSecondary: '#A3A3A3',
  textMuted: '#A3A3A3',
  textDim: '#6B6B6B',
  primary: '#22D3EE',
  onPrimary: '#031016',
  accent: '#22D3EE',
  onAccent: '#031016',
  error: '#F87171',
  accentHover: '#67E8F9',
  accentActive: '#0891B2',
  accentSubtle: 'rgba(34, 211, 238, 0.12)',
  accentBorder: 'rgba(34, 211, 238, 0.3)',
};

const oceanLight: ThemePalette = {
  bg: '#ECFEFF',
  canvas: '#ECFEFF',
  surface: '#FFFFFF',
  surfaceElevated: '#CFFAFE',
  surfaceCard: '#FFFFFF',
  surfaceHover: '#E0F7FF',
  border: '#A5F3FC',
  hairline: '#A5F3FC',
  hairlineHover: 'rgba(8, 145, 178, 0.25)',
  text: '#082F3D',
  textPrimary: '#082F3D',
  textSecondary: '#0E7490',
  textMuted: '#0E7490',
  textDim: '#22D3EE',
  primary: '#0891B2',
  onPrimary: '#ECFEFF',
  accent: '#0891B2',
  onAccent: '#ECFEFF',
  error: '#DC2626',
  accentHover: '#0E7490',
  accentActive: '#155E75',
  accentSubtle: 'rgba(8, 145, 178, 0.1)',
  accentBorder: 'rgba(8, 145, 178, 0.25)',
};

/**
 * ROSE FLAVOR - Warm pink/rose palette
 * Dark: Crisp rose on neutral near-black
 * Light: Vibrant rose on warm off-white
 */
const roseDark: ThemePalette = {
  bg: '#0B0B0B',
  canvas: '#0B0B0B',
  surface: '#121212',
  surfaceElevated: '#1A1A1A',
  surfaceCard: '#121212',
  surfaceHover: '#1E1E1E',
  border: '#2A2A2A',
  hairline: '#2A2A2A',
  hairlineHover: 'rgba(251, 113, 133, 0.3)',
  text: '#FFFFFF',
  textPrimary: '#FFFFFF',
  textSecondary: '#A3A3A3',
  textMuted: '#A3A3A3',
  textDim: '#6B6B6B',
  primary: '#FB7185',
  onPrimary: '#2A060E',
  accent: '#FB7185',
  onAccent: '#2A060E',
  error: '#F87171',
  accentHover: '#FDA4B4',
  accentActive: '#E11D48',
  accentSubtle: 'rgba(251, 113, 133, 0.12)',
  accentBorder: 'rgba(251, 113, 133, 0.3)',
};

const roseLight: ThemePalette = {
  bg: '#FFF0F3',
  canvas: '#FFF0F3',
  surface: '#FFFFFF',
  surfaceElevated: '#FFE4E9',
  surfaceCard: '#FFFFFF',
  surfaceHover: '#FFF0F3',
  border: '#FECACD',
  hairline: '#FECACD',
  hairlineHover: 'rgba(225, 29, 72, 0.25)',
  text: '#5F0D1A',
  textPrimary: '#5F0D1A',
  textSecondary: '#BE123C',
  textMuted: '#BE123C',
  textDim: '#FB7185',
  primary: '#E11D48',
  onPrimary: '#FFF0F3',
  accent: '#E11D48',
  onAccent: '#FFF0F3',
  error: '#DC2626',
  accentHover: '#BE123C',
  accentActive: '#9F1239',
  accentSubtle: 'rgba(225, 29, 72, 0.1)',
  accentBorder: 'rgba(225, 29, 72, 0.25)',
};

/**
 * VIOLET FLAVOR - Deep purple/violet palette
 * Dark: Crisp violet on neutral near-black
 * Light: Elegant violet on clean white
 */
const violetDark: ThemePalette = {
  bg: '#0B0B0B',
  canvas: '#0B0B0B',
  surface: '#121212',
  surfaceElevated: '#1A1A1A',
  surfaceCard: '#121212',
  surfaceHover: '#1E1E1E',
  border: '#2A2A2A',
  hairline: '#2A2A2A',
  hairlineHover: 'rgba(196, 181, 253, 0.3)',
  text: '#FFFFFF',
  textPrimary: '#FFFFFF',
  textSecondary: '#A3A3A3',
  textMuted: '#A3A3A3',
  textDim: '#6B6B6B',
  primary: '#A78BFA',
  onPrimary: '#140A2A',
  accent: '#A78BFA',
  onAccent: '#140A2A',
  error: '#F87171',
  accentHover: '#C4B5FD',
  accentActive: '#7C3AED',
  accentSubtle: 'rgba(167, 139, 250, 0.12)',
  accentBorder: 'rgba(167, 139, 250, 0.3)',
};

const violetLight: ThemePalette = {
  bg: '#F5F3FF',
  canvas: '#F5F3FF',
  surface: '#FFFFFF',
  surfaceElevated: '#EDE9FE',
  surfaceCard: '#FFFFFF',
  surfaceHover: '#F0EBFF',
  border: '#DDD6FE',
  hairline: '#DDD6FE',
  hairlineHover: 'rgba(124, 58, 237, 0.25)',
  text: '#2E1065',
  textPrimary: '#2E1065',
  textSecondary: '#5B21B6',
  textMuted: '#5B21B6',
  textDim: '#A78BFA',
  primary: '#7C3AED',
  onPrimary: '#F5F3FF',
  accent: '#7C3AED',
  onAccent: '#F5F3FF',
  error: '#DC2626',
  accentHover: '#6D28D9',
  accentActive: '#5B21B6',
  accentSubtle: 'rgba(124, 58, 237, 0.1)',
  accentBorder: 'rgba(124, 58, 237, 0.25)',
};

/**
 * AMBER FLAVOR - Warm gold/amber palette
 * Dark: Crisp amber on neutral near-black
 * Light: Golden amber on warm cream
 */
const amberDark: ThemePalette = {
  bg: '#0B0B0B',
  canvas: '#0B0B0B',
  surface: '#121212',
  surfaceElevated: '#1A1A1A',
  surfaceCard: '#121212',
  surfaceHover: '#1E1E1E',
  border: '#2A2A2A',
  hairline: '#2A2A2A',
  hairlineHover: 'rgba(250, 204, 21, 0.3)',
  text: '#FFFFFF',
  textPrimary: '#FFFFFF',
  textSecondary: '#A3A3A3',
  textMuted: '#A3A3A3',
  textDim: '#6B6B6B',
  primary: '#FACC15',
  onPrimary: '#1A1203',
  accent: '#FACC15',
  onAccent: '#1A1203',
  error: '#F87171',
  accentHover: '#FDE047',
  accentActive: '#CA8A04',
  accentSubtle: 'rgba(250, 204, 21, 0.12)',
  accentBorder: 'rgba(250, 204, 21, 0.3)',
};

const amberLight: ThemePalette = {
  bg: '#FFFBEB',
  canvas: '#FFFBEB',
  surface: '#FFFFFF',
  surfaceElevated: '#FEF3C7',
  surfaceCard: '#FFFFFF',
  surfaceHover: '#FFF8E1',
  border: '#FDE68A',
  hairline: '#FDE68A',
  hairlineHover: 'rgba(202, 138, 4, 0.25)',
  text: '#422006',
  textPrimary: '#422006',
  textSecondary: '#854D0E',
  textMuted: '#854D0E',
  textDim: '#FACC15',
  primary: '#CA8A04',
  onPrimary: '#FFFBEB',
  accent: '#CA8A04',
  onAccent: '#FFFBEB',
  error: '#DC2626',
  accentHover: '#A16207',
  accentActive: '#854D0E',
  accentSubtle: 'rgba(202, 138, 4, 0.1)',
  accentBorder: 'rgba(202, 138, 4, 0.25)',
};

/**
 * Complete flavor definitions array
 */
export const THEME_FLAVORS: ThemeFlavorDefinition[] = [
  {
    id: 'default',
    name: 'Default',
    description: 'Original JStream monochrome precision',
    previewColors: {
      dark: { primary: '#F4F4F2', accent: '#F4F4F2', bg: '#141414', onAccent: '#141414' },
      light: { primary: '#1C1C1C', accent: '#1C1C1C', bg: '#F7F7F5', onAccent: '#F7F7F5' },
    },
    dark: defaultDark,
    light: defaultLight,
  },
  {
    id: 'emerald',
    name: 'Emerald',
    description: 'Rich teal precision with natural depth',
    previewColors: {
      dark: { primary: '#34D399', accent: '#34D399', bg: '#0B0B0B', onAccent: '#051D10' },
      light: { primary: '#059669', accent: '#059669', bg: '#F0FDF4', onAccent: '#F0FDF4' },
    },
    dark: emeraldDark,
    light: emeraldLight,
  },
  {
    id: 'ocean',
    name: 'Ocean',
    description: 'Deep cyan clarity across midnight horizons',
    previewColors: {
      dark: { primary: '#22D3EE', accent: '#22D3EE', bg: '#0B0B0B', onAccent: '#031016' },
      light: { primary: '#0891B2', accent: '#0891B2', bg: '#ECFEFF', onAccent: '#ECFEFF' },
    },
    dark: oceanDark,
    light: oceanLight,
  },
  {
    id: 'rose',
    name: 'Rose',
    description: 'Warm rose elegance with crystalline contrast',
    previewColors: {
      dark: { primary: '#FB7185', accent: '#FB7185', bg: '#0B0B0B', onAccent: '#2A060E' },
      light: { primary: '#E11D48', accent: '#E11D48', bg: '#FFF0F3', onAccent: '#FFF0F3' },
    },
    dark: roseDark,
    light: roseLight,
  },
  {
    id: 'violet',
    name: 'Violet',
    description: 'Royal violet sophistication on obsidian',
    previewColors: {
      dark: { primary: '#A78BFA', accent: '#A78BFA', bg: '#0B0B0B', onAccent: '#140A2A' },
      light: { primary: '#7C3AED', accent: '#7C3AED', bg: '#F5F3FF', onAccent: '#F5F3FF' },
    },
    dark: violetDark,
    light: violetLight,
  },
  {
    id: 'amber',
    name: 'Amber',
    description: 'Golden amber warmth with studio precision',
    previewColors: {
      dark: { primary: '#FACC15', accent: '#FACC15', bg: '#0B0B0B', onAccent: '#1A1203' },
      light: { primary: '#CA8A04', accent: '#CA8A04', bg: '#FFFBEB', onAccent: '#FFFBEB' },
    },
    dark: amberDark,
    light: amberLight,
  },
];

/**
 * Get palette for a specific mode and flavor
 */
export function getPalette(mode: ThemeMode, flavor: ThemeFlavor): ThemePalette {
  const flavorDef = THEME_FLAVORS.find(f => f.id === flavor) || THEME_FLAVORS[0];
  return mode === 'dark' ? flavorDef.dark : flavorDef.light;
}

/**
 * Get all CSS custom properties for a palette (for runtime application)
 */
export function getPaletteCSSVariables(palette: ThemePalette): Record<string, string> {
  return {
    '--color-bg': palette.bg,
    '--color-canvas': palette.canvas,
    '--color-surface': palette.surface,
    '--color-surface-elevated': palette.surfaceElevated,
    '--color-surface-card': palette.surfaceCard,
    '--color-surface-hover': palette.surfaceHover,
    '--color-border': palette.border,
    '--color-hairline': palette.hairline,
    '--color-hairline-hover': palette.hairlineHover,
    '--color-text': palette.text,
    '--color-text-primary': palette.textPrimary,
    '--color-text-secondary': palette.textSecondary,
    '--color-text-muted': palette.textMuted,
    '--color-text-dim': palette.textDim,
    '--color-primary': palette.primary,
    '--color-on-primary': palette.onPrimary,
    '--color-accent': palette.accent,
    '--color-on-accent': palette.onAccent,
    '--color-error': palette.error,
    '--color-accent-hover': palette.accentHover,
    '--color-accent-active': palette.accentActive,
    '--color-accent-subtle': palette.accentSubtle,
    '--color-accent-border': palette.accentBorder,
  };
}

/**
 * Apply palette to document.documentElement
 */
export function applyPaletteToDocument(palette: ThemePalette, mode: ThemeMode): void {
  const root = document.documentElement;
  const vars = getPaletteCSSVariables(palette);

  Object.entries(vars).forEach(([key, value]) => {
    root.style.setProperty(key, value);
  });

  // Set color-scheme for native form controls
  root.style.setProperty('color-scheme', mode);
}

/**
 * Get flavor definition by ID
 */
export function getFlavorDefinition(flavor: ThemeFlavor): ThemeFlavorDefinition {
  return THEME_FLAVORS.find(f => f.id === flavor) || THEME_FLAVORS[0];
}

/**
 * Get all flavor IDs for iteration
 */
export function getFlavorIds(): ThemeFlavor[] {
  return THEME_FLAVORS.map(f => f.id);
}