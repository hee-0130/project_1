-- garden_layout_presets: 전역(scope = 'global') 화원 비주얼 에디터 프리셋 저장 테이블
CREATE TABLE IF NOT EXISTS public.garden_layout_presets (
  scope TEXT PRIMARY KEY DEFAULT 'global',
  layout_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- PostgREST API 접근 권한 명시
GRANT ALL ON TABLE public.garden_layout_presets TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.garden_layout_presets TO anon, authenticated;

-- RLS 활성화 및 SELECT(anon, authenticated) Policy 작성
ALTER TABLE public.garden_layout_presets ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Public can read garden_layout_presets"
  ON public.garden_layout_presets FOR SELECT
  TO anon, authenticated
  USING (true);

CREATE POLICY "Authenticated users can insert garden_layout_presets"
  ON public.garden_layout_presets FOR INSERT
  TO authenticated
  WITH CHECK (true);

CREATE POLICY "Authenticated users can update garden_layout_presets"
  ON public.garden_layout_presets FOR UPDATE
  TO authenticated
  USING (true)
  WITH CHECK (true);

CREATE POLICY "Authenticated users can delete garden_layout_presets"
  ON public.garden_layout_presets FOR DELETE
  TO authenticated
  USING (true);
