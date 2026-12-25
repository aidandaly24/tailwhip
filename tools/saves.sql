CREATE TABLE IF NOT EXISTS public.driver_saves (
  id char(64) PRIMARY KEY,
  revision integer NOT NULL DEFAULT 1,
  payload jsonb NOT NULL CHECK (pg_column_size(payload) <= 16384),
  updated_at timestamptz NOT NULL DEFAULT now()
);
-- Provision the database-scoped racing_app role before applying these grants.
REVOKE ALL ON DATABASE racing_saves FROM PUBLIC;
GRANT CONNECT ON DATABASE racing_saves TO racing_app;
REVOKE ALL ON public.driver_saves FROM PUBLIC;
REVOKE DELETE, TRUNCATE ON public.driver_saves FROM racing_app;
GRANT SELECT, INSERT, UPDATE ON public.driver_saves TO racing_app;
