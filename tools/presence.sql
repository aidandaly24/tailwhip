-- Leases contain no account, IP address, name, mode or room.
CREATE TABLE public.tailwhip_presence (
  token_hash bytea PRIMARY KEY CHECK (octet_length(token_hash) = 32),
  seen_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX tailwhip_presence_seen ON public.tailwhip_presence (seen_at);
GRANT SELECT, INSERT, DELETE, UPDATE (seen_at) ON public.tailwhip_presence TO racing_app;
