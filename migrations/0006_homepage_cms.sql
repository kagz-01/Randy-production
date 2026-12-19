create table if not exists homepage_content (
  id boolean primary key default true check (id),
  draft_content jsonb,
  published_content jsonb,
  updated_by text references profiles(user_id) on delete set null,
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists homepage_content_revisions (
  id bigserial primary key,
  content jsonb not null,
  action text not null check (action in ('publish')),
  actor_user_id text references profiles(user_id) on delete set null,
  created_at timestamptz not null default now()
);
