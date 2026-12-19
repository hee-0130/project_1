-- hobby_flowers: 개인 좌우 위치(slot_x), 심기 확정 여부(is_planted), 심은 시각(planted_at) 컬럼 추가
ALTER TABLE public.hobby_flowers
  ADD COLUMN IF NOT EXISTS slot_x DOUBLE PRECISION,
  ADD COLUMN IF NOT EXISTS is_planted BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS planted_at TIMESTAMPTZ;

-- 기존에 이미 등록된 취미 꽃은 기본 심기 완료(true)로 보정 (신규 추가는 false로 시작)
UPDATE public.hobby_flowers
SET is_planted = true,
    planted_at = COALESCE(planted_at, created_at)
WHERE is_planted = false AND progress > 0;

-- PostgREST API 접근 권한 및 RLS 유지 확인
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.hobby_flowers TO anon, authenticated;

NOTIFY pgrst, 'reload schema';
