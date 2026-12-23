-- HablaYa: a daily limit on AI requests per learner, so nobody can use up the shared free Gemini / OpenRouter keys.
-- Run in Supabase: SQL Editor -> paste -> Run (after 0016_hide_profile_and_duels.sql). Safe to run again.
-- Adds one table and one function; changes nothing else. Until this runs, the app lets every request through.

-- One row per learner per day (UTC). Row-level security is on with no policies, so learners can't read or reset
-- their count; only use_ai() below (and the service role) touches it.
CREATE TABLE IF NOT EXISTS public.ai_usage (
  user_id uuid NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE,
  day date NOT NULL,
  uses int NOT NULL DEFAULT 0 CHECK (uses >= 0),
  PRIMARY KEY (user_id, day)
);

ALTER TABLE public.ai_usage ENABLE ROW LEVEL SECURITY;

-- Counts one AI request for the signed-in learner, if today's count is still under p_limit.
-- allowed = false means the limit is reached (and nothing was counted). used = today's count afterwards.
-- Also drops the learner's rows older than a week, so the table stays small.
CREATE OR REPLACE FUNCTION public.use_ai(p_limit int)
RETURNS TABLE (allowed boolean, used int)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  uid uuid := auth.uid();
  today date := (now() AT TIME ZONE 'utc')::date;
  lim int := least(greatest(coalesce(p_limit, 30), 1), 10000);
  current_uses int;
BEGIN
  IF uid IS NULL THEN
    RAISE EXCEPTION 'not signed in';
  END IF;

  INSERT INTO ai_usage (user_id, day, uses) VALUES (uid, today, 0)
  ON CONFLICT (user_id, day) DO NOTHING;

  SELECT a.uses INTO current_uses FROM ai_usage a WHERE a.user_id = uid AND a.day = today FOR UPDATE;

  IF current_uses >= lim THEN
    RETURN QUERY SELECT false, current_uses;
    RETURN;
  END IF;

  UPDATE ai_usage a SET uses = a.uses + 1 WHERE a.user_id = uid AND a.day = today;
  DELETE FROM ai_usage a WHERE a.user_id = uid AND a.day < today - 7;
  RETURN QUERY SELECT true, current_uses + 1;
END;
$$;

REVOKE ALL ON FUNCTION public.use_ai(int) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.use_ai(int) TO authenticated;
