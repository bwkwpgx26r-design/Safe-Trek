// Erzeugt aus 001_init.sql (Test prüft Gleichheit). Nicht von Hand ändern, sondern die .sql-Datei bearbeiten und
// `node scripts/sync-migrations.js` ausführen.
export default `-- SafeTrek – lokales Schema (SQLite via expo-sqlite, verschlüsselt mit SQLCipher)
-- Diese Daten verlassen das Gerät nie (außer Tour-/Partner-Cache, der vom Server kommt).
-- Konvention: Zeitpunkte als ISO-8601-Text (UTC), Datum als 'YYYY-MM-DD' (lokal).
-- NULL in Profilfeldern = "weiß ich nicht" → Standardwert aus der Regel-Konfiguration.

PRAGMA foreign_keys = ON;

CREATE TABLE schema_migration (
  version     INTEGER PRIMARY KEY,
  applied_at  TEXT NOT NULL
);

CREATE TABLE app_setting (
  key    TEXT PRIMARY KEY,
  value  TEXT NOT NULL
);

-- ── Einwilligungen (Art. 9 DSGVO getrennt von AGB) ─────────────────────────
CREATE TABLE consent (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  kind         TEXT NOT NULL CHECK (kind IN ('profile_processing','terms','privacy_notice')),
  text_version TEXT NOT NULL,              -- Version des angezeigten Einwilligungstexts
  granted_at   TEXT NOT NULL,
  revoked_at   TEXT                        -- Widerruf löscht zusätzlich Profil + Tageschecks
);

-- ── Profil (genau eine Zeile) ──────────────────────────────────────────────
CREATE TABLE user_profile (
  id                         INTEGER PRIMARY KEY CHECK (id = 1),
  comfort_walk_minutes       INTEGER CHECK (comfort_walk_minutes BETWEEN 10 AND 600),
  max_ascent_meters          INTEGER CHECK (max_ascent_meters BETWEEN 0 AND 3000),
  max_incline_percent        INTEGER CHECK (max_incline_percent BETWEEN 0 AND 60),
  pause_every_minutes        INTEGER CHECK (pause_every_minutes BETWEEN 5 AND 240),
  pause_duration_minutes     INTEGER CHECK (pause_duration_minutes BETWEEN 1 AND 120),
  needs_seating              INTEGER CHECK (needs_seating IN (0,1)),
  needs_toilet               INTEGER CHECK (needs_toilet IN (0,1)),
  heat_sensitivity           INTEGER CHECK (heat_sensitivity BETWEEN 1 AND 3),
  exit_distance_preference   INTEGER CHECK (exit_distance_preference BETWEEN 1 AND 3), -- 1=15, 2=30, 3=45 min
  companion_mode             TEXT CHECK (companion_mode IN ('alone','accompanied')),
  created_at                 TEXT NOT NULL,
  updated_at                 TEXT NOT NULL
);

CREATE TABLE emergency_contact (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  name        TEXT NOT NULL,
  phone       TEXT NOT NULL,
  sort_order  INTEGER NOT NULL DEFAULT 0
);

-- ── Tagescheck ─────────────────────────────────────────────────────────────
CREATE TABLE daily_check (
  id             INTEGER PRIMARY KEY AUTOINCREMENT,
  date           TEXT NOT NULL,
  energy         INTEGER NOT NULL CHECK (energy BETWEEN 1 AND 5),
  body_feeling   INTEGER NOT NULL CHECK (body_feeling BETWEEN 1 AND 5),
  confidence     INTEGER NOT NULL CHECK (confidence BETWEEN 1 AND 5),
  prefer_shorter INTEGER NOT NULL CHECK (prefer_shorter IN (0,1)),
  day_factor     REAL    NOT NULL CHECK (day_factor BETWEEN 0.4 AND 1.0),
  rule_version   TEXT    NOT NULL,
  created_at     TEXT    NOT NULL
);
CREATE INDEX idx_daily_check_date ON daily_check(date);

-- ── Cache kuratierter Serverdaten (nur lesend synchronisiert) ──────────────
CREATE TABLE region (
  id              TEXT PRIMARY KEY,
  name            TEXT NOT NULL,
  country_code    TEXT NOT NULL,             -- für Notfallnummern
  bbox_json       TEXT NOT NULL,             -- [minLon,minLat,maxLon,maxLat]
  timezone        TEXT NOT NULL,
  updated_at      TEXT NOT NULL
);

CREATE TABLE tour (
  id                   TEXT PRIMARY KEY,     -- UUID vom Server
  region_id            TEXT NOT NULL REFERENCES region(id),
  name                 TEXT NOT NULL,
  season_notes         TEXT,
  is_example           INTEGER NOT NULL DEFAULT 0 CHECK (is_example IN (0,1)), -- Seed-Touren
  verified_at          TEXT,                 -- NULL → Unsicherheit "Tourdaten ungeprüft"
  verified_by          TEXT,
  data_version         INTEGER NOT NULL,
  updated_at           TEXT NOT NULL
);
CREATE INDEX idx_tour_region ON tour(region_id);

-- Eine Tour hat eine oder mehrere Routen-Varianten (große Runde, Abkürzung, Aussichtspunkt).
-- A/B/C werden aus allen Routen gewählt: erst verschiedene Touren, dann Varianten derselben Tour.
CREATE TABLE tour_route (
  id                   TEXT PRIMARY KEY,
  tour_id              TEXT NOT NULL REFERENCES tour(id) ON DELETE CASCADE,
  label                TEXT NOT NULL,        -- z. B. "Große Runde", "Abkürzung über den Steg"
  kind                 TEXT NOT NULL CHECK (kind IN ('hike','nature_spot')), -- nature_spot = Variante-C-Erlebnis ohne Wanderung
  shape                TEXT NOT NULL CHECK (shape IN ('loop','out_and_back','point_to_point')),
  geometry_geojson     TEXT NOT NULL,        -- LineString (hike) oder Point (nature_spot)
  start_lat            REAL NOT NULL,
  start_lon            REAL NOT NULL,
  start_hint           TEXT,                 -- z. B. "Parkplatz am Seeufer"
  total_minutes        INTEGER NOT NULL,     -- reine Gehzeit
  total_ascent_m       INTEGER NOT NULL,
  total_distance_m     INTEGER NOT NULL,
  shade_share          REAL CHECK (shade_share BETWEEN 0 AND 1), -- für Hitzeregel
  sort_order           INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX idx_route_tour ON tour_route(tour_id);

CREATE TABLE tour_segment (
  id                TEXT PRIMARY KEY,
  route_id          TEXT NOT NULL REFERENCES tour_route(id) ON DELETE CASCADE,
  seq               INTEGER NOT NULL,
  from_m            INTEGER NOT NULL,        -- Position entlang der Route
  to_m              INTEGER NOT NULL,
  minutes           INTEGER NOT NULL,
  incline_percent   REAL    NOT NULL,        -- max. Steigung im Segment
  ascent_m          INTEGER NOT NULL DEFAULT 0,
  surface           TEXT,                    -- OSM surface=*
  smoothness        TEXT,                    -- OSM smoothness=*
  exposed           INTEGER NOT NULL CHECK (exposed IN (0,1)),
  shaded            INTEGER CHECK (shaded IN (0,1)),
  UNIQUE (route_id, seq)
);

CREATE TABLE exit_point (
  id             TEXT PRIMARY KEY,
  route_id       TEXT NOT NULL REFERENCES tour_route(id) ON DELETE CASCADE,
  type           TEXT NOT NULL CHECK (type IN ('bus_stop','parking','cable_car','road','hut')),
  name           TEXT,
  lat            REAL NOT NULL,
  lon            REAL NOT NULL,
  at_m           INTEGER NOT NULL,           -- Position entlang der Route
  hints          TEXT,                       -- z. B. "Bus nur Mo–Fr"
  last_verified  TEXT
);
CREATE INDEX idx_exit_route ON exit_point(route_id, at_m);

CREATE TABLE amenity (
  id        TEXT PRIMARY KEY,
  route_id  TEXT NOT NULL REFERENCES tour_route(id) ON DELETE CASCADE,
  type      TEXT NOT NULL CHECK (type IN ('bench','toilet','shade','water')),
  lat       REAL NOT NULL,
  lon       REAL NOT NULL,
  at_m      INTEGER NOT NULL
);
CREATE INDEX idx_amenity_route ON amenity(route_id, type);

CREATE TABLE exit_partner (
  id                 TEXT PRIMARY KEY,
  region_id          TEXT NOT NULL REFERENCES region(id),
  name               TEXT NOT NULL,
  type               TEXT NOT NULL CHECK (type IN ('taxi','shuttle','bus','cable_car')),
  phone              TEXT NOT NULL,
  opening_hours      TEXT,                   -- OSM opening_hours-Syntax
  cost_min_eur       REAL,
  cost_max_eur       REAL,
  service_area_json  TEXT,                   -- GeoJSON Polygon
  last_checked       TEXT,
  updated_at         TEXT NOT NULL
);

CREATE TABLE sync_state (
  entity          TEXT PRIMARY KEY,          -- 'tour', 'exit_partner', ...
  last_synced_at  TEXT,
  server_cursor   TEXT
);

-- ── Wetter-Cache ───────────────────────────────────────────────────────────
CREATE TABLE weather_cache (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  source        TEXT NOT NULL CHECK (source IN ('brightsky','open-meteo')),
  lat_round     REAL NOT NULL,               -- auf ~1 km gerundet
  lon_round     REAL NOT NULL,
  for_date      TEXT NOT NULL,
  fetched_at    TEXT NOT NULL,               -- angezeigt als "Stand 07:40"
  payload_json  TEXT NOT NULL,               -- normalisiert: stündlich Temp., Böen, Gewitterwahrsch.
  UNIQUE (source, lat_round, lon_round, for_date)
);

-- ── Empfehlungen (Nachvollziehbarkeit) ─────────────────────────────────────
CREATE TABLE recommendation (
  id                   TEXT PRIMARY KEY,     -- UUID
  created_at           TEXT NOT NULL,
  daily_check_id       INTEGER REFERENCES daily_check(id) ON DELETE SET NULL,
  rule_version         TEXT NOT NULL,
  weather_fetched_at   TEXT,                 -- NULL = ohne Wetter
  inputs_json          TEXT NOT NULL,        -- Profil-Snapshot, Tagesfaktor, Wetter-Snapshot, Uhrzeit
  result_json          TEXT NOT NULL         -- A/B/C, ausgeschlossene Touren + Gründe, Unsicherheiten
);

-- ── Tourplan und Durchführung ──────────────────────────────────────────────
CREATE TABLE tour_plan (
  id                  TEXT PRIMARY KEY,
  recommendation_id   TEXT REFERENCES recommendation(id) ON DELETE SET NULL,
  tour_id             TEXT NOT NULL,         -- kein FK: Plan bleibt lesbar, auch wenn Tour aus Cache fällt
  route_id            TEXT NOT NULL,
  tour_name_snapshot  TEXT NOT NULL,
  variant             TEXT NOT NULL CHECK (variant IN ('A','B','C')),
  start_time          TEXT NOT NULL,
  turnaround_time     TEXT NOT NULL,
  latest_arrival      TEXT NOT NULL,
  rule_version        TEXT NOT NULL,
  status              TEXT NOT NULL DEFAULT 'planned'
                      CHECK (status IN ('planned','active','finished','shortened','aborted','cancelled')),
  shared_at           TEXT,                  -- Tourplan an Kontakte geteilt
  started_at          TEXT,
  ended_at            TEXT,
  created_at          TEXT NOT NULL
);
CREATE INDEX idx_plan_status ON tour_plan(status);

CREATE TABLE plan_checkpoint (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  plan_id       TEXT NOT NULL REFERENCES tour_plan(id) ON DELETE CASCADE,
  seq           INTEGER NOT NULL,
  kind          TEXT NOT NULL CHECK (kind IN ('pause','midway_check','turnaround','exit')),
  planned_at    TEXT NOT NULL,
  at_m          INTEGER,
  exit_point_id TEXT,
  notification_id TEXT                       -- ID der geplanten lokalen Notification
);

CREATE TABLE packing_item (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  plan_id     TEXT NOT NULL REFERENCES tour_plan(id) ON DELETE CASCADE,
  item_key    TEXT NOT NULL,                 -- i18n-Schlüssel, z. B. 'packing.water'
  reason_key  TEXT NOT NULL,                 -- i18n-Schlüssel für "weil …"
  params_json TEXT,                          -- z. B. {"liters":1.5}
  checked     INTEGER NOT NULL DEFAULT 0 CHECK (checked IN (0,1)),
  sort_order  INTEGER NOT NULL
);

CREATE TABLE trip_event (                    -- Unterwegs: Zwischenabfrage, Pausen, Abbruch
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  plan_id     TEXT NOT NULL REFERENCES tour_plan(id) ON DELETE CASCADE,
  at          TEXT NOT NULL,
  kind        TEXT NOT NULL CHECK (kind IN ('started','pause','midway_answer','battery_low','exit_opened','partner_called','message_prepared','ended')),
  value       TEXT                           -- z. B. 'continue'|'shorter'|'back'
);

CREATE TABLE debrief (
  plan_id               TEXT PRIMARY KEY REFERENCES tour_plan(id) ON DELETE CASCADE,
  answer                TEXT NOT NULL CHECK (answer IN ('too_easy','fitting','too_much')),
  suggested_change_json TEXT,                -- höchstens eine Profiländerung
  accepted              INTEGER CHECK (accepted IN (0,1)),
  created_at            TEXT NOT NULL
);

-- ── Offline-Kartenpakete ───────────────────────────────────────────────────
CREATE TABLE offline_pack (
  region_id      TEXT PRIMARY KEY,
  style_version  TEXT NOT NULL,
  downloaded_at  TEXT NOT NULL,
  size_bytes     INTEGER,
  status         TEXT NOT NULL CHECK (status IN ('downloading','ready','failed'))
);

-- "Alle Daten löschen": löscht alle Tabellen außer region/tour*/exit_*/amenity (öffentliche Cache-Daten)
-- und erzeugt danach einen neuen SQLCipher-Schlüssel.
`;
