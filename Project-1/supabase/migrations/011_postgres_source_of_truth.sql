-- 011_postgres_source_of_truth.sql
-- Production PostgreSQL source-of-truth schema, indexes, full-text search, and RLS policies.
-- Safe to run on both Supabase Postgres and vanilla PostgreSQL 16 CI containers.

-- 1. Core tables
CREATE TABLE IF NOT EXISTS public.users (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  username TEXT UNIQUE,
  display_name TEXT,
  avatar_url TEXT,
  last_login_at BIGINT,
  created_at BIGINT NOT NULL
);

CREATE TABLE IF NOT EXISTS public.folders (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  parent_id TEXT,
  name TEXT NOT NULL,
  icon TEXT NOT NULL DEFAULT '📁',
  color TEXT NOT NULL DEFAULT 'gray',
  position INTEGER NOT NULL DEFAULT 0,
  created_at BIGINT NOT NULL,
  updated_at BIGINT NOT NULL
);

CREATE TABLE IF NOT EXISTS public.bookmarks (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  folder_id TEXT,
  url TEXT NOT NULL,
  canonical_url TEXT NOT NULL,
  title TEXT NOT NULL,
  description TEXT,
  icon_url TEXT,
  image_url TEXT,
  domain TEXT NOT NULL,
  is_favorite BOOLEAN NOT NULL DEFAULT FALSE,
  is_archived BOOLEAN NOT NULL DEFAULT FALSE,
  status TEXT NOT NULL DEFAULT 'alive',
  visit_count INTEGER NOT NULL DEFAULT 0,
  last_visited_at BIGINT,
  last_clicked_at BIGINT,
  created_at BIGINT NOT NULL,
  search_text TEXT,
  notes TEXT,
  cached_content TEXT
);

ALTER TABLE IF EXISTS public.bookmarks
  ADD COLUMN IF NOT EXISTS notes TEXT;
ALTER TABLE IF EXISTS public.bookmarks
  ADD COLUMN IF NOT EXISTS cached_content TEXT;
ALTER TABLE IF EXISTS public.bookmarks
  ADD COLUMN IF NOT EXISTS last_clicked_at BIGINT;

-- Generated full-text search tsvector column (matches 003_full_text_search.sql)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'bookmarks' AND column_name = 'search_vector'
  ) THEN
    ALTER TABLE public.bookmarks
      ADD COLUMN search_vector tsvector
      GENERATED ALWAYS AS (
        to_tsvector(
          'english',
          coalesce(title, '') || ' ' ||
          coalesce(description, '') || ' ' ||
          coalesce(domain, '') || ' ' ||
          coalesce(search_text, '')
        )
      ) STORED;
  END IF;
END
$$;

CREATE TABLE IF NOT EXISTS public.tags (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  name TEXT NOT NULL,
  color TEXT NOT NULL DEFAULT '#3b82f6',
  created_at BIGINT NOT NULL
);

CREATE TABLE IF NOT EXISTS public.bookmark_tags (
  bookmark_id TEXT NOT NULL REFERENCES public.bookmarks(id) ON DELETE CASCADE,
  tag_id TEXT NOT NULL REFERENCES public.tags(id) ON DELETE CASCADE,
  PRIMARY KEY (bookmark_id, tag_id)
);

CREATE TABLE IF NOT EXISTS public.deleted_folders (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  deleted_at BIGINT NOT NULL
);

CREATE TABLE IF NOT EXISTS public.deleted_bookmarks (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  deleted_at BIGINT NOT NULL
);

CREATE TABLE IF NOT EXISTS public.recycle_bin (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  item_type TEXT NOT NULL,
  item_id TEXT NOT NULL,
  title TEXT NOT NULL,
  original_folder_id TEXT,
  original_folder_name TEXT,
  icon TEXT,
  color TEXT,
  item_data TEXT NOT NULL,
  deleted_at BIGINT NOT NULL,
  retention_days INTEGER NOT NULL DEFAULT 30
);

CREATE TABLE IF NOT EXISTS public.user_settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS public.feedbacks (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  user_email TEXT,
  user_name TEXT,
  user_avatar TEXT,
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'feedback',
  status TEXT NOT NULL DEFAULT 'received',
  created_at BIGINT NOT NULL,
  updated_at BIGINT NOT NULL
);

CREATE TABLE IF NOT EXISTS public.feedback_replies (
  id TEXT PRIMARY KEY,
  feedback_id TEXT NOT NULL REFERENCES public.feedbacks(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL,
  user_email TEXT,
  user_name TEXT,
  user_avatar TEXT,
  is_admin BOOLEAN NOT NULL DEFAULT FALSE,
  message TEXT NOT NULL,
  created_at BIGINT NOT NULL
);

CREATE TABLE IF NOT EXISTS public.smart_collections (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  name TEXT NOT NULL,
  icon TEXT NOT NULL DEFAULT 'Sparkles',
  color TEXT NOT NULL DEFAULT '#3b82f6',
  rules_json TEXT NOT NULL,
  created_at BIGINT NOT NULL
);

CREATE TABLE IF NOT EXISTS public.shares (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  folder_id TEXT NOT NULL,
  share_token TEXT NOT NULL UNIQUE,
  password_hash TEXT,
  expires_at BIGINT,
  view_count INTEGER NOT NULL DEFAULT 0,
  created_at BIGINT NOT NULL,
  updated_at BIGINT NOT NULL
);

CREATE TABLE IF NOT EXISTS public.rate_limits (
  key TEXT PRIMARY KEY,
  count INTEGER NOT NULL DEFAULT 1,
  window_start BIGINT NOT NULL
);

-- Normalize TIMESTAMPTZ columns from legacy 007_shares_and_smart_collections.sql if present
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'smart_collections'
      AND column_name = 'created_at' AND data_type = 'timestamp with time zone'
  ) THEN
    ALTER TABLE public.smart_collections
      ALTER COLUMN created_at DROP DEFAULT,
      ALTER COLUMN created_at TYPE BIGINT USING (EXTRACT(EPOCH FROM created_at) * 1000)::BIGINT;
  END IF;

  -- Legacy 007 policy references expires_at (TIMESTAMPTZ) and must be dropped before altering column types.
  -- Active share resolution is handled server-side via IRepository; keep shares owner-scoped under RLS.
  IF to_regclass('public.shares') IS NOT NULL THEN
    DROP POLICY IF EXISTS "Public can view active shares by token" ON public.shares;
  END IF;

  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'shares'
      AND column_name = 'expires_at' AND data_type = 'timestamp with time zone'
  ) THEN
    ALTER TABLE public.shares
      ALTER COLUMN expires_at DROP DEFAULT,
      ALTER COLUMN expires_at TYPE BIGINT USING (CASE WHEN expires_at IS NULL THEN NULL ELSE (EXTRACT(EPOCH FROM expires_at) * 1000)::BIGINT END);
  END IF;

  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'shares'
      AND column_name = 'created_at' AND data_type = 'timestamp with time zone'
  ) THEN
    ALTER TABLE public.shares
      ALTER COLUMN created_at DROP DEFAULT,
      ALTER COLUMN created_at TYPE BIGINT USING (EXTRACT(EPOCH FROM created_at) * 1000)::BIGINT;
  END IF;

  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'shares'
      AND column_name = 'updated_at' AND data_type = 'timestamp with time zone'
  ) THEN
    ALTER TABLE public.shares
      ALTER COLUMN updated_at DROP DEFAULT,
      ALTER COLUMN updated_at TYPE BIGINT USING (EXTRACT(EPOCH FROM updated_at) * 1000)::BIGINT;
  END IF;
END
$$;

-- 2. Required Production Indexes
CREATE INDEX IF NOT EXISTS idx_folders_user_parent ON public.folders (user_id, parent_id);
CREATE INDEX IF NOT EXISTS idx_folders_user_pos ON public.folders (user_id, position);

CREATE INDEX IF NOT EXISTS idx_bookmarks_user_created ON public.bookmarks (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_bookmarks_user_domain ON public.bookmarks (user_id, domain);
CREATE INDEX IF NOT EXISTS idx_bookmarks_user_folder ON public.bookmarks (user_id, folder_id);
CREATE INDEX IF NOT EXISTS idx_bookmarks_user_canonical ON public.bookmarks (user_id, canonical_url);
CREATE INDEX IF NOT EXISTS idx_bookmarks_search_vector ON public.bookmarks USING GIN (search_vector);

-- Deduplicate any legacy duplicate (user_id, name) tags before enforcing uniqueness
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM public.tags
    GROUP BY user_id, name
    HAVING COUNT(*) > 1
  ) THEN
    DROP TABLE IF EXISTS pg_temp._tag_dedup_map;
    CREATE TEMP TABLE _tag_dedup_map AS
    SELECT
      id AS dup_id,
      FIRST_VALUE(id) OVER (PARTITION BY user_id, name ORDER BY created_at ASC, id ASC) AS keep_id
    FROM public.tags;

    DELETE FROM pg_temp._tag_dedup_map WHERE dup_id = keep_id;

    INSERT INTO public.bookmark_tags (bookmark_id, tag_id)
    SELECT bt.bookmark_id, m.keep_id
    FROM public.bookmark_tags bt
    JOIN pg_temp._tag_dedup_map m ON bt.tag_id = m.dup_id
    ON CONFLICT (bookmark_id, tag_id) DO NOTHING;

    DELETE FROM public.bookmark_tags bt
    USING pg_temp._tag_dedup_map m
    WHERE bt.tag_id = m.dup_id;

    DELETE FROM public.tags t
    USING pg_temp._tag_dedup_map m
    WHERE t.id = m.dup_id;

    DROP TABLE IF EXISTS pg_temp._tag_dedup_map;
  END IF;
END
$$;

CREATE UNIQUE INDEX IF NOT EXISTS idx_tags_user_name ON public.tags (user_id, name);
CREATE INDEX IF NOT EXISTS idx_bookmark_tags_tag ON public.bookmark_tags (tag_id);

CREATE INDEX IF NOT EXISTS idx_recycle_bin_user_deleted ON public.recycle_bin (user_id, deleted_at DESC);
CREATE UNIQUE INDEX IF NOT EXISTS idx_shares_token ON public.shares (share_token);
CREATE INDEX IF NOT EXISTS idx_shares_user_folder ON public.shares (user_id, folder_id);
CREATE INDEX IF NOT EXISTS idx_smart_collections_user ON public.smart_collections (user_id);
CREATE INDEX IF NOT EXISTS idx_feedbacks_user ON public.feedbacks (user_id);
CREATE INDEX IF NOT EXISTS idx_feedbacks_created ON public.feedbacks (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_feedback_replies_fid ON public.feedback_replies (feedback_id);

-- 3. Row Level Security across ALL tables (applied when Supabase auth role/function exist)
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated')
     AND EXISTS (SELECT 1 FROM pg_namespace WHERE nspname = 'auth') THEN

    -- Users table
    ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
    ALTER TABLE public.users FORCE ROW LEVEL SECURITY;
    DROP POLICY IF EXISTS "Users can manage own user row" ON public.users;
    CREATE POLICY "Users can manage own user row" ON public.users
      FOR ALL TO authenticated
      USING (auth.uid()::text = id)
      WITH CHECK (auth.uid()::text = id);

    -- Folders / Bookmarks / Tags / Bookmark Tags
    ALTER TABLE public.folders ENABLE ROW LEVEL SECURITY;
    ALTER TABLE public.folders FORCE ROW LEVEL SECURITY;
    DROP POLICY IF EXISTS "Users can manage own folders" ON public.folders;
    CREATE POLICY "Users can manage own folders" ON public.folders
      FOR ALL TO authenticated
      USING (auth.uid()::text = user_id)
      WITH CHECK (auth.uid()::text = user_id);

    ALTER TABLE public.bookmarks ENABLE ROW LEVEL SECURITY;
    ALTER TABLE public.bookmarks FORCE ROW LEVEL SECURITY;
    DROP POLICY IF EXISTS "Users can manage own bookmarks" ON public.bookmarks;
    CREATE POLICY "Users can manage own bookmarks" ON public.bookmarks
      FOR ALL TO authenticated
      USING (auth.uid()::text = user_id)
      WITH CHECK (auth.uid()::text = user_id);

    ALTER TABLE public.tags ENABLE ROW LEVEL SECURITY;
    ALTER TABLE public.tags FORCE ROW LEVEL SECURITY;
    DROP POLICY IF EXISTS "Users can manage own tags" ON public.tags;
    CREATE POLICY "Users can manage own tags" ON public.tags
      FOR ALL TO authenticated
      USING (auth.uid()::text = user_id)
      WITH CHECK (auth.uid()::text = user_id);

    ALTER TABLE public.bookmark_tags ENABLE ROW LEVEL SECURITY;
    ALTER TABLE public.bookmark_tags FORCE ROW LEVEL SECURITY;
    DROP POLICY IF EXISTS "Users can manage own bookmark_tags" ON public.bookmark_tags;
    CREATE POLICY "Users can manage own bookmark_tags" ON public.bookmark_tags
      FOR ALL TO authenticated
      USING (EXISTS (SELECT 1 FROM public.bookmarks b WHERE b.id = bookmark_tags.bookmark_id AND b.user_id = auth.uid()::text))
      WITH CHECK (EXISTS (SELECT 1 FROM public.bookmarks b WHERE b.id = bookmark_tags.bookmark_id AND b.user_id = auth.uid()::text));

    -- Recycle Bin & tombstones
    ALTER TABLE public.recycle_bin ENABLE ROW LEVEL SECURITY;
    ALTER TABLE public.recycle_bin FORCE ROW LEVEL SECURITY;
    DROP POLICY IF EXISTS "Users can manage own recycle bin" ON public.recycle_bin;
    CREATE POLICY "Users can manage own recycle bin" ON public.recycle_bin
      FOR ALL TO authenticated
      USING (auth.uid()::text = user_id)
      WITH CHECK (auth.uid()::text = user_id);

    ALTER TABLE public.deleted_folders ENABLE ROW LEVEL SECURITY;
    ALTER TABLE public.deleted_folders FORCE ROW LEVEL SECURITY;
    DROP POLICY IF EXISTS "Users can manage own deleted_folders" ON public.deleted_folders;
    CREATE POLICY "Users can manage own deleted_folders" ON public.deleted_folders
      FOR ALL TO authenticated
      USING (auth.uid()::text = user_id)
      WITH CHECK (auth.uid()::text = user_id);

    ALTER TABLE public.deleted_bookmarks ENABLE ROW LEVEL SECURITY;
    ALTER TABLE public.deleted_bookmarks FORCE ROW LEVEL SECURITY;
    DROP POLICY IF EXISTS "Users can manage own deleted_bookmarks" ON public.deleted_bookmarks;
    CREATE POLICY "Users can manage own deleted_bookmarks" ON public.deleted_bookmarks
      FOR ALL TO authenticated
      USING (auth.uid()::text = user_id)
      WITH CHECK (auth.uid()::text = user_id);

    -- Smart Collections & Shares
    ALTER TABLE public.smart_collections ENABLE ROW LEVEL SECURITY;
    ALTER TABLE public.smart_collections FORCE ROW LEVEL SECURITY;
    DROP POLICY IF EXISTS "Users can manage own smart collections" ON public.smart_collections;
    CREATE POLICY "Users can manage own smart collections" ON public.smart_collections
      FOR ALL TO authenticated
      USING (auth.uid()::text = user_id)
      WITH CHECK (auth.uid()::text = user_id);

    ALTER TABLE public.shares ENABLE ROW LEVEL SECURITY;
    ALTER TABLE public.shares FORCE ROW LEVEL SECURITY;
    DROP POLICY IF EXISTS "Public can view active shares by token" ON public.shares;
    DROP POLICY IF EXISTS "Users can manage own shares" ON public.shares;
    CREATE POLICY "Users can manage own shares" ON public.shares
      FOR ALL TO authenticated
      USING (auth.uid()::text = user_id)
      WITH CHECK (auth.uid()::text = user_id);

    -- Feedbacks & Replies (no hardcoded email in policies; app_metadata only)
    ALTER TABLE public.feedbacks ENABLE ROW LEVEL SECURITY;
    ALTER TABLE public.feedbacks FORCE ROW LEVEL SECURITY;
    DROP POLICY IF EXISTS "Users can read own feedback or admin read all" ON public.feedbacks;
    CREATE POLICY "Users can read own feedback or admin read all" ON public.feedbacks
      FOR SELECT TO authenticated
      USING (
        auth.uid()::text = user_id OR
        (auth.jwt() -> 'app_metadata' ->> 'is_admin')::boolean IS TRUE OR
        (auth.jwt() -> 'app_metadata' ->> 'role') = 'admin'
      );

    DROP POLICY IF EXISTS "Users can insert own feedback" ON public.feedbacks;
    CREATE POLICY "Users can insert own feedback" ON public.feedbacks
      FOR INSERT TO authenticated
      WITH CHECK (auth.uid()::text = user_id);

    DROP POLICY IF EXISTS "Admin can delete feedbacks" ON public.feedbacks;
    DROP POLICY IF EXISTS "Admin can delete feedback" ON public.feedbacks;
    CREATE POLICY "Admin can delete feedbacks" ON public.feedbacks
      FOR DELETE TO authenticated
      USING (
        (auth.jwt() -> 'app_metadata' ->> 'is_admin')::boolean IS TRUE OR
        (auth.jwt() -> 'app_metadata' ->> 'role') = 'admin'
      );

    ALTER TABLE public.feedback_replies ENABLE ROW LEVEL SECURITY;
    ALTER TABLE public.feedback_replies FORCE ROW LEVEL SECURITY;

    -- Presets & Dashboard Widgets (force RLS if created by 008/009)
    ALTER TABLE IF EXISTS public.presets ENABLE ROW LEVEL SECURITY;
    ALTER TABLE IF EXISTS public.presets FORCE ROW LEVEL SECURITY;
    ALTER TABLE IF EXISTS public.dashboard_widgets ENABLE ROW LEVEL SECURITY;
    ALTER TABLE IF EXISTS public.dashboard_widgets FORCE ROW LEVEL SECURITY;
  END IF;
END
$$;
