import * as SQLite from 'expo-sqlite';
import type { Db, Param } from './db';
import { migrate } from './schema';
import { serialDb } from './serial';

export const DB_NAME = 'kanta.db';

let opened: Promise<Db> | null = null;

async function open(): Promise<Db> {
  const sq = await SQLite.openDatabaseAsync(DB_NAME);
  // The timeout comes first, so switching to WAL waits for the Kotlin service too.
  await sq.execAsync('PRAGMA busy_timeout = 3000; PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');
  const db = serialDb({
    run: async (sql, params: Param[] = []) => {
      await sq.runAsync(sql, params);
    },
    all: (sql, params: Param[] = []) => sq.getAllAsync(sql, params),
    get: async (sql, params: Param[] = []) => (await sq.getFirstAsync(sql, params)) ?? null,
    exec: (sql) => sq.execAsync(sql),
  });
  await migrate(db);
  return db;
}

/** Opens filesDir/SQLite/kanta.db once (WAL, shared with the Kotlin service) and migrates it. */
export function openExpoDb(): Promise<Db> {
  if (!opened) {
    opened = open();
    // A failed open must not be remembered, or Retry could never work.
    opened.catch(() => {
      opened = null;
    });
  }
  return opened;
}
