-- ============================================================================
-- 나의 비밀 화원 (부제: 나의 성장 기록) - 0단계 초기 스키마, RLS, GRANT, 트리거
-- ============================================================================

-- 0. 공용 유틸리티 함수: updated_at 자동 갱신
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

-- 1. profiles (사용자 프로필)
CREATE TABLE IF NOT EXISTS public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  nickname text NOT NULL UNIQUE,
  auth_type text NOT NULL CHECK (auth_type IN ('google', 'guest', 'admin')),
  role text NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'admin')),
  guest_pin_hash text,
  wardrobe_style text NOT NULL DEFAULT 'default',
  garden_theme text NOT NULL DEFAULT 'spring',
  settings jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TRIGGER trg_profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- 2. life_goals (인생 목표 나무)
CREATE TABLE IF NOT EXISTS public.life_goals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  title text NOT NULL,
  description text NOT NULL DEFAULT '',
  tree_species text NOT NULL DEFAULT 'oak',
  target_hours integer NOT NULL DEFAULT 100 CHECK (target_hours > 0),
  logged_minutes integer NOT NULL DEFAULT 0 CHECK (logged_minutes >= 0),
  bonus_amount integer NOT NULL DEFAULT 0 CHECK (bonus_amount >= 0),
  progress integer NOT NULL DEFAULT 0 CHECK (progress BETWEEN 0 AND 100),
  growth_stage integer NOT NULL DEFAULT 1 CHECK (growth_stage BETWEEN 1 AND 5),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_life_goals_user_id ON public.life_goals(user_id);

CREATE TRIGGER trg_life_goals_updated_at
  BEFORE UPDATE ON public.life_goals
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- 3. sub_goals (세부 목표 가지 - 나무당 최대 8개)
CREATE TABLE IF NOT EXISTS public.sub_goals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  life_goal_id uuid NOT NULL REFERENCES public.life_goals(id) ON DELETE CASCADE,
  title text NOT NULL,
  target_hours integer NOT NULL DEFAULT 10 CHECK (target_hours > 0),
  logged_minutes integer NOT NULL DEFAULT 0 CHECK (logged_minutes >= 0),
  bonus_amount integer NOT NULL DEFAULT 0 CHECK (bonus_amount >= 0),
  progress integer NOT NULL DEFAULT 0 CHECK (progress BETWEEN 0 AND 100),
  branch_slot integer NOT NULL CHECK (branch_slot BETWEEN 1 AND 8),
  is_completed boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT uq_sub_goals_life_goal_slot UNIQUE (life_goal_id, branch_slot)
);

CREATE INDEX IF NOT EXISTS idx_sub_goals_user_id ON public.sub_goals(user_id);
CREATE INDEX IF NOT EXISTS idx_sub_goals_life_goal_id ON public.sub_goals(life_goal_id);

CREATE TRIGGER trg_sub_goals_updated_at
  BEFORE UPDATE ON public.sub_goals
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- 세부 목표 가지 최대 8개 제한 트리거
CREATE OR REPLACE FUNCTION public.enforce_max_8_sub_goals()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
  current_count integer;
BEGIN
  SELECT count(*)
    INTO current_count
    FROM public.sub_goals
   WHERE life_goal_id = NEW.life_goal_id;

  IF current_count >= 8 THEN
    RAISE EXCEPTION '하나의 인생 목표 나무(life_goal_id=%)에는 최대 8개의 세부 목표만 생성할 수 있습니다.', NEW.life_goal_id;
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_sub_goals_max_8
  BEFORE INSERT ON public.sub_goals
  FOR EACH ROW
  EXECUTE FUNCTION public.enforce_max_8_sub_goals();

-- 4. hobby_flowers (취미 꽃 - 취미 1개당 꽃 1송이)
CREATE TABLE IF NOT EXISTS public.hobby_flowers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  title text NOT NULL,
  flower_type text NOT NULL DEFAULT 'tulip',
  garden_slot text NOT NULL,
  target_hours integer NOT NULL DEFAULT 20 CHECK (target_hours > 0),
  logged_minutes integer NOT NULL DEFAULT 0 CHECK (logged_minutes >= 0),
  bonus_amount integer NOT NULL DEFAULT 0 CHECK (bonus_amount >= 0),
  progress integer NOT NULL DEFAULT 0 CHECK (progress BETWEEN 0 AND 100),
  growth_stage integer NOT NULL DEFAULT 1 CHECK (growth_stage BETWEEN 1 AND 5),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT uq_hobby_flowers_user_slot UNIQUE (user_id, garden_slot)
);

CREATE INDEX IF NOT EXISTS idx_hobby_flowers_user_id ON public.hobby_flowers(user_id);

CREATE TRIGGER trg_hobby_flowers_updated_at
  BEFORE UPDATE ON public.hobby_flowers
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- 5. activity_logs (시간/노력 기록)
CREATE TABLE IF NOT EXISTS public.activity_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  target_type text NOT NULL CHECK (target_type IN ('sub_goal', 'hobby')),
  target_id uuid NOT NULL,
  minutes integer NOT NULL CHECK (minutes > 0),
  note text NOT NULL DEFAULT '',
  detected_amount integer CHECK (detected_amount IS NULL OR detected_amount >= 0),
  logged_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_activity_logs_user_id ON public.activity_logs(user_id);
CREATE INDEX IF NOT EXISTS idx_activity_logs_target ON public.activity_logs(target_type, target_id);

-- 6. diaries (감정 일기 & AI 날씨)
CREATE TABLE IF NOT EXISTS public.diaries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  content text NOT NULL,
  weather text NOT NULL CHECK (weather IN ('sunny', 'cloudy', 'rainy', 'snowy', 'foggy')),
  ai_comment text NOT NULL DEFAULT '',
  diary_date date NOT NULL DEFAULT CURRENT_DATE,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT uq_diaries_user_date UNIQUE (user_id, diary_date)
);

CREATE INDEX IF NOT EXISTS idx_diaries_user_id ON public.diaries(user_id);

-- 7. ledgers (개미굴 가계부)
CREATE TABLE IF NOT EXISTS public.ledgers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  flow_type text NOT NULL CHECK (flow_type IN ('income', 'expense')),
  category text NOT NULL CHECK (category IN ('goal', 'hobby', 'living', 'etc')),
  linked_type text NOT NULL DEFAULT 'none' CHECK (linked_type IN ('none', 'life_goal', 'sub_goal', 'hobby_flower')),
  linked_id uuid,
  source text NOT NULL DEFAULT 'manual' CHECK (source IN ('manual', 'activity_auto')),
  amount integer NOT NULL CHECK (amount >= 0),
  memo text NOT NULL DEFAULT '',
  spent_at date NOT NULL DEFAULT CURRENT_DATE,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_ledgers_user_id ON public.ledgers(user_id);
CREATE INDEX IF NOT EXISTS idx_ledgers_spent_at ON public.ledgers(user_id, spent_at DESC);

-- 8. garden_visitors (방문 생명체 도감)
CREATE TABLE IF NOT EXISTS public.garden_visitors (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  species_code text NOT NULL,
  species_name text NOT NULL,
  visitor_group text NOT NULL CHECK (visitor_group IN ('growth', 'weather')),
  trigger_key text NOT NULL,
  category text NOT NULL CHECK (category IN ('insect', 'animal', 'bird', 'snail', 'amphibian')),
  is_unlocked boolean NOT NULL DEFAULT false,
  unlocked_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT uq_garden_visitors_user_species UNIQUE (user_id, species_code)
);

CREATE INDEX IF NOT EXISTS idx_garden_visitors_user_id ON public.garden_visitors(user_id);

-- ============================================================================
-- PostgREST API 접근 권한 (GRANT) - AGENTS.md 규칙 준수
-- ============================================================================
GRANT USAGE ON SCHEMA public TO anon, authenticated;

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.profiles TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.life_goals TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.sub_goals TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.hobby_flowers TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.activity_logs TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.diaries TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.ledgers TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.garden_visitors TO anon, authenticated;

-- ============================================================================
-- Row Level Security (RLS) 활성화 및 authenticated 전용 Policy
-- ============================================================================
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.life_goals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sub_goals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.hobby_flowers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.activity_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.diaries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ledgers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.garden_visitors ENABLE ROW LEVEL SECURITY;

-- profiles (auth.uid() = id)
CREATE POLICY "Authenticated users can read own profile"
  ON public.profiles FOR SELECT TO authenticated
  USING ((select auth.uid()) = id);

CREATE POLICY "Authenticated users can insert own profile"
  ON public.profiles FOR INSERT TO authenticated
  WITH CHECK ((select auth.uid()) = id);

CREATE POLICY "Authenticated users can update own profile"
  ON public.profiles FOR UPDATE TO authenticated
  USING ((select auth.uid()) = id)
  WITH CHECK ((select auth.uid()) = id);

CREATE POLICY "Authenticated users can delete own profile"
  ON public.profiles FOR DELETE TO authenticated
  USING ((select auth.uid()) = id);

-- life_goals
CREATE POLICY "Authenticated users can read own life_goals"
  ON public.life_goals FOR SELECT TO authenticated
  USING ((select auth.uid()) = user_id);

CREATE POLICY "Authenticated users can insert own life_goals"
  ON public.life_goals FOR INSERT TO authenticated
  WITH CHECK ((select auth.uid()) = user_id);

CREATE POLICY "Authenticated users can update own life_goals"
  ON public.life_goals FOR UPDATE TO authenticated
  USING ((select auth.uid()) = user_id)
  WITH CHECK ((select auth.uid()) = user_id);

CREATE POLICY "Authenticated users can delete own life_goals"
  ON public.life_goals FOR DELETE TO authenticated
  USING ((select auth.uid()) = user_id);

-- sub_goals
CREATE POLICY "Authenticated users can read own sub_goals"
  ON public.sub_goals FOR SELECT TO authenticated
  USING ((select auth.uid()) = user_id);

CREATE POLICY "Authenticated users can insert own sub_goals"
  ON public.sub_goals FOR INSERT TO authenticated
  WITH CHECK ((select auth.uid()) = user_id);

CREATE POLICY "Authenticated users can update own sub_goals"
  ON public.sub_goals FOR UPDATE TO authenticated
  USING ((select auth.uid()) = user_id)
  WITH CHECK ((select auth.uid()) = user_id);

CREATE POLICY "Authenticated users can delete own sub_goals"
  ON public.sub_goals FOR DELETE TO authenticated
  USING ((select auth.uid()) = user_id);

-- hobby_flowers
CREATE POLICY "Authenticated users can read own hobby_flowers"
  ON public.hobby_flowers FOR SELECT TO authenticated
  USING ((select auth.uid()) = user_id);

CREATE POLICY "Authenticated users can insert own hobby_flowers"
  ON public.hobby_flowers FOR INSERT TO authenticated
  WITH CHECK ((select auth.uid()) = user_id);

CREATE POLICY "Authenticated users can update own hobby_flowers"
  ON public.hobby_flowers FOR UPDATE TO authenticated
  USING ((select auth.uid()) = user_id)
  WITH CHECK ((select auth.uid()) = user_id);

CREATE POLICY "Authenticated users can delete own hobby_flowers"
  ON public.hobby_flowers FOR DELETE TO authenticated
  USING ((select auth.uid()) = user_id);

-- activity_logs
CREATE POLICY "Authenticated users can read own activity_logs"
  ON public.activity_logs FOR SELECT TO authenticated
  USING ((select auth.uid()) = user_id);

CREATE POLICY "Authenticated users can insert own activity_logs"
  ON public.activity_logs FOR INSERT TO authenticated
  WITH CHECK ((select auth.uid()) = user_id);

CREATE POLICY "Authenticated users can update own activity_logs"
  ON public.activity_logs FOR UPDATE TO authenticated
  USING ((select auth.uid()) = user_id)
  WITH CHECK ((select auth.uid()) = user_id);

CREATE POLICY "Authenticated users can delete own activity_logs"
  ON public.activity_logs FOR DELETE TO authenticated
  USING ((select auth.uid()) = user_id);

-- diaries
CREATE POLICY "Authenticated users can read own diaries"
  ON public.diaries FOR SELECT TO authenticated
  USING ((select auth.uid()) = user_id);

CREATE POLICY "Authenticated users can insert own diaries"
  ON public.diaries FOR INSERT TO authenticated
  WITH CHECK ((select auth.uid()) = user_id);

CREATE POLICY "Authenticated users can update own diaries"
  ON public.diaries FOR UPDATE TO authenticated
  USING ((select auth.uid()) = user_id)
  WITH CHECK ((select auth.uid()) = user_id);

CREATE POLICY "Authenticated users can delete own diaries"
  ON public.diaries FOR DELETE TO authenticated
  USING ((select auth.uid()) = user_id);

-- ledgers
CREATE POLICY "Authenticated users can read own ledgers"
  ON public.ledgers FOR SELECT TO authenticated
  USING ((select auth.uid()) = user_id);

CREATE POLICY "Authenticated users can insert own ledgers"
  ON public.ledgers FOR INSERT TO authenticated
  WITH CHECK ((select auth.uid()) = user_id);

CREATE POLICY "Authenticated users can update own ledgers"
  ON public.ledgers FOR UPDATE TO authenticated
  USING ((select auth.uid()) = user_id)
  WITH CHECK ((select auth.uid()) = user_id);

CREATE POLICY "Authenticated users can delete own ledgers"
  ON public.ledgers FOR DELETE TO authenticated
  USING ((select auth.uid()) = user_id);

-- garden_visitors
CREATE POLICY "Authenticated users can read own garden_visitors"
  ON public.garden_visitors FOR SELECT TO authenticated
  USING ((select auth.uid()) = user_id);

CREATE POLICY "Authenticated users can insert own garden_visitors"
  ON public.garden_visitors FOR INSERT TO authenticated
  WITH CHECK ((select auth.uid()) = user_id);

CREATE POLICY "Authenticated users can update own garden_visitors"
  ON public.garden_visitors FOR UPDATE TO authenticated
  USING ((select auth.uid()) = user_id)
  WITH CHECK ((select auth.uid()) = user_id);

CREATE POLICY "Authenticated users can delete own garden_visitors"
  ON public.garden_visitors FOR DELETE TO authenticated
  USING ((select auth.uid()) = user_id);
