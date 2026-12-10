-- Nosso Bloco — Migração Inicial (001_init.sql)
-- Compatível com PostgreSQL 15+ / Neon PostgreSQL
-- Seguro para reexecução idempotente em ambientes limpos.

BEGIN;

-- 1. Espaços compartilhados
CREATE TABLE IF NOT EXISTS shared_spaces (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL DEFAULT 'Nosso Bloco' CHECK (char_length(name) BETWEEN 1 AND 120),
  token_hash TEXT NOT NULL UNIQUE CHECK (char_length(token_hash) = 64),
  token_version INTEGER NOT NULL DEFAULT 1 CHECK (token_version >= 1),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Pastas
CREATE TABLE IF NOT EXISTS folders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  space_id UUID NOT NULL REFERENCES shared_spaces(id) ON DELETE CASCADE,
  name TEXT NOT NULL CHECK (char_length(trim(name)) BETWEEN 1 AND 80),
  position INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_folders_space_position
  ON folders (space_id, position ASC, created_at ASC);

-- 3. Notas
CREATE TABLE IF NOT EXISTS notes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  space_id UUID NOT NULL REFERENCES shared_spaces(id) ON DELETE CASCADE,
  folder_id UUID NULL REFERENCES folders(id) ON DELETE SET NULL,
  title TEXT NOT NULL DEFAULT '' CHECK (char_length(title) <= 200),
  content JSONB NOT NULL DEFAULT '{"type":"doc","content":[{"type":"paragraph"}]}'::jsonb,
  content_text TEXT NOT NULL DEFAULT '',
  pinned BOOLEAN NOT NULL DEFAULT FALSE,
  revision INTEGER NOT NULL DEFAULT 1 CHECK (revision >= 1),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_notes_space_list
  ON notes (space_id, pinned DESC, updated_at DESC);

CREATE INDEX IF NOT EXISTS idx_notes_space_folder
  ON notes (space_id, folder_id);

CREATE INDEX IF NOT EXISTS idx_notes_space_updated
  ON notes (space_id, updated_at DESC);

-- 4. Rate Limiting distribuído para funções serverless (Netlify + Neon)
CREATE TABLE IF NOT EXISTS rate_limits (
  bucket_key TEXT NOT NULL,
  window_start TIMESTAMPTZ NOT NULL,
  request_count INTEGER NOT NULL DEFAULT 1 CHECK (request_count >= 1),
  PRIMARY KEY (bucket_key, window_start)
);

CREATE INDEX IF NOT EXISTS idx_rate_limits_window_start
  ON rate_limits (window_start ASC);

COMMIT;
