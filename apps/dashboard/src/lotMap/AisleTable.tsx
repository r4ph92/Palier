import type { DashboardMapAisle } from '@palier/shared-types';
import { ColumnHeads } from '../components/ColumnHeads.tsx';
import { formatCount } from '../i18n/formatNumbers.ts';
import { interpolate } from '../i18n/interpolate.ts';
import { useLanguage, useText } from '../i18n/LanguageContext.tsx';
import { useAisleName } from './useAisleName.ts';

export function editButtonIdOf(aisleId: string): string {
  return `aisle-${aisleId}-edit`;
}

interface AisleTableProps {
  readonly aisles: readonly DashboardMapAisle[];
  readonly onEdit: (aisleId: string) => void;
}

export function AisleTable({ aisles, onEdit }: AisleTableProps) {
  const text = useText();
  if (aisles.length === 0) {
    return <p className="muted">{text.map.noAisles}</p>;
  }
  return (
    <table className="data-table">
      <ColumnHeads labels={[text.map.aisleColumn, text.map.minorColumn, text.map.rectangleColumn, text.map.edit.actionsColumn]} />
      <tbody>
        {aisles.map((aisle) => (
          <AisleRow key={aisle.id} aisle={aisle} onEdit={onEdit} />
        ))}
      </tbody>
    </table>
  );
}

function AisleRow({ aisle, onEdit }: { readonly aisle: DashboardMapAisle; readonly onEdit: (aisleId: string) => void }) {
  const { text, language } = useLanguage();
  const nameOf = useAisleName();
  const { rectangle } = aisle;
  const sides = rectangle === null ? null : Object.fromEntries(Object.entries(rectangle).map(([side, value]) => [side, formatCount(value, language)]));
  return (
    <tr>
      <th scope="row">{nameOf(aisle)}</th>
      <td className="number-cell">{String(aisle.beaconMinor)}</td>
      <td>{sides === null ? text.map.notDrawn : interpolate(text.map.rectangle, sides)}</td>
      <td>{aisle.isExitLane ? null : <EditButton aisle={aisle} onEdit={onEdit} />}</td>
    </tr>
  );
}

// The exit lane has no edit button: its code and its place are the platform's.
function EditButton({ aisle, onEdit }: { readonly aisle: DashboardMapAisle; readonly onEdit: (aisleId: string) => void }) {
  const { edit: text } = useText().map;
  return (
    <button type="button" id={editButtonIdOf(aisle.id)} className="text-button" aria-label={interpolate(text.editAisle.name, { code: aisle.code })} onClick={() => onEdit(aisle.id)}>
      {text.editAisle.shown}
    </button>
  );
}
