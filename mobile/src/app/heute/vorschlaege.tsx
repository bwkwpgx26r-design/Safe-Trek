import * as Crypto from 'expo-crypto';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { PRO_UNLOCKED_FOR_DEV } from '../../config/features';
import { defaultRules } from '../../config/rules';
import { saveRecommendation } from '../../data/repos/dayRepo';
import { loadProfile } from '../../data/repos/profileRepo';
import { pilotTours } from '../../data/tours';
import { recommend } from '../../domain/recommend';
import { sunsetAt } from '../../domain/sun';
import type { Msg, PlanDraft, Recommendation, RecommendationInput } from '../../domain/types';
import { emptyProfile, useSession } from '../../state/session';
import { Body, Card, Note, Screen, Title } from '../../ui/components';

const time = (iso: string) => new Date(iso).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });

function nextQuarter(d: Date, plusMinutes: number) {
  const x = new Date(d.getTime() + plusMinutes * 60_000);
  x.setMinutes(Math.ceil(x.getMinutes() / 15) * 15, 0, 0);
  return x;
}

export default function Vorschlaege() {
  const { t } = useTranslation();
  const { check, checkId } = useSession();
  const [rec, setRec] = useState<Recommendation | null>(null);
  const tm = (m: Msg) => t(m.key, m.params ?? {});

  useEffect(() => {
    (async () => {
      const profile = (await loadProfile()) ?? emptyProfile;
      const now = new Date();
      const start = nextQuarter(now, 30);
      const where = pilotTours[0]?.routes[0]?.start ?? { lat: 47.6, lon: 11.2 };
      const sunset = sunsetAt(start, where) ?? new Date(start.getTime() + 6 * 3_600_000);
      // TODO(Wetter): Bright-Sky-Adapter anbinden. Bis dahin ohne Wetter, die App zeigt das als Unsicherheit.
      const input: RecommendationInput = {
        profile,
        dailyCheck: check ?? { energy: 3, bodyFeeling: 3, confidence: 3, preferShorter: false },
        tours: pilotTours, weather: null, now, plannedStart: start, sunset,
      };
      const result = recommend(input, defaultRules);
      setRec(result);
      const { tours: _tours, ...auditInput } = input;
      await saveRecommendation(Crypto.randomUUID(), checkId, { ...auditInput, tourIds: pilotTours.map((x) => x.id) }, result, null);
    })();
  }, [check, checkId]);

  if (!rec) return <Screen><Body>…</Body></Screen>;

  const plans = (['A', 'B', 'C'] as const).map((v) => rec.variants[v]).filter((p): p is PlanDraft => !!p);

  return (
    <Screen>
      <Title>{t('suggest.title')}</Title>
      {(rec.warnings.length > 0 || rec.suggestedEarlierStart) && (
        <Note>
          {[...rec.warnings.map(tm), rec.suggestedEarlierStart ? t('suggest.earlierStart', { time: time(rec.suggestedEarlierStart) }) : '']
            .filter(Boolean).join('\n')}
        </Note>
      )}

      {plans.length === 0 && (
        <Card>
          <Title>{t('suggest.noMatchTitle')}</Title>
          <Body>{t('suggest.noMatchBody')}</Body>
          {rec.alternatives.map((a) => <Body key={a.key}>• {tm(a)}</Body>)}
        </Card>
      )}

      {plans.map((p) => {
        const locked = p.variant !== 'A' && !PRO_UNLOCKED_FOR_DEV;
        return (
          <Card key={p.variant}>
            <Body muted>{t(`suggest.variant.${p.variant}`)} · {t(`suggest.variantHint.${p.variant}`)}</Body>
            {locked ? <Body>{t('suggest.proOnly')}</Body> : (
              <>
                <Title>{p.tourName}</Title>
                <Body>{p.routeLabel}</Body>
                <Body>{t('suggest.minutes', { minutes: p.totalMinutes })}</Body>
                <Body>{t('suggest.turnaround', { time: time(p.turnaroundTime) })}</Body>
                <Body muted>{t('suggest.why')}</Body>
                {p.reasons.map((r) => <Body key={r.key}>• {tm(r)}</Body>)}
                {p.uncertainties.length > 0 && <Body muted>{t('suggest.uncertain')}</Body>}
                {p.uncertainties.map((u) => <Body key={u.key}>• {tm(u)}</Body>)}
              </>
            )}
          </Card>
        );
      })}

      {rec.uncertainties.length > 0 && <Note>{rec.uncertainties.map(tm).join('\n')}</Note>}
      <Body muted>{t('suggest.youDecide')}</Body>
    </Screen>
  );
}
