alter table public_enquiries
  add column if not exists request_type text not null default 'event'
  check (request_type in ('event', 'quick_service'));

alter table public_enquiries
  add column if not exists quick_service text;

create index if not exists public_enquiries_request_type_idx
  on public_enquiries (request_type, status, created_at desc);
