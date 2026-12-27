-- Public rooms are server-managed. No changes to saves, club links or friend rooms.
CREATE TABLE IF NOT EXISTS public.tailwhip_arena (
  id text PRIMARY KEY,
  kind text NOT NULL CHECK(kind IN ('casual','ranked','daily')),
  open boolean NOT NULL,
  touched bigint NOT NULL,
  data jsonb NOT NULL
);
CREATE INDEX IF NOT EXISTS arena_search ON public.tailwhip_arena(kind,open,touched);
CREATE INDEX IF NOT EXISTS arena_expiry ON public.tailwhip_arena(touched);
CREATE TABLE IF NOT EXISTS public.tailwhip_ratings (
  id text PRIMARY KEY,
  data jsonb NOT NULL
);
CREATE INDEX IF NOT EXISTS arena_season ON public.tailwhip_ratings ((data->>'season'),((data->>'rating')::int) DESC);
CREATE INDEX IF NOT EXISTS arena_daily ON public.tailwhip_ratings ((data->>'day'),((data->>'best')::int));
CREATE TABLE IF NOT EXISTS public.tailwhip_reports (
  race text NOT NULL,
  reporter text NOT NULL,
  subject text NOT NULL,
  reported_at timestamptz NOT NULL DEFAULT now(),
  info jsonb NOT NULL,
  PRIMARY KEY(race,reporter,subject)
);
REVOKE ALL ON public.tailwhip_arena, public.tailwhip_ratings, public.tailwhip_reports FROM PUBLIC, racing_app;
GRANT SELECT,INSERT,UPDATE,DELETE ON public.tailwhip_arena TO racing_app;
GRANT SELECT,INSERT,UPDATE ON public.tailwhip_ratings TO racing_app;
GRANT INSERT ON public.tailwhip_reports TO racing_app;
