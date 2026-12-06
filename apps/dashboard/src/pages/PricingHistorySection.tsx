import type { LotPricingChange, LotPricingSettings } from '@palier/shared-types';
import { useCallback } from 'react';
import { dashboardClient } from '../api/dashboardClient.ts';
import { useResource, type LoadedResource } from '../api/useResource.ts';
import { Fact } from '../components/Fact.tsx';
import { RetryableFailure } from '../components/RetryableFailure.tsx';
import { SkeletonRows } from '../components/SkeletonRows.tsx';
import { formatDateTime } from '../i18n/formatNumbers.ts';
import { useLanguage, useText } from '../i18n/LanguageContext.tsx';
import { pricingSummaryOf } from '../lotSetup/pricingText.ts';

const SKELETON_ROW_COUNT = 3;

// The lot page remounts this section with a new key after each save, so the line just written is read back.
export function PricingHistorySection({ lotId }: { readonly lotId: string }) {
  const text = useText();
  const history = useResource(useCallback(() => dashboardClient.pricingHistory(lotId), [lotId]));
  return (
    <section className="section" aria-labelledby="pricing-history-title">
      <h2 id="pricing-history-title" className="section-title">
        {text.pricingHistory.title}
      </h2>
      <HistoryContent history={history} />
    </section>
  );
}

function HistoryContent({ history: { resource, reload, isReloading } }: { readonly history: LoadedResource<readonly LotPricingChange[]> }) {
  const text = useText();
  if (resource.status === 'loading') {
    return <SkeletonRows count={SKELETON_ROW_COUNT} label={text.pricingHistory.loading} />;
  }
  if (resource.status === 'failed') {
    return <RetryableFailure code={resource.error.code} onRetry={reload} isRetrying={isReloading} />;
  }
  if (resource.value.length === 0) {
    return <p className="muted">{text.pricingHistory.empty}</p>;
  }
  return <HistoryList changes={resource.value} />;
}

function HistoryList({ changes }: { readonly changes: readonly LotPricingChange[] }) {
  const text = useText();
  return (
    <ol className="row-list" aria-label={text.pricingHistory.listLabel}>
      {changes.map((change, position) => (
        <HistoryLine key={`${change.changedAt}-${position}`} change={change} />
      ))}
    </ol>
  );
}

function HistoryLine({ change }: { readonly change: LotPricingChange }) {
  const { text, language } = useLanguage();
  return (
    <li className="row pricing-change">
      <p className="pricing-change-head">
        <time className="figure" dateTime={change.changedAt}>
          {formatDateTime(new Date(change.changedAt), language)}
        </time>
        <span>{change.changedBy}</span>
      </p>
      <dl className="facts">
        <PricingFact label={text.pricingHistory.previous} pricing={change.previous} />
        <PricingFact label={text.pricingHistory.next} pricing={change.next} />
      </dl>
    </li>
  );
}

function PricingFact({ label, pricing }: { readonly label: string; readonly pricing: LotPricingSettings | null }) {
  const { text, language } = useLanguage();
  if (pricing === null) {
    return <Fact label={label}>{text.pricingHistory.none}</Fact>;
  }
  return (
    <Fact label={label} numeric>
      {pricingSummaryOf(pricing, text, language)}
    </Fact>
  );
}
