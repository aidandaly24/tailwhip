CREATE TABLE IF NOT EXISTS public.kart_rooms (
  room char(64) NOT NULL,
  seat smallint NOT NULL CHECK (seat BETWEEN 0 AND 8),
  payload jsonb NOT NULL,
  expires_at timestamptz NOT NULL DEFAULT now()+interval '30 minutes',
  PRIMARY KEY(room,seat)
);
CREATE INDEX IF NOT EXISTS kart_rooms_expiry ON public.kart_rooms(expires_at);
GRANT SELECT,INSERT,UPDATE,DELETE ON public.kart_rooms TO racing_app;

CREATE OR REPLACE FUNCTION public.write_kart_room(
 p_room text, p_seat smallint, p_prior jsonb, p_driver jsonb, p_rev bigint, p_control jsonb,
 p_grid jsonb
) RETURNS boolean LANGUAGE plpgsql SECURITY INVOKER SET search_path=pg_catalog,public AS $$
DECLARE
  previous jsonb;
  rev bigint;
  lineup jsonb;
BEGIN
 -- Order even simultaneous joins handled by separate function instances.
 PERFORM pg_advisory_xact_lock(hashtextextended(p_room, 0));
 SELECT payload INTO previous FROM public.kart_rooms
 WHERE room=p_room::char(64) AND seat=p_seat AND expires_at>now();
 IF previous IS DISTINCT FROM p_prior THEN RETURN false; END IF;
 SELECT (payload->>'rev')::bigint INTO rev FROM public.kart_rooms
 WHERE room=p_room::char(64) AND seat=8 AND expires_at>now();
 IF coalesce(rev,0)<>p_rev THEN RETURN false; END IF;
 IF p_grid IS NOT NULL THEN
   SELECT jsonb_object_agg(seat::text,payload->>'seat') INTO lineup FROM public.kart_rooms
   WHERE room=p_room::char(64) AND seat<8 AND expires_at>now();
   IF coalesce(lineup,'{}'::jsonb) IS DISTINCT FROM p_grid THEN RETURN false; END IF;
 END IF;
 IF p_seat=0 AND previous IS NULL THEN
   DELETE FROM public.kart_rooms WHERE ctid IN (SELECT ctid FROM public.kart_rooms WHERE expires_at<now() LIMIT 180);
 END IF;
 INSERT INTO public.kart_rooms (room,seat,payload) VALUES(p_room,p_seat,p_driver)
 ON CONFLICT (room,seat) DO UPDATE SET payload=excluded.payload, expires_at=excluded.expires_at;
 IF p_control IS NOT NULL THEN
   INSERT INTO public.kart_rooms (room,seat,payload) VALUES(p_room,8,p_control)
   ON CONFLICT (room,seat) DO UPDATE SET payload=excluded.payload, expires_at=excluded.expires_at;
 ELSIF p_seat=0 THEN
   UPDATE public.kart_rooms SET expires_at=now()+interval '30 minutes'
    WHERE room=p_room::char(64) AND seat=8 AND expires_at<now()+interval '20 minutes';
 END IF;
 RETURN true;
END $$;
