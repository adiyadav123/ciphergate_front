-- Combined idempotent schema script for CipherGate (safe to re-run)

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1) USERS
CREATE TABLE IF NOT EXISTS users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text NOT NULL,
  hashed_password text NOT NULL,
  otp_secret text,
  is_mfa_enabled boolean DEFAULT false,
  created_at timestamp with time zone DEFAULT now()
);

ALTER TABLE users ADD COLUMN IF NOT EXISTS email text;
ALTER TABLE users ADD COLUMN IF NOT EXISTS hashed_password text;
ALTER TABLE users ADD COLUMN IF NOT EXISTS otp_secret text;
ALTER TABLE users ADD COLUMN IF NOT EXISTS is_mfa_enabled boolean DEFAULT false;
ALTER TABLE users ADD COLUMN IF NOT EXISTS created_at timestamp with time zone DEFAULT now();

CREATE UNIQUE INDEX IF NOT EXISTS uq_users_email ON users(email);

-- 2) SAVED PASSWORDS
CREATE TABLE IF NOT EXISTS saved_passwords (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid,
  site_name text NOT NULL,
  site_url text,
  username_or_email text,
  encrypted_password text NOT NULL,
  created_at timestamp with time zone DEFAULT now()
);

ALTER TABLE saved_passwords ADD COLUMN IF NOT EXISTS user_id uuid;
ALTER TABLE saved_passwords ADD COLUMN IF NOT EXISTS site_name text;
ALTER TABLE saved_passwords ADD COLUMN IF NOT EXISTS site_url text;
ALTER TABLE saved_passwords ADD COLUMN IF NOT EXISTS username_or_email text;
ALTER TABLE saved_passwords ADD COLUMN IF NOT EXISTS encrypted_password text;
ALTER TABLE saved_passwords ADD COLUMN IF NOT EXISTS created_at timestamp with time zone DEFAULT now();

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'saved_passwords_user_id_fkey'
  ) THEN
    ALTER TABLE saved_passwords
      ADD CONSTRAINT saved_passwords_user_id_fkey
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE;
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_saved_passwords_user ON saved_passwords(user_id);

-- 3) STICKY NOTES
CREATE TABLE IF NOT EXISTS sticky_notes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid,
  note_content text,
  color_code text DEFAULT '#f3f4f6',
  updated_at timestamp with time zone DEFAULT now()
);

ALTER TABLE sticky_notes ADD COLUMN IF NOT EXISTS user_id uuid;
ALTER TABLE sticky_notes ADD COLUMN IF NOT EXISTS note_content text;
ALTER TABLE sticky_notes ADD COLUMN IF NOT EXISTS color_code text DEFAULT '#f3f4f6';
ALTER TABLE sticky_notes ADD COLUMN IF NOT EXISTS updated_at timestamp with time zone DEFAULT now();

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'sticky_notes_user_id_fkey'
  ) THEN
    ALTER TABLE sticky_notes
      ADD CONSTRAINT sticky_notes_user_id_fkey
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE;
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_sticky_notes_user ON sticky_notes(user_id);

-- 4) BOOKMARKS
CREATE TABLE IF NOT EXISTS bookmarks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid,
  title text NOT NULL,
  url text NOT NULL,
  category text DEFAULT 'General',
  created_at timestamp with time zone DEFAULT now()
);

ALTER TABLE bookmarks ADD COLUMN IF NOT EXISTS user_id uuid;
ALTER TABLE bookmarks ADD COLUMN IF NOT EXISTS title text;
ALTER TABLE bookmarks ADD COLUMN IF NOT EXISTS url text;
ALTER TABLE bookmarks ADD COLUMN IF NOT EXISTS category text DEFAULT 'General';
ALTER TABLE bookmarks ADD COLUMN IF NOT EXISTS created_at timestamp with time zone DEFAULT now();

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'bookmarks_user_id_fkey'
  ) THEN
    ALTER TABLE bookmarks
      ADD CONSTRAINT bookmarks_user_id_fkey
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE;
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_bookmarks_user ON bookmarks(user_id);

-- 5) AUTHENTICATOR SEEDS
CREATE TABLE IF NOT EXISTS authenticator_seeds (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid,
  issuer text NOT NULL,
  account_name text,
  secret_key text NOT NULL,
  created_at timestamp with time zone DEFAULT now()
);

ALTER TABLE authenticator_seeds ADD COLUMN IF NOT EXISTS user_id uuid;
ALTER TABLE authenticator_seeds ADD COLUMN IF NOT EXISTS issuer text;
ALTER TABLE authenticator_seeds ADD COLUMN IF NOT EXISTS account_name text;
ALTER TABLE authenticator_seeds ADD COLUMN IF NOT EXISTS secret_key text;
ALTER TABLE authenticator_seeds ADD COLUMN IF NOT EXISTS created_at timestamp with time zone DEFAULT now();

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'authenticator_seeds_user_id_fkey'
  ) THEN
    ALTER TABLE authenticator_seeds
      ADD CONSTRAINT authenticator_seeds_user_id_fkey
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE;
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_authenticator_seeds_user ON authenticator_seeds(user_id);

-- 6) SECURE FILES
CREATE TABLE IF NOT EXISTS secure_files (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid,
  file_name text NOT NULL,
  file_size text,
  encrypted_blob_path text,
  created_at timestamp with time zone DEFAULT now()
);

ALTER TABLE secure_files ADD COLUMN IF NOT EXISTS user_id uuid;
ALTER TABLE secure_files ADD COLUMN IF NOT EXISTS file_name text;
ALTER TABLE secure_files ADD COLUMN IF NOT EXISTS file_size text;
ALTER TABLE secure_files ADD COLUMN IF NOT EXISTS encrypted_blob_path text;
ALTER TABLE secure_files ADD COLUMN IF NOT EXISTS created_at timestamp with time zone DEFAULT now();

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'secure_files_user_id_fkey'
  ) THEN
    ALTER TABLE secure_files
      ADD CONSTRAINT secure_files_user_id_fkey
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE;
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_secure_files_user ON secure_files(user_id);

-- 7) CHAT ROOMS
CREATE TABLE IF NOT EXISTS chat_rooms (
  id text PRIMARY KEY,
  creator_user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at timestamp with time zone DEFAULT now(),
  updated_at timestamp with time zone DEFAULT now()
);

-- 8) CHAT PARTICIPANTS
CREATE TABLE IF NOT EXISTS chat_participants (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  room_id text NOT NULL REFERENCES chat_rooms(id) ON DELETE CASCADE,
  user_id uuid REFERENCES users(id) ON DELETE SET NULL,
  session_id text NOT NULL,
  display_name text NOT NULL,
  joined_at timestamp with time zone DEFAULT now(),
  created_at timestamp with time zone DEFAULT now()
);

-- 9) CHAT MESSAGES
CREATE TABLE IF NOT EXISTS chat_messages (
  id text PRIMARY KEY,
  room_id text NOT NULL REFERENCES chat_rooms(id) ON DELETE CASCADE,
  session_id text NOT NULL,
  author text NOT NULL,
  content text NOT NULL,
  created_at timestamp with time zone DEFAULT now()
);

-- Chat indexes
CREATE INDEX IF NOT EXISTS idx_chat_rooms_creator ON chat_rooms(creator_user_id);
CREATE INDEX IF NOT EXISTS idx_chat_participants_room ON chat_participants(room_id);
CREATE INDEX IF NOT EXISTS idx_chat_participants_user ON chat_participants(user_id);
CREATE INDEX IF NOT EXISTS idx_chat_messages_room ON chat_messages(room_id);
CREATE INDEX IF NOT EXISTS idx_chat_messages_created ON chat_messages(created_at DESC);
CREATE UNIQUE INDEX IF NOT EXISTS uq_chat_participants_room_session ON chat_participants(room_id, session_id);

-- 10) OPTIONAL AUDIT LOGS (durable event history)
CREATE TABLE IF NOT EXISTS security_audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_type text NOT NULL,
  user_id uuid REFERENCES users(id) ON DELETE SET NULL,
  room_id text REFERENCES chat_rooms(id) ON DELETE SET NULL,
  status text NOT NULL DEFAULT 'info',
  meta jsonb,
  created_at timestamp with time zone NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_security_audit_logs_user_created
  ON security_audit_logs(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_security_audit_logs_room_created
  ON security_audit_logs(room_id, created_at DESC);

-- 11) RLS settings for chat tables (API handles permissions)
ALTER TABLE IF EXISTS chat_rooms DISABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS chat_participants DISABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS chat_messages DISABLE ROW LEVEL SECURITY;

-- Remove legacy chat policies if they exist
DROP POLICY IF EXISTS "Users can view chat rooms they created or participated in" ON chat_rooms;
DROP POLICY IF EXISTS "Users can view participants in their chat rooms" ON chat_participants;
DROP POLICY IF EXISTS "Users can view messages in their chat rooms" ON chat_messages;

-- 12) AUTH SESSIONS (service-role backend access only)
CREATE TABLE IF NOT EXISTS public.auth_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  state text NOT NULL CHECK (state IN ('pending_mfa', 'active', 'revoked')),
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL,
  revoked_at timestamptz
);

CREATE INDEX IF NOT EXISTS idx_auth_sessions_user_id
  ON public.auth_sessions(user_id);

ALTER TABLE public.auth_sessions ENABLE ROW LEVEL SECURITY;
