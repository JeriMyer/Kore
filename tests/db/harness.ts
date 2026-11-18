import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { randomUUID } from "node:crypto";
import pg from "pg";

/**
 * Creates a throwaway database, applies the Supabase stub and every migration,
 * and hands back helpers for running queries as a particular user.
 *
 * Needs TEST_DATABASE_URL pointing at a Postgres server where the user can
 * create databases (scripts/test-db.sh starts one locally if it is unset).
 */
const ADMIN_URL = process.env.TEST_DATABASE_URL;

export type Db = {
  /** Superuser connection to the test database (bypasses RLS). */
  root: pg.Client;
  /** Run fn as a signed-in user inside a transaction that is always rolled back. */
  as: <T>(userId: string | null, fn: (q: Query) => Promise<T>) => Promise<T>;
  close: () => Promise<void>;
};

export type Query = <R extends pg.QueryResultRow = pg.QueryResultRow>(
  sql: string,
  params?: unknown[],
) => Promise<R[]>;

export async function createTestDb(): Promise<Db> {
  if (!ADMIN_URL) {
    throw new Error(
      "TEST_DATABASE_URL is not set. Run `npm run test:db`, which starts a local Postgres for you.",
    );
  }
  const name = `kore_test_${randomUUID().replace(/-/g, "").slice(0, 12)}`;
  const admin = new pg.Client({ connectionString: ADMIN_URL });
  await admin.connect();
  await admin.query(`create database ${name}`);
  await admin.end();

  const url = new URL(ADMIN_URL);
  url.pathname = `/${name}`;
  const root = new pg.Client({ connectionString: url.toString() });
  await root.connect();
  // Keep NOTICEs quiet.
  root.on("notice", () => {});

  const here = new URL(".", import.meta.url).pathname;
  await root.query(readFileSync(join(here, "supabase-stub.sql"), "utf8"));
  const migDir = join(here, "../../supabase/migrations");
  for (const f of readdirSync(migDir).filter((f) => f.endsWith(".sql")).sort()) {
    try {
      await root.query(readFileSync(join(migDir, f), "utf8"));
    } catch (e) {
      throw new Error(`Migration ${f} failed: ${(e as Error).message}`);
    }
  }

  const as: Db["as"] = async (userId, fn) => {
    await root.query("begin");
    try {
      if (userId) {
        await root.query("set local role authenticated");
        await root.query("select set_config('request.jwt.claims', $1, true)", [
          JSON.stringify({ sub: userId, role: "authenticated" }),
        ]);
      } else {
        await root.query("set local role anon");
      }
      // Each statement runs in a savepoint so one refused statement doesn't abort the rest.
      const q: Query = async (sql, params) => {
        await root.query("savepoint q");
        try {
          const r = await root.query(sql, params as unknown[]);
          await root.query("release savepoint q");
          return r.rows;
        } catch (e) {
          await root.query("rollback to savepoint q");
          throw e;
        }
      };
      return await fn(q);
    } finally {
      await root.query("rollback");
    }
  };

  const close = async () => {
    await root.end();
    const a = new pg.Client({ connectionString: ADMIN_URL });
    await a.connect();
    await a.query(`drop database if exists ${name} with (force)`);
    await a.end();
  };

  return { root, as, close };
}

/** Assert a query is refused by Postgres (RLS violation or missing privilege). */
export async function expectDenied(p: Promise<unknown>, match = /row-level security|permission denied/) {
  try {
    await p;
  } catch (e) {
    const msg = (e as Error).message;
    if (match.test(msg)) return msg;
    throw new Error(`Expected denial matching ${match}, got: ${msg}`);
  }
  throw new Error("Expected the query to be denied, but it succeeded");
}
