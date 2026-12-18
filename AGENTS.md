<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## Supabase 테이블 생성 및 액세스 규칙

앞으로 Supabase 테이블을 생성하거나 액세스 관련 SQL/마이그레이션을 작성할 때 아래 사항을 항상 적용한다.

1. **PostgREST API 접근 권한 (`GRANT`) 명시**
   - `anon`과 `authenticated` 역할(Role)이 PostgREST API(Data API)를 통해 테이블에 접근할 수 있도록 명시적인 `GRANT` SQL 문(`SELECT`, `INSERT`, `UPDATE`, `DELETE` 등 필요한 권한, 시퀀스/스키마 사용 권한 포함)을 반드시 포함한다.
   - 예:
     ```sql
     GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.<table_name> TO anon, authenticated;
     ```

2. **RLS 활성화 및 `authenticated` 전용 Policy 작성**
   - 모든 노출 스키마(`public` 등)의 테이블에 대해 반드시 Row Level Security(RLS)를 활성화한다:
     ```sql
     ALTER TABLE public.<table_name> ENABLE ROW LEVEL SECURITY;
     ```
   - 인증된 유저(`authenticated`)만 읽고 쓸 수 있도록 `TO authenticated` 절을 사용한 Policy를 함께 작성한다. (deprecated된 `auth.role()` 대신 `TO authenticated`를 사용하고, 사용자 소유 데이터가 있는 경우 `(select auth.uid()) = user_id` 등의 소유권 조건과 `UPDATE`/`INSERT`용 `WITH CHECK` 절을 포함한다.)
   - 예:
     ```sql
     CREATE POLICY "Authenticated users can read"
       ON public.<table_name> FOR SELECT
       TO authenticated
       USING ((select auth.uid()) = user_id);

     CREATE POLICY "Authenticated users can insert"
       ON public.<table_name> FOR INSERT
       TO authenticated
       WITH CHECK ((select auth.uid()) = user_id);

     CREATE POLICY "Authenticated users can update"
       ON public.<table_name> FOR UPDATE
       TO authenticated
       USING ((select auth.uid()) = user_id)
       WITH CHECK ((select auth.uid()) = user_id);

     CREATE POLICY "Authenticated users can delete"
       ON public.<table_name> FOR DELETE
       TO authenticated
       USING ((select auth.uid()) = user_id);
     ```

