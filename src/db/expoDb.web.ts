import type { Db } from './db';

/**
 * The web preview shows sample data and never opens a database (see useLibrary.init). Without this
 * file the web bundle would pull in expo-sqlite, whose .wasm Metro can't bundle by default.
 */
export function openExpoDb(): Promise<Db> {
  return Promise.reject(new Error('The web preview has no database'));
}
