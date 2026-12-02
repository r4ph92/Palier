import { fireEvent, screen } from '@testing-library/react-native';
import { i18n } from '../src/i18n/i18n';

export async function closeStartupScanner() {
  await fireEvent.press(await screen.findByRole('button', { name: i18n.t('arrival.close') }));
}
