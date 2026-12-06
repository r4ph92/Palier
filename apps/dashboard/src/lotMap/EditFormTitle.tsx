import { useFocusWhen } from './useFocusWhen.ts';

// Opened from a row: focus lands on the title, so a keyboard user starts from the form they asked for.
export function EditFormTitle({ id, title }: { readonly id: string; readonly title: string }) {
  const titleRef = useFocusWhen<HTMLHeadingElement>(true);
  return (
    <h3 id={id} ref={titleRef} tabIndex={-1} className="subsection-title">
      {title}
    </h3>
  );
}
