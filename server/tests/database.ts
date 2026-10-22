import { PGlite } from '@electric-sql/pglite';
import type { Database, Connection } from '../src/db/database.js';
import type { QueryResultRow } from 'pg';

// A disposable PostgreSQL engine, entirely separate from the configured Supabase database.
// A connection owns the queue until release, so transactions cannot interleave.
export function testDatabase() {
  const engine = new PGlite();
  let tail = Promise.resolve();
  async function connect(): Promise<Connection> {
    let release!: () => void;
    const prior = tail;
    tail = new Promise<void>((resolve) => {
      release = resolve;
    });
    await prior;
    return { query: direct, release };
  }
  async function direct<T extends QueryResultRow = QueryResultRow>(
    sql: string,
    values?: unknown[],
  ) {
    const result = values ? await engine.query<T>(sql, values) : (await engine.exec(sql)).at(-1);
    return {
      rows: (result?.rows ?? []) as T[],
      rowCount: result?.rows.length || result?.affectedRows || 0,
    };
  }
  const db: Database = {
    connect,
    async query<T extends QueryResultRow = QueryResultRow>(sql: string, values?: unknown[]) {
      const c = await connect();
      try {
        return await c.query<T>(sql, values);
      } finally {
        c.release();
      }
    },
  };
  return { db, close: () => engine.close() };
}
