-- Randy Production fresh-database schema baseline.
--
-- This file is the canonical schema and bootstrap-safe reference data. Apply it
-- to an EMPTY database with `npm run db:bootstrap`, or once to an existing
-- database with `npm run db:migrate`. All DDL and seed inserts are idempotent.
--
-- Keep historical/destructive cleanup and one-time receipt backfills out of this
-- baseline. Add future incremental changes as ordered migrations/*.sql files
-- and fold their final schema into this baseline.

create table if not exists "user" (
  "id" text not null primary key,
  "name" text not null,
  "email" text not null unique,
  "emailVerified" boolean not null,
  "image" text,
  "createdAt" timestamptz default CURRENT_TIMESTAMP not null,
  "updatedAt" timestamptz default CURRENT_TIMESTAMP not null
);

create table if not exists "session" (
  "id" text not null primary key,
  "expiresAt" timestamptz not null,
  "token" text not null unique,
  "createdAt" timestamptz default CURRENT_TIMESTAMP not null,
  "updatedAt" timestamptz not null,
  "ipAddress" text,
  "userAgent" text,
  "userId" text not null references "user" ("id") on delete cascade
);

create table if not exists "account" (
  "id" text not null primary key,
  "accountId" text not null,
  "providerId" text not null,
  "userId" text not null references "user" ("id") on delete cascade,
  "accessToken" text,
  "refreshToken" text,
  "idToken" text,
  "accessTokenExpiresAt" timestamptz,
  "refreshTokenExpiresAt" timestamptz,
  "scope" text,
  "password" text,
  "createdAt" timestamptz default CURRENT_TIMESTAMP not null,
  "updatedAt" timestamptz not null
);

create table if not exists "verification" (
  "id" text not null primary key,
  "identifier" text not null,
  "value" text not null,
  "expiresAt" timestamptz not null,
  "createdAt" timestamptz default CURRENT_TIMESTAMP not null,
  "updatedAt" timestamptz default CURRENT_TIMESTAMP not null
);

create index if not exists "session_userId_idx" on "session" ("userId");
create index if not exists "account_userId_idx" on "account" ("userId");
create index if not exists "verification_identifier_idx" on "verification" ("identifier");

create table if not exists profiles (
  user_id text primary key,
  display_name text,
  role text not null default 'client',
  created_at timestamptz not null default now(),
  username text,
  job_title text not null default '',
  team text not null default '',
  phone text not null default '',
  bio text not null default '',
  organization_name text not null default '',
  alternate_phone text not null default '',
  preferred_contact text not null default 'email'
    check (preferred_contact in ('email', 'phone', 'whatsapp')),
  billing_address text not null default '',
  avatar_data bytea,
  avatar_content_type text
);

create unique index if not exists profiles_username_ci_unique_idx
  on profiles (lower(username))
  where username is not null;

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
    check (status in ('uploading', 'staged', 'published', 'rejected', 'deleting')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (
    (content_type in ('image/jpeg', 'image/png', 'image/webp') and byte_size <= 20971520)
    or (content_type in ('video/mp4', 'video/webm') and byte_size <= 262144000)
  ),
  check (
    status = 'deleting'
    or (status = 'published' and public_path is not null)
    or (status in ('uploading', 'staged', 'rejected') and public_path is null)
  )
);

create index if not exists catalog_media_assets_owner_idx
  on catalog_media_assets (created_by, created_at desc);

create index if not exists catalog_media_assets_status_idx
  on catalog_media_assets (status, updated_at);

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

create table if not exists jobs (
  id text primary key,
  owner_user_id text,
  title text not null,
  client_name text not null,
  service text not null,
  event_type text not null,
  guests integer not null default 100,
  tier text not null default 'floor',
  status text not null default 'inquiry',
  venue text,
  event_date date,
  ballpark integer not null default 0,
  notes text,
  is_showcase boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists jobs_owner_idx on jobs (owner_user_id);
create index if not exists jobs_status_idx on jobs (status);

create table if not exists quotes (
  id text primary key,
  user_id text not null,
  job_id text,
  event_type text not null,
  guests integer not null,
  tier text not null,
  venue_type text not null default 'hall'
    check (venue_type in ('studio', 'hall', 'garden', 'church', 'warehouse')),
  services text not null,
  amount integer not null,
  breakdown text not null,
  status text not null default 'draft',
  created_at timestamptz not null default now()
);

create index if not exists quotes_user_idx on quotes (user_id);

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
  request_type text not null default 'event'
    check (request_type in ('event', 'quick_service')),
  quick_service text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (email is not null or phone is not null)
);

create index if not exists public_enquiries_status_created_idx
  on public_enquiries (status, created_at desc);

create index if not exists public_enquiries_email_idx
  on public_enquiries (lower(email), created_at desc);

create index if not exists public_enquiries_request_type_idx
  on public_enquiries (request_type, status, created_at desc);

create table if not exists contracts (
  id text primary key,
  quote_id text not null,
  user_id text not null,
  signer_name text not null,
  signed_at timestamptz not null default now()
);

create table if not exists payment_agreements (
  id text primary key,
  job_id text not null references jobs(id) on delete cascade,
  owner_user_id text not null,
  created_by text not null,
  status text not null default 'pending_client'
    check (status in ('pending_client', 'changes_requested', 'accepted')),
  terms text not null default '',
  client_feedback text,
  accepted_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists payment_agreements_job_idx
  on payment_agreements (job_id, created_at desc);

create table if not exists payment_milestones (
  id text primary key,
  agreement_id text not null references payment_agreements(id) on delete cascade,
  label text not null,
  amount integer not null check (amount > 0),
  due_date date,
  note text,
  sort_order integer not null default 0
);

create index if not exists payment_milestones_agreement_idx
  on payment_milestones (agreement_id, sort_order);

create table if not exists invoices (
  id text primary key,
  job_id text not null,
  user_id text not null,
  kind text not null,
  amount integer not null,
  status text not null default 'due',
  paid_at timestamptz,
  milestone_id text references payment_milestones(id),
  provider text,
  provider_reference text
);

create unique index if not exists invoices_milestone_idx
  on invoices (milestone_id)
  where milestone_id is not null;

create unique index if not exists invoices_provider_reference_idx
  on invoices (provider, provider_reference)
  where provider_reference is not null;

create table if not exists receipts (
  id text primary key,
  receipt_no text not null unique,
  invoice_id text not null unique,
  quote_id text,
  job_id text not null,
  user_id text not null,
  kind text not null,
  amount integer not null,
  payment_method text not null,
  payer_name text not null,
  payer_email text,
  payer_phone text,
  issued_by text not null,
  issued_at timestamptz not null default now(),
  status text not null default 'issued',
  snapshot text not null,
  provider text,
  provider_reference text
);

create index if not exists receipts_user_idx on receipts (user_id, issued_at desc);
create index if not exists receipts_job_idx on receipts (job_id, issued_at desc);

create table if not exists offline_payment_reports (
  id text primary key,
  invoice_id text not null references invoices(id) on delete cascade,
  user_id text not null,
  payment_method text not null check (payment_method in ('mpesa', 'bank_transfer', 'cash')),
  transaction_reference text not null,
  reported_amount integer not null check (reported_amount > 0),
  payment_date date not null,
  client_note text,
  status text not null default 'pending_review'
    check (status in ('pending_review', 'confirmed', 'rejected')),
  review_note text,
  reviewed_by text,
  reviewed_at timestamptz,
  created_at timestamptz not null default now()
);

create unique index if not exists offline_payment_reports_reference_idx
  on offline_payment_reports (lower(transaction_reference));

create unique index if not exists offline_payment_reports_pending_invoice_idx
  on offline_payment_reports (invoice_id)
  where status = 'pending_review';

create unique index if not exists offline_payment_reports_confirmed_invoice_idx
  on offline_payment_reports (invoice_id)
  where status = 'confirmed';

create index if not exists offline_payment_reports_review_idx
  on offline_payment_reports (status, created_at desc);

create table if not exists drafts (
  id text primary key,
  job_id text not null,
  title text not null,
  kind text not null,
  status text not null default 'review',
  note text,
  client_feedback text
);

create table if not exists inventory (
  id text primary key,
  name text not null,
  category text not null,
  qty integer not null,
  available integer not null,
  condition text not null default 'ready',
  next_service date
);

create table if not exists crew (
  id text primary key,
  name text not null,
  role text not null,
  call_time text,
  assigned_job_id text,
  status text not null default 'standby'
);

create table if not exists vendors (
  id text primary key,
  name text not null,
  specialty text not null,
  city text not null,
  lead_days integer not null default 7,
  rating numeric not null default 4.8
);

create table if not exists cues (
  id text primary key,
  job_id text not null,
  starts_at text not null,
  title text not null,
  owner text not null,
  kind text not null,
  status text not null default 'pending',
  sort_order integer not null default 0
);

create table if not exists testimonials (
  id text primary key,
  job_id text,
  author text not null,
  company text,
  body text not null,
  requested boolean not null default false,
  captured_at timestamptz
);

create table if not exists mood_matches (
  id text primary key,
  user_id text not null,
  summary text not null,
  package_id text not null,
  rationale text not null,
  created_at timestamptz not null default now()
);

create table if not exists team_invites (
  id text primary key,
  email text not null unique,
  name text not null,
  role text not null,
  access_role text not null default 'crew'
    check (access_role in (
      'content_editor',
      'event_manager',
      'production_manager',
      'finance_manager',
      'crew',
      'auditor'
    )),
  team text not null,
  status text not null default 'Invite sent',
  invited_by text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  token_hash text,
  expires_at timestamptz,
  accepted_at timestamptz,
  revoked_at timestamptz
);

create index if not exists team_invites_status_idx on team_invites (status);
create index if not exists team_invites_email_idx on team_invites (email);

create table if not exists studio_channels (
  id text primary key,
  title text not null,
  job_id text references jobs(id) on delete cascade,
  created_by text,
  created_at timestamptz not null default now()
);

create unique index if not exists studio_channels_general_idx
  on studio_channels ((job_id is null))
  where job_id is null;

create unique index if not exists studio_channels_job_idx
  on studio_channels (job_id)
  where job_id is not null;

insert into studio_channels (id, title, job_id)
values ('general', 'Studio floor', null)
on conflict do nothing;

create table if not exists studio_messages (
  id text primary key,
  channel_id text not null references studio_channels(id) on delete cascade,
  sender_id text not null,
  body text not null,
  reply_to_id text references studio_messages(id) on delete set null,
  created_at timestamptz not null default now(),
  edited_at timestamptz
);

create index if not exists studio_messages_channel_created_idx
  on studio_messages (channel_id, created_at desc);

create table if not exists studio_attachments (
  id text primary key,
  message_id text not null unique references studio_messages(id) on delete cascade,
  file_name text not null,
  content_type text not null,
  byte_size integer not null,
  data bytea not null,
  created_at timestamptz not null default now()
);

create table if not exists studio_message_reactions (
  message_id text not null references studio_messages(id) on delete cascade,
  user_id text not null,
  emoji text not null,
  created_at timestamptz not null default now(),
  primary key (message_id, user_id, emoji)
);

create table if not exists studio_presence (
  user_id text primary key,
  last_seen_at timestamptz not null default now(),
  online_until timestamptz not null
);

create index if not exists studio_presence_online_until_idx
  on studio_presence (online_until);

create table if not exists knowledge_entries (
  id text primary key,
  title text not null,
  content text not null,
  tags text not null default '',
  source_name text not null,
  source_url text,
  source_published_at date,
  source_checked_at date not null default current_date,
  jurisdiction text not null default 'Kenya',
  evidence_type text not null check (
    evidence_type in (
      'official_guidance',
      'practice_reference',
      'company_practice',
      'project_learning',
      'vendor_learning',
      'legislation'
    )
  ),
  visibility text not null default 'internal' check (visibility in ('internal', 'public')),
  status text not null default 'draft' check (status in ('draft', 'approved', 'archived')),
  created_by text,
  anonymized_by text,
  anonymized_at timestamptz,
  reviewed_by text,
  reviewed_at timestamptz,
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  legal_reviewed_by text,
  legal_reviewed_at timestamptz,
  search_vector tsvector generated always as (
    setweight(to_tsvector('simple', coalesce(title, '')), 'A') ||
    setweight(to_tsvector('simple', coalesce(tags, '')), 'A') ||
    setweight(to_tsvector('simple', coalesce(content, '')), 'B')
  ) stored,
  check (
    visibility != 'public'
    or source_url is not null
    or evidence_type in ('company_practice', 'project_learning', 'vendor_learning')
  )
);

create index if not exists knowledge_entries_public_idx
  on knowledge_entries (status, visibility, source_checked_at desc);

create index if not exists knowledge_entries_updated_idx
  on knowledge_entries (updated_at desc);

create index if not exists knowledge_entries_search_idx
  on knowledge_entries using gin (search_vector);

insert into knowledge_entries (
  id, title, content, tags, source_name, source_url, jurisdiction,
  evidence_type, visibility, status, reviewed_by, reviewed_at
) values
(
  'kb-kmd-outdoor-weather',
  'Outdoor events: use current county weather forecasts and warnings',
  'The Kenya Meteorological Department provides daily forecasts, 5-day and 7-day outlooks, county-level forecasts, and warnings for hazards including heavy rainfall, flooding, and strong winds. For an outdoor event, check the relevant county forecast during planning and again close to event day. Agree a wet-weather decision point, covered alternative, safe equipment protection, and a clear way to communicate any change. Forecasts are time-sensitive; this entry is planning guidance, not a forecast.',
  'outdoor,weather,forecast,rain,flooding,wind,garden,venue,event-day,contingency',
  'Kenya Meteorological Department — Weather Forecasting',
  'https://meteo.go.ke/Services/weather-forecasting/',
  'Kenya',
  'official_guidance',
  'public',
  'approved',
  'system-curated',
  now()
),
(
  'kb-kmd-weather-alerts',
  'Outdoor production: monitor official severe-weather alerts',
  'KMD publishes weather warnings and alerts. For outdoor production, assign someone to monitor official updates and agree in advance who can pause setup, protect equipment, move guests, or activate the covered alternative. Do not treat an old alert or forecast as current; check the official warning page and its issue time.',
  'outdoor,weather,alerts,rain,flooding,wind,production,safety,contingency',
  'Kenya Meteorological Department — Weather Warnings',
  'https://meteo.go.ke/weather-warnings/',
  'Kenya',
  'official_guidance',
  'public',
  'approved',
  'system-curated',
  now()
),
(
  'kb-who-all-hazards',
  'Larger gatherings: use an all-hazards planning approach',
  'WHO describes mass-gathering readiness in terms of risk assessment, surveillance and response, emergency and mass-casualty planning, transport procedures, and current health advice. For a larger or higher-complexity event, identify credible hazards before event day, name the people responsible for decisions, confirm how emergency services can reach the venue, and make attendee-facing emergency information easy to find. Scale the plan to the event; this is general public-health guidance, not a substitute for local authority direction.',
  'large-event,high-complexity,risk-assessment,emergency,medical,transport,attendees,health,all-hazards',
  'World Health Organization — Managing health risks during mass gatherings',
  'https://www.who.int/activities/managing-health-risks-during-mass-gatherings',
  'International',
  'official_guidance',
  'public',
  'approved',
  'system-curated',
  now()
),
(
  'kb-hse-event-safety-reference',
  'Event planning: identify the organiser, venue, contractor, and supervisor roles',
  'The UK Health and Safety Executive event-safety resource identifies organisers, contractors, volunteers, venue owners, and supervisors as distinct audiences for event-safety guidance. Use this as a prompt to name responsibilities and handoffs in the production plan. This is UK reference material, not Kenyan law or a statement of Kenyan permit requirements; verify local obligations with the relevant Kenyan authority.',
  'roles,organiser,venue,contractor,supervisor,volunteer,operations,responsibility',
  'UK Health and Safety Executive — Event Safety',
  'https://www.hse.gov.uk/event-safety/',
  'United Kingdom — reference only',
  'practice_reference',
  'public',
  'approved',
  'system-curated',
  now()
),
(
  'kb-studio-venue-survey',
  'Studio checklist: capture venue constraints before locking production scope',
  'Before confirming production scope, record venue access and loading windows, setup and strike timings, available power and its location, permitted rigging or fixing points, service routes, and any restrictions that affect sound, lighting, décor, or guest movement. Confirm the details with the venue rather than assuming them from photos. This is a Randy Production checklist for staff review and should be adapted to the specific venue.',
  'venue,site-survey,access,power,rigging,loading,setup,strike,sound,lighting,decor',
  'Randy Production — proposed venue survey checklist',
  null,
  'Randy Production',
  'company_practice',
  'internal',
  'draft',
  null,
  null
),
(
  'kb-nema-noise-regulations',
  'Amplified sound and social events: NEMA-hosted 2009 noise regulations',
  'The NEMA-hosted Environmental Management and Co-ordination (Noise and Excessive Vibration Pollution) (Control) Regulations, 2009 includes provisions on sound-amplifying equipment (Regulation 8), parties and social events (Regulation 9), and licensing (Regulation 16). The text addresses noise affecting the public and describes licensing conditions for certain sound sources, including some public-address use outside buildings and some sound audible outside buildings at night. This is a pointer to the source text, not a decision that a particular event needs a licence or is compliant. The available copy is dated 2009; confirm whether it has been amended or superseded, check the event and venue circumstances with NEMA and the relevant local authority, and obtain qualified Kenyan legal advice before relying on it.',
  'Kenya,NEMA,noise,amplified-sound,public-address,parties,social-events,licensing,legal',
  'National Environment Management Authority — Environmental Management and Co-ordination (Noise and Excessive Vibration Pollution) (Control) Regulations, 2009',
  'https://nema.go.ke/wp-content/uploads/2024/10/Noise-Regulations.pdf',
  'Kenya — verify amendments and current applicability',
  'legislation',
  'internal',
  'draft',
  null,
  null
)
on conflict (id) do nothing;

create table if not exists knowledge_ai_usage (
  subject_hash text not null,
  bucket_started_at timestamptz not null,
  request_count integer not null check (request_count between 1 and 5),
  primary key (subject_hash, bucket_started_at)
);

create index if not exists knowledge_ai_usage_bucket_idx
  on knowledge_ai_usage (bucket_started_at);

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
  gallery_images jsonb not null default '[]'::jsonb,
  videos jsonb not null default '[]'::jsonb,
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
  check (ends_at is null or (starts_at is not null and ends_at >= starts_at)),
  check (jsonb_typeof(gallery_images) = 'array' and jsonb_typeof(videos) = 'array')
);

create index if not exists studio_events_public_start_idx
  on studio_events (starts_at)
  where status in ('published', 'postponed', 'cancelled');

create index if not exists studio_events_status_start_idx
  on studio_events (status, starts_at);
