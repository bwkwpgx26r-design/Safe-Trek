-- SafeTrek – Server-Schema (Supabase / Postgres, EU-Region)
-- Enthält NUR: Konto-Zuordnung, Abo-Status, kuratierte Touren (lesend), Partnerverzeichnis.
-- KEINE Profil-, Tagescheck- oder Verlaufsdaten.

CREATE EXTENSION IF NOT EXISTS postgis;

-- ── Regionen ───────────────────────────────────────────────────────────────
CREATE TABLE public.region (
  id            text PRIMARY KEY,                 -- z. B. 'pilot-1'
  name          text NOT NULL,
  country_code  char(2) NOT NULL,
  bbox          geometry(Polygon, 4326) NOT NULL,
  timezone      text NOT NULL,
  published     boolean NOT NULL DEFAULT false,
  updated_at    timestamptz NOT NULL DEFAULT now()
);

-- ── Kuratierte Touren ──────────────────────────────────────────────────────
CREATE TABLE public.tour (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  region_id         text NOT NULL REFERENCES public.region(id),
  name              text NOT NULL,
  season_notes      text,
  is_example        boolean NOT NULL DEFAULT false,
  verified_at       date,
  verified_by       text,                             -- Kürzel der prüfenden Person, kein Klarname nötig
  published         boolean NOT NULL DEFAULT false,
  data_version      int NOT NULL DEFAULT 1,
  updated_at        timestamptz NOT NULL DEFAULT now(),
  deleted_at        timestamptz                       -- Soft-Delete, damit Sync Löschungen sieht
);
CREATE INDEX ON public.tour (region_id, updated_at);

CREATE TABLE public.tour_route (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tour_id           uuid NOT NULL REFERENCES public.tour(id) ON DELETE CASCADE,
  label             text NOT NULL,
  kind              text NOT NULL CHECK (kind IN ('hike','nature_spot')),
  shape             text NOT NULL CHECK (shape IN ('loop','out_and_back','point_to_point')),
  geometry          geometry(Geometry, 4326) NOT NULL,  -- LineString oder Point
  start_point       geometry(Point, 4326) NOT NULL,
  start_hint        text,
  total_minutes     int  NOT NULL CHECK (total_minutes >= 0),
  total_ascent_m    int  NOT NULL CHECK (total_ascent_m >= 0),
  total_distance_m  int  NOT NULL CHECK (total_distance_m >= 0),
  shade_share       numeric(3,2) CHECK (shade_share BETWEEN 0 AND 1),
  sort_order        int NOT NULL DEFAULT 0,
  updated_at        timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ON public.tour_route (tour_id);

CREATE TABLE public.tour_segment (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  route_id         uuid NOT NULL REFERENCES public.tour_route(id) ON DELETE CASCADE,
  seq              int  NOT NULL,
  from_m           int  NOT NULL,
  to_m             int  NOT NULL CHECK (to_m > from_m),
  minutes          int  NOT NULL CHECK (minutes > 0),
  incline_percent  numeric(4,1) NOT NULL,
  ascent_m         int  NOT NULL DEFAULT 0,
  surface          text,
  smoothness       text,
  exposed          boolean NOT NULL,
  shaded           boolean,
  UNIQUE (route_id, seq)
);

CREATE TABLE public.exit_point (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  route_id       uuid NOT NULL REFERENCES public.tour_route(id) ON DELETE CASCADE,
  type           text NOT NULL CHECK (type IN ('bus_stop','parking','cable_car','road','hut')),
  name           text,
  location       geometry(Point, 4326) NOT NULL,
  at_m           int  NOT NULL,
  hints          text,
  last_verified  date
);

CREATE TABLE public.amenity (
  id        uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  route_id  uuid NOT NULL REFERENCES public.tour_route(id) ON DELETE CASCADE,
  type      text NOT NULL CHECK (type IN ('bench','toilet','shade','water')),
  location  geometry(Point, 4326) NOT NULL,
  at_m      int NOT NULL
);

-- ── Partnerverzeichnis ─────────────────────────────────────────────────────
CREATE TABLE public.exit_partner (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  region_id      text NOT NULL REFERENCES public.region(id),
  name           text NOT NULL,
  type           text NOT NULL CHECK (type IN ('taxi','shuttle','bus','cable_car')),
  phone          text NOT NULL,
  opening_hours  text,
  cost_min_eur   numeric(6,2),
  cost_max_eur   numeric(6,2),
  service_area   geometry(Polygon, 4326),
  last_checked   date,
  published      boolean NOT NULL DEFAULT false,
  updated_at     timestamptz NOT NULL DEFAULT now(),
  deleted_at     timestamptz,
  CHECK (cost_max_eur IS NULL OR cost_min_eur IS NULL OR cost_max_eur >= cost_min_eur)
);

-- ── Konto und Abo (minimal) ────────────────────────────────────────────────
-- auth.users kommt von Supabase. Hier nur die Zuordnung zu RevenueCat.
CREATE TABLE public.account (
  user_id                uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  revenuecat_app_user_id text UNIQUE NOT NULL,
  pro_active             boolean NOT NULL DEFAULT false,   -- per RevenueCat-Webhook gepflegt
  pro_expires_at         timestamptz,
  created_at             timestamptz NOT NULL DEFAULT now(),
  updated_at             timestamptz NOT NULL DEFAULT now()
);

-- ── Row Level Security ─────────────────────────────────────────────────────
ALTER TABLE public.region       ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tour         ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tour_route   ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tour_segment ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.exit_point   ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.amenity      ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.exit_partner ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.account      ENABLE ROW LEVEL SECURITY;

-- Öffentliche Lesezugriffe (auch ohne Konto), nur veröffentlichte Daten. Keine Client-Schreibrechte.
CREATE POLICY region_read  ON public.region       FOR SELECT USING (published);
CREATE POLICY tour_read    ON public.tour         FOR SELECT USING (published);
CREATE POLICY route_read   ON public.tour_route   FOR SELECT USING (EXISTS (SELECT 1 FROM public.tour t WHERE t.id = tour_id AND t.published));
CREATE POLICY seg_read     ON public.tour_segment FOR SELECT USING (EXISTS (SELECT 1 FROM public.tour_route r JOIN public.tour t ON t.id = r.tour_id WHERE r.id = route_id AND t.published));
CREATE POLICY exit_read    ON public.exit_point   FOR SELECT USING (EXISTS (SELECT 1 FROM public.tour_route r JOIN public.tour t ON t.id = r.tour_id WHERE r.id = route_id AND t.published));
CREATE POLICY amen_read    ON public.amenity      FOR SELECT USING (EXISTS (SELECT 1 FROM public.tour_route r JOIN public.tour t ON t.id = r.tour_id WHERE r.id = route_id AND t.published));
CREATE POLICY partner_read ON public.exit_partner FOR SELECT USING (published);
-- Konto: Nutzer sieht nur die eigene Zeile; Schreiben nur über Service-Role (Webhook).
CREATE POLICY account_self ON public.account      FOR SELECT USING (auth.uid() = user_id);

-- ── Sync-View: Routen als GeoJSON-fertiges Paket ──────────────────────────
CREATE VIEW public.tour_route_sync AS
SELECT r.id, r.tour_id, r.label, r.kind, r.shape,
       ST_AsGeoJSON(r.geometry)::json AS geometry_geojson,
       ST_Y(r.start_point) AS start_lat, ST_X(r.start_point) AS start_lon,
       r.start_hint, r.total_minutes, r.total_ascent_m, r.total_distance_m,
       r.shade_share, r.sort_order, r.updated_at
FROM public.tour_route r
JOIN public.tour t ON t.id = r.tour_id
WHERE t.published AND t.deleted_at IS NULL;
-- security_invoker, damit RLS der Basistabellen greift
ALTER VIEW public.tour_route_sync SET (security_invoker = true);

-- ── Pilotregion ────────────────────────────────────────────────────────────
INSERT INTO public.region (id, name, country_code, bbox, timezone, published) VALUES
  ('starnberg-garmisch', 'Starnberger See bis Garmisch-Partenkirchen', 'DE',
   ST_MakeEnvelope(10.95, 47.40, 11.45, 48.05, 4326), 'Europe/Berlin', true);
