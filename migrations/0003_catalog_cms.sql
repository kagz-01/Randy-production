create table if not exists catalog_stories (
  id text primary key,
  slug text not null unique,
  status text not null default 'draft'
    check (status in ('draft', 'published', 'archived')),
  sort_order integer not null default 0,
  published_content jsonb,
  draft_content jsonb,
  created_by text references profiles(user_id) on delete set null,
  updated_by text references profiles(user_id) on delete set null,
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (status <> 'published' or published_content is not null)
);

create index if not exists catalog_stories_public_order_idx
  on catalog_stories (sort_order, published_at desc)
  where status = 'published';

create index if not exists catalog_stories_admin_order_idx
  on catalog_stories (sort_order, updated_at desc);

create table if not exists catalog_seed_state (
  id boolean primary key default true check (id),
  seeded_at timestamptz not null default now()
);

create table if not exists catalog_story_revisions (
  id bigserial primary key,
  story_id text not null references catalog_stories(id) on delete restrict,
  content jsonb not null,
  action text not null check (action in ('publish', 'archive', 'rollback', 'pre-rollback')),
  actor_user_id text references profiles(user_id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists catalog_story_revisions_history_idx
  on catalog_story_revisions (story_id, created_at desc, id desc);
