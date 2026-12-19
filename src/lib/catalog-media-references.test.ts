import assert from "node:assert/strict";
import { PGlite } from "@electric-sql/pglite";
import { test } from "node:test";
import { catalogMediaAssetIsReferenced } from "./catalog-media-references.server.ts";
import { toPgliteSql } from "./sql-adapter.ts";

test("catalog media references include case-insensitive drafts and revision history", async () => {
  const database = new PGlite();
  await database.waitReady;
  const sql = toPgliteSql(database);
  const asset = {
    id: "6aee9a31-e2d6-4d60-a823-288dce67b2fd",
    public_path: "catalog/6aee9a31-e2d6-4d60-a823-288dce67b2fd.webp",
  };
  try {
    await sql.query("create table catalog_stories (draft_content jsonb, published_content jsonb)");
    await sql.query("create table catalog_story_revisions (content jsonb)");
    await sql.query(
      "insert into catalog_stories (draft_content) values ($1::jsonb)",
      [JSON.stringify({ image: `catalog-media://${asset.id.toUpperCase()}` })],
    );
    assert.equal(await catalogMediaAssetIsReferenced(sql, asset), true);

    await sql.query("delete from catalog_stories");
    await sql.query(
      "insert into catalog_story_revisions (content) values ($1::jsonb)",
      [JSON.stringify({ image: `https://cdn.example/${asset.public_path.toUpperCase()}` })],
    );
    assert.equal(await catalogMediaAssetIsReferenced(sql, asset), true);

    await sql.query("delete from catalog_story_revisions");
    assert.equal(await catalogMediaAssetIsReferenced(sql, asset), false);
  } finally {
    await database.close();
  }
});
