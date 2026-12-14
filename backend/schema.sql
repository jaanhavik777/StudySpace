CREATE TABLE IF NOT EXISTS users (
  _id text PRIMARY KEY DEFAULT gen_random_uuid()::text,
  name text NOT NULL,
  email text NOT NULL UNIQUE,
  "passwordHash" text NOT NULL
);

CREATE TABLE IF NOT EXISTS study_sessions (
  _id text PRIMARY KEY DEFAULT gen_random_uuid()::text,
  title text NOT NULL,
  description text NOT NULL DEFAULT '',
  link text NOT NULL DEFAULT '',
  notes text NOT NULL DEFAULT '',
  "hostEmail" text NOT NULL,
  "createdAt" timestamptz NOT NULL DEFAULT now(),
  "updatedAt" timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS resources (
  _id text PRIMARY KEY DEFAULT gen_random_uuid()::text,
  title text NOT NULL,
  description text NOT NULL DEFAULT '',
  link text NOT NULL DEFAULT '',
  subject text NOT NULL DEFAULT '',
  "uploadedBy" text NOT NULL DEFAULT '',
  "createdAt" timestamptz NOT NULL DEFAULT now(),
  "updatedAt" timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS messages (
  _id text PRIMARY KEY DEFAULT gen_random_uuid()::text,
  type text NOT NULL,
  room text NOT NULL,
  "from" text NOT NULL REFERENCES users,
  "toUser" text REFERENCES users,
  session text REFERENCES study_sessions,
  text text NOT NULL DEFAULT '',
  attachments jsonb NOT NULL DEFAULT '[]',
  edited boolean NOT NULL DEFAULT false,
  reactions jsonb NOT NULL DEFAULT '[]',
  "createdAt" timestamptz NOT NULL DEFAULT now(),
  CHECK ((type = 'dm' AND "toUser" IS NOT NULL AND session IS NULL)
      OR (type = 'session' AND session IS NOT NULL AND "toUser" IS NULL))
);

CREATE INDEX IF NOT EXISTS messages_room_created_idx ON messages (room, "createdAt", _id);

CREATE TABLE IF NOT EXISTS pomodoro (
  _id text PRIMARY KEY DEFAULT gen_random_uuid()::text,
  "user" text NOT NULL UNIQUE,
  "totalSessions" double precision NOT NULL DEFAULT 0,
  "totalStudyTime" double precision NOT NULL DEFAULT 0,
  "tasksDone" double precision NOT NULL DEFAULT 0,
  todos jsonb NOT NULL DEFAULT '[]',
  notes text NOT NULL DEFAULT '',
  "createdAt" timestamptz NOT NULL DEFAULT now(),
  "updatedAt" timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS settings (
  _id text PRIMARY KEY DEFAULT 'global' CHECK (_id = 'global'),
  "focusTime" double precision NOT NULL DEFAULT 25,
  "shortBreak" double precision NOT NULL DEFAULT 5,
  "longBreak" double precision NOT NULL DEFAULT 15,
  "cyclesBeforeLong" double precision NOT NULL DEFAULT 4
);

INSERT INTO settings DEFAULT VALUES ON CONFLICT (_id) DO NOTHING;

CREATE TABLE IF NOT EXISTS study_tasks (
  _id text PRIMARY KEY DEFAULT gen_random_uuid()::text,
  owner_id text NOT NULL REFERENCES users ON DELETE CASCADE,
  title text NOT NULL CHECK (length(title) BETWEEN 1 AND 160),
  subject text NOT NULL DEFAULT '' CHECK (length(subject) <= 60),
  due_date date,
  completed boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS study_tasks_owner_idx ON study_tasks (owner_id);
