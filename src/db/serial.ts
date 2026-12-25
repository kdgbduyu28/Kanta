import type { Db, Param, RawDb } from './db';

/**
 * One connection is shared by every screen and by background work (scanning music files, looking
 * up song details). SQLite has one transaction per connection, so without a queue a second BEGIN
 * fails and an unrelated write can be rolled back with somebody else's transaction. Here each
 * query or transaction waits for the one before it.
 */
export function serialDb(raw: RawDb): Db {
  let last: Promise<unknown> = Promise.resolve();
  const queued = <T>(job: () => Promise<T>): Promise<T> => {
    const p = last.then(job);
    last = p.catch(() => undefined);
    return p;
  };

  const inTx: Db = {
    run: (sql, params) => raw.run(sql, params),
    all: (sql, params) => raw.all(sql, params),
    get: (sql, params) => raw.get(sql, params),
    exec: (sql) => raw.exec(sql),
    tx: (fn) => fn(inTx),
  };

  return {
    run: (sql, params) => queued(() => raw.run(sql, params)),
    all: <T>(sql: string, params?: Param[]) => queued(() => raw.all<T>(sql, params)),
    get: <T>(sql: string, params?: Param[]) => queued(() => raw.get<T>(sql, params)),
    exec: (sql) => queued(() => raw.exec(sql)),
    tx: (fn) =>
      queued(async () => {
        // IMMEDIATE: the Kotlin service writes to the same file. Taking the write lock up front waits
        // for it (busy_timeout); upgrading a read to a write halfway through fails at once instead.
        await raw.exec('BEGIN IMMEDIATE');
        try {
          const r = await fn(inTx);
          await raw.exec('COMMIT');
          return r;
        } catch (e) {
          await raw.exec('ROLLBACK').catch(() => undefined);
          throw e;
        }
      }),
  };
}
