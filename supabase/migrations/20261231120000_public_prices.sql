-- Prices for the public pages, refreshed slowly by a cron job instead of all
-- at once while a page renders. See functions/refresh-public-prices for why.
--
-- `price` is ALREADY MARKED UP, because anyone can read this table with the
-- anon key. The wholesale price is never stored here.
--   price set                  what the customer pays
--   price null, priced_at set  SMSPool answered and sells nothing for the pair
--   priced_at null             not asked yet

CREATE TABLE IF NOT EXISTS public.public_prices (
  service_id   integer NOT NULL,
  country_id   integer NOT NULL,
  price        numeric(10,2) CHECK (price > 0),
  success_rate integer CHECK (success_rate BETWEEN 0 AND 100),
  priced_at    timestamptz,
  attempted_at timestamptz,
  PRIMARY KEY (service_id, country_id)
);

ALTER TABLE public.public_prices ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.public_prices FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.public_prices TO anon, authenticated;

DROP POLICY IF EXISTS "Public prices are readable by everyone" ON public.public_prices;
CREATE POLICY "Public prices are readable by everyone"
  ON public.public_prices FOR SELECT TO anon, authenticated USING (true);

-- Every pair the pages ask for: PRICING_SERVICE_SLUGS by every indexed country
-- in src/lib/seo/catalog.ts. Adding to either list there needs a row here; the
-- site logs an error for a pair it cannot find.
-- The eight /pricing columns start as null, so they are filled first.
INSERT INTO public.public_prices (service_id, country_id, attempted_at)
SELECT s, c, CASE WHEN c = ANY (ARRAY[1,2,24,23,15,14,9,12]) THEN NULL ELSE 'epoch'::timestamptz END
FROM unnest(ARRAY[1012,907,395,457,924,948,273,671,926,329,829,951]) AS s
CROSS JOIN unnest(ARRAY[1,2,24,23,3,55,79,21,6,15,9,12,14,153,68,53,13,8,32,25,60,11,52,16]) AS c
ON CONFLICT (service_id, country_id) DO NOTHING;

-- Same self-provisioning secret as schedule_esim_reconcile_auto: read from
-- internal_secrets, never committed. Offset from the other */5 jobs.
CREATE OR REPLACE FUNCTION public.schedule_public_price_refresh(
  p_functions_url text,
  p_schedule      text DEFAULT '2-57/5 * * * *'
)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_secret text;
BEGIN
  SELECT value INTO v_secret FROM public.internal_secrets WHERE name = 'reconcile';
  IF v_secret IS NULL THEN
    RAISE EXCEPTION 'no reconcile secret stored';
  END IF;

  PERFORM cron.unschedule('refresh-public-prices')
  WHERE EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'refresh-public-prices');

  PERFORM cron.schedule('refresh-public-prices', p_schedule, format(
    $cmd$select net.http_post(
      url := %L,
      headers := jsonb_build_object(
        'Content-Type', 'application/json',
        'x-reconcile-secret', %L
      ),
      body := '{}'::jsonb,
      timeout_milliseconds := 90000
    );$cmd$,
    rtrim(p_functions_url, '/') || '/refresh-public-prices',
    v_secret
  ));
  RETURN 'scheduled refresh-public-prices at ' || p_schedule;
END;
$$;

REVOKE ALL ON FUNCTION public.schedule_public_price_refresh(text, text)
  FROM PUBLIC, anon, authenticated;

SELECT public.schedule_public_price_refresh(
  'https://ciuwkjkgnqnhkknbeehw.supabase.co/functions/v1'
);

DO $$
DECLARE r record; n integer;
BEGIN
  SELECT count(*) INTO n FROM public.public_prices;
  RAISE NOTICE 'public_prices rows: %', n;
  FOR r IN SELECT jobname, schedule, active FROM cron.job WHERE jobname = 'refresh-public-prices'
  LOOP
    RAISE NOTICE 'CRON INSTALLED: % | schedule=% | active=%', r.jobname, r.schedule, r.active;
  END LOOP;
END $$;
