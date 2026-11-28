// The one source of the app's colours, taken from the web app (web/index.css). Screens use them
// as Tailwind names (bg-surface, text-ink); code that needs a raw value reads the palette.

export type ThemeName = 'dark' | 'light';

// The web app starts dark, so the mobile app does too.
export const DEFAULT_THEME: ThemeName = 'dark';

export interface Palette {
  page: string;
  surface: string;
  raised: string;
  field: string;
  edge: string;
  ink: string;
  inkMuted: string;
  inkSubtle: string;
  accent: string;
  // A solid fill behind white text; accent is too light for that in dark mode.
  action: string;
  info: string;
  success: string;
  danger: string;
  pink: string;
  amber: string;
}

export const PALETTES: Record<ThemeName, Palette> = {
  dark: {
    page: '#111827',
    surface: '#1F2937',
    raised: '#374151',
    field: '#111827',
    edge: '#4B5563',
    ink: '#F9FAFB',
    inkMuted: '#D1D5DB',
    inkSubtle: '#9CA3AF',
    accent: '#A78BFA',
    action: '#7C3AED',
    info: '#60A5FA',
    success: '#34D399',
    danger: '#F87171',
    pink: '#F472B6',
    amber: '#FBBF24',
  },
  // Accents are darker than the web's so that small text stays readable on white (4.5:1).
  light: {
    page: '#F8FAFC',
    surface: '#FFFFFF',
    raised: '#F1F5F9',
    field: '#F8FAFC',
    edge: '#E2E8F0',
    ink: '#0F172A',
    inkMuted: '#475569',
    inkSubtle: '#64748B',
    accent: '#6D28D9',
    action: '#7C3AED',
    info: '#1D4ED8',
    success: '#047857',
    danger: '#B91C1C',
    pink: '#BE185D',
    amber: '#B45309',
  },
};

export interface Gradients {
  // Behind white button text, so both ends keep at least 4.5:1 against white.
  action: string[];
  // Large display text such as the name on Home.
  brandText: string[];
  // The Voice page heading, blue to teal as on the web.
  voiceText: string[];
  authBackground: string[];
}

export const GRADIENTS: Record<ThemeName, Gradients> = {
  dark: {
    action: ['#4F46E5', '#7C3AED'],
    brandText: ['#60A5FA', '#A78BFA', '#E879F9'],
    voiceText: ['#60A5FA', '#22D3EE', '#2DD4BF'],
    authBackground: ['#0F172A', '#4C1D95', '#0F172A'],
  },
  light: {
    action: ['#4F46E5', '#7C3AED'],
    brandText: ['#2563EB', '#7C3AED', '#C026D3'],
    voiceText: ['#2563EB', '#0891B2', '#0D9488'],
    authBackground: ['#F8FAFC', '#EDE9FE', '#F8FAFC'],
  },
};

export function themeFromStored(stored: string | null): ThemeName {
  return stored === 'light' || stored === 'dark' ? stored : DEFAULT_THEME;
}

export function otherTheme(theme: ThemeName): ThemeName {
  return theme === 'dark' ? 'light' : 'dark';
}

// Tailwind needs "r g b" channels so that classes such as bg-info/10 can set the opacity.
function toChannels(hex: string): string {
  const value = parseInt(hex.slice(1), 16);
  return `${(value >> 16) & 255} ${(value >> 8) & 255} ${value & 255}`;
}

// inkMuted becomes --color-ink-muted, the name tailwind.config.js refers to.
export function cssVariables(palette: Palette): Record<string, string> {
  const entries = Object.entries(palette).map(([name, hex]) => {
    const dashed = name.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`);
    return [`--color-${dashed}`, toChannels(hex)];
  });
  return Object.fromEntries(entries);
}
