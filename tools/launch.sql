-- Additive migration on racing_saves. Retain the restrictions of the app login.
CREATE TABLE IF NOT EXISTS public.tailwhip_erasure_requests (
  id char(64) PRIMARY KEY,
  requested_at timestamptz NOT NULL DEFAULT now(),
  cancelled boolean NOT NULL DEFAULT false
);
CREATE TABLE IF NOT EXISTS public.tailwhip_totals (
  day date NOT NULL,
  event varchar(32) NOT NULL,
  hits bigint NOT NULL DEFAULT 1 CHECK(hits>0),
  PRIMARY KEY (day,event)
);
REVOKE ALL ON public.tailwhip_erasure_requests, public.tailwhip_totals FROM PUBLIC,racing_app;
GRANT SELECT,INSERT,UPDATE ON public.tailwhip_erasure_requests, public.tailwhip_totals TO racing_app;
CREATE INDEX IF NOT EXISTS opening_standings ON public.tailwhip_ratings
  (((data->>'openingScore')::int) DESC,((data->>'openingAt')::bigint),id)
  WHERE (data->>'openingScore')::int > 0;
