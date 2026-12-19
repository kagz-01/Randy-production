import type { PGlite } from "@electric-sql/pglite";

export interface Sql {
  <T = Record<string, unknown>>(strings: TemplateStringsArray, ...values: unknown[]): Promise<T[]>;
  query<T = Record<string, unknown>>(text: string, params?: unknown[]): Promise<T[]>;
  transaction<T>(callback: (sql: Sql) => Promise<T>): Promise<T>;
}

type Run = <T>(text: string, params: unknown[]) => Promise<T[]>;
type Transaction = <T>(callback: (sql: Sql) => Promise<T>) => Promise<T>;

export function toSql(run: Run, transaction: Transaction): Sql {
  const sql = (async <T = Record<string, unknown>>(
    strings: TemplateStringsArray,
    ...values: unknown[]
  ): Promise<T[]> => {
    let text = strings[0];
    for (let i = 0; i < values.length; i += 1) text += `$${i + 1}${strings[i + 1]}`;
    return run<T>(text, values);
  }) as unknown as Sql;
  sql.query = <T = Record<string, unknown>>(text: string, params: unknown[] = []) =>
    run<T>(text, params);
  sql.transaction = transaction;
  return sql;
}

export function rejectNestedTransaction(): Promise<never> {
  return Promise.reject(new Error("Nested SQL transactions are not supported."));
}

export function toPgliteSql(pg: PGlite): Sql {
  const run: Run = async <T>(text: string, params: unknown[]) => {
    const result = await pg.query<T>(text, params);
    return result.rows;
  };
  return toSql(run, async <T>(callback: (sql: Sql) => Promise<T>) =>
    pg.transaction(async (tx) => {
      const transactionSql = toSql(
        async <Row>(text: string, params: unknown[]) => {
          const result = await tx.query<Row>(text, params);
          return result.rows;
        },
        rejectNestedTransaction,
      );
      return callback(transactionSql);
    }),
  );
}
