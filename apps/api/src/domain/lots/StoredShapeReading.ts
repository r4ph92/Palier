// absent: nothing is stored; rejected: the stored jsonb is unusable and worth a warning (decisions 018 and 064).
export type StoredShapeReading<Shape> =
  | { readonly kind: 'drawn'; readonly shape: Shape }
  | { readonly kind: 'absent' }
  | { readonly kind: 'rejected' };

export const ABSENT_SHAPE: StoredShapeReading<never> = { kind: 'absent' };
export const REJECTED_SHAPE: StoredShapeReading<never> = { kind: 'rejected' };

export function drawnShape<Shape>(shape: Shape): StoredShapeReading<Shape> {
  return { kind: 'drawn', shape };
}

export function isStoredObject(candidate: unknown): candidate is Record<string, unknown> {
  return typeof candidate === 'object' && candidate !== null && !Array.isArray(candidate);
}
