import { defaultRules as rules } from '../../src/config/rules';
import { recommend } from '../../src/domain/recommend';
import { addMinutes } from '../../src/domain/time';
import { baseInput, profile, route, SUNSET, START, tour, weather } from './fixtures';

// Profil: 120 min bequem, Pause alle 30 min für 10 min. Bester Tag → effectiveMinutes 120.
// Budgets: A ≤ 108, B ≤ 84, C ≤ 48 Minuten inklusive Pausen.
const long = () => route({ id: 'long', minutes: 80 });   // 80 + 2 Pausen = 100
const mid = () => route({ id: 'mid', minutes: 60 });     // 60 + 1 Pause  = 70
const short = () => route({ id: 'short', minutes: 30 }); // 30 + 0 Pausen = 30

const keys = (msgs: { key: string }[]) => msgs.map((m) => m.key);

describe('Tourvorschlag A / B / C', () => {
  it('liefert A, B und C innerhalb ihrer Budgets', () => {
    const rec = recommend(baseInput({ tours: [tour('t1', [long()]), tour('t2', [mid()]), tour('t3', [short()])] }), rules);
    expect(rec.effectiveMinutes).toBe(120);
    expect(rec.variants.A?.routeId).toBe('long');
    expect(rec.variants.B?.routeId).toBe('mid');
    expect(rec.variants.C?.routeId).toBe('short');
    expect(rec.variants.A!.totalMinutes).toBeLessThanOrEqual(108);
    expect(rec.variants.B!.totalMinutes).toBeLessThanOrEqual(84);
    expect(rec.variants.C!.totalMinutes).toBeLessThanOrEqual(48);
  });

  it('effectiveMinutes = comfortWalkMinutes × dayFactor', () => {
    const rec = recommend(baseInput({ dailyCheck: { energy: 3, bodyFeeling: 3, confidence: 3, preferShorter: false } }), rules);
    expect(rec.dayFactor).toBe(0.7);
    expect(rec.effectiveMinutes).toBe(84);
  });

  it('nimmt zuerst verschiedene Touren, bevor Varianten derselben Tour genutzt werden', () => {
    const rec = recommend(baseInput({
      tours: [tour('t1', [long(), route({ id: 'mid1', minutes: 60 })]), tour('t2', [route({ id: 'mid2', minutes: 55 })])],
    }), rules);
    expect(rec.variants.A?.tourId).toBe('t1');
    expect(rec.variants.B?.tourId).toBe('t2');
  });

  it('nutzt Varianten derselben Tour, wenn es nur eine Tour gibt', () => {
    const rec = recommend(baseInput({ tours: [tour('t1', [long(), mid(), short()])] }), rules);
    expect([rec.variants.A?.routeId, rec.variants.B?.routeId, rec.variants.C?.routeId]).toEqual(['long', 'mid', 'short']);
  });

  it('schließt Routen mit zu steilem Segment aus', () => {
    const rec = recommend(baseInput({ tours: [tour('t1', [route({ id: 'steep', minutes: 60, incline: 15 })])] }), rules);
    expect(rec.variants.A).toBeUndefined();
    expect(keys(rec.excluded[0].reasons)).toContain('excluded.tooSteep');
  });

  it('Anstieg wird mit dayFactor skaliert', () => {
    // maxAscent 300 × dayFactor 0,7 = 210
    const day = { energy: 3, bodyFeeling: 3, confidence: 3, preferShorter: false } as const;
    const ok = recommend(baseInput({ dailyCheck: day, tours: [tour('t1', [route({ minutes: 40, ascent: 200 })])] }), rules);
    const tooMuch = recommend(baseInput({ dailyCheck: day, tours: [tour('t1', [route({ minutes: 40, ascent: 250 })])] }), rules);
    expect(ok.variants.A).toBeDefined();
    expect(keys(tooMuch.excluded[0].reasons)).toContain('excluded.tooMuchAscent');
  });

  it('schließt Routen aus, deren Ausstiege zu weit auseinander liegen', () => {
    const r = route({ minutes: 60, exitsAtMinutes: [] }); // 60 min ohne Ausstieg
    const rec = recommend(baseInput({ tours: [tour('t1', [r])] }), rules);
    expect(keys(rec.excluded[0].reasons)).toContain('excluded.exitsTooFarApart');
  });

  it('Ausstiegs-Präferenz 3 (45 min) erlaubt größere Abstände', () => {
    const r = route({ minutes: 60, exitsAtMinutes: [40] });
    expect(recommend(baseInput({ tours: [tour('t1', [r])] }), rules).variants.A).toBeUndefined();
    expect(recommend(baseInput({ profile: profile({ exitDistancePreference: 3 }), tours: [tour('t1', [r])] }), rules).variants.A).toBeDefined();
  });

  it('Gewitter ≥ 30 %: exponierte Routen raus, deutlicher Hinweis, geschützte bleiben', () => {
    const rec = recommend(baseInput({
      weather: weather({ thunder: 30 }),
      tours: [tour('t1', [route({ id: 'ridge', minutes: 80, exposed: true })]), tour('t2', [route({ id: 'forest', minutes: 60 })])],
    }), rules);
    expect(keys(rec.warnings)).toContain('warning.thunder');
    expect(rec.excluded.map((e) => e.routeId)).toContain('ridge');
    expect(rec.variants.A?.routeId).toBe('forest');
  });

  it('Gewitter 29 % schließt exponierte Routen nicht aus', () => {
    const rec = recommend(baseInput({ weather: weather({ thunder: 29 }), tours: [tour('t1', [route({ minutes: 80, exposed: true })])] }), rules);
    expect(rec.variants.A).toBeDefined();
    expect(keys(rec.warnings)).not.toContain('warning.thunder');
  });

  it('Windböen ≥ 60 km/h schließen exponierte Routen aus', () => {
    const rec = recommend(baseInput({ weather: weather({ gust: 60 }), tours: [tour('t1', [route({ minutes: 80, exposed: true })])] }), rules);
    expect(keys(rec.excluded[0].reasons)).toContain('excluded.exposedWind');
    expect(keys(rec.warnings)).toContain('warning.wind');
  });

  it('Hitze ≥ 28 °C: Hinweis und früherer Start (09:00) wird vorgeschlagen', () => {
    const rec = recommend(baseInput({ weather: weather({ temp: 29 }), tours: [tour('t1', [mid()])] }), rules);
    expect(keys(rec.warnings)).toContain('warning.heat');
    expect(new Date(rec.suggestedEarlierStart!).getHours()).toBe(9);
  });

  it('Hitze bei heatSensitivity 3 schon ab 25 °C, bei 2 noch nicht', () => {
    const w = weather({ temp: 26 });
    const sensitive = recommend(baseInput({ weather: w, profile: profile({ heatSensitivity: 3 }), tours: [tour('t1', [mid()])] }), rules);
    const normal = recommend(baseInput({ weather: w, tours: [tour('t1', [mid()])] }), rules);
    expect(keys(sensitive.warnings)).toContain('warning.heat');
    expect(keys(normal.warnings)).not.toContain('warning.heat');
  });

  it('bei Hitze wird die schattigere von zwei gleich langen Touren bevorzugt', () => {
    const rec = recommend(baseInput({
      weather: weather({ temp: 30 }),
      tours: [tour('sunny', [route({ id: 'sunny', minutes: 80, shade: 0.1 })]), tour('shady', [route({ id: 'shady', minutes: 80, shade: 0.9 })])],
    }), rules);
    expect(rec.variants.A?.routeId).toBe('shady');
    expect(keys(rec.variants.A!.reasons)).toContain('reason.shady');
  });

  it('kein früherer Start, wenn 09:00 schon vorbei ist', () => {
    const rec = recommend(baseInput({ now: new Date('2026-07-15T09:30:00+02:00'), weather: weather({ temp: 30 }), tours: [tour('t1', [mid()])] }), rules);
    expect(rec.suggestedEarlierStart).toBeNull();
  });

  it('alle Touren ausgeschlossen: keine Varianten, freundliche Alternativen, Gründe pro Route', () => {
    const rec = recommend(baseInput({ tours: [tour('t1', [route({ minutes: 60, incline: 30 })]), tour('t2', [route({ minutes: 60, ascent: 900 })])] }), rules);
    expect(rec.variants).toEqual({});
    expect(keys(rec.alternatives)).toEqual(['alternative.shortNatureMoment', 'alternative.otherDay', 'alternative.restIsGood']);
    expect(rec.excluded).toHaveLength(2);
  });

  it('ohne Touren gibt es Alternativen statt eines Fehlers', () => {
    const rec = recommend(baseInput({ tours: [] }), rules);
    expect(rec.alternatives.length).toBeGreaterThan(0);
  });

  it('fehlende Tourdaten (Steigung unbekannt) führen zum Ausschluss', () => {
    const rec = recommend(baseInput({ tours: [tour('t1', [route({ minutes: 60, incline: null })])] }), rules);
    expect(keys(rec.excluded[0].reasons)).toEqual(['excluded.missingData']);
  });

  it('fehlende Angabe zu exponierten Stellen führt zum Ausschluss', () => {
    const rec = recommend(baseInput({ tours: [tour('t1', [route({ minutes: 60, exposed: null })])] }), rules);
    expect(keys(rec.excluded[0].reasons)).toEqual(['excluded.missingData']);
  });

  it('ohne Wetter: Vorschlag trotzdem, aber mit Unsicherheit', () => {
    const rec = recommend(baseInput({ weather: null, tours: [tour('t1', [mid()])] }), rules);
    expect(rec.variants.A).toBeDefined();
    expect(keys(rec.uncertainties)).toContain('uncertainty.noWeather');
  });

  it('veralteter Wetterstand erzeugt Unsicherheit mit Zeitstempel', () => {
    const rec = recommend(baseInput({ weather: weather({ fetchedAt: '2026-07-14T18:00:00+02:00' }), tours: [tour('t1', [mid()])] }), rules);
    const u = rec.uncertainties.find((m) => m.key === 'uncertainty.weatherOld');
    expect(u?.params?.fetchedAt).toBe('2026-07-14T18:00:00+02:00');
  });

  it('Wetterquelle ohne Gewitterwahrscheinlichkeit wird als Unsicherheit genannt', () => {
    const rec = recommend(baseInput({ weather: weather({ thunder: null }), tours: [tour('t1', [mid()])] }), rules);
    expect(keys(rec.uncertainties)).toContain('uncertainty.thunderUnknown');
  });

  it('späteste Ankunft = Sonnenuntergang − 60 min; zu späte Touren fallen raus', () => {
    const lateStart = new Date('2026-07-15T19:00:00+02:00');
    const rec = recommend(baseInput({ plannedStart: lateStart, now: lateStart, tours: [tour('t1', [long()])] }), rules);
    expect(rec.latestArrival).toBe(addMinutes(SUNSET, -60).toISOString());
    expect(keys(rec.excluded[0].reasons)).toContain('excluded.tooLate');
  });

  it('Umkehrzeit liegt nach dem Start und lässt genug Zeit bis zur spätesten Ankunft', () => {
    const rec = recommend(baseInput({ tours: [tour('t1', [long()])] }), rules);
    const a = rec.variants.A!;
    const turn = new Date(a.turnaroundTime).getTime();
    expect(turn).toBeGreaterThan(START.getTime());
    expect(turn).toBeLessThanOrEqual(new Date(a.latestArrival).getTime() - (a.totalMinutes / 2) * 60_000);
  });

  it('Umkehrzeit wird bei knapper Zeit von der spätesten Ankunft begrenzt', () => {
    const start = new Date('2026-07-15T18:30:00+02:00'); // späteste Ankunft 20:10, Tour 100 min
    const rec = recommend(baseInput({ plannedStart: start, now: start, tours: [tour('t1', [long()])] }), rules);
    expect(new Date(rec.variants.A!.turnaroundTime).toISOString()).toBe(new Date('2026-07-15T19:20:00+02:00').toISOString());
  });

  it('ein Naturerlebnis ohne Wanderung wird nur als C vorgeschlagen', () => {
    const spot = route({ id: 'spot', minutes: 10, kind: 'nature_spot' });
    const rec = recommend(baseInput({ tours: [tour('t1', [spot])] }), rules);
    expect(rec.variants.A).toBeUndefined();
    expect(rec.variants.C?.routeId).toBe('spot');
    expect(keys(rec.variants.C!.reasons)).toContain('reason.natureSpot');
  });

  it('ungeprüfte und veraltete Tourdaten werden als Unsicherheit genannt', () => {
    const unverified = recommend(baseInput({ tours: [tour('t1', [mid()], { verifiedAt: null })] }), rules);
    const old = recommend(baseInput({ tours: [tour('t1', [mid()], { verifiedAt: '2024-05-01' })] }), rules);
    expect(keys(unverified.variants.A!.uncertainties)).toContain('uncertainty.tourUnverified');
    expect(keys(old.variants.A!.uncertainties)).toContain('uncertainty.tourDataOld');
  });

  it('jeder Vorschlag hat 2–3 Gründe und die Regelversion', () => {
    const rec = recommend(baseInput({ tours: [tour('t1', [long()]), tour('t2', [mid()]), tour('t3', [short()])] }), rules);
    for (const plan of Object.values(rec.variants)) {
      expect(plan!.reasons.length).toBeGreaterThanOrEqual(2);
      expect(plan!.reasons.length).toBeLessThanOrEqual(3);
      expect(plan!.ruleVersion).toBe(rules.version);
    }
  });

  it('plant Pausen und Zwischenabfrage zu den richtigen Zeiten', () => {
    const rec = recommend(baseInput({ tours: [tour('t1', [long()])] }), rules); // 80 min, Pausen nach 30 und 60 min Gehzeit
    const cps = rec.variants.A!.checkpoints;
    const pauses = cps.filter((c) => c.kind === 'pause').map((c) => c.at);
    expect(pauses).toEqual([addMinutes(START, 30).toISOString(), addMinutes(START, 70).toISOString()]);
    expect(cps.find((c) => c.kind === 'midway_check')?.at).toBe(addMinutes(START, 50).toISOString());
  });

  it('"weiß ich nicht"-Angaben erscheinen als Unsicherheit', () => {
    const rec = recommend(baseInput({ profile: profile({ comfortWalkMinutes: null }), tours: [tour('t1', [short()])] }), rules);
    expect(keys(rec.uncertainties)).toContain('uncertainty.profileDefaults');
    expect(rec.effectiveMinutes).toBe(rules.profileDefaults.comfortWalkMinutes);
  });

  it('nennt fehlende Toilette als Unsicherheit, wenn sie gebraucht wird', () => {
    const rec = recommend(baseInput({ profile: profile({ needsToilet: true }), tours: [tour('t1', [mid()])] }), rules);
    expect(keys(rec.variants.A!.uncertainties)).toContain('uncertainty.noToiletKnown');
  });

  it('bevorzugt Routen mit Bänken, wenn Sitzgelegenheiten gebraucht werden', () => {
    const benches = route({ id: 'benches', minutes: 80, amenities: [{ type: 'bench' }, { type: 'bench' }] });
    const rec = recommend(baseInput({ profile: profile({ needsSeating: true }), tours: [tour('a', [route({ id: 'none', minutes: 80 })]), tour('b', [benches])] }), rules);
    expect(rec.variants.A?.routeId).toBe('benches');
  });

  it('ist deterministisch: gleiche Eingaben, gleiches Ergebnis', () => {
    const input = baseInput({ tours: [tour('t1', [long(), mid(), short()])] });
    expect(recommend(input, rules)).toEqual(recommend(input, rules));
  });

  it('Routen länger als Budget A werden mit Grund "heute zu lang" gelistet', () => {
    const rec = recommend(baseInput({ tours: [tour('t1', [route({ id: 'huge', minutes: 150 })])] }), rules);
    expect(keys(rec.excluded[0].reasons)).toEqual(['excluded.tooLongToday']);
  });
});
