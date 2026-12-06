import { act, fireEvent, screen, within } from '@testing-library/react-native';
import { useCameraPermissions } from 'expo-camera';
import { renderPalierApp, signedInJulie } from './renderPalierApp';
import { ENTREE_DEMO_QR, FakeEntryClient } from './fakeEntryClient';
import { FakeSpotHoldClient } from './fakeSpotHoldClient';
import { closeStartupScanner } from './closeStartupScanner';

it('reads a QR once on arrival and shows the real quote before admission', async () => {
  const granted = { granted: true, status: 'granted', canAskAgain: true, expires: 'never' } as const;
  jest.mocked(useCameraPermissions).mockReturnValue([granted as NonNullable<ReturnType<typeof useCameraPermissions>[0]>, jest.fn(), jest.fn()]);
  const entry = new FakeEntryClient();
  await renderPalierApp({ ...signedInJulie(), clients: () => ({ entry }) });
  const camera = await screen.findByTestId('arrival-camera');
  await act(async () => {
    camera.props.onBarcodeScanned({ data: ENTREE_DEMO_QR });
    camera.props.onBarcodeScanned({ data: ENTREE_DEMO_QR });
  });
  expect(entry.scanned).toEqual([ENTREE_DEMO_QR]);
  expect(await screen.findByRole('button', { name: 'Entrer' })).toBeOnTheScreen();
});

it('closes the scanner, searches the full map and reserves the selected garage', async () => {
  const spotHold = new FakeSpotHoldClient();
  await renderPalierApp({ ...signedInJulie(), clients: () => ({ spotHold }) });
  await closeStartupScanner();
  expect(await screen.findByText('Transactions récentes')).toBeOnTheScreen();
  await fireEvent.press(await screen.findByRole('button', { name: 'Ouvrir la carte' }));
  await fireEvent.changeText(screen.getByLabelText('Rechercher un garage'), 'demo');
  await fireEvent.press(screen.getByRole('button', { name: 'Parking Démo' }));
  const modal = screen.getByTestId('garage-sheet');
  await fireEvent.press(within(modal).getByRole('button', { name: 'Garantir une place 15 min à Parking Démo' }));
  expect(spotHold.heldLots).toHaveLength(1);
});
