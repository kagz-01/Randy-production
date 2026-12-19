do $$
declare
  constraint_name text;
begin
  for constraint_name in
    select conname
    from pg_constraint
    where conrelid = 'catalog_media_assets'::regclass
      and contype = 'c'
      and (
        pg_get_constraintdef(oid) like '%status%'
        or pg_get_constraintdef(oid) like '%public_path%'
      )
  loop
    execute format('alter table catalog_media_assets drop constraint %I', constraint_name);
  end loop;
end $$;

alter table catalog_media_assets
  drop constraint if exists catalog_media_assets_status_check;

alter table catalog_media_assets
  add constraint catalog_media_assets_status_check
  check (status in ('uploading', 'staged', 'published', 'rejected', 'deleting'));

alter table catalog_media_assets
  drop constraint if exists catalog_media_assets_public_path_status_check;

alter table catalog_media_assets
  add constraint catalog_media_assets_public_path_status_check
  check (
    status = 'deleting'
    or (status = 'published' and public_path is not null)
    or (status in ('uploading', 'staged', 'rejected') and public_path is null)
  );
