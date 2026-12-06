import type { frAisleMinor, frAisleMinorErrors } from './frAisleMinor.ts';

export const enAisleMinor: typeof frAisleMinor = {
  title: 'Change an aisle’s minor',
  intro: 'After reprogramming or replacing an aisle’s beacon, enter its new minor. The exit lane keeps minor 0.',
  aisleLabel: 'Aisle',
  aisleOption: 'Level %{level}, aisle %{aisle} — minor %{minor}',
  minorLabel: 'New minor',
  submit: 'Change the minor',
  submitting: 'Changing…',
  changed: 'Reprogram the beacon of aisle %{aisle} with minor %{minor}.',
  noAisle: 'No aisle to change: add an aisle first.',
};

export const enAisleMinorErrors: typeof frAisleMinorErrors = {
  VEHICLE_ENTERING: 'A vehicle has just entered: try again in a few minutes.',
  TOO_MANY_MINOR_CHANGES: 'Too many minor changes in a short time. Try again in a few minutes.',
};
