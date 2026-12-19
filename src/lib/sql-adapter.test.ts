import assert from "node:assert/strict";
import { PGlite } from "@electric-sql/pglite";
import { test } from "node:test";
import { toPgliteSql } from "./sql-adapter.ts";

test("PGlite SQL transactions commit, roll back, and reject nesting", async () => {
  const database = new PGlite();
  await database.waitReady;
  const sql = toPgliteSql(database);
  try {
    await sql.query("create table transaction_probe (value text not null)");
    await sql.transaction(async (transaction) => {
      await transaction`insert into transaction_probe (value) values (${"committed"})`;
    });

    await assert.rejects(
      sql.transaction(async (transaction) => {
        await transaction.query("insert into transaction_probe (value) values ($1)", ["rolled back"]);
        throw new Error("force rollback");
      }),
      /force rollback/,
    );
    await assert.rejects(
      sql.transaction((transaction) =>
        transaction.transaction(async () => undefined),
      ),
      /Nested SQL transactions are not supported/,
    );

    const rows = await sql.query<{ value: string }>(
      "select value from transaction_probe order by value",
    );
    assert.deepEqual(rows, [{ value: "committed" }]);
  } finally {
    await database.close();
  }
});
