import { fireEvent, screen, userEvent, within } from '@testing-library/react-native';
import { AccessibilityInfo } from 'react-native';
import { julieAtParkingDemo } from './fakeParkingSessionClient';
import { asSeen, visibleText } from './visibleText';
import { GO_TO_A1, julieWith, PARKED_IN_A1 } from './walkAwayRig';

const QUESTION = 'Êtes-vous bien en A-1 ?';
const AISLE_A = 1;
const AISLE_B = 2;
const EXIT_LANE = 0;
const POP_UP = 'arrival-question';

function pressing() {
  return userEvent.setup({ advanceTimers: jest.advanceTimersByTimeAsync });
}

describe('asking « Êtes-vous bien en A-1 ? » once Julie reaches her aisle', () => {
  beforeEach(() => jest.useFakeTimers({ advanceTimers: true, now: new Date(2026, 10, 4, 18, 5) }));
  afterEach(() => jest.useRealTimers());

  it('asks nothing before a beacon of an aisle is heard', async () => {
    await julieWith(julieAtParkingDemo());

    expect(screen.getByText(GO_TO_A1, visibleText)).toBeOnTheScreen();
    expect(screen.queryByText(QUESTION, visibleText)).toBeNull();
  });

  it('asks the question in a pop-up over the screen, with the spot number in mono, and « Oui » and « Non », in her aisle', async () => {
    const { enterAisle } = await julieWith(julieAtParkingDemo());

    await enterAisle(AISLE_A);

    const popUp = await screen.findByTestId(POP_UP);
    const question = within(popUp).getByText(QUESTION, visibleText);
    expect(within(question).getByText('A-1', visibleText)).toHaveStyle({ fontFamily: 'IBMPlexMono_600SemiBold' });
    expect(within(popUp).getByRole('button', { name: 'Oui' })).toBeOnTheScreen();
    expect(within(popUp).getByRole('button', { name: 'Non' })).toBeOnTheScreen();
    expect(screen.getAllByText(QUESTION, visibleText)).toHaveLength(1);
  });

  it('shows « Oui » and « Non » as two buttons of the same shape in different colours', async () => {
    const { enterAisle } = await julieWith(julieAtParkingDemo());

    await enterAisle(AISLE_A);

    const popUp = await screen.findByTestId(POP_UP);
    expect(within(popUp).getByRole('button', { name: 'Oui' })).toHaveStyle({ backgroundColor: '#006C70', borderRadius: 16 });
    expect(within(popUp).getByRole('button', { name: 'Non' })).toHaveStyle({ backgroundColor: '#DEE9E9', borderRadius: 16 });
  });

  it('keeps the pop-up open until she answers, even after she leaves her aisle', async () => {
    const { enterAisle } = await julieWith(julieAtParkingDemo());
    await enterAisle(AISLE_A);
    await screen.findByTestId(POP_UP);

    await enterAisle(AISLE_B);
    await enterAisle(EXIT_LANE);

    expect(within(screen.getByTestId(POP_UP)).getByText(QUESTION, visibleText)).toBeOnTheScreen();
  });

  it('opens the pop-up over another tab', async () => {
    const { enterAisle } = await julieWith(julieAtParkingDemo());
    await pressing().press(screen.getByRole('tab', { name: 'Compte' }));

    await enterAisle(AISLE_A);

    expect(within(await screen.findByTestId(POP_UP)).getByText(QUESTION, visibleText)).toBeOnTheScreen();
  });

  it('closes the pop-up with the system back gesture as « Non » does, without sending anything', async () => {
    const { enterAisle, parkingSession } = await julieWith(julieAtParkingDemo());
    await enterAisle(AISLE_A);

    await fireEvent(await screen.findByTestId(POP_UP), 'requestClose');
    await enterAisle(AISLE_B);
    await enterAisle(AISLE_A);

    expect(screen.queryByTestId(POP_UP)).toBeNull();
    expect(parkingSession.parkedReports).toEqual([]);
  });

  it('asks nothing in the exit lane', async () => {
    const { enterAisle } = await julieWith(julieAtParkingDemo());

    await enterAisle(EXIT_LANE);

    expect(screen.queryByText(QUESTION, visibleText)).toBeNull();
  });

  it('asks nothing in another aisle', async () => {
    const { enterAisle } = await julieWith(julieAtParkingDemo());

    await enterAisle(AISLE_B);

    expect(screen.queryByText(QUESTION, visibleText)).toBeNull();
  });

  it('asks nothing before the loop confirmed the entry, since Palier would refuse the signal', async () => {
    const { enterAisle } = await julieWith(julieAtParkingDemo({ state: 'CREATED' }));

    await enterAisle(AISLE_A);

    expect(screen.queryByText(QUESTION, visibleText)).toBeNull();
  });

  it('announces the question to VoiceOver after the guidance sentence', async () => {
    const announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibilityWithOptions').mockClear();
    const { enterAisle } = await julieWith(julieAtParkingDemo());

    await enterAisle(AISLE_A);

    expect(announce.mock.calls.map(([message, options]) => [asSeen(message), options])).toEqual([[QUESTION, { queue: true }]]);
  });

  it('asks nothing for a session already presumed parked', async () => {
    const { enterAisle } = await julieWith(julieAtParkingDemo({ state: 'PARKED_PRESUMED' }));

    await enterAisle(AISLE_A);

    expect(screen.getByText(PARKED_IN_A1, visibleText)).toBeOnTheScreen();
    expect(screen.queryByText(QUESTION, visibleText)).toBeNull();
  });

  it('sends the parked signal from aisle A on « Oui », then shows « Garé en A-1 » without the guidance', async () => {
    const { enterAisle, parkingSession, keepAliveCommands } = await julieWith(julieAtParkingDemo());
    await enterAisle(AISLE_A);
    const beforeAnswer = Date.now();

    await pressing().press(await screen.findByRole('button', { name: 'Oui' }));

    expect(await screen.findByText(PARKED_IN_A1, visibleText)).toBeOnTheScreen();
    expect(parkingSession.parkedReports).toEqual([{ sessionId: 'session-1', detectedAt: expect.any(Number), aisleMinor: AISLE_A }]);
    expect(parkingSession.parkedReports[0]?.detectedAt).toBeGreaterThanOrEqual(beforeAnswer);
    expect(keepAliveCommands()).toHaveLength(1);
    expect(screen.queryByText(QUESTION, visibleText)).toBeNull();
    expect(screen.queryByText(/Vous êtes dans la bonne allée/, visibleText)).toBeNull();
  });

  it('closes the question on « Non » without sending anything, keeps the guidance, and does not ask again on a tab switch', async () => {
    const { enterAisle, parkingSession } = await julieWith(julieAtParkingDemo());
    await enterAisle(AISLE_A);
    const user = pressing();

    await user.press(await screen.findByRole('button', { name: 'Non' }));
    await user.press(screen.getByRole('tab', { name: 'Compte' }));
    await user.press(screen.getByRole('tab', { name: 'Session' }));
    await enterAisle(AISLE_A);

    expect(await screen.findByText('Vous êtes dans la bonne allée : cherchez la place A-1', visibleText)).toBeOnTheScreen();
    expect(screen.queryByText(QUESTION, visibleText)).toBeNull();
    expect(parkingSession.parkedReports).toEqual([]);
  });

  it('asks « Are you at spot A-1? » with « Yes » and « No » in English', async () => {
    const { enterAisle } = await julieWith(julieAtParkingDemo(), 'en');

    await enterAisle(AISLE_A);

    expect(await screen.findByText('Are you at spot A-1?', visibleText)).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Yes' })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'No' })).toBeOnTheScreen();
  });
});
