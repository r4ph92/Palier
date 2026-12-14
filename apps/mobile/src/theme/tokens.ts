export interface ColorTokens {
  readonly canvas: string;
  readonly surface: string;
  readonly sunken: string;
  readonly ink: string;
  readonly muted: string;
  readonly line: string;
  readonly free: string;
  readonly danger: string;
  // Under a quarter of the lot free, on the occupancy gauge: a fill, never text.
  readonly low: string;
  // Foreground for controls with an ink background.
  readonly onInk: string;
  // Used for primary actions, links and the assigned parking spot.
  readonly accent: string;
  readonly onAccent: string;
  // The driver's own position on a lot plan, the blue every map app uses for « you are here ».
  readonly here: string;
}

export const lightColors: ColorTokens = {
  canvas: '#F2F2F7',
  surface: '#FFFFFF',
  sunken: '#DEE9E9',
  ink: '#142D32',
  muted: '#4B534D',
  line: '#CDDADA',
  free: '#2E7D4F',
  danger: '#9C3A2A',
  low: '#B45F06',
  onInk: '#F8F9F6',
  accent: '#006C70',
  onAccent: '#FFFFFF',
  here: '#0A7AFF',
};

export const darkColors: ColorTokens = {
  canvas: '#000000',
  surface: '#1C1C1E',
  sunken: '#293B3F',
  ink: '#E7EAE4',
  muted: '#AEB6AE',
  line: '#405358',
  free: '#63B487',
  danger: '#D9705E',
  low: '#E09A3E',
  onInk: '#121513',
  accent: '#53D5CE',
  onAccent: '#103630',
  here: '#0A84FF',
};

export const fontFamilies = {
  text: 'Archivo_400Regular',
  textSemiBold: 'Archivo_600SemiBold',
  mono: 'IBMPlexMono_500Medium',
  monoSemiBold: 'IBMPlexMono_600SemiBold',
} as const;

export const spacing = {
  extraSmall: 4,
  small: 8,
  medium: 16,
  screenEdge: 20,
  large: 24,
  extraLarge: 40,
} as const;

export const MINIMUM_TOUCH_TARGET = 44;
