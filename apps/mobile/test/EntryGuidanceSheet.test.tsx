import type { CurrentParkingSession } from '@palier/shared-types';
import { act, fireEvent, screen, userEvent, within } from '@testing-library/react-native';
import { acceptShownTariff } from './acceptShownTariff';
import { ENTREE_DEMO_QR, FakeEntryClient } from './fakeEntryClient';
import { FakeParkingSessionClient, julieAtParkingDemo } from './fakeParkingSessionClient';
import { positioningRig } from './positioningRig';
import { renderPalierApp, signedInJulie } from './renderPalierApp';
import { visibleText } from './visibleText';
import { GO_TO_A1, julieWith } from './walkAwayRig';

const SHEET = 'entry-guidance';
const ARRIVAL_QUESTION = 'arrival-question';
const AISLE_A = 1;
const AISLE_B = 2;
const NEW_SESSION = julieAtParkingDemo({ state: 'CREATED', elapsedMinutes: 0, amountCents: 75 });

async function enterAtEntreeDemo(readAfterScan: CurrentParkingSession = NEW_SESSION) {
  const rig = positioningRig();
  const parkingSession = new FakeParkingSessionClient(null);
  await renderPalierApp({ ...signedInJulie(), testSignIn: null, positioning: rig.core, clients: () => ({ entry: new FakeEntryClient(), parkingSession }) });
  const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTimeAsync });
  await user.press(await screen.findByRole('tab', { name: 'Scanner' }));
  await screen.findByText('Aucune session en cours');
  parkingSession.session = readAfterScan;
  await user.type(screen.getByLabelText('Contenu du QR'), ENTREE_DEMO_QR);
  await user.press(screen.getByRole('button', { name: 'Scanner' }));
  await acceptShownTariff(user);
  const enterAisle = (minor: number) => act(async () => rig.simulator.enterAisle(minor));
  return { user, parkingSession, enterAisle };
}

describe('the guidance sheet once the barrier opens', () => {
  beforeEach(() => jest.useFakeTimers({ advanceTimers: true, now: new Date(2026, 10, 4, 18, 2) }));
  afterEach(() => jest.useRealTimers());

  it('opens over the app with the level, the way to the spot and the level plan', async () => {
    await enterAtEntreeDemo();

    const sheet = await screen.findByTestId(SHEET);
    expect(within(sheet).getByRole('header', { name: 'Où aller' })).toBeOnTheScreen();
    expect(within(sheet).getByText('Palier P1', visibleText)).toBeOnTheScreen();
    expect(within(sheet).getByText(GO_TO_A1, visibleText)).toBeOnTheScreen();
    expect(within(sheet).getByLabelText(/^Plan du niveau P1/)).toBeOnTheScreen();
    expect(screen.getAllByText(GO_TO_A1, visibleText)).toHaveLength(1);
  });

  it('follows the aisle the beacons place Julie in', async () => {
    const { enterAisle } = await enterAtEntreeDemo();
    const sheet = await screen.findByTestId(SHEET);

    await enterAisle(AISLE_B);

    expect(within(sheet).getByText(/votre place est dans l’allée A$/, visibleText)).toBeOnTheScreen();
  });

  it('closes with « Fermer » and stays closed as Julie drives on', async () => {
    const { user, enterAisle } = await enterAtEntreeDemo();

    await user.press(within(await screen.findByTestId(SHEET)).getByRole('button', { name: 'Fermer' }));
    await enterAisle(AISLE_B);

    expect(screen.queryByTestId(SHEET)).toBeNull();
  });

  it('closes with the system back gesture', async () => {
    await enterAtEntreeDemo();

    await fireEvent(await screen.findByTestId(SHEET), 'requestClose');

    expect(screen.queryByTestId(SHEET)).toBeNull();
  });

  it('asks « Êtes-vous bien en A-1 ? » from the sheet once Julie reaches her aisle', async () => {
    const { enterAisle } = await enterAtEntreeDemo(julieAtParkingDemo({ elapsedMinutes: 0, amountCents: 75 }));
    const sheet = await screen.findByTestId(SHEET);

    await enterAisle(AISLE_A);

    expect(within(sheet).getByTestId(ARRIVAL_QUESTION)).toBeOnTheScreen();
    expect(screen.getAllByTestId(ARRIVAL_QUESTION)).toHaveLength(1);
  });

  it('closes once Julie is presumed parked', async () => {
    const { parkingSession } = await enterAtEntreeDemo();
    await screen.findByTestId(SHEET);

    parkingSession.session = julieAtParkingDemo({ state: 'PARKED_PRESUMED' });
    await act(async () => {
      await jest.advanceTimersByTimeAsync(60_000);
    });

    expect(screen.queryByTestId(SHEET)).toBeNull();
  });

  it('starts at the aisle the entry gate opens onto, before any beacon', async () => {
    await enterAtEntreeDemo({ ...NEW_SESSION, entryAisleCode: 'B' });

    const sheet = await screen.findByTestId(SHEET);
    expect(within(sheet).getByText(/^Vous êtes dans l’allée B.*votre place est dans l’allée A$/, visibleText)).toBeOnTheScreen();
    expect(within(sheet).getByLabelText(/vous êtes ici : allée B, direction allée A$/)).toBeOnTheScreen();
  });

  it('follows the first beacon heard instead of the entry aisle', async () => {
    const { enterAisle } = await enterAtEntreeDemo({ ...NEW_SESSION, entryAisleCode: 'B' });
    const sheet = await screen.findByTestId(SHEET);

    await enterAisle(AISLE_A);

    expect(within(sheet).getByText(/^Vous êtes dans la bonne allée/, visibleText)).toBeOnTheScreen();
  });

  it('never asks the arrival question from the entry aisle alone', async () => {
    await enterAtEntreeDemo(julieAtParkingDemo({ elapsedMinutes: 0, amountCents: 75, entryAisleCode: 'A' }));

    const sheet = await screen.findByTestId(SHEET);
    expect(within(sheet).getByText(/^Vous êtes dans la bonne allée/, visibleText)).toBeOnTheScreen();
    expect(screen.queryByTestId(ARRIVAL_QUESTION)).toBeNull();
  });

  it('gives no starting point for an entry aisle on another level', async () => {
    await enterAtEntreeDemo({ ...NEW_SESSION, entryAisleCode: 'Z' });

    expect(within(await screen.findByTestId(SHEET)).getByText(GO_TO_A1, visibleText)).toBeOnTheScreen();
  });

  it('does not open for a session already running when the app opens', async () => {
    await julieWith(julieAtParkingDemo());

    expect(screen.queryByTestId(SHEET)).toBeNull();
    expect(screen.getByText(GO_TO_A1, visibleText)).toBeOnTheScreen();
  });
});
