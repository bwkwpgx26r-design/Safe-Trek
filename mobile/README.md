# SafeTrek (MVP)

Planungs- und Entscheidungshilfe für Wanderungen in der Pilotregion Starnberger See bis Garmisch-Partenkirchen. Kein Medizinprodukt, ersetzt keinen Notruf.

## Stand

- Regel-Engine (`src/domain`) mit Regel-Konfiguration `src/config/rules.v1.json`
- Datenschema: `src/data/migrations/001_init.sql` (Gerät), `supabase/migrations/0001_init.sql` (Server)
- Architektur: `docs/ARCHITEKTUR.md`

## Setup

```bash
npm install
npm test          # Unit-Tests (Zeitzone Europe/Berlin)
npm run typecheck
```

Die App braucht später einen Development Build (`npx expo run:ios|android`), weil MapLibre, SQLCipher und RevenueCat nativen Code nutzen.
