# SafeTrek (MVP)

Planungs- und Entscheidungshilfe für Wanderungen in der Pilotregion Starnberger See bis Garmisch-Partenkirchen. Kein Medizinprodukt, ersetzt keinen Notruf.

## Stand

- Screens (`src/app`): Onboarding mit Einwilligung, Profilfragen, Tagescheck, Vorschläge A/B/C, Notfall
- Regel-Engine (`src/domain`) mit Regel-Konfiguration `src/config/rules.v1.json`
- Pilot-Touren (`src/data/seed/pilotTours.json`): Osterseen, Loisach-Uferweg, Staffelsee, Eibsee. Siehe `docs/TOUREN-DATENQUALITAET.md`
- Datenschema: `src/data/migrations/001_init.sql` (Gerät), `supabase/migrations/0001_init.sql` (Server)
- Architektur: `docs/ARCHITEKTUR.md`

## Auf dem iPhone testen

1. Auf dem Mac: Node.js 22 installieren, dann im Ordner `mobile/` `npm install` und `npx expo start`.
2. Auf dem iPhone: App „Expo Go“ aus dem App Store laden, mit der Kamera den QR-Code im Terminal scannen.
3. iPhone und Mac müssen im selben WLAN sein.

Später (mit Karte und verschlüsselter Datenbank): Xcode installieren und `npx expo run:ios --device`.

## Setup

```bash
npm install
npm test          # Unit-Tests (Zeitzone Europe/Berlin)
npm run typecheck
```

Die App braucht später einen Development Build (`npx expo run:ios|android`), weil MapLibre, SQLCipher und RevenueCat nativen Code nutzen.
