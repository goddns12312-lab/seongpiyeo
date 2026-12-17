-- =====================================================================
-- 성피요 · custom-auth reconciliation  (run ONCE, after full-setup.sql)
-- =====================================================================
-- Why this file exists:
--   The app uses CUSTOM username/password auth (bcrypt) and connects with
--   the public anon/publishable key for everything (both client.ts and
--   server.ts). It does NOT use Supabase Auth.
--   The original schema.sql, however, was written for Supabase Auth:
--     * profiles.id references auth.users(id)
--     * RLS policies gate writes with auth.uid()
--   In the OLD (now-deleted) project these were changed by hand in the
--   dashboard (added username/password_hash, relaxed RLS). Those manual
--   changes were never saved as migrations, so recreating the project
--   from the repo lost them. This script restores them.
-- =====================================================================

-- 1) profiles: add the columns the custom-auth code reads/writes ----------
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS username      TEXT;
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS password_hash TEXT;

-- 2) profiles: allow inserts that don't come from Supabase Auth -----------
--    register() supplies neither id nor email, and there is no auth.users
--    row for a custom-auth user, so:
--      * id must auto-generate
--      * the FK to auth.users must go
--      * email must be optional
ALTER TABLE profiles ALTER COLUMN id SET DEFAULT gen_random_uuid();
ALTER TABLE profiles ALTER COLUMN email DROP NOT NULL;

DO $$
DECLARE fk text;
BEGIN
  SELECT conname INTO fk
    FROM pg_constraint
   WHERE conrelid = 'profiles'::regclass
     AND contype  = 'f'
     AND conkey   = ARRAY[(SELECT attnum FROM pg_attribute
                            WHERE attrelid = 'profiles'::regclass
                              AND attname  = 'id')];
  IF fk IS NOT NULL THEN
    EXECUTE format('ALTER TABLE profiles DROP CONSTRAINT %I', fk);
  END IF;
END $$;

-- 3) unique login id ------------------------------------------------------
CREATE UNIQUE INDEX IF NOT EXISTS idx_profiles_username ON profiles(username);

-- 4) RLS: the app authorizes in its own code and always uses the anon key,
--    so auth.uid()-based policies can never pass. Turn RLS off on the app
--    tables so the site works as it did before. (Row security cannot help
--    an app that uses one public key for every request; auth is enforced in
--    application code.)
ALTER TABLE profiles               DISABLE ROW LEVEL SECURITY;
ALTER TABLE listings               DISABLE ROW LEVEL SECURITY;
ALTER TABLE listing_images         DISABLE ROW LEVEL SECURITY;
ALTER TABLE posts                  DISABLE ROW LEVEL SECURITY;
ALTER TABLE comments               DISABLE ROW LEVEL SECURITY;
ALTER TABLE banners                DISABLE ROW LEVEL SECURITY;
ALTER TABLE secondhand_items       DISABLE ROW LEVEL SECURITY;
ALTER TABLE secondhand_images      DISABLE ROW LEVEL SECURITY;
ALTER TABLE listing_comments       DISABLE ROW LEVEL SECURITY;
ALTER TABLE jobs                   DISABLE ROW LEVEL SECURITY;
ALTER TABLE crawler_imports        DISABLE ROW LEVEL SECURITY;
ALTER TABLE crawler_imports_images DISABLE ROW LEVEL SECURITY;
ALTER TABLE post_reports           DISABLE ROW LEVEL SECURITY;
ALTER TABLE post_likes             DISABLE ROW LEVEL SECURITY;
ALTER TABLE post_bookmarks         DISABLE ROW LEVEL SECURITY;
ALTER TABLE user_notifications     DISABLE ROW LEVEL SECURITY;
ALTER TABLE listing_reports        DISABLE ROW LEVEL SECURITY;
