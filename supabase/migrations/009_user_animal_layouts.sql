CREATE TABLE IF NOT EXISTS public.user_animal_layouts (
  user_id uuid NOT NULL,
  animal_key text NOT NULL,
  offset_x numeric NOT NULL DEFAULT 0,
  root_sink_px numeric NOT NULL DEFAULT 0,
  scale numeric NOT NULL DEFAULT 1,
  z_index integer NOT NULL DEFAULT 10,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, animal_key)
);

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.user_animal_layouts TO anon, authenticated;
GRANT ALL ON TABLE public.user_animal_layouts TO service_role;

ALTER TABLE public.user_animal_layouts ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'user_animal_layouts' AND policyname = 'Authenticated users can read own user_animal_layouts'
  ) THEN
    CREATE POLICY "Authenticated users can read own user_animal_layouts"
      ON public.user_animal_layouts FOR SELECT TO authenticated
      USING ((select auth.uid()) = user_id);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'user_animal_layouts' AND policyname = 'Authenticated users can insert own user_animal_layouts'
  ) THEN
    CREATE POLICY "Authenticated users can insert own user_animal_layouts"
      ON public.user_animal_layouts FOR INSERT TO authenticated
      WITH CHECK ((select auth.uid()) = user_id);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'user_animal_layouts' AND policyname = 'Authenticated users can update own user_animal_layouts'
  ) THEN
    CREATE POLICY "Authenticated users can update own user_animal_layouts"
      ON public.user_animal_layouts FOR UPDATE TO authenticated
      USING ((select auth.uid()) = user_id)
      WITH CHECK ((select auth.uid()) = user_id);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'user_animal_layouts' AND policyname = 'Authenticated users can delete own user_animal_layouts'
  ) THEN
    CREATE POLICY "Authenticated users can delete own user_animal_layouts"
      ON public.user_animal_layouts FOR DELETE TO authenticated
      USING ((select auth.uid()) = user_id);
  END IF;
END $$;

NOTIFY pgrst, 'reload schema';
