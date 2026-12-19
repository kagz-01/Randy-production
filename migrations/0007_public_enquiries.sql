create table if not exists public_enquiries (
  id text primary key,
  client_name text not null,
  email text,
  phone text,
  event_type text not null,
  guests integer not null check (guests > 0),
  tier text not null,
  venue_type text not null,
  services text not null,
  venue text,
  event_date date,
  title text,
  message text,
  estimated_amount integer not null check (estimated_amount >= 0),
  breakdown jsonb not null default '[]'::jsonb,
  status text not null default 'new'
    check (status in ('new', 'reviewed', 'availability_confirmed', 'quote_ready', 'cancelled', 'archived')),
  owner_user_id text references profiles(user_id) on delete set null,
  job_id text references jobs(id) on delete set null,
  quote_id text references quotes(id) on delete set null,
  staff_notes text,
  reviewed_by text references profiles(user_id) on delete set null,
  reviewed_at timestamptz,
  availability_confirmed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (email is not null or phone is not null)
);

create index if not exists public_enquiries_status_created_idx
  on public_enquiries (status, created_at desc);

create index if not exists public_enquiries_email_idx
  on public_enquiries (lower(email), created_at desc);
