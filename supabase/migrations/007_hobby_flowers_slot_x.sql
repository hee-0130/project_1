-- hobby_flowers: 개인 좌우 위치(slot_x) 및 심기 상태(is_planted, planted_at) 컬럼 추가
ALTER TABLE public.hobby_flowers
  ADD COLUMN IF NOT EXISTS slot_x DOUBLE PRECISION,
  ADD COLUMN IF NOT EXISTS is_planted BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS planted_at TIMESTAMPTZ;

-- PostgREST API 접근 권한 명시
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.hobby_flowers TO anon, authenticated;

-- PostgREST 스키마 캐시 리로드
NOTIFY pgrst, 'reload schema';
