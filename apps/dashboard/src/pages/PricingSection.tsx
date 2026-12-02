import type { LotPricingSettings } from '@palier/shared-types';
import { formatMoney } from '@palier/shared-types/money';
import { Fact } from '../components/Fact.tsx';
import { StateMark } from '../components/StateMark.tsx';
import { useLanguage, useText } from '../i18n/LanguageContext.tsx';
import { pluralOf } from '../i18n/plural.ts';
import { rateOf } from '../lotSetup/pricingText.ts';
import type { PricingFormTarget } from '../lotSetup/usePricingForm.ts';
import { PricingForm } from './PricingForm.tsx';

export function PricingSection(target: PricingFormTarget) {
  const text = useText();
  return (
    <section className="section" aria-labelledby="pricing-title">
      <h2 id="pricing-title" className="section-title">
        {text.pricing.title}
      </h2>
      {target.pricing === null ? <NoPricing /> : <PricingFacts pricing={target.pricing} />}
      <PricingForm {...target} />
    </section>
  );
}

function NoPricing() {
  const text = useText();
  return (
    <p>
      <StateMark tone="danger" label={text.pricing.none} wraps />
    </p>
  );
}

function PricingFacts({ pricing }: { readonly pricing: LotPricingSettings }) {
  const { text, language } = useLanguage();
  const rate = rateOf(pricing, text, language);
  return (
    <dl className="facts">
      <Fact label={text.pricing.rateLabel} numeric>{rate}</Fact>
      <Fact label={text.pricing.dailyCapLabel} numeric>{formatMoney(pricing.dailyCapCents, language)}</Fact>
      <Fact label={text.pricing.holdQuotaLabel} numeric>{pluralOf(text.pricing.holdQuota, pricing.holdQuota, language)}</Fact>
    </dl>
  );
}
