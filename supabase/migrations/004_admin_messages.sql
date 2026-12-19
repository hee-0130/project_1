-- 관리자에게 보내는 편지(문의/건의/버그 제보/기타) 테이블
CREATE TABLE IF NOT EXISTS public.admin_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  sender_name TEXT,
  category TEXT NOT NULL CHECK (category IN ('문의', '건의', '버그 제보', '기타')),
  title TEXT,
  body TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'unread' CHECK (status IN ('unread', 'read')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  read_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_admin_messages_status_created
  ON public.admin_messages (status, created_at DESC);

-- PostgREST API 접근 권한 명시
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.admin_messages TO anon, authenticated;

-- RLS 활성화 및 authenticated 전용 정책
ALTER TABLE public.admin_messages ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated users can insert own admin messages"
  ON public.admin_messages FOR INSERT
  TO authenticated
  WITH CHECK ((select auth.uid()) = user_id);

CREATE POLICY "Authenticated users can read own admin messages"
  ON public.admin_messages FOR SELECT
  TO authenticated
  USING ((select auth.uid()) = user_id);
