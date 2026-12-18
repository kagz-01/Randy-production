create table if not exists admin_role_assignments (
  user_id text not null references profiles(user_id) on delete cascade,
  role text not null check (
    role in (
      'owner',
      'content_editor',
      'event_manager',
      'production_manager',
      'finance_manager',
      'crew',
      'auditor'
    )
  ),
  granted_by text references profiles(user_id) on delete set null,
  created_at timestamptz not null default now(),
  primary key (user_id, role)
);

create index if not exists admin_role_assignments_role_idx
  on admin_role_assignments (role, user_id);

insert into admin_role_assignments (user_id, role)
select user_id, 'production_manager'
from profiles
where role = 'staff'
on conflict (user_id, role) do nothing;

create table if not exists admin_audit_log (
  id bigserial primary key,
  actor_user_id text not null references profiles(user_id) on delete restrict,
  target_user_id text references profiles(user_id) on delete set null,
  action text not null,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists admin_audit_log_created_idx
  on admin_audit_log (created_at desc);

create index if not exists admin_audit_log_target_idx
  on admin_audit_log (target_user_id, created_at desc);

alter table team_invites
  add column if not exists access_role text not null default 'production_manager'
  check (access_role in (
    'content_editor',
    'event_manager',
    'production_manager',
    'finance_manager',
    'crew',
    'auditor'
  ));

alter table team_invites
  alter column access_role set default 'crew';
