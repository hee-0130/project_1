-- 1. life_goals archive & lifecycle columns
ALTER TABLE public.life_goals
  ADD COLUMN IF NOT EXISTS status text NOT NULL DEFAULT 'active'
    CHECK (status IN ('active', 'archived')),
  ADD COLUMN IF NOT EXISTS completed_at timestamptz,
  ADD COLUMN IF NOT EXISTS archived_at timestamptz,
  ADD COLUMN IF NOT EXISTS archive_note_title text;

CREATE UNIQUE INDEX IF NOT EXISTS life_goals_one_active_per_user_idx
  ON public.life_goals (user_id)
  WHERE status = 'active';

-- 2. activity_logs.life_goal_id snapshot & backfill
ALTER TABLE public.activity_logs
  ADD COLUMN IF NOT EXISTS life_goal_id uuid REFERENCES public.life_goals(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS activity_logs_life_goal_id_idx
  ON public.activity_logs (life_goal_id);

UPDATE public.activity_logs al
SET life_goal_id = sg.life_goal_id
FROM public.sub_goals sg
WHERE al.target_type = 'sub_goal'
  AND al.target_id = sg.id
  AND al.life_goal_id IS NULL;

-- 3. Explicit GRANT & RLS policies (AGENTS.md)
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.life_goals TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.activity_logs TO anon, authenticated;

ALTER TABLE public.life_goals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.activity_logs ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'life_goals' AND policyname = 'Authenticated users can read own life_goals'
  ) THEN
    CREATE POLICY "Authenticated users can read own life_goals"
      ON public.life_goals FOR SELECT TO authenticated
      USING ((select auth.uid()) = user_id);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'life_goals' AND policyname = 'Authenticated users can insert own life_goals'
  ) THEN
    CREATE POLICY "Authenticated users can insert own life_goals"
      ON public.life_goals FOR INSERT TO authenticated
      WITH CHECK ((select auth.uid()) = user_id);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'life_goals' AND policyname = 'Authenticated users can update own life_goals'
  ) THEN
    CREATE POLICY "Authenticated users can update own life_goals"
      ON public.life_goals FOR UPDATE TO authenticated
      USING ((select auth.uid()) = user_id)
      WITH CHECK ((select auth.uid()) = user_id);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'life_goals' AND policyname = 'Authenticated users can delete own life_goals'
  ) THEN
    CREATE POLICY "Authenticated users can delete own life_goals"
      ON public.life_goals FOR DELETE TO authenticated
      USING ((select auth.uid()) = user_id);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'activity_logs' AND policyname = 'Authenticated users can read own activity_logs'
  ) THEN
    CREATE POLICY "Authenticated users can read own activity_logs"
      ON public.activity_logs FOR SELECT TO authenticated
      USING ((select auth.uid()) = user_id);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'activity_logs' AND policyname = 'Authenticated users can insert own activity_logs'
  ) THEN
    CREATE POLICY "Authenticated users can insert own activity_logs"
      ON public.activity_logs FOR INSERT TO authenticated
      WITH CHECK ((select auth.uid()) = user_id);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'activity_logs' AND policyname = 'Authenticated users can update own activity_logs'
  ) THEN
    CREATE POLICY "Authenticated users can update own activity_logs"
      ON public.activity_logs FOR UPDATE TO authenticated
      USING ((select auth.uid()) = user_id)
      WITH CHECK ((select auth.uid()) = user_id);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'activity_logs' AND policyname = 'Authenticated users can delete own activity_logs'
  ) THEN
    CREATE POLICY "Authenticated users can delete own activity_logs"
      ON public.activity_logs FOR DELETE TO authenticated
      USING ((select auth.uid()) = user_id);
  END IF;
END $$;

NOTIFY pgrst, 'reload schema';
