-- ============================================================
--   Growth NeuraFix
--   NeuraFix
-- ============================================================

-- A/B Tests
CREATE TABLE IF NOT EXISTS ab_tests (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id  UUID REFERENCES projects(id) ON DELETE CASCADE,
  user_id     UUID REFERENCES profiles(id) ON DELETE CASCADE,
  variants    JSONB NOT NULL DEFAULT '[]',
  hypothesis  TEXT,
  winner      TEXT,
  status      TEXT DEFAULT 'running' CHECK (status IN ('running','completed','cancelled')),
  created_at  TIMESTAMPTZ DEFAULT NOW(),
  completed_at TIMESTAMPTZ
);

-- SEO Updates
CREATE TABLE IF NOT EXISTS seo_updates (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id  UUID REFERENCES projects(id) ON DELETE CASCADE,
  user_id     UUID REFERENCES profiles(id) ON DELETE CASCADE,
  meta_data   JSONB DEFAULT '{}',
  applied_at  TIMESTAMPTZ DEFAULT NOW()
);

-- Voice Commands Log
CREATE TABLE IF NOT EXISTS voice_commands (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id  UUID REFERENCES projects(id) ON DELETE CASCADE,
  user_id     UUID REFERENCES profiles(id) ON DELETE CASCADE,
  transcript  TEXT NOT NULL,
  action_taken TEXT,
  code_generated TEXT,
  created_at  TIMESTAMPTZ DEFAULT NOW()
);

-- NLP Flow Workflows
CREATE TABLE IF NOT EXISTS nlp_workflows (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id   UUID REFERENCES projects(id) ON DELETE CASCADE,
  user_id      UUID REFERENCES profiles(id) ON DELETE CASCADE,
  natural_text TEXT NOT NULL,
  generated_code TEXT,
  file_path    TEXT,
  status       TEXT DEFAULT 'generated',
  created_at   TIMESTAMPTZ DEFAULT NOW()
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_ab_tests_project ON ab_tests(project_id);
CREATE INDEX IF NOT EXISTS idx_seo_updates_project ON seo_updates(project_id);
CREATE INDEX IF NOT EXISTS idx_voice_commands_project ON voice_commands(project_id);
