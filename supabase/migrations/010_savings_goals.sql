CREATE TABLE IF NOT EXISTS public.savings_goals (
  user_id uuid PRIMARY KEY,
  title text NOT NULL DEFAULT '돼지저금통 목표',
  target_amount numeric NOT NULL CHECK (target_amount > 0),
  reward_animal_key text NOT NULL DEFAULT 'pig',
  unlocked_at timestamptz NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.savings_goals TO anon, authenticated;
GRANT ALL ON TABLE public.savings_goals TO service_role;

ALTER TABLE public.savings_goals ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'savings_goals' AND policyname = 'Authenticated users can read own savings_goals'
  ) THEN
    CREATE POLICY "Authenticated users can read own savings_goals"
      ON public.savings_goals FOR SELECT TO authenticated
      USING ((select auth.uid()) = user_id);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'savings_goals' AND policyname = 'Authenticated users can insert own savings_goals'
  ) THEN
    CREATE POLICY "Authenticated users can insert own savings_goals"
      ON public.savings_goals FOR INSERT TO authenticated
      WITH CHECK ((select auth.uid()) = user_id);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'savings_goals' AND policyname = 'Authenticated users can update own savings_goals'
  ) THEN
    CREATE POLICY "Authenticated users can update own savings_goals"
      ON public.savings_goals FOR UPDATE TO authenticated
      USING ((select auth.uid()) = user_id)
      WITH CHECK ((select auth.uid()) = user_id);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'savings_goals' AND policyname = 'Authenticated users can delete own savings_goals'
  ) THEN
    CREATE POLICY "Authenticated users can delete own savings_goals"
      ON public.savings_goals FOR DELETE TO authenticated
      USING ((select auth.uid()) = user_id);
  END IF;
END $$;

NOTIFY pgrst, 'reload schema';
