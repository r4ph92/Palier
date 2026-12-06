import type { DashboardMapAisle } from '@palier/shared-types';
import { ColumnHeads } from '../components/ColumnHeads.tsx';
import { formatCount } from '../i18n/formatNumbers.ts';
import { interpolate } from '../i18n/interpolate.ts';
import { useLanguage, useText } from '../i18n/LanguageContext.tsx';
import { AisleRowActions, type AisleRowActionsProps } from './AisleRowActions.tsx';
import { useAisleName } from './useAisleName.ts';

interface AisleTableProps extends Omit<AisleRowActionsProps, 'aisle'> {
  readonly aisles: readonly DashboardMapAisle[];
}

export function AisleTable({ aisles, ...actions }: AisleTableProps) {
  const text = useText();
  if (aisles.length === 0) {
    return <p className="muted">{text.map.noAisles}</p>;
  }
  return (
    <table className="data-table">
      <ColumnHeads labels={[text.map.aisleColumn, text.map.minorColumn, text.map.rectangleColumn, text.map.edit.actionsColumn]} />
      <tbody>
        {aisles.map((aisle) => (
          <AisleRow key={aisle.id} aisle={aisle} {...actions} />
        ))}
      </tbody>
    </table>
  );
}

function AisleRow({ aisle, ...actions }: AisleRowActionsProps) {
  const { text, language } = useLanguage();
  const nameOf = useAisleName();
  const { rectangle } = aisle;
  const sides = rectangle === null ? null : Object.fromEntries(Object.entries(rectangle).map(([side, value]) => [side, formatCount(value, language)]));
  return (
    <tr>
      <th scope="row">{nameOf(aisle)}</th>
      <td className="number-cell">{String(aisle.beaconMinor)}</td>
      <td>{sides === null ? text.map.notDrawn : interpolate(text.map.rectangle, sides)}</td>
      <td>
        <AisleRowActions aisle={aisle} {...actions} />
      </td>
    </tr>
  );
}
