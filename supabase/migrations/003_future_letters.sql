-- 미래의 나에게 보내는 편지 테이블
CREATE TABLE IF NOT EXISTS public.future_letters (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  deliver_on DATE NOT NULL,
  title TEXT,
  body TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  opened_at TIMESTAMPTZ,
  is_opened BOOLEAN NOT NULL DEFAULT false
);

CREATE INDEX IF NOT EXISTS idx_future_letters_user_deliver
  ON public.future_letters (user_id, deliver_on, is_opened);

-- PostgREST API 접근 권한 명시
GRANT ALL ON TABLE public.future_letters TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.future_letters TO anon, authenticated;

-- RLS 활성화 및 authenticated 전용 정책
ALTER TABLE public.future_letters ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated users can read own letters"
  ON public.future_letters FOR SELECT
  TO authenticated
  USING ((select auth.uid()) = user_id);

CREATE POLICY "Authenticated users can insert own letters"
  ON public.future_letters FOR INSERT
  TO authenticated
  WITH CHECK ((select auth.uid()) = user_id);

CREATE POLICY "Authenticated users can update own letters"
  ON public.future_letters FOR UPDATE
  TO authenticated
  USING ((select auth.uid()) = user_id)
  WITH CHECK ((select auth.uid()) = user_id);

CREATE POLICY "Authenticated users can delete own letters"
  ON public.future_letters FOR DELETE
  TO authenticated
  USING ((select auth.uid()) = user_id);
