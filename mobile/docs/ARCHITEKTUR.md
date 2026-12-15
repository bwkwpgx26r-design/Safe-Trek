# SafeTrek MVP – Architekturvorschlag (Etappe 1)

Stand: 15.12.2026 · Status: **freigegeben, mit Peters Antworten vom 15.12.**

Dieses Dokument beschreibt Architektur, Ordnerstruktur und Datenhaltung. Das Datenschema liegt als SQL daneben:
`schema-lokal.sql` (SQLite auf dem Gerät) und `schema-server.sql` (Supabase/Postgres, EU-Region).

---

## 1. Leitentscheidungen

| Thema | Entscheidung | Begründung |
|---|---|---|
| App-Framework | Expo (aktuelles stabiles SDK, derzeit 58), React Native, TypeScript `strict`, **Development Build** (kein Expo Go) | MapLibre, SQLCipher und RevenueCat brauchen nativen Code. |
| Navigation | Expo Router (dateibasiert) | Klare Screen-Struktur, Deep Links für Notfall (`safetrek://notfall`). |
| Lokale Daten | `expo-sqlite` mit SQLCipher-Verschlüsselung, eigene SQL-Migrationen, dünne typisierte Repositories | Profilangaben gelten trotz funktionaler Fragen evtl. als Gesundheitsdaten (Art. 9). Verschlüsselung at rest ist günstig und gut begründbar. Schlüssel in `expo-secure-store`. |
| Zustand | Zustand (UI-/Sitzungszustand); Datenquelle ist immer SQLite | Offline-first: Screens lesen nie direkt vom Server. |
| Server-Daten | Sync-Dienst lädt kuratierte Touren + Partnerverzeichnis aus Supabase in den lokalen Cache (versioniert, Delta per `updated_at`) | App funktioniert nach erstem Sync komplett offline. |
| Regel-Engine | Reine TS-Funktionen in `src/domain/` ohne React/Expo-Imports (per ESLint-Regel erzwungen), Regel-Konfiguration als versioniertes JSON | Testbar mit Jest ohne Emulator; Schwellenwerte ohne Codeänderung anpassbar (AK 5). |
| Karten | `@maplibre/maplibre-react-native` (v11, Expo-Plugin), OSM-Vektor-Tiles; Offline-Paket der Pilotregion über `OfflineManager` bzw. gebündelte PMTiles | Lizenz-/Kostenfrage MapTiler vs. Selbsthosting → TODO. |
| Wetter | Provider-Interface mit zwei Adaptern: Bright Sky (DWD, nur DE) und Open-Meteo; Cache in SQLite mit sichtbarem Zeitstempel | Welcher Adapter Standard wird, hängt von der Pilotregion ab. Open-Meteo kommerziell nur mit Abo → TODO. |
| Sonnenuntergang | Lokal berechnet (`suncalc`), kein Netz nötig | Umkehrzeit funktioniert auch offline. |
| Abo | RevenueCat; Entitlement `pro` wird lokal gecacht | Pro-Funktionen bleiben offline nutzbar. Notfall ist nie gesperrt. |
| i18n | `i18next` + `react-i18next`, Texte in `src/i18n/de/*.json` | Englisch später. Ein Lint-Skript prüft verbotene Wörter (siehe 6.). |
| Konto | Supabase Auth, **optional** | Nur für Abo-Wiederherstellung über Geräte. Notfall, Profil, Tagescheck und Variante A gehen ohne Konto. |
| Crash-Reports | Im MVP **keine** | Einfacher und datensparsam. Später ggf. Sentry EU mit PII-Filter. |
| Tests | Jest (Domain + Repositories), React Native Testing Library (Screens), Maestro-Flows (Flugmodus: Notfall, Karte, Abbruch) | Mind. 30 Regel-Engine-Tests laut Briefing. |

## 2. Schichten

```
┌──────────────────────────────────────────────────────────────┐
│  app/ (Expo Router Screens)   ← nur Darstellung + Navigation │
├──────────────────────────────────────────────────────────────┤
│  src/features/*  (Hooks, ViewModels pro Modul)               │
├───────────────────────────┬──────────────────────────────────┤
│  src/domain/  (rein TS)   │  src/data/  (SQLite-Repos)       │
│  Regel-Engine, Packliste, │  src/services/ (Wetter, Sync,    │
│  Tagesfaktor, Zeiten      │  Karte, Abo, Notifications)      │
├───────────────────────────┴──────────────────────────────────┤
│  src/net/httpClient.ts  ← einziger Netzwerkzugang, Allowlist │
└──────────────────────────────────────────────────────────────┘
```

- **Domain kennt keine Schicht über sich.** Eingaben (Profil, Tagescheck, Touren, Wetter, Uhrzeit, Regel-Konfiguration) werden übergeben; Ausgaben sind reine Datenobjekte inklusive `reasons[]` und `uncertainties[]`.
- **Ein einziger HTTP-Client** mit Host-Allowlist (Supabase, Wetter-API, Tile-Server, RevenueCat). Der Client akzeptiert nur Payload-Typen aus `src/net/allowedPayloads.ts`; Profil- und Tagescheck-Typen sind dort nicht importierbar (ESLint `no-restricted-imports`). Das macht AK 3 im Code prüfbar, zusätzlich zum Netzwerk-Log.
- **Notfall-Modul** hat keine Abhängigkeit zu Konto, Abo oder Netz. Länder-Konfiguration und Erste-Schritte-Texte sind im App-Bundle.

## 3. Ordnerstruktur

```
safetrek/
├── src/app/                      # Expo Router (ab SDK 58 unter src/app)
│   ├── _layout.tsx               # Root: Provider, Notfall-Button im Header jedes Screens
│   ├── index.tsx                 # Start / Weiterleitung Onboarding ↔ Heute
│   ├── onboarding/
│   │   ├── willkommen.tsx        # inkl. Hinweis "ersetzt keinen Notruf"
│   │   ├── einwilligung.tsx      # Art. 9, nicht vorausgewählt, getrennt von AGB
│   │   └── [frage].tsx           # eine Frage pro Screen
│   ├── heute/
│   │   ├── check.tsx             # Tagescheck
│   │   ├── vorschlaege.tsx       # A / B / C
│   │   └── tour/[planId].tsx     # Details, "Warum diese Tour?", Packliste, Teilen
│   ├── unterwegs/[planId].tsx    # Karte, Ausstieg, Umkehr-Countdown
│   ├── abbrechen/[planId].tsx    # Assisted Exit
│   ├── notfall.tsx               # 112, Koordinaten, W-Fragen, Bergrettung
│   ├── nachbereitung/[planId].tsx
│   ├── verlauf.tsx               # Pro
│   ├── einstellungen/
│   │   ├── index.tsx             # Profil ändern, Widerruf, "Alle Daten löschen"
│   │   └── kontakte.tsx
│   └── pro.tsx                   # Paywall (ruhig, ohne Druck)
├── src/
│   ├── domain/                   # KEINE React-/Expo-Imports
│   │   ├── types.ts              # UserProfile, DailyCheck, Tour, TourPlan, ...
│   │   ├── dayFactor.ts
│   │   ├── recommend/
│   │   │   ├── index.ts          # recommend(input) → {A,B,C,noMatch, reasons, uncertainties}
│   │   │   ├── filters.ts        # Steigung, Anstieg, Ausstiegsabstand
│   │   │   ├── weather.ts        # Gewitter, Hitze, Wind
│   │   │   ├── timing.ts         # späteste Ankunft, Umkehrzeit, Startzeit
│   │   │   └── explain.ts        # Gründe + Unsicherheiten (i18n-Schlüssel, keine Texte)
│   │   ├── packing.ts
│   │   ├── debrief.ts            # max. eine Profilanpassung vorschlagen
│   │   └── exits.ts              # nächste Ausstiege nach Gehzeit
│   ├── config/
│   │   ├── rules.v1.json         # Regel-Konfiguration, kommentiert ("mit Fachleuten zu validieren")
│   │   ├── rules.schema.ts       # Zod-Schema, validiert beim Laden
│   │   ├── emergency.countries.json
│   │   └── pricing.json
│   ├── data/
│   │   ├── db.ts                 # Öffnen, SQLCipher-Schlüssel, Migrationen
│   │   ├── migrations/001_init.sql
│   │   └── repos/                # profileRepo, dailyCheckRepo, tourRepo, planRepo, ...
│   ├── services/
│   │   ├── weather/              # provider.ts, brightSky.ts, openMeteo.ts, cache.ts
│   │   ├── sync/tourSync.ts
│   │   ├── map/offlinePack.ts
│   │   ├── subscription/revenuecat.ts
│   │   ├── notifications.ts      # Pausen, Umkehrzeit, Rückkehr-Erinnerung (lokal)
│   │   ├── location.ts           # nur Vordergrund im MVP
│   │   ├── battery.ts
│   │   └── share.ts              # Tourplan / Abbruch-Nachricht über System-Teilen
│   ├── net/
│   │   ├── httpClient.ts
│   │   └── allowedPayloads.ts
│   ├── features/                 # Hooks/ViewModels je Modul
│   ├── ui/                       # barrierearme Basiskomponenten (min. 48 dp, Theme, Dark Mode)
│   └── i18n/de/*.json
├── supabase/
│   ├── migrations/0001_init.sql  # = schema-server.sql
│   └── seed/beispieltouren.sql   # 5 fiktive, klar markierte Touren
├── tests/
│   ├── domain/                   # ≥ 30 Regel-Engine-Tests
│   └── fixtures/
├── e2e/maestro/                  # Flugmodus-Flows
├── scripts/check-wording.ts      # findet "sicher", "garantiert", "gesund", "therapeutisch", Krankheitsbegriffe
└── docs/
    ├── ARCHITEKTUR.md
    ├── PLATTFORM-GRENZEN.md      # Hintergrund, keine Auto-Alarmierung (iOS/Android)
    └── RECHTLICHE-TODOS.md
```

## 4. Datenfluss "Heute wandern"

1. **Tagescheck** → `dayFactor()` (rein) → `daily_check` lokal speichern.
2. **Wetter** für Tourregion + Zeitfenster holen (oder Cache, mit `fetched_at`). Kein Netz → letzter Stand mit deutlichem Alter, sonst Unsicherheit "Wetter unbekannt".
3. **`recommend()`** erhält Profil, Tagescheck, Touren aus Cache, Wetter, aktuelle Zeit, Regel-Konfiguration. Liefert A/B/C (oder freundliche Alternativen) inkl. Gründen und Unsicherheiten.
4. Ergebnis + vollständige Eingaben + `ruleVersion` + Wetterstand werden als **`recommendation`** gespeichert (Nachvollziehbarkeit).
5. Nutzer wählt → **`tour_plan`** mit Umkehrzeit, Checkpoints, Packliste. Lokale Notifications werden geplant.

## 5. A / B / C (entschieden)

Eine Tour hat eine oder mehrere **Routen-Varianten** (z. B. große Runde, Abkürzung, Aussichtspunkt am Parkplatz). Die Regel-Engine wählt A, B und C aus allen Routen: **zuerst aus verschiedenen Touren**, und erst wenn das nicht reicht, aus Varianten derselben Tour. Ein Naturerlebnis ohne Wanderung (`kind = nature_spot`) kommt nur als C infrage.

## 6. Durchsetzung der Zweckbestimmung

- `scripts/check-wording.ts` läuft in CI über alle i18n-Dateien und Store-Texte und bricht bei verbotenen Wörtern ab (AK 4).
- Das Profil hat **keine** Freitextfelder. Damit können keine Diagnosen gespeichert werden.
- Packliste nutzt den festen Eintrag „eigene Medikamente, falls nötig“ ohne Namen.

## 7. Plattform-Grenzen (wird in `docs/PLATTFORM-GRENZEN.md` ausgeführt)

- Kein Hintergrund-Standort im MVP. Pausen- und Umkehr-Erinnerungen sind vorab geplante lokale Notifications und funktionieren auch bei gesperrtem Bildschirm.
- Keine automatische Alarmierung: iOS erlaubt keine SMS/Anrufe ohne Nutzeraktion; Android könnte es technisch, ist aber Play-Store-rechtlich heikel und im MVP bewusst ausgeschlossen.
- SOS EU ALP öffnen über Deep Link bzw. Store-Link (Schema wird beim Bau geprüft).

## 8. Entscheidungen

1. Pilotregion: Starnberger See bis Garmisch-Partenkirchen (DE). Wetter daher über Bright Sky (DWD), Bergwacht Bayern, 112.
2. Code: eigenes privates GitHub-Repo `safetrek-app`.
3. A/B/C: siehe Abschnitt 5.
4. Crash-Reports: im MVP keine.
