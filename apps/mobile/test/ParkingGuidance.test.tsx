import type { CurrentParkingSession, PlanAisle } from '@palier/shared-types';
import { act, render, screen, within } from '@testing-library/react-native';
import { AccessibilityInfo, StyleSheet } from 'react-native';
import { applyLanguage, type SupportedLanguage } from '../src/i18n/i18n';
import { fontFamilies } from '../src/theme/tokens';
import { MAXIMUM_SCREEN_SHARE } from '../src/screens/LevelPlanDrawing';
import { RIPPLE_MILLISECONDS, RIPPLE_PLAYS } from '../src/screens/PlanMarks';
import { ParkingGuidance } from '../src/screens/ParkingGuidance';
import { julieAtB3, parkingDemoP1Plan } from './fakeParkingSessionClient';
import { asSeen, visibleText } from './visibleText';

// The jest preset reports a font scale of 2; the markers sit inside the rectangles at the default size.
let mockFontScale = 1;
jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({
  __esModule: true,
  default: () => ({ width: 393, height: 852, scale: 3, fontScale: mockFontScale }),
}));

const [aisleA, aisleB] = parkingDemoP1Plan.aisles as [PlanAisle, PlanAisle];

async function showGuidance(currentAisle: PlanAisle | null, session: CurrentParkingSession = julieAtB3(), language: SupportedLanguage = 'fr') {
  applyLanguage(language);
  await render(<ParkingGuidance session={session} currentAisle={currentAisle} />);
}

describe('ParkingGuidance', () => {
  afterEach(() => applyLanguage('fr'));

  it('draws aisles A and B of level P1, B highlighted with spot B-3, under « Rendez-vous allée B, place B-3 »', async () => {
    await showGuidance(null);

    expect(screen.getByText('Rendez-vous allée B, place B-3', visibleText)).toBeOnTheScreen();
    expect(screen.getByRole('image', { name: 'Plan du niveau P1 : allée B en surbrillance, place B-3', ...visibleText })).toBeOnTheScreen();
    expect(within(screen.getByTestId('PlanAisle-A')).getByText('Allée A')).toBeOnTheScreen();
    expect(within(screen.getByTestId('PlanAisle-B')).getByText('Allée B')).toBeOnTheScreen();
    expect(within(screen.getByTestId('PlanAisle-B')).getByText('Place B-3', visibleText)).toBeOnTheScreen();
    expect(within(screen.getByTestId('PlanAisle-A')).queryByText('Place B-3', visibleText)).toBeNull();
  });

  it('sets the spot number in mono, in the sentence and on the aisle, like every figure', async () => {
    await showGuidance(null);

    const [inSentence, onAisle] = screen.getAllByText('B-3', visibleText);
    expect(StyleSheet.flatten(inSentence?.props.style).fontFamily).toBe(fontFamilies.monoSemiBold);
    expect(StyleSheet.flatten(onAisle?.props.style).fontFamily).toBe(fontFamilies.mono);
  });

  it('marks the highlighted aisle by a thicker border than the others, not by color alone', async () => {
    await showGuidance(null);

    const borderOf = (code: string) => StyleSheet.flatten(screen.getByTestId(`PlanAisle-${code}`).props.style).borderWidth;
    expect(borderOf('B')).toBeGreaterThan(borderOf('A'));
  });

  it('puts « Vous êtes ici » on aisle A and says the spot is in aisle B', async () => {
    await showGuidance(aisleA);

    expect(screen.getByText('Vous êtes dans l’allée A — votre place est dans l’allée B', visibleText)).toBeOnTheScreen();
    expect(within(screen.getByTestId('PlanAisle-A')).getByText('Vous êtes ici')).toBeOnTheScreen();
    expect(within(screen.getByTestId('PlanAisle-B')).queryByText('Vous êtes ici')).toBeNull();
    expect(
      screen.getByRole('image', { name: 'Plan du niveau P1 : allée B en surbrillance, place B-3, vous êtes ici : allée A, direction allée B', ...visibleText }),
    ).toBeOnTheScreen();
  });

  it('says « Vous êtes dans la bonne allée : cherchez la place B-3 » once in aisle B, the number in mono', async () => {
    await showGuidance(aisleB);

    expect(screen.getByText('Vous êtes dans la bonne allée : cherchez la place B-3', visibleText)).toBeOnTheScreen();
    const [inSentence] = screen.getAllByText('B-3', visibleText);
    expect(StyleSheet.flatten(inSentence?.props.style).fontFamily).toBe(fontFamilies.monoSemiBold);
    expect(within(screen.getByTestId('PlanAisle-B')).getByText('Vous êtes ici')).toBeOnTheScreen();
  });

  it('announces the new sentence to VoiceOver when an aisle is first seen, and nothing before', async () => {
    const announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility').mockClear();
    await showGuidance(null);
    expect(announce).not.toHaveBeenCalled();

    await screen.rerender(<ParkingGuidance session={julieAtB3()} currentAisle={aisleA} />);

    expect(announce.mock.calls.map(([message]) => asSeen(message))).toEqual(['Vous êtes dans l’allée A — votre place est dans l’allée B']);
    announce.mockRestore();
  });

  it('keeps the sentence but draws nothing for a level without rectangles', async () => {
    const undrawn = { ...parkingDemoP1Plan, aisles: parkingDemoP1Plan.aisles.map((aisle) => ({ ...aisle, rectangle: null })) };

    await showGuidance(null, julieAtB3({ levelPlan: undrawn }));

    expect(screen.getByText('Rendez-vous allée B, place B-3', visibleText)).toBeOnTheScreen();
    expect(screen.queryByRole('image')).toBeNull();
  });

  it('names in the image only the aisles that are drawn', async () => {
    const levelPlan = { ...parkingDemoP1Plan, aisles: [aisleA, { ...aisleB, rectangle: null }] };

    await showGuidance(aisleA, julieAtB3({ levelPlan }));

    expect(screen.getByRole('image', { name: 'Plan du niveau P1, vous êtes ici : allée A', ...visibleText })).toBeOnTheScreen();
  });

  it('does not say « vous êtes ici » for a current aisle that is not drawn', async () => {
    const levelPlan = { ...parkingDemoP1Plan, aisles: [{ ...aisleA, rectangle: null }, aisleB] };

    await showGuidance(aisleA, julieAtB3({ levelPlan }));

    expect(screen.queryByRole('image', { name: /vous êtes ici : allée A/, ...visibleText })).toBeNull();
    expect(screen.getByRole('image', { name: 'Plan du niveau P1 : allée B en surbrillance, place B-3', ...visibleText })).toBeOnTheScreen();
  });

  it('keeps a level drawn as one long narrow aisle within the screen height', async () => {
    const narrow = { levelCode: 'P1', aisles: [{ code: 'B', beaconMinor: 2, rectangle: { x: 0, y: 0, width: 10, height: 400 } }] };

    await showGuidance(null, julieAtB3({ levelPlan: narrow }));

    const { maxWidth, aspectRatio } = StyleSheet.flatten(screen.getByRole('image').props.style);
    expect(Number(maxWidth) / Number(aspectRatio)).toBeCloseTo(852 * MAXIMUM_SCREEN_SHARE, 5);
  });

  it('moves the markers under a drawing too narrow to hold them, leaving only the aisle name inside', async () => {
    const narrow = { levelCode: 'P1', aisles: [{ code: 'B', beaconMinor: 2, rectangle: { x: 0, y: 0, width: 10, height: 400 } }] };

    await showGuidance(null, julieAtB3({ levelPlan: narrow }));

    expect(within(screen.getByTestId('PlanAisle-B')).getByText('Allée B')).toBeOnTheScreen();
    expect(within(screen.getByTestId('PlanAisle-B')).queryByText('Place B-3', visibleText)).toBeNull();
  });

  it('keeps the sentence for a session read without a plan', async () => {
    await showGuidance(null, julieAtB3({ levelPlan: null }));

    expect(screen.getByText('Rendez-vous allée B, place B-3', visibleText)).toBeOnTheScreen();
    expect(screen.queryByTestId('PlanAisle-A')).toBeNull();
  });

  describe('arrow toward the assigned aisle', () => {
    const aisleC: PlanAisle = { code: 'C', beaconMinor: 3, rectangle: { x: 0, y: 100, width: 100, height: 40 } };
    const withC = julieAtB3({ levelPlan: { ...parkingDemoP1Plan, aisles: [aisleA, aisleB, aisleC] } });
    const arrowAngle = () => StyleSheet.flatten(screen.getByTestId('PlanArrow').props.style).transform;

    afterEach(() => { mockFontScale = 1; });

    it('points from aisle A to aisle B while the sentence still names both aisles', async () => {
      await showGuidance(aisleA, withC);

      expect(arrowAngle()).toEqual([{ rotate: '90deg' }]);
      expect(screen.getByText('Vous êtes dans l’allée A — votre place est dans l’allée B', visibleText)).toBeOnTheScreen();
    });

    it('starts from aisle C once the driver walks past the assigned aisle', async () => {
      await showGuidance(aisleA, withC);

      await screen.rerender(<ParkingGuidance session={withC} currentAisle={aisleC} />);

      expect(arrowAngle()).toEqual([{ rotate: '-90deg' }]);
    });

    it('draws no arrow before any beacon, nor from an aisle without a rectangle', async () => {
      await showGuidance(null);
      expect(screen.queryByTestId('PlanArrow')).toBeNull();
      expect(screen.getByText('Rendez-vous allée B, place B-3', visibleText)).toBeOnTheScreen();

      await showGuidance({ ...aisleA, rectangle: null }, julieAtB3({ levelPlan: { ...parkingDemoP1Plan, aisles: [{ ...aisleA, rectangle: null }, aisleB] } }));
      expect(screen.queryByTestId('PlanArrow')).toBeNull();
    });

    it('keeps the arrow on the plan with very large text, and names both aisles for VoiceOver', async () => {
      mockFontScale = 3;

      await showGuidance(aisleA);

      expect(screen.getByTestId('PlanArrow')).toBeOnTheScreen();
      expect(screen.getByRole('image', { name: /vous êtes ici : allée A, direction allée B$/, ...visibleText })).toBeOnTheScreen();
    });

    it('names the direction in English too', async () => {
      await showGuidance(aisleA, julieAtB3(), 'en');

      expect(screen.getByRole('image', { name: /you are here: aisle A, heading to aisle B$/, ...visibleText })).toBeOnTheScreen();
    });
  });

  describe('arrival in the assigned aisle', () => {
    function reduceMotion(enabled: boolean) {
      jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(enabled);
    }

    beforeEach(() => jest.useFakeTimers());
    afterEach(() => {
      jest.useRealTimers();
      jest.restoreAllMocks();
    });

    it('drops the arrow and sends a ripple from aisle B, announcing the spot to look for once', async () => {
      reduceMotion(false);
      const announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility').mockClear();
      await showGuidance(aisleA);

      await screen.rerender(<ParkingGuidance session={julieAtB3()} currentAisle={aisleB} />);

      expect(screen.queryByTestId('PlanArrow')).toBeNull();
      expect(screen.getByTestId('ArrivalRipple')).toBeOnTheScreen();
      expect(announce.mock.calls.map(([message]) => asSeen(message))).toEqual([
        'Vous êtes dans l’allée A — votre place est dans l’allée B',
        'Vous êtes dans la bonne allée : cherchez la place B-3',
      ]);
    });

    it('stops the ripple after three plays and keeps aisle B highlighted', async () => {
      reduceMotion(false);
      await showGuidance(aisleB);
      expect(screen.getByTestId('ArrivalRipple')).toBeOnTheScreen();

      await act(async () => { jest.advanceTimersByTime(RIPPLE_PLAYS * RIPPLE_MILLISECONDS + 100); });

      expect(screen.queryByTestId('ArrivalRipple')).toBeNull();
      const borderOf = (code: string) => StyleSheet.flatten(screen.getByTestId(`PlanAisle-${code}`).props.style).borderWidth;
      expect(borderOf('B')).toBeGreaterThan(borderOf('A'));
    });

    it('plays no ripple with Reduce Motion on, but still shows and announces the sentence', async () => {
      reduceMotion(true);
      const announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility').mockClear();

      await showGuidance(aisleB);

      expect(screen.queryByTestId('ArrivalRipple')).toBeNull();
      expect(screen.getByText('Vous êtes dans la bonne allée : cherchez la place B-3', visibleText)).toBeOnTheScreen();
      expect(announce.mock.calls.map(([message]) => asSeen(message))).toEqual(['Vous êtes dans la bonne allée : cherchez la place B-3']);
    });
  });

  describe('on an English device', () => {
    it('reads « Go to aisle B, spot B-3 »', async () => {
      await showGuidance(null, julieAtB3(), 'en');

      expect(screen.getByText('Go to aisle B, spot B-3', visibleText)).toBeOnTheScreen();
      expect(screen.getByRole('image', { name: 'Plan of level P1: aisle B highlighted, spot B-3', ...visibleText })).toBeOnTheScreen();
      expect(within(screen.getByTestId('PlanAisle-B')).getByText('Spot B-3', visibleText)).toBeOnTheScreen();
    });

    it('reads « You are in aisle A — your spot is in aisle B », then « You are in the right aisle: look for spot B-3 »', async () => {
      await showGuidance(aisleA, julieAtB3(), 'en');
      expect(screen.getByText('You are in aisle A — your spot is in aisle B', visibleText)).toBeOnTheScreen();
      expect(within(screen.getByTestId('PlanAisle-A')).getByText('You are here')).toBeOnTheScreen();

      await showGuidance(aisleB, julieAtB3(), 'en');
      expect(screen.getByText('You are in the right aisle: look for spot B-3', visibleText)).toBeOnTheScreen();
    });
  });
});
