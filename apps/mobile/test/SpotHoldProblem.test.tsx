import { render, screen } from '@testing-library/react-native';
import { BODY_TEXT_MAX_FONT_SCALE, TITLE_MAX_FONT_SCALE } from '../src/components/ScreenHeader';
import { i18n } from '../src/i18n/i18n';
import { SpotHoldProblem } from '../src/screens/SpotHoldProblem';
import type { SpotHoldFailure } from '../src/spotHolds/spotHoldFailure';
import { typography } from '../src/theme/typography';

const ALREADY_INSIDE: SpotHoldFailure = {
  target: { kind: 'lot', lotId: 'lot-1' },
  reason: { kind: 'refused', refusal: 'ALREADY_INSIDE' },
  isFresh: true,
};

describe('SpotHoldProblem text scaling (#203)', () => {
  it('caps the refusal at the body text ceiling so it never breaks inside a word', async () => {
    await render(<SpotHoldProblem failure={ALREADY_INSIDE} onAnnounced={jest.fn()} />);

    const message = screen.getByRole('alert');
    expect(message.props.maxFontSizeMultiplier).toBe(BODY_TEXT_MAX_FONT_SCALE);
  });

  it('stays smaller than the screen title at the largest size', () => {
    expect(typography.bodyStrong.fontSize * BODY_TEXT_MAX_FONT_SCALE).toBeLessThan(typography.title.fontSize * TITLE_MAX_FONT_SCALE);
  });

  it('keeps its default size and its alert role below the ceiling', async () => {
    await render(<SpotHoldProblem failure={ALREADY_INSIDE} onAnnounced={jest.fn()} />);

    expect(screen.getByRole('alert')).toHaveTextContent(i18n.t('spotHold.refusals.ALREADY_INSIDE'));
    expect(typography.bodyStrong.fontSize).toBe(17);
  });
});
