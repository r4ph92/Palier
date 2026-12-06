import type { TimelineEntry } from '@palier/shared-types/sessionTimeline';
import { formatClockTimeWithSeconds, formatLongDayAndMonth, isSameDay } from '../i18n/formatNumbers.ts';
import { useLanguage, type Language } from '../i18n/LanguageContext.tsx';
import { timelineLinesOf, type TimelineLine } from './timelineLines.tsx';

function startsNewDay(line: TimelineLine, previous: TimelineLine | undefined): boolean {
  return previous !== undefined && !isSameDay(new Date(previous.occurredAt), new Date(line.occurredAt));
}

interface TimelineStepProps {
  readonly line: TimelineLine;
  readonly showsDay: boolean;
  readonly language: Language;
}

function TimelineStep({ line, showsDay, language }: TimelineStepProps) {
  const moment = new Date(line.occurredAt);
  return (
    <li className="timeline-step">
      <time dateTime={line.occurredAt} className="timeline-time figure">
        {showsDay ? <span className="timeline-day">{formatLongDayAndMonth(moment, language)}</span> : null}
        {formatClockTimeWithSeconds(moment, language)}
      </time>
      <span className="timeline-label">{line.label}</span>
    </li>
  );
}

export function TimelineList({ timeline }: { readonly timeline: readonly TimelineEntry[] }) {
  const { text, language } = useLanguage();
  const lines = timeline.flatMap((entry) => timelineLinesOf(entry, { steps: text.sessions.steps, language }));
  return (
    <ol className="timeline">
      {lines.map((line, index) => (
        <TimelineStep key={line.key} line={line} showsDay={startsNewDay(line, lines[index - 1])} language={language} />
      ))}
    </ol>
  );
}
