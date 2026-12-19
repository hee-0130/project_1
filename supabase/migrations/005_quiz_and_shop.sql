-- 사용자 재화 지갑 (나뭇잎: 무료 보상, 나뭇가지: 유료)
CREATE TABLE IF NOT EXISTS public.user_wallets (
  user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  leaves INTEGER NOT NULL DEFAULT 0 CHECK (leaves >= 0),
  branches INTEGER NOT NULL DEFAULT 0 CHECK (branches >= 0),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 그날의 퀴즈 기록 (1일 1회 보상)
CREATE TABLE IF NOT EXISTS public.daily_quiz_attempts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  quiz_date DATE NOT NULL,
  question TEXT NOT NULL,
  options JSONB NOT NULL,
  correct_index INTEGER NOT NULL,
  selected_index INTEGER,
  is_correct BOOLEAN,
  reward_leaves INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, quiz_date)
);

-- 상점 구매 동물
CREATE TABLE IF NOT EXISTS public.user_shop_animals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  animal_code TEXT NOT NULL CHECK (animal_code IN ('cat', 'dog', 'nine-tailed fox', 'unicorn')),
  is_equipped BOOLEAN NOT NULL DEFAULT true,
  purchased_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, animal_code)
);

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.user_wallets TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.daily_quiz_attempts TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.user_shop_animals TO anon, authenticated;

ALTER TABLE public.user_wallets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.daily_quiz_attempts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_shop_animals ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated users can manage own wallet"
  ON public.user_wallets FOR ALL
  TO authenticated
  USING ((select auth.uid()) = user_id)
  WITH CHECK ((select auth.uid()) = user_id);

CREATE POLICY "Authenticated users can manage own quiz attempts"
  ON public.daily_quiz_attempts FOR ALL
  TO authenticated
  USING ((select auth.uid()) = user_id)
  WITH CHECK ((select auth.uid()) = user_id);

CREATE POLICY "Authenticated users can manage own shop animals"
  ON public.user_shop_animals FOR ALL
  TO authenticated
  USING ((select auth.uid()) = user_id)
  WITH CHECK ((select auth.uid()) = user_id);
