CREATE TABLE public.tailwhip_clubs (
 id text PRIMARY KEY, name varchar(26) NOT NULL, room text, opened_at timestamptz, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE public.tailwhip_rounds (
 club text REFERENCES public.tailwhip_clubs(id), epoch bigint NOT NULL, course smallint NOT NULL, results jsonb NOT NULL CHECK(pg_column_size(results)<16384), PRIMARY KEY(club, epoch)
);
CREATE TABLE public.tailwhip_ghosts (
 id text PRIMARY KEY, run jsonb NOT NULL CHECK(pg_column_size(run)<524288), expires_at timestamptz NOT NULL DEFAULT now()+interval '60 days'
);
CREATE INDEX tailwhip_ghost_expiration ON public.tailwhip_ghosts(expires_at);
GRANT SELECT,INSERT,UPDATE ON public.tailwhip_clubs TO racing_app;
GRANT SELECT,INSERT ON public.tailwhip_rounds TO racing_app;
GRANT SELECT,INSERT,DELETE ON public.tailwhip_ghosts TO racing_app;
