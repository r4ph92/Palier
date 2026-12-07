import { render, screen } from '@testing-library/react-native';
import { FakeParkingSessionClient, julieAtParkingDemo } from './fakeParkingSessionClient';
import { BODY_TEXT_MAX_FONT_SCALE } from '../src/components/ScreenHeader';
import { i18n } from '../src/i18n/i18n';
import { WhereParkedScreen } from '../src/screens/WhereParkedScreen';
import { typography } from '../src/theme/typography';

async function renderWithNoneFreeNotice() {
  const session = julieAtParkingDemo({ state: 'PARKED_UNCONFIRMED', question: { aisleCode: 'B', freeSpotNumbers: [] } });
  const framing = { title: 'Où êtes-vous garé ?', numberLabel: 'Numéro de place', offline: null, notice: i18n.t('session.spotTaken.noneFree', { number: 'B-1' }) };
  await render(<WhereParkedScreen client={new FakeParkingSessionClient(session)} session={session} framing={framing} onAnswered={jest.fn()} />);
}

describe('none-free notice text scaling (#221)', () => {
  it('caps the notice at the body text ceiling so it never breaks inside a word', async () => {
    await renderWithNoneFreeNotice();

    const notice = screen.getByText(i18n.t('session.spotTaken.noneFree', { number: 'B-1' }));
    expect(notice.props.maxFontSizeMultiplier).toBe(BODY_TEXT_MAX_FONT_SCALE);
  });

  it('stays smaller than the title at the largest size', () => {
    expect(typography.bodyStrong.fontSize * BODY_TEXT_MAX_FONT_SCALE).toBeLessThan(typography.spotLine.fontSize * BODY_TEXT_MAX_FONT_SCALE);
  });

  it('keeps its default size below the ceiling', () => {
    expect(typography.bodyStrong.fontSize).toBe(17);
  });
});
