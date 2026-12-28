-- Schema transactionnel VerifDjib (Neon Postgres).
-- Idempotent : peut etre rejoue sans danger (CREATE ... IF NOT EXISTS).

CREATE TABLE IF NOT EXISTS signalements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  numero TEXT NOT NULL,
  motif TEXT NOT NULL DEFAULT '',
  reporter_hash TEXT NOT NULL,
  statut TEXT NOT NULL DEFAULT 'en_attente'
    CHECK (statut IN ('en_attente', 'a_verifier', 'confirme', 'rejete')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_signalements_numero ON signalements (numero);
CREATE INDEX IF NOT EXISTS idx_signalements_statut ON signalements (statut);

CREATE TABLE IF NOT EXISTS audit (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  numero TEXT NOT NULL,
  action TEXT NOT NULL,
  moderator TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_audit_numero ON audit (numero);

-- Comptes nominatifs des agents d'autorite (remplace la cle DASHBOARD_KEY partagee
-- pour la moderation au quotidien) - la cle reste utilisee uniquement pour creer des
-- comptes, voir api/agents.js.
CREATE TABLE IF NOT EXISTS agents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  username TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS sessions (
  token TEXT PRIMARY KEY,
  agent_id UUID NOT NULL REFERENCES agents (id) ON DELETE CASCADE,
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_sessions_agent_id ON sessions (agent_id);
