-- =====================================================================
-- 성피요 · 나머지 전체 복구 SQL   (Supabase SQL 편집기에서 딱 1번 Run)
-- =====================================================================
-- 옛 DB에서 수동으로 추가했다가 "프로젝트 삭제"로 사라진 칸(컬럼)/표(테이블)과
-- 이미지 업로드 권한을 복구합니다.
-- 기존 데이터는 지우거나 바꾸지 않으며, 여러 번 실행해도 안전합니다(IF NOT EXISTS).
-- 근거: 코드가 실제로 쓰는 항목을 라이브 DB에 하나씩 확인(HTTP 42703/404)해서 확정.
-- =====================================================================

-- [1] 매물(PC방) 등록·조회에 필요한 칸 5개 -----------------------------
--     ※ available_date 는 매물 목록/상세 조회 SELECT에 들어있어,
--       이 칸이 없으면 '모든' 매물 페이지가 깨집니다. (가장 중요)
ALTER TABLE listings ADD COLUMN IF NOT EXISTS available_date  TEXT;   -- 입주가능일(예: '즉시','협의')
ALTER TABLE listings ADD COLUMN IF NOT EXISTS seo_description TEXT;   -- 검색용 설명(자동생성)
ALTER TABLE listings ADD COLUMN IF NOT EXISTS features        TEXT;   -- 특징/장점
ALTER TABLE listings ADD COLUMN IF NOT EXISTS size            TEXT;   -- 평수
ALTER TABLE listings ADD COLUMN IF NOT EXISTS business_type   TEXT;   -- 업종

-- [2] 매물 사진 설명(alt) ---------------------------------------------
ALTER TABLE listing_images ADD COLUMN IF NOT EXISTS alt TEXT;

-- [3] 좋아요(찜) 기능 표 — 하트 버튼 + 마이페이지 '좋아요한 매물' --------
CREATE TABLE IF NOT EXISTS favorites (
  id         UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id    UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  listing_id UUID NOT NULL REFERENCES listings(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE (user_id, listing_id)
);
CREATE INDEX IF NOT EXISTS idx_favorites_user_id    ON favorites(user_id);
CREATE INDEX IF NOT EXISTS idx_favorites_listing_id ON favorites(listing_id);
ALTER TABLE favorites DISABLE ROW LEVEL SECURITY;   -- 앱이 공개 키로 접근(다른 표와 동일 방식)

-- [4] 크롤러 자동수집·관리자 승인 파이프라인에 필요한 칸 ----------------
ALTER TABLE crawler_imports ADD COLUMN IF NOT EXISTS original_data    JSONB;         -- 원본 수집 데이터
ALTER TABLE crawler_imports ADD COLUMN IF NOT EXISTS transformed_data JSONB;         -- 변환된 데이터
ALTER TABLE crawler_imports ADD COLUMN IF NOT EXISTS image_count      INTEGER DEFAULT 0;
ALTER TABLE crawler_imports_images
  ADD COLUMN IF NOT EXISTS crawler_import_id UUID REFERENCES crawler_imports(id) ON DELETE CASCADE;
CREATE INDEX IF NOT EXISTS idx_crawler_imports_images_crawler_import_id
  ON crawler_imports_images(crawler_import_id);

-- [5] 이미지 '직접 업로드' 권한 (중고글 사진·매물등록 사진·관리자 배너) ---
--     브라우저에서 공개 키로 버킷에 바로 올리는 3개 기능이 지금 403으로 막혀있음.
DROP POLICY IF EXISTS "app_read_app_buckets"   ON storage.objects;
DROP POLICY IF EXISTS "app_write_app_buckets"  ON storage.objects;
DROP POLICY IF EXISTS "app_update_app_buckets" ON storage.objects;
DROP POLICY IF EXISTS "app_delete_app_buckets" ON storage.objects;
CREATE POLICY "app_read_app_buckets"   ON storage.objects FOR SELECT TO anon, authenticated USING (bucket_id IN ('listings','jobs'));
CREATE POLICY "app_write_app_buckets"  ON storage.objects FOR INSERT TO anon, authenticated WITH CHECK (bucket_id IN ('listings','jobs'));
CREATE POLICY "app_update_app_buckets" ON storage.objects FOR UPDATE TO anon, authenticated USING (bucket_id IN ('listings','jobs')) WITH CHECK (bucket_id IN ('listings','jobs'));
CREATE POLICY "app_delete_app_buckets" ON storage.objects FOR DELETE TO anon, authenticated USING (bucket_id IN ('listings','jobs'));

-- [6] 사이트 설정 표 — 관리자 화면에서 바꾸는 값(텔레그램 버튼 링크 등) ----
CREATE TABLE IF NOT EXISTS site_settings (
  key        TEXT PRIMARY KEY,
  value      TEXT NOT NULL DEFAULT '',
  updated_at TIMESTAMPTZ DEFAULT NOW()
);
ALTER TABLE site_settings DISABLE ROW LEVEL SECURITY;
-- 기본 링크 값(이미 있으면 건드리지 않음)
INSERT INTO site_settings (key, value) VALUES
  ('telegram_inquiry_url',   'https://t.me/korea24s'),
  ('telegram_crackdown_url', 'https://t.me/LOUNGE_PC24')
ON CONFLICT (key) DO NOTHING;

-- [7] 공개 키(anon)·로그인 키(authenticated) 접근 권한 보장(보험용) --------
--     기본 권한으로 이미 열려 있어도 중복 실행에 안전합니다.
GRANT SELECT, INSERT, UPDATE, DELETE ON favorites     TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON site_settings TO anon, authenticated;

-- 끝. "Success. No rows returned" 이 나오면 정상입니다.
