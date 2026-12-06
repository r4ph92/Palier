import type { DashboardLotMap } from '@palier/shared-types';
import { useState } from 'react';
import { formatCount } from '../i18n/formatNumbers.ts';
import { interpolate } from '../i18n/interpolate.ts';
import type { Dictionary } from '../i18n/fr.ts';
import type { Language } from '../i18n/LanguageContext.tsx';
import { pluralFormOf } from '../i18n/plural.ts';

// An added aisle names its level; a saved edit names the aisle alone; a removal counts the spots that went with it.
export type AisleStatus =
  | { readonly kind: 'added'; readonly code: string; readonly level: string }
  | { readonly kind: 'saved'; readonly code: string }
  | { readonly kind: 'removed'; readonly code: string; readonly spotCount: number };

export type AisleStatusRecorder = (saved: DashboardLotMap, status: AisleStatus) => void;

// Kept as data, so the line follows a change of language.
export function useAisleStatus(onSaved: (map: DashboardLotMap) => void) {
  const [status, setStatus] = useState<AisleStatus | null>(null);
  const record: AisleStatusRecorder = (saved, aisleStatus) => {
    onSaved(saved);
    setStatus(aisleStatus);
  };
  return { status, record };
}

export function statusTextOf(status: AisleStatus | null, text: Dictionary, language: Language): string | null {
  switch (status?.kind) {
    case undefined:
      return null;
    case 'added':
      return interpolate(text.map.aisleAdded, { code: status.code, level: status.level });
    case 'saved':
      return interpolate(text.map.edit.aisleSaved, { code: status.code });
    case 'removed':
      return interpolate(pluralFormOf(text.aisleRemoval.removed, status.spotCount, language), { code: status.code, count: formatCount(status.spotCount, language) });
  }
}
