import { sql } from "drizzle-orm";
import { db } from "@/db";

/**
 * Self-provisioning schema.
 *
 * The preview can start against a brand-new PostgreSQL database that has never
 * had `drizzle-kit push` run against it. Without this the sign-in form renders
 * perfectly and then every request 500s with `relation "users" does not exist`
 * — which looks exactly like "sign in / sign up does not work".
 *
 * These statements are the exact DDL Drizzle generates, rewritten to be
 * idempotent (`IF NOT EXISTS` / exception-swallowing `DO` blocks), and they run
 * once per process before any query.
 */
const STATEMENTS: string[] = [
  "DO $$ BEGIN CREATE TYPE public.circle_kind AS ENUM (\n    'open',\n    'closed'\n); EXCEPTION WHEN duplicate_object THEN NULL; END $$;",
  "CREATE TABLE IF NOT EXISTS public.circles (\n    id uuid DEFAULT gen_random_uuid() NOT NULL,\n    slug character varying(60) NOT NULL,\n    name character varying(80) NOT NULL,\n    blurb text NOT NULL,\n    rule text NOT NULL,\n    kind public.circle_kind DEFAULT 'open'::public.circle_kind NOT NULL,\n    created_at timestamp with time zone DEFAULT now() NOT NULL\n);",
  "CREATE TABLE IF NOT EXISTS public.memberships (\n    id uuid DEFAULT gen_random_uuid() NOT NULL,\n    circle_id uuid NOT NULL,\n    user_id uuid NOT NULL,\n    joined_at timestamp with time zone DEFAULT now() NOT NULL\n);",
  "CREATE TABLE IF NOT EXISTS public.notifications (\n    id uuid DEFAULT gen_random_uuid() NOT NULL,\n    user_id uuid NOT NULL,\n    actor_id uuid NOT NULL,\n    post_id uuid NOT NULL,\n    kind character varying(24) DEFAULT 'reply'::character varying NOT NULL,\n    read boolean DEFAULT false NOT NULL,\n    created_at timestamp with time zone DEFAULT now() NOT NULL\n);",
  "CREATE TABLE IF NOT EXISTS public.posts (\n    id uuid DEFAULT gen_random_uuid() NOT NULL,\n    user_id uuid NOT NULL,\n    circle_id uuid,\n    title character varying(140) DEFAULT ''::character varying NOT NULL,\n    body text NOT NULL,\n    tags text[] DEFAULT '{}'::text[] NOT NULL,\n    warning boolean DEFAULT false NOT NULL,\n    warning_label character varying(60) DEFAULT ''::character varying NOT NULL,\n    held_count integer DEFAULT 0 NOT NULL,\n    created_at timestamp with time zone DEFAULT now() NOT NULL,\n    updated_at timestamp with time zone DEFAULT now() NOT NULL\n);",
  "CREATE TABLE IF NOT EXISTS public.reactions (\n    id uuid DEFAULT gen_random_uuid() NOT NULL,\n    post_id uuid NOT NULL,\n    user_id uuid NOT NULL,\n    created_at timestamp with time zone DEFAULT now() NOT NULL\n);",
  "CREATE TABLE IF NOT EXISTS public.replies (\n    id uuid DEFAULT gen_random_uuid() NOT NULL,\n    post_id uuid NOT NULL,\n    user_id uuid NOT NULL,\n    body text NOT NULL,\n    created_at timestamp with time zone DEFAULT now() NOT NULL\n);",
  "CREATE TABLE IF NOT EXISTS public.saves (\n    id uuid DEFAULT gen_random_uuid() NOT NULL,\n    post_id uuid NOT NULL,\n    user_id uuid NOT NULL,\n    created_at timestamp with time zone DEFAULT now() NOT NULL\n);",
  "CREATE TABLE IF NOT EXISTS public.sessions (\n    id uuid DEFAULT gen_random_uuid() NOT NULL,\n    token text NOT NULL,\n    user_id uuid NOT NULL,\n    created_at timestamp with time zone DEFAULT now() NOT NULL,\n    expires_at timestamp with time zone NOT NULL\n);",
  "CREATE TABLE IF NOT EXISTS public.users (\n    id uuid DEFAULT gen_random_uuid() NOT NULL,\n    email character varying(255) NOT NULL,\n    password_hash text NOT NULL DEFAULT ''::text,\n    google_id character varying(64),\n    firebase_uid character varying(64),\n    handle character varying(40) NOT NULL,\n    carries text[] DEFAULT '{}'::text[] NOT NULL,\n    note text DEFAULT ''::text NOT NULL,\n    joined_at timestamp with time zone DEFAULT now() NOT NULL\n);",
  "DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid = 'public.circles'::regclass AND conname = 'circles_pkey') THEN ALTER TABLE ONLY public.circles ADD CONSTRAINT circles_pkey PRIMARY KEY (id); END IF; END $$;",
  "DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid = 'public.memberships'::regclass AND conname = 'memberships_pkey') THEN ALTER TABLE ONLY public.memberships ADD CONSTRAINT memberships_pkey PRIMARY KEY (id); END IF; END $$;",
  "DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid = 'public.notifications'::regclass AND conname = 'notifications_pkey') THEN ALTER TABLE ONLY public.notifications ADD CONSTRAINT notifications_pkey PRIMARY KEY (id); END IF; END $$;",
  "DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid = 'public.posts'::regclass AND conname = 'posts_pkey') THEN ALTER TABLE ONLY public.posts ADD CONSTRAINT posts_pkey PRIMARY KEY (id); END IF; END $$;",
  "DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid = 'public.reactions'::regclass AND conname = 'reactions_pkey') THEN ALTER TABLE ONLY public.reactions ADD CONSTRAINT reactions_pkey PRIMARY KEY (id); END IF; END $$;",
  "DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid = 'public.replies'::regclass AND conname = 'replies_pkey') THEN ALTER TABLE ONLY public.replies ADD CONSTRAINT replies_pkey PRIMARY KEY (id); END IF; END $$;",
  "DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid = 'public.saves'::regclass AND conname = 'saves_pkey') THEN ALTER TABLE ONLY public.saves ADD CONSTRAINT saves_pkey PRIMARY KEY (id); END IF; END $$;",
  "DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid = 'public.sessions'::regclass AND conname = 'sessions_pkey') THEN ALTER TABLE ONLY public.sessions ADD CONSTRAINT sessions_pkey PRIMARY KEY (id); END IF; END $$;",
  "DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid = 'public.users'::regclass AND conname = 'users_pkey') THEN ALTER TABLE ONLY public.users ADD CONSTRAINT users_pkey PRIMARY KEY (id); END IF; END $$;",
  "CREATE UNIQUE INDEX IF NOT EXISTS circles_slug_uq ON public.circles USING btree (slug);",
  "CREATE UNIQUE INDEX IF NOT EXISTS memberships_uq ON public.memberships USING btree (circle_id, user_id);",
  "CREATE INDEX IF NOT EXISTS memberships_user_idx ON public.memberships USING btree (user_id);",
  "CREATE INDEX IF NOT EXISTS notifications_user_idx ON public.notifications USING btree (user_id, read);",
  "CREATE INDEX IF NOT EXISTS posts_created_idx ON public.posts USING btree (created_at);",
  "CREATE UNIQUE INDEX IF NOT EXISTS reactions_uq ON public.reactions USING btree (post_id, user_id);",
  "CREATE INDEX IF NOT EXISTS reactions_user_idx ON public.reactions USING btree (user_id);",
  "CREATE INDEX IF NOT EXISTS replies_post_idx ON public.replies USING btree (post_id);",
  "CREATE UNIQUE INDEX IF NOT EXISTS saves_uq ON public.saves USING btree (post_id, user_id);",
  "CREATE INDEX IF NOT EXISTS saves_user_idx ON public.saves USING btree (user_id);",
  "CREATE UNIQUE INDEX IF NOT EXISTS sessions_token_uq ON public.sessions USING btree (token);",
  "CREATE UNIQUE INDEX IF NOT EXISTS users_email_uq ON public.users USING btree (email);",
  "CREATE UNIQUE INDEX IF NOT EXISTS users_handle_uq ON public.users USING btree (handle);",
  "CREATE UNIQUE INDEX IF NOT EXISTS users_google_id_uq ON public.users USING btree (google_id) WHERE (google_id IS NOT NULL);",
  "CREATE UNIQUE INDEX IF NOT EXISTS users_firebase_uid_uq ON public.users USING btree (firebase_uid) WHERE (firebase_uid IS NOT NULL);",
  "DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid = 'public.memberships'::regclass AND conname = 'memberships_circle_id_circles_id_fk') THEN ALTER TABLE ONLY public.memberships ADD CONSTRAINT memberships_circle_id_circles_id_fk FOREIGN KEY (circle_id) REFERENCES public.circles(id) ON DELETE CASCADE; END IF; END $$;",
  "DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid = 'public.memberships'::regclass AND conname = 'memberships_user_id_users_id_fk') THEN ALTER TABLE ONLY public.memberships ADD CONSTRAINT memberships_user_id_users_id_fk FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE; END IF; END $$;",
  "DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid = 'public.notifications'::regclass AND conname = 'notifications_actor_id_users_id_fk') THEN ALTER TABLE ONLY public.notifications ADD CONSTRAINT notifications_actor_id_users_id_fk FOREIGN KEY (actor_id) REFERENCES public.users(id) ON DELETE CASCADE; END IF; END $$;",
  "DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid = 'public.notifications'::regclass AND conname = 'notifications_post_id_posts_id_fk') THEN ALTER TABLE ONLY public.notifications ADD CONSTRAINT notifications_post_id_posts_id_fk FOREIGN KEY (post_id) REFERENCES public.posts(id) ON DELETE CASCADE; END IF; END $$;",
  "DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid = 'public.notifications'::regclass AND conname = 'notifications_user_id_users_id_fk') THEN ALTER TABLE ONLY public.notifications ADD CONSTRAINT notifications_user_id_users_id_fk FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE; END IF; END $$;",
  "DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid = 'public.posts'::regclass AND conname = 'posts_circle_id_circles_id_fk') THEN ALTER TABLE ONLY public.posts ADD CONSTRAINT posts_circle_id_circles_id_fk FOREIGN KEY (circle_id) REFERENCES public.circles(id) ON DELETE SET NULL; END IF; END $$;",
  "DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid = 'public.posts'::regclass AND conname = 'posts_user_id_users_id_fk') THEN ALTER TABLE ONLY public.posts ADD CONSTRAINT posts_user_id_users_id_fk FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE; END IF; END $$;",
  "DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid = 'public.reactions'::regclass AND conname = 'reactions_post_id_posts_id_fk') THEN ALTER TABLE ONLY public.reactions ADD CONSTRAINT reactions_post_id_posts_id_fk FOREIGN KEY (post_id) REFERENCES public.posts(id) ON DELETE CASCADE; END IF; END $$;",
  "DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid = 'public.reactions'::regclass AND conname = 'reactions_user_id_users_id_fk') THEN ALTER TABLE ONLY public.reactions ADD CONSTRAINT reactions_user_id_users_id_fk FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE; END IF; END $$;",
  "DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid = 'public.replies'::regclass AND conname = 'replies_post_id_posts_id_fk') THEN ALTER TABLE ONLY public.replies ADD CONSTRAINT replies_post_id_posts_id_fk FOREIGN KEY (post_id) REFERENCES public.posts(id) ON DELETE CASCADE; END IF; END $$;",
  "DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid = 'public.replies'::regclass AND conname = 'replies_user_id_users_id_fk') THEN ALTER TABLE ONLY public.replies ADD CONSTRAINT replies_user_id_users_id_fk FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE; END IF; END $$;",
  "DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid = 'public.saves'::regclass AND conname = 'saves_post_id_posts_id_fk') THEN ALTER TABLE ONLY public.saves ADD CONSTRAINT saves_post_id_posts_id_fk FOREIGN KEY (post_id) REFERENCES public.posts(id) ON DELETE CASCADE; END IF; END $$;",
  "DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid = 'public.saves'::regclass AND conname = 'saves_user_id_users_id_fk') THEN ALTER TABLE ONLY public.saves ADD CONSTRAINT saves_user_id_users_id_fk FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE; END IF; END $$;",
  "DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conrelid = 'public.sessions'::regclass AND conname = 'sessions_user_id_users_id_fk') THEN ALTER TABLE ONLY public.sessions ADD CONSTRAINT sessions_user_id_users_id_fk FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE; END IF; END $$;",
  "DO $$ BEGIN CREATE TYPE media_kind AS ENUM ('image','audio','video'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;",
  "CREATE TABLE IF NOT EXISTS media (\n  id uuid DEFAULT gen_random_uuid() NOT NULL,\n  post_id uuid REFERENCES posts(id) ON DELETE CASCADE,\n  uploader_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,\n  kind media_kind NOT NULL,\n  url text NOT NULL,\n  pathname text NOT NULL,\n  mime_type character varying(128) NOT NULL,\n  bytes integer NOT NULL,\n  alt text DEFAULT ''::text NOT NULL,\n  created_at timestamp with time zone DEFAULT now() NOT NULL\n);",
  "CREATE INDEX IF NOT EXISTS media_post_idx ON media (post_id);",
  "CREATE INDEX IF NOT EXISTS media_uploader_idx ON media (uploader_id);",
  "CREATE TABLE IF NOT EXISTS rate_limits (\n  id uuid DEFAULT gen_random_uuid() NOT NULL,\n  key character varying(128) NOT NULL,\n  count integer DEFAULT 0 NOT NULL,\n  reset_at timestamp with time zone NOT NULL\n);",
  "CREATE UNIQUE INDEX IF NOT EXISTS rate_limits_key_uq ON rate_limits (key);",
  "CREATE TABLE IF NOT EXISTS reports (\n  id uuid DEFAULT gen_random_uuid() NOT NULL,\n  reporter_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,\n  target_type character varying(16) NOT NULL,\n  target_id uuid NOT NULL,\n  target_owner uuid REFERENCES users(id) ON DELETE SET NULL,\n  reason character varying(64) NOT NULL,\n  note text DEFAULT ''::text NOT NULL,\n  status character varying(16) DEFAULT 'open'::character varying NOT NULL,\n  created_at timestamp with time zone DEFAULT now() NOT NULL\n);",
  "CREATE INDEX IF NOT EXISTS reports_status_idx ON reports (status);",
  "CREATE TABLE IF NOT EXISTS blocks (\n  id uuid DEFAULT gen_random_uuid() NOT NULL,\n  blocker_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,\n  blocked_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,\n  created_at timestamp with time zone DEFAULT now() NOT NULL,\n  CONSTRAINT blocks_pair_uq UNIQUE (blocker_id, blocked_id)\n);",
  "CREATE INDEX IF NOT EXISTS blocks_blocked_idx ON blocks (blocked_id);",
  "CREATE OR REPLACE FUNCTION sync_held_count() RETURNS trigger LANGUAGE plpgsql AS $$\nDECLARE pid uuid;\nBEGIN\n  pid := COALESCE(NEW.post_id, OLD.post_id);\n  UPDATE posts SET held_count = (SELECT count(*) FROM reactions WHERE post_id = pid) WHERE id = pid;\n  RETURN NULL;\nEND;\n$$;",
  "DROP TRIGGER IF EXISTS reactions_sync ON reactions; CREATE TRIGGER reactions_sync AFTER INSERT OR DELETE ON reactions FOR EACH ROW EXECUTE FUNCTION sync_held_count();",
  "DO $$ BEGIN CREATE TYPE member_role AS ENUM ('member','moderator','admin'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;",
  "DO $$ BEGIN CREATE TYPE member_status AS ENUM ('active','suspended','banned'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;",
  "DO $$ BEGIN CREATE TYPE report_status AS ENUM ('open','actioned','dismissed'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;",
  "DO $$ BEGIN CREATE TYPE circle_state AS ENUM ('open','archived'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;",
  "ALTER TABLE public.users ADD COLUMN IF NOT EXISTS role member_role NOT NULL DEFAULT 'member';",
  "ALTER TABLE public.users ADD COLUMN IF NOT EXISTS status member_status NOT NULL DEFAULT 'active';",
  "ALTER TABLE public.users ADD COLUMN IF NOT EXISTS suspended_until timestamp with time zone;",
  "ALTER TABLE public.users ADD COLUMN IF NOT EXISTS admin_note text NOT NULL DEFAULT ''::text;",
  "ALTER TABLE public.circles ADD COLUMN IF NOT EXISTS state circle_state NOT NULL DEFAULT 'open';",
  "CREATE TABLE IF NOT EXISTS audit_log (\n  id uuid DEFAULT gen_random_uuid() NOT NULL,\n  actor_id uuid REFERENCES users(id) ON DELETE SET NULL,\n  action character varying(64) NOT NULL,\n  target_type character varying(24),\n  target_id uuid,\n  detail text NOT NULL DEFAULT ''::text,\n  created_at timestamp with time zone DEFAULT now() NOT NULL\n);",
  "CREATE INDEX IF NOT EXISTS audit_action_idx ON audit_log (action);",
  "CREATE INDEX IF NOT EXISTS audit_created_idx ON audit_log (created_at DESC);",
  "CREATE TABLE IF NOT EXISTS settings (\n  key character varying(64) NOT NULL,\n  value text NOT NULL DEFAULT ''::text,\n  updated_at timestamp with time zone DEFAULT now() NOT NULL,\n  CONSTRAINT settings_pkey PRIMARY KEY (key)\n);",  "CREATE TABLE IF NOT EXISTS analytics_daily (\n  id uuid DEFAULT gen_random_uuid() NOT NULL,\n  day timestamp with time zone NOT NULL,\n  path character varying(200) NOT NULL,\n  referrer character varying(200) NOT NULL DEFAULT 'direct',\n  views integer NOT NULL DEFAULT 0,\n  holds integer NOT NULL DEFAULT 0,\n  signups integer NOT NULL DEFAULT 0,\n  updated_at timestamp with time zone DEFAULT now() NOT NULL\n);",
  "CREATE UNIQUE INDEX IF NOT EXISTS analytics_daily_uq ON analytics_daily (day, path, referrer);",
  "CREATE INDEX IF NOT EXISTS analytics_day_idx ON analytics_daily (day);",
];

let running: Promise<void> | null = null;

export function ensureSchema(): Promise<void> {
  if (!running) {
    running = (async () => {
      for (const statement of STATEMENTS) {
        await db.execute(sql.raw(statement));
      }
    })().catch((err) => {
      running = null; // let the next request retry rather than stay broken
      throw err;
    });
  }
  return running;
}
