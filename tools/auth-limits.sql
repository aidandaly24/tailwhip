-- Additive migration for the game database. No player data or Auth schema changes.
CREATE TABLE IF NOT EXISTS public.tailwhip_auth_limits (
  bucket char(64) PRIMARY KEY,
  expires_at timestamptz NOT NULL,
  attempts integer NOT NULL CHECK (attempts > 0)
);
CREATE INDEX IF NOT EXISTS tailwhip_auth_limits_expiry
  ON public.tailwhip_auth_limits (expires_at);
REVOKE ALL ON public.tailwhip_auth_limits FROM PUBLIC;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.tailwhip_auth_limits TO racing_app;
