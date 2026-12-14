import type { CurrentParkingSession, GeoPosition, PlanAisle } from '@palier/shared-types';
import { act, render, screen } from '@testing-library/react-native';
import { watchDriverPosition } from '../src/deviceLocation/watchDriverPosition';
import { applyLanguage, type SupportedLanguage } from '../src/i18n/i18n';
import { ParkingGuidance } from '../src/screens/ParkingGuidance';
import { julieAtParkingDemo } from './fakeParkingSessionClient';
import { geoAt, U_LOT } from './lotMapFixture';
import { asSeen, visibleText } from './visibleText';

jest.mock('../src/deviceLocation/watchDriverPosition', () => ({ watchDriverPosition: jest.fn(() => () => undefined) }));

const atCegepB1 = (overrides: Partial<CurrentParkingSession> = {}) =>
  julieAtParkingDemo({ lotName: 'Cégep de Sorel-Tracy', spot: { number: 'B-1', levelCode: 'EXT', aisleCode: 'B' }, lotMap: U_LOT, levelPlan: null, beaconMajor: null, ...overrides });

const aisleA: PlanAisle = { code: 'A', beaconMinor: 1, rectangle: null };

async function showGuidance(session: CurrentParkingSession, language: SupportedLanguage = 'fr', currentAisle: PlanAisle | null = null) {
  applyLanguage(language);
  await render(<ParkingGuidance session={session} currentAisle={currentAisle} />);
}

async function driverMovesTo(x: number, y: number) {
  const onPosition = jest.mocked(watchDriverPosition).mock.lastCall?.[0] as (position: GeoPosition) => void;
  await act(() => onPosition(geoAt(x, y)));
}

describe('LotMapGuide', () => {
  afterEach(() => applyLanguage('fr'));

  it('draws a flat plan with every spot and the route from the entrance before the phone has a position', async () => {
    await showGuidance(atCegepB1());

    expect(asSeen(screen.getByTestId('LotMap').props.accessibilityLabel)).toBe('Plan du stationnement : place B-1 en surbrillance, trajet tracé jusqu’à elle');
    expect(screen.getAllByTestId(/^MapSpot-/)).toHaveLength(2);
    expect(screen.getByTestId('MapSpot-B-1')).toHaveStyle({ backgroundColor: '#006C70' });
    expect(screen.getByTestId('DriveRoute')).toBeOnTheScreen();
    expect(screen.queryByTestId('DriverDot')).toBeNull();
    expect(screen.getByText('Trajet depuis l’entrée : 120 m', visibleText)).toBeOnTheScreen();
    expect(screen.getByText('Rendez-vous allée B, place B-1', visibleText)).toBeOnTheScreen();
  });

  it('places the driver on the plan and redraws the route from them once the phone is in the lot', async () => {
    await showGuidance(atCegepB1());

    await driverMovesTo(2, 20);

    expect(screen.getByTestId('DriverDot')).toBeOnTheScreen();
    expect(screen.getByText('Trajet : 100 m', visibleText)).toBeOnTheScreen();
  });

  it('says how far the driver is from the lot when the phone is elsewhere', async () => {
    await showGuidance(atCegepB1());

    await driverMovesTo(-200, 20);

    expect(screen.queryByTestId('DriverDot')).toBeNull();
    expect(screen.getByText('Vous êtes à 200 m du stationnement', visibleText)).toBeOnTheScreen();
    expect(screen.getByText('Trajet depuis l’entrée : 120 m', visibleText)).toBeOnTheScreen();
  });

  it('says the route in English on an English phone', async () => {
    await showGuidance(atCegepB1(), 'en');

    expect(screen.getByText('Route from the entrance: 120 m', visibleText)).toBeOnTheScreen();
  });

  it('names only the destination on the plan, since the entry aisle is not where the dot is', async () => {
    await showGuidance(atCegepB1(), 'fr', aisleA);

    expect(screen.getByText('Rendez-vous allée B, place B-1', visibleText)).toBeOnTheScreen();
    expect(screen.queryByText(/Vous êtes dans l’allée A/, visibleText)).toBeNull();
  });

  it('keeps the aisle plan when the map does not draw the assigned spot', async () => {
    await showGuidance(atCegepB1({ spot: { number: 'C-9', levelCode: 'EXT', aisleCode: 'C' } }));

    expect(screen.queryByTestId('LotMap')).toBeNull();
    expect(screen.getByText('Rendez-vous allée C, place C-9', visibleText)).toBeOnTheScreen();
  });
});
