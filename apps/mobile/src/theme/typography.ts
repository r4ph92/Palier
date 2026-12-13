import { StyleSheet } from 'react-native';
import { fontFamilies } from './tokens';

export const typography = StyleSheet.create({
  eyebrow: { fontWeight: '600', fontSize: 15, lineHeight: 20 },
  title: { fontWeight: '600', fontSize: 32, lineHeight: 39, letterSpacing: -0.8 },
  lotName: { fontWeight: '600', fontSize: 17, lineHeight: 23 },
  sessionAmount: { fontFamily: fontFamilies.monoSemiBold, fontSize: 30, lineHeight: 36, fontVariant: ['tabular-nums'] },
  countNumber: { fontWeight: '600', fontSize: 30, lineHeight: 36, fontVariant: ['tabular-nums'] },
  countState: { fontWeight: '600', fontSize: 22, lineHeight: 28 },
  // No line height: the line holding the larger spot number grows on its own, the next lines stay tight.
  spotLine: { fontWeight: '600', fontSize: 22 },
  spotNumber: { fontFamily: fontFamilies.monoSemiBold, fontSize: 36, fontVariant: ['tabular-nums'] },
  // The spot on the session's signage panel: the largest thing on the screen, like a number painted on the floor.
  spotPanelNumber: { fontFamily: fontFamilies.monoSemiBold, fontSize: 72, lineHeight: 80, letterSpacing: -1.5, fontVariant: ['tabular-nums'] },
  // A figure inside a sentence of body text: monospaced digits for guidance and timers.
  figure: { fontFamily: fontFamilies.mono, fontSize: 16, lineHeight: 22, fontVariant: ['tabular-nums'] },
  figureStrong: { fontFamily: fontFamilies.monoSemiBold, fontSize: 17, fontVariant: ['tabular-nums'] },
  countLabel: { fontSize: 14, lineHeight: 18 },
  body: { fontSize: 17, lineHeight: 23 },
  detail: { fontSize: 15, lineHeight: 21 },
  section: { fontSize: 21, fontWeight: '600', letterSpacing: -0.35 },
  bodyStrong: { fontWeight: '600', fontSize: 17 },
  textButton: { fontWeight: '600', fontSize: 16, lineHeight: 20 },
  button: { fontWeight: '600', fontSize: 17 },
});
