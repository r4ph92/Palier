import { render, screen } from '@testing-library/react-native';
import { ScreenHeader } from '../src/components/ScreenHeader';

describe('ScreenHeader', () => {
  it('shows the screen title and session context', async () => {
    await render(<ScreenHeader eyebrow="Session en cours" title="Garage Roy" />);

    expect(screen.getByRole('header', { name: 'Garage Roy' })).toBeOnTheScreen();
    expect(screen.getByText('Session en cours')).toBeOnTheScreen();
  });
});
