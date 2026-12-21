alter table profiles
  add column if not exists organization_name text not null default '',
  add column if not exists alternate_phone text not null default '',
  add column if not exists preferred_contact text not null default 'email'
    check (preferred_contact in ('email', 'phone', 'whatsapp')),
  add column if not exists billing_address text not null default '';
