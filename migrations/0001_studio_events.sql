create table if not exists studio_events (
  id text primary key,
  slug text not null unique,
  title text not null,
  category text not null default 'other'
    check (category in ('live_show', 'workshop', 'launch', 'film_screening', 'community', 'other')),
  summary text not null default '',
  description text not null default '',
  programme text not null default '',
  age_guidance text not null default '',
  accessibility text not null default '',
  starts_at timestamptz,
  ends_at timestamptz,
  venue_name text not null default '',
  venue_address text not null default '',
  venue_map_url text not null default '',
  cover_image_url text not null default '',
  cover_image_alt text not null default '',
  partner_name text not null default '',
  partner_url text not null default '',
  ticket_provider_name text not null default '',
  ticket_url text not null default '',
  ticket_label text not null default 'Get tickets',
  ticket_status text not null default 'available'
    check (ticket_status in ('available', 'not_required', 'sold_out', 'closed')),
  status text not null default 'draft'
    check (status in ('draft', 'published', 'postponed', 'cancelled', 'completed')),
  is_featured boolean not null default false,
  published_at timestamptz,
  created_by text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (status = 'draft' or starts_at is not null),
  check (ends_at is null or (starts_at is not null and ends_at >= starts_at))
);

create index if not exists studio_events_public_start_idx
  on studio_events (starts_at)
  where status in ('published', 'postponed', 'cancelled');

create index if not exists studio_events_status_start_idx
  on studio_events (status, starts_at);
