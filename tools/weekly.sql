-- One anonymous high-water mark per player save and UTC week.
-- Apply as the schema owner in the racing database, alongside tools/saves.sql.
CREATE TABLE IF NOT EXISTS public.tailwhip_weekly (
  week integer NOT NULL CHECK (week >= 0),
  entrant char(64) NOT NULL CHECK (entrant ~ '^[0-9a-f]{64}$'),
  points smallint NOT NULL CHECK (points BETWEEN 1 AND 12),
  PRIMARY KEY (week, entrant)
);
REVOKE ALL ON public.tailwhip_weekly FROM PUBLIC, racing_app;
GRANT SELECT, INSERT, UPDATE (points) ON public.tailwhip_weekly TO racing_app;
