import type { frLevelRemoval, frLevelRemovalErrors } from './frLevelRemoval.ts';

export const enLevelRemoval: typeof frLevelRemoval = {
  remove: { shown: 'Remove level', name: 'Remove level %{code}' },
  question: 'Remove level %{code}?',
  noAisles: 'It has no aisles.',
  aislesGoing: { one: 'Aisle removed with it: %{aisles} %{spots}.', other: 'Aisles removed with it: %{aisles} %{spots}.' },
  spots: { one: '(%{count} spot)', other: '(%{count} spots)' },
  exitLaneMoves: 'The exit lane will move to level %{code}.',
  exitLaneGoes: 'The exit lane will be removed with it.',
  confirm: { shown: 'Confirm removal', name: 'Confirm removal of level %{code}' },
  removing: 'Removing…',
  cancel: 'Cancel',
  removed: 'Level %{code} removed.',
};

export const enLevelRemovalErrors: typeof frLevelRemovalErrors = {
  LEVEL_IN_USE: 'Level in use — try again after the vehicle leaves.',
  ONLINE_LOT_KEEPS_A_LEVEL: 'An online lot keeps at least one level.',
  TOO_MANY_LEVEL_REMOVALS: 'Too many level removals in a short time. Try again in a few minutes.',
};
