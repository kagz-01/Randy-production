import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { PGlite } from "@electric-sql/pglite";
import { test } from "node:test";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const migrationsDir = join(root, "migrations");

test("schema.sql bootstraps the complete database idempotently", async () => {
  const db = new PGlite();
  await db.waitReady;
  try {
    const schema = await readFile(join(migrationsDir, "schema.sql"), "utf8");
    await db.exec(schema);
    await db.exec(schema);

    const tables = await db.query(
      `select table_name from information_schema.tables
       where table_schema = 'public' and table_type = 'BASE TABLE'`,
    );
    const tableNames = new Set(tables.rows.map((row) => row.table_name));
    for (const name of [
      "user",
      "session",
      "account",
      "verification",
      "profiles",
      "admin_role_assignments",
      "admin_audit_log",
      "catalog_stories",
      "catalog_seed_state",
      "catalog_story_revisions",
      "catalog_media_assets",
      "public_enquiries",
      "jobs",
      "quotes",
      "invoices",
      "receipts",
      "offline_payment_reports",
      "payment_agreements",
      "payment_milestones",
      "team_invites",
      "studio_channels",
      "studio_messages",
      "studio_attachments",
      "studio_message_reactions",
      "studio_presence",
      "knowledge_entries",
      "knowledge_ai_usage",
      "studio_events",
    ]) {
      assert.ok(tableNames.has(name), `missing table ${name}`);
    }

    for (const [table, column] of [
      ["quotes", "venue_type"],
      ["profiles", "avatar_data"],
      ["team_invites", "access_role"],
      ["receipts", "provider_reference"],
      ["knowledge_entries", "search_vector"],
    ]) {
      const result = await db.query(
        `select 1 from information_schema.columns
         where table_schema = 'public' and table_name = $1 and column_name = $2`,
        [table, column],
      );
      assert.equal(result.rows.length, 1, `missing column ${table}.${column}`);
    }

    const channel = await db.query("select title from studio_channels where id = 'general'");
    assert.equal(channel.rows[0]?.title, "Studio floor");
    const knowledge = await db.query("select count(*)::int as count from knowledge_entries");
    assert.equal(knowledge.rows[0].count, 6);
  } finally {
    await db.close();
  }
});

test("studio event migration creates and indexes the event table idempotently", async () => {
  const db = new PGlite();
  await db.waitReady;
  try {
    const migration = await readFile(join(migrationsDir, "0001_studio_events.sql"), "utf8");
    await db.exec(migration);
    await db.exec(migration);
    const mediaMigration = await readFile(
      join(migrationsDir, "0010_studio_event_media.sql"),
      "utf8",
    );
    await db.exec(mediaMigration);
    await db.exec(mediaMigration);

    const columns = await db.query(
      `select column_name from information_schema.columns
       where table_schema = 'public' and table_name = 'studio_events'`,
    );
    const columnNames = new Set(columns.rows.map((row) => row.column_name));
    for (const column of [
      "title",
      "category",
      "description",
      "programme",
      "starts_at",
      "partner_url",
      "ticket_provider_name",
      "ticket_url",
      "gallery_images",
      "videos",
      "status",
    ]) {
      assert.ok(columnNames.has(column), `missing studio_events.${column}`);
    }

    const indexes = await db.query(
      `select indexname from pg_indexes where schemaname = 'public' and tablename = 'studio_events'`,
    );
    assert.ok(indexes.rows.some((row) => row.indexname === "studio_events_public_start_idx"));

    await db.query(
      `insert into studio_events (id, slug, title, created_by)
       values ('event_1', 'event-one', 'Event one', 'admin_1')`,
    );
    const mediaDefaults = await db.query(
      `select gallery_images, videos from studio_events where id = 'event_1'`,
    );
    assert.deepEqual(mediaDefaults.rows[0], { gallery_images: [], videos: [] });
    await assert.rejects(
      db.query(`update studio_events set gallery_images = '{}'::jsonb where id = 'event_1'`),
      /studio_events_media_arrays_check/i,
    );
  } finally {
    await db.close();
  }
});

test("admin roles migration creates role assignments and audit history idempotently", async () => {
  const db = new PGlite();
  await db.waitReady;
  try {
    await db.exec(`
      create table profiles (user_id text primary key, role text not null);
      create table team_invites (
        id text primary key,
        email text,
        name text,
        role text,
        team text,
        status text,
        invited_by text,
        token_hash text,
        expires_at timestamptz,
        accepted_at timestamptz,
        revoked_at timestamptz,
        updated_at timestamptz
      );
      insert into profiles (user_id, role) values ('existing-staff', 'staff');
      insert into team_invites (id, email) values ('existing-invite', 'existing@example.invalid');
    `);
    const migration = await readFile(join(migrationsDir, "0002_admin_roles.sql"), "utf8");
    await db.exec(migration);
    await db.exec(migration);

    const roleColumns = await db.query(
      `select column_name from information_schema.columns
       where table_schema = 'public' and table_name = 'admin_role_assignments'`,
    );
    const roleColumnNames = new Set(roleColumns.rows.map((row) => row.column_name));
    for (const column of ["role", "user_id", "granted_by"]) {
      assert.ok(roleColumnNames.has(column), `missing admin_role_assignments.${column}`);
    }
    const legacyRole = await db.query(
      "select role from admin_role_assignments where user_id = 'existing-staff'",
    );
    assert.equal(legacyRole.rows[0]?.role, "production_manager");
    const legacyInvite = await db.query(
      "select access_role from team_invites where id = 'existing-invite'",
    );
    assert.equal(legacyInvite.rows[0]?.access_role, "production_manager");
    await db.query(
      "insert into team_invites (id, email) values ('new-invite', 'new@example.invalid')",
    );
    const newInvite = await db.query(
      "select access_role from team_invites where id = 'new-invite'",
    );
    assert.equal(newInvite.rows[0]?.access_role, "crew");

    const inviteColumns = await db.query(
      `select column_name from information_schema.columns
       where table_schema = 'public' and table_name = 'team_invites'`,
    );
    assert.ok(
      inviteColumns.rows.some((row) => row.column_name === "access_role"),
      "missing team_invites.access_role",
    );

    const indexes = await db.query(
      `select indexname from pg_indexes where schemaname = 'public' and tablename = 'admin_role_assignments'`,
    );
    assert.ok(indexes.rows.some((row) => row.indexname === "admin_role_assignments_role_idx"));

    const auditIndexes = await db.query(
      `select indexname from pg_indexes where schemaname = 'public' and tablename = 'admin_audit_log'`,
    );
    assert.ok(auditIndexes.rows.some((row) => row.indexname === "admin_audit_log_created_idx"));
  } finally {
    await db.close();
  }
});

test("catalog CMS migration creates draft, publish, and revision storage idempotently", async () => {
  const db = new PGlite();
  await db.waitReady;
  try {
    await db.exec("create table profiles (user_id text primary key)");
    const migration = await readFile(join(migrationsDir, "0003_catalog_cms.sql"), "utf8");
    await db.exec(migration);
    await db.exec(migration);

    const tables = await db.query(
      `select table_name from information_schema.tables
       where table_schema = 'public' and table_type = 'BASE TABLE'`,
    );
    const tableNames = new Set(tables.rows.map((row) => row.table_name));
    for (const table of ["catalog_stories", "catalog_seed_state", "catalog_story_revisions"]) {
      assert.ok(tableNames.has(table), `missing table ${table}`);
    }

    const indexes = await db.query(
      `select indexname from pg_indexes
       where schemaname = 'public' and tablename = 'catalog_story_revisions'`,
    );
    assert.ok(indexes.rows.some((row) => row.indexname === "catalog_story_revisions_history_idx"));

    await db.query(
      `insert into catalog_stories (id, slug, status, published_content)
       values ('test-story', 'test-story', 'published', '{}'::jsonb)`,
    );
    await assert.rejects(
      db.query(
        `insert into catalog_stories (id, slug, status)
         values ('invalid-story', 'invalid-story', 'published')`,
      ),
      /check constraint/i,
    );
  } finally {
    await db.close();
  }
});

test("catalog media migration tracks private uploads and public promotion idempotently", async () => {
  const db = new PGlite();
  await db.waitReady;
  try {
    await db.exec("create table profiles (user_id text primary key)");
    const migration = await readFile(join(migrationsDir, "0004_catalog_media_assets.sql"), "utf8");
    await db.exec(migration);
    await db.exec(migration);
    const deletionMigration = await readFile(
      join(migrationsDir, "0005_catalog_media_deletion.sql"),
      "utf8",
    );
    await db.exec(deletionMigration);
    await db.exec(deletionMigration);

    const columns = await db.query(
      `select column_name from information_schema.columns
       where table_schema = 'public' and table_name = 'catalog_media_assets'`,
    );
    const columnNames = new Set(columns.rows.map((row) => row.column_name));
    for (const column of [
      "created_by",
      "original_name",
      "content_type",
      "byte_size",
      "staging_path",
      "public_path",
      "status",
    ]) {
      assert.ok(columnNames.has(column), `missing catalog_media_assets.${column}`);
    }

    await assert.rejects(
      db.query(
        `insert into catalog_media_assets
         (id, created_by, original_name, content_type, byte_size, staging_path)
         values ('6aee9a31-e2d6-4d60-a823-288dce67b2fd', 'editor', 'fake.svg',
           'image/svg+xml', 32, 'staging/fake.svg')`,
      ),
    );
    await db.query("insert into profiles (user_id) values ('editor')");
    await db.query(
      `insert into catalog_media_assets
       (id, created_by, original_name, content_type, byte_size, staging_path)
       values ('6aee9a31-e2d6-4d60-a823-288dce67b2fd', 'editor', 'cover.webp',
         'image/webp', 32, 'staging/6aee9a31-e2d6-4d60-a823-288dce67b2fd.webp')`,
    );
    await assert.rejects(
      db.query(
        `update catalog_media_assets set status = 'published'
         where id = '6aee9a31-e2d6-4d60-a823-288dce67b2fd'`,
      ),
      /check constraint/i,
    );
    await db.query(
      `update catalog_media_assets
       set status = 'published', public_path = 'catalog/cover.webp'
       where id = '6aee9a31-e2d6-4d60-a823-288dce67b2fd'`,
    );
    await db.query(
      `update catalog_media_assets set status = 'deleting'
       where id = '6aee9a31-e2d6-4d60-a823-288dce67b2fd'`,
    );
    const deletingAsset = await db.query(
      `select status, public_path from catalog_media_assets
       where id = '6aee9a31-e2d6-4d60-a823-288dce67b2fd'`,
    );
    assert.equal(deletingAsset.rows[0].status, "deleting");
    assert.equal(deletingAsset.rows[0].public_path, "catalog/cover.webp");
  } finally {
    await db.close();
  }
});

test("homepage CMS migration creates singleton content and publish revisions", async () => {
  const db = new PGlite();
  await db.waitReady;
  try {
    await db.exec("create table profiles (user_id text primary key)");
    await db.exec("insert into profiles (user_id) values ('editor')");
    const migration = await readFile(join(migrationsDir, "0006_homepage_cms.sql"), "utf8");
    await db.exec(migration);
    await db.exec(migration);

    await db.query(
      `insert into homepage_content (id, draft_content, updated_by)
       values (true, '{"heroTitle":"Draft"}'::jsonb, 'editor')`,
    );
    await assert.rejects(
      db.query(
        `insert into homepage_content (id, draft_content)
         values (false, '{}'::jsonb)`,
      ),
      /check constraint/i,
    );
    await db.query(
      `insert into homepage_content_revisions (content, action, actor_user_id)
       values ('{"heroTitle":"Published"}'::jsonb, 'publish', 'editor')`,
    );
  } finally {
    await db.close();
  }
});

test("public enquiry migration supports enquiry and proposal handoff states", async () => {
  const db = new PGlite();
  await db.waitReady;
  try {
    await db.exec("create table profiles (user_id text primary key)");
    await db.exec("create table jobs (id text primary key)");
    await db.exec("create table quotes (id text primary key)");
    await db.exec("insert into profiles (user_id) values ('staff-user')");
    const migration = await readFile(join(migrationsDir, "0007_public_enquiries.sql"), "utf8");
    await db.exec(migration);
    await db.exec(migration);

    await db.query(
      `insert into public_enquiries
       (id, client_name, email, event_type, guests, tier, venue_type, services,
        estimated_amount, breakdown)
       values (
        'enq_test', 'Nia Client', 'nia@example.com', 'wedding', 150, 'floor',
        'hall', 'stage,sound,decor', 350000, '[{"label":"Production","amount":350000}]'::jsonb
       )`,
    );
    await db.query(
      `update public_enquiries
       set status = 'availability_confirmed',
           reviewed_by = 'staff-user',
           availability_confirmed_at = now()
       where id = 'enq_test'`,
    );
    const enquiry = await db.query(
      `select status, email, availability_confirmed_at
       from public_enquiries where id = 'enq_test'`,
    );
    assert.equal(enquiry.rows[0].status, "availability_confirmed");
    assert.equal(enquiry.rows[0].email, "nia@example.com");
    assert.ok(enquiry.rows[0].availability_confirmed_at);

    await assert.rejects(
      db.query(
        `insert into public_enquiries
         (id, client_name, event_type, guests, tier, venue_type, services, estimated_amount)
         values ('enq_invalid', 'Missing Contact', 'wedding', 150, 'floor', 'hall', 'stage', 350000)`,
      ),
      /check constraint/i,
    );
  } finally {
    await db.close();
  }
});

test("quick service enquiry migration separates simple requests from events", async () => {
  const db = new PGlite();
  await db.waitReady;
  try {
    await db.exec("create table profiles (user_id text primary key)");
    await db.exec("create table jobs (id text primary key)");
    await db.exec("create table quotes (id text primary key)");
    await db.exec(
      `create table public_enquiries (
        id text primary key,
        client_name text not null,
        email text,
        phone text,
        event_type text not null,
        guests integer not null,
        tier text not null,
        venue_type text not null,
        services text not null,
        venue text,
        event_date date,
        title text,
        message text,
        estimated_amount integer not null,
        breakdown jsonb not null default '[]'::jsonb,
        status text not null default 'new',
        owner_user_id text,
        job_id text,
        quote_id text,
        staff_notes text,
        reviewed_by text,
        reviewed_at timestamptz,
        availability_confirmed_at timestamptz,
        created_at timestamptz not null default now(),
        updated_at timestamptz not null default now()
      )`,
    );
    const migration = await readFile(
      join(migrationsDir, "0008_quick_service_enquiries.sql"),
      "utf8",
    );
    await db.exec(migration);
    await db.exec(migration);

    await db.query(
      `insert into public_enquiries
       (id, client_name, email, event_type, guests, tier, venue_type, services,
        estimated_amount, request_type, quick_service)
       values ('quick_1', 'Mia', 'mia@example.com', 'film', 1, 'signal', 'studio',
        'film', 0, 'quick_service', 'Photo shoot')`,
    );
    const result = await db.query(
      `select request_type, quick_service from public_enquiries where id = 'quick_1'`,
    );
    assert.equal(result.rows[0].request_type, "quick_service");
    assert.equal(result.rows[0].quick_service, "Photo shoot");

    await assert.rejects(
      db.query(
        `insert into public_enquiries
         (id, client_name, email, event_type, guests, tier, venue_type, services,
          estimated_amount, request_type)
         values ('invalid_1', 'Mia', 'mia@example.com', 'film', 1, 'signal',
          'studio', 'film', 0, 'not_supported')`,
      ),
      /check constraint/i,
    );
  } finally {
    await db.close();
  }
});

test("client profile migration adds operational contact fields idempotently", async () => {
  const db = new PGlite();
  await db.waitReady;
  try {
    await db.exec(
      `create table profiles (
        user_id text primary key,
        display_name text,
        phone text not null default '',
        bio text not null default ''
      )`,
    );
    const migration = await readFile(join(migrationsDir, "0009_client_profile_fields.sql"), "utf8");
    await db.exec(migration);
    await db.exec(migration);

    await db.query(
      `insert into profiles (
        user_id, display_name, organization_name, alternate_phone,
        preferred_contact, billing_address
      ) values (
        'client_1', 'Mia Client', 'Mia Events Ltd', '+254700000000',
        'whatsapp', 'Nairobi, Kenya'
      )`,
    );
    const profile = await db.query(
      `select organization_name, alternate_phone, preferred_contact, billing_address
       from profiles where user_id = 'client_1'`,
    );
    assert.equal(profile.rows[0].organization_name, "Mia Events Ltd");
    assert.equal(profile.rows[0].preferred_contact, "whatsapp");

    await assert.rejects(
      db.query(
        `update profiles set preferred_contact = 'carrier_pigeon'
         where user_id = 'client_1'`,
      ),
      /check constraint/i,
    );
  } finally {
    await db.close();
  }
});
