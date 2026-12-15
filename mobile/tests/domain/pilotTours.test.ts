import { defaultRules as rules } from '../../src/config/rules';
import seed from '../../src/data/seed/pilotTours.json';
import { recommend } from '../../src/domain/recommend';
import { hasMissingData, maxExitGapMinutes, walkMinutes } from '../../src/domain/route';
import type { Tour } from '../../src/domain/types';
import { baseInput, profile } from './fixtures';

const tours = seed.tours as unknown as Tour[];

describe('Pilot-Touren (OSM-Daten, nicht vor Ort geprüft)', () => {
  it('enthält Osterseen und Eibsee mit je drei Varianten', () => {
    expect(tours.map((t) => t.id)).toEqual(['osterseen-iffeldorf', 'eibsee-grainau']);
    for (const t of tours) expect(t.routes).toHaveLength(3);
  });

  it('Segmente sind lückenlos, vollständig und haben positive Gehzeit', () => {
    for (const t of tours) for (const r of t.routes) {
      expect(hasMissingData(r)).toBe(false);
      r.segments.forEach((s, i) => { if (i > 0) expect(s.fromM).toBe(r.segments[i - 1].toM); });
    }
  });

  it('sind als ungeprüft markiert, bis jemand sie vor Ort abläuft', () => {
    for (const t of tours) { expect(t.verifiedAt).toBeNull(); expect(t.isExample).toBe(false); }
  });

  it('Eibsee-Runde fällt wegen fehlender Ausstiege unterwegs durch (über 45 min ohne Ausstieg)', () => {
    const runde = tours[1].routes.find((r) => r.id === 'eibsee-runde')!;
    expect(maxExitGapMinutes(runde)).toBeGreaterThan(45);
  });

  it('liefert für ein mittleres Profil einen Vorschlag mit Unsicherheit "ungeprüft"', () => {
    const rec = recommend(baseInput({ tours, profile: profile({ comfortWalkMinutes: 120, exitDistancePreference: 3 }) }), rules);
    const plans = Object.values(rec.variants);
    expect(plans.length).toBeGreaterThan(0);
    for (const p of plans) expect(p!.uncertainties.map((u) => u.key)).toContain('uncertainty.tourUnverified');
  });

  it('Gehzeiten liegen in einem plausiblen Rahmen', () => {
    for (const t of tours) for (const r of t.routes) {
      const m = walkMinutes(r);
      expect(m).toBeGreaterThan(0);
      expect(m).toBeLessThan(180);
    }
  });
});
