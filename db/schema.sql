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
