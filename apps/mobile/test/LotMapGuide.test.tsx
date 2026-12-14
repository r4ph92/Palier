import type { CurrentParkingSession, PlanAisle } from '@palier/shared-types';
import { act, render, screen } from '@testing-library/react-native';
import { applyLanguage, type SupportedLanguage } from '../src/i18n/i18n';
import { ParkingGuidance } from '../src/screens/ParkingGuidance';
import { julieAtParkingDemo } from './fakeParkingSessionClient';
import { geoAt, U_LOT } from './lotMapFixture';
import { asSeen, visibleText } from './visibleText';

const atCegepB1 = (overrides: Partial<CurrentParkingSession> = {}) =>
  julieAtParkingDemo({ lotName: 'Cégep de Sorel-Tracy', spot: { number: 'B-1', levelCode: 'EXT', aisleCode: 'B' }, lotMap: U_LOT, levelPlan: null, beaconMajor: null, ...overrides });

const aisleA: PlanAisle = { code: 'A', beaconMinor: 1, rectangle: null };

async function showGuidance(session: CurrentParkingSession, language: SupportedLanguage = 'fr', currentAisle: PlanAisle | null = null) {
  applyLanguage(language);
  await render(<ParkingGuidance session={session} currentAisle={currentAisle} />);
}

async function driverMovesTo(x: number, y: number) {
  const coordinate = { ...geoAt(x, y), altitude: 0, timestamp: 0, accuracy: 5, speed: 0, heading: 0 };
  await act(() => screen.getByTestId('LotMap').props.onUserLocationChange({ nativeEvent: { coordinate } }));
}

describe('LotMapGuide', () => {
  afterEach(() => applyLanguage('fr'));

  it('shows the satellite map with every spot and the route from the entrance before the phone has a position', async () => {
    await showGuidance(atCegepB1());

    const map = screen.getByTestId('LotMap');
    expect(map.props.mapType).toBe('satellite');
    expect(map.props.showsUserLocation).toBe(true);
    expect(asSeen(map.props.accessibilityLabel)).toBe('Carte du stationnement : place B-1 en surbrillance, trajet tracé jusqu’à elle');
    expect(screen.getAllByTestId(/^MapSpot-/)).toHaveLength(2);
    expect(screen.getByTestId('MapSpot-B-1').props.fillColor).toBe('#006C70');
    expect(screen.getByTestId('DriveRoute').props.coordinates[0]).toEqual(U_LOT.lanes.points[0]);
    expect(screen.getByText('Trajet depuis l’entrée : 120 m', visibleText)).toBeOnTheScreen();
    expect(screen.getByText('Rendez-vous allée B, place B-1', visibleText)).toBeOnTheScreen();
  });

  it('redraws the route from the driver once the phone places them in the lot', async () => {
    await showGuidance(atCegepB1());

    await driverMovesTo(2, 20);

    expect(screen.getByText('Trajet : 100 m', visibleText)).toBeOnTheScreen();
  });

  it('says the route in English on an English phone', async () => {
    await showGuidance(atCegepB1(), 'en');

    expect(screen.getByText('Route from the entrance: 120 m', visibleText)).toBeOnTheScreen();
  });

  it('names only the destination on the map, since the entry aisle is not where the dot is', async () => {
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
