import type { TimelineEntry } from '@palier/shared-types/sessionTimeline';
import { formatClockTimeWithSeconds, formatLongDayAndMonth, isSameDay } from '../i18n/formatNumbers.ts';
import { useLanguage } from '../i18n/LanguageContext.tsx';
import { timelineLinesOf, type TimelineLine } from './timelineLines.tsx';

function startsNewDay(line: TimelineLine, previous: TimelineLine | undefined): boolean {
  return previous !== undefined && !isSameDay(new Date(previous.occurredAt), new Date(line.occurredAt));
}

export function TimelineList({ timeline }: { readonly timeline: readonly TimelineEntry[] }) {
  const { text, language } = useLanguage();
  const wording = { steps: text.sessions.steps, language };
  const lines = timeline.flatMap((entry) => timelineLinesOf(entry, wording));
  return (
    <ol className="timeline">
      {lines.map((line, index) => {
        const moment = new Date(line.occurredAt);
        return (
          <li key={line.key} className="timeline-step">
            <time dateTime={line.occurredAt} className="timeline-time figure">
              {startsNewDay(line, lines[index - 1]) ? <span className="timeline-day">{formatLongDayAndMonth(moment, language)}</span> : null}
              {formatClockTimeWithSeconds(moment, language)}
            </time>
            <span className="timeline-label">{line.label}</span>
          </li>
        );
      })}
    </ol>
  );
}
