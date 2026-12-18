create table if not exists catalog_media_assets (
  id uuid primary key,
  created_by text not null references profiles(user_id) on delete restrict,
  original_name text not null,
  content_type text not null check (
    content_type in ('image/jpeg', 'image/png', 'image/webp', 'video/mp4', 'video/webm')
  ),
  byte_size bigint not null check (byte_size > 0),
  staging_path text not null unique,
  public_path text unique,
  status text not null default 'uploading'
    check (status in ('uploading', 'staged', 'published', 'rejected')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (
    (content_type in ('image/jpeg', 'image/png', 'image/webp') and byte_size <= 20971520)
    or (content_type in ('video/mp4', 'video/webm') and byte_size <= 262144000)
  ),
  check ((status = 'published') = (public_path is not null))
);

create index if not exists catalog_media_assets_owner_idx
  on catalog_media_assets (created_by, created_at desc);

create index if not exists catalog_media_assets_status_idx
  on catalog_media_assets (status, updated_at);
