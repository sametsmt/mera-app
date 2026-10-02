export const colors = {
  primary: '#2E7D32',
  primaryDark: '#1B5E20',
  accent: '#E0A526',
  background: '#FFFFFF',
  surface: '#F6F6F3',
  border: '#E3E3DD',
  text: '#1C1C1A',
  textMuted: '#6B6B66',
  danger: '#C62828',
  white: '#FFFFFF',
  black: '#000000',
} as const;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
} as const;

export const radius = {
  sm: 8,
  md: 12,
  lg: 16,
  full: 999,
} as const;

export const fontSize = {
  sm: 13,
  md: 16,
  lg: 20,
  xl: 28,
} as const;

export const theme = { colors, spacing, radius, fontSize };
