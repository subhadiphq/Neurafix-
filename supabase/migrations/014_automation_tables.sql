-- ============================================================
--   Automation NeuraFix
--   NeuraFix
-- ============================================================

-- Simulations
CREATE TABLE IF NOT EXISTS simulations (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id  UUID REFERENCES projects(id) ON DELETE CASCADE,
  user_id     UUID REFERENCES profiles(id) ON DELETE CASCADE,
  user_count  INTEGER NOT NULL,
  results     JSONB DEFAULT '{}',
  created_at  TIMESTAMPTZ DEFAULT NOW()
);

-- Startup Builds
CREATE TABLE IF NOT EXISTS startup_builds (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id       UUID REFERENCES projects(id) ON DELETE CASCADE,
  user_id          UUID REFERENCES profiles(id) ON DELETE CASCADE,
  idea             TEXT NOT NULL,
  industry         TEXT,
  market_analysis  JSONB DEFAULT '{}',
  build_plan       JSONB DEFAULT '{}',
  status           TEXT DEFAULT 'created',
  created_at       TIMESTAMPTZ DEFAULT NOW()
);

-- Security Scans
CREATE TABLE IF NOT EXISTS security_scans (
  id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id            UUID REFERENCES projects(id) ON DELETE CASCADE,
  user_id               UUID REFERENCES profiles(id) ON DELETE CASCADE,
  results               JSONB DEFAULT '{}',
  vulnerabilities_found INTEGER DEFAULT 0,
  security_score        INTEGER DEFAULT 100,
  scanned_at            TIMESTAMPTZ DEFAULT NOW()
);

-- Auto Patches
CREATE TABLE IF NOT EXISTS auto_patches (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id    UUID REFERENCES projects(id) ON DELETE CASCADE,
  user_id       UUID REFERENCES profiles(id) ON DELETE CASCADE,
  error_message TEXT,
  patch         JSONB DEFAULT '{}',
  confidence    INTEGER DEFAULT 0,
  status        TEXT DEFAULT 'pending_review' CHECK (status IN ('pending_review','auto_applied','rejected')),
  created_at    TIMESTAMPTZ DEFAULT NOW()
);

-- Behavior Tracking (Product Evolution)
CREATE TABLE IF NOT EXISTS behavior_events (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id  UUID REFERENCES projects(id) ON DELETE CASCADE,
  user_id     UUID REFERENCES profiles(id) ON DELETE CASCADE,
  event_name  TEXT NOT NULL,
  properties  JSONB DEFAULT '{}',
  created_at  TIMESTAMPTZ DEFAULT NOW()
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_simulations_project ON simulations(project_id);
CREATE INDEX IF NOT EXISTS idx_security_scans_project ON security_scans(project_id);
CREATE INDEX IF NOT EXISTS idx_auto_patches_project ON auto_patches(project_id);
CREATE INDEX IF NOT EXISTS idx_behavior_events_project ON behavior_events(project_id);
