-- Migration 010: Distributed rate_limits store for serverless Postgres/Supabase
CREATE TABLE IF NOT EXISTS public.rate_limits (
  key TEXT PRIMARY KEY,
  count INTEGER NOT NULL DEFAULT 1,
  window_start BIGINT NOT NULL
);

ALTER TABLE public.rate_limits ENABLE ROW LEVEL SECURITY;

-- Deny all direct client access; only server SECURITY DEFINER RPC touches rate_limits
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'rate_limits' AND policyname = 'deny_all_rate_limits'
  ) THEN
    CREATE POLICY deny_all_rate_limits ON public.rate_limits
      FOR ALL
      USING (false)
      WITH CHECK (false);
  END IF;
END
$$;

CREATE OR REPLACE FUNCTION public.check_rate_limit_atomic(
  p_key TEXT,
  p_max_requests INTEGER,
  p_window_ms BIGINT,
  p_now_ms BIGINT DEFAULT (EXTRACT(EPOCH FROM NOW()) * 1000)::BIGINT
)
RETURNS TABLE(allowed BOOLEAN, remaining INTEGER, reset_in_sec INTEGER)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_count INTEGER;
  v_window_start BIGINT;
BEGIN
  INSERT INTO public.rate_limits (key, count, window_start)
  VALUES (p_key, 1, p_now_ms)
  ON CONFLICT (key) DO UPDATE SET
    count = CASE
      WHEN public.rate_limits.window_start + p_window_ms <= p_now_ms THEN 1
      ELSE public.rate_limits.count + 1
    END,
    window_start = CASE
      WHEN public.rate_limits.window_start + p_window_ms <= p_now_ms THEN p_now_ms
      ELSE public.rate_limits.window_start
    END
  RETURNING public.rate_limits.count, public.rate_limits.window_start
  INTO v_count, v_window_start;

  IF v_count > p_max_requests THEN
    RETURN QUERY SELECT
      FALSE,
      0,
      GREATEST(1, CEIL(((v_window_start + p_window_ms) - p_now_ms)::NUMERIC / 1000.0)::INTEGER);
  ELSE
    RETURN QUERY SELECT
      TRUE,
      GREATEST(0, p_max_requests - v_count),
      GREATEST(1, CEIL(((v_window_start + p_window_ms) - p_now_ms)::NUMERIC / 1000.0)::INTEGER);
  END IF;
END;
$$;
