alter table studio_events
  add column if not exists gallery_images jsonb not null default '[]'::jsonb,
  add column if not exists videos jsonb not null default '[]'::jsonb;

alter table studio_events
  drop constraint if exists studio_events_media_arrays_check;

alter table studio_events
  add constraint studio_events_media_arrays_check
  check (jsonb_typeof(gallery_images) = 'array' and jsonb_typeof(videos) = 'array');
