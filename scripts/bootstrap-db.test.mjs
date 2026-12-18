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
      "status",
    ]) {
      assert.ok(columnNames.has(column), `missing studio_events.${column}`);
    }

    const indexes = await db.query(
      `select indexname from pg_indexes where schemaname = 'public' and tablename = 'studio_events'`,
    );
    assert.ok(indexes.rows.some((row) => row.indexname === "studio_events_public_start_idx"));
  } finally {
    await db.close();
  }
});
