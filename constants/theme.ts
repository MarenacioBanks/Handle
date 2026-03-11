export const Colors = {
  background: '#0F172A', // Command Blue-Black
  surface: '#1E293B',
  surfaceLight: '#334155',
  primary: '#06B6D4', // Electric Cyan
  primaryDark: '#0891B2',
  text: '#F8FAFC',
  textSecondary: '#94A3B8',
  textMuted: '#64748B',
  border: '#475569',
  success: '#10B981',
  securityGreen: '#34D399', // Security Green for trusted connections
  error: '#EF4444',
  danger: '#EF4444', // Alias for error
  warning: '#F59E0B',
  warningAmber: '#FBBF24', // Warning Amber for filtered items
  white: '#FFFFFF',
  glassBg: 'rgba(30, 41, 59, 0.8)',
  glassBlur: 'rgba(30, 41, 59, 0.6)',
  // Persona colors
  personalBlue: '#06B6D4', // Electric Cyan for Personal mode
  businessGreen: '#34D399', // Security Green for Business mode
  ghostAmber: '#FBBF24', // Warning Amber for Ghost mode
  // Tactical finishes
  brushedMetal: '#374151',
  frostedGlass: 'rgba(51, 65, 85, 0.7)',
  matteBlack: '#0A0F1C',
};

// Tactical matte finish styles
export const TacticalFinishes = {
  brushedMetal: {
    backgroundColor: '#374151',
    borderWidth: 1,
    borderColor: '#4B5563',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 3,
  },
  frostedGlass: {
    backgroundColor: 'rgba(51, 65, 85, 0.7)',
    borderWidth: 1,
    borderColor: 'rgba(71, 85, 105, 0.5)',
    backdropFilter: 'blur(10px)',
  },
  matteBlack: {
    backgroundColor: '#0A0F1C',
    borderWidth: 1,
    borderColor: '#1E293B',
  },
};

export const Spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
  xxl: 48,
};

export const BorderRadius = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  full: 9999,
};

export const Typography = {
  h1: {
    fontSize: 32,
    fontWeight: '700' as const,
    letterSpacing: -0.5,
  },
  h2: {
    fontSize: 24,
    fontWeight: '600' as const,
    letterSpacing: -0.3,
  },
  h3: {
    fontSize: 20,
    fontWeight: '600' as const,
  },
  body: {
    fontSize: 16,
    fontWeight: '400' as const,
  },
  bodySmall: {
    fontSize: 14,
    fontWeight: '400' as const,
  },
  caption: {
    fontSize: 12,
    fontWeight: '400' as const,
  },
};

// Default theme export for components that import { theme }
export const theme = {
  colors: Colors,
  spacing: Spacing,
  borderRadius: BorderRadius,
  typography: Typography,
  tacticalFinishes: TacticalFinishes,
};
