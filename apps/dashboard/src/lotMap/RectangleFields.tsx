import type { BoundField } from '../forms/fieldBinder.ts';
import { TextField } from '../forms/TextField.tsx';
import { interpolate } from '../i18n/interpolate.ts';
import { useText } from '../i18n/LanguageContext.tsx';
import type { AisleRectangleField } from './aisleFormValues.ts';

interface RectangleFieldsProps {
  readonly field: (name: AisleRectangleField) => BoundField;
  readonly hintId: string;
  readonly limits: Readonly<Record<string, string>>;
}

// x, y, width and height on the level's grid (decision 018); the hint gives the grid's bounds once for the four.
export function RectangleFields({ field, hintId, limits }: RectangleFieldsProps) {
  const text = useText();
  return (
    <fieldset className="fieldset" aria-describedby={hintId}>
      <legend className="field-label">{text.map.rectangleLegend}</legend>
      <p id={hintId} className="field-hint">
        {interpolate(text.map.rectangleHint, limits)}
      </p>
      <div className="rectangle-fields">
        <TextField {...field('x')} label={text.map.xLabel} inputMode="numeric" />
        <TextField {...field('y')} label={text.map.yLabel} inputMode="numeric" />
        <TextField {...field('width')} label={text.map.widthLabel} inputMode="numeric" />
        <TextField {...field('height')} label={text.map.heightLabel} inputMode="numeric" />
      </div>
    </fieldset>
  );
}
