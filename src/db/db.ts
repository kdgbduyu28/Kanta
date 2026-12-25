// Small database interface so the same queries run on expo-sqlite (phone) and node:sqlite (tests).

export type Param = string | number | null;

/** What a SQLite driver provides; serialDb() turns it into a Db. */
export interface RawDb {
  run(sql: string, params?: Param[]): Promise<void>;
  all<T>(sql: string, params?: Param[]): Promise<T[]>;
  get<T>(sql: string, params?: Param[]): Promise<T | null>;
  /** Runs a script of several statements (migrations). */
  exec(sql: string): Promise<void>;
}

export interface Db extends RawDb {
  /**
   * Runs fn inside one transaction. Use the Db passed to fn for every query in it: the outer
   * one waits for the transaction to finish. A tx inside a tx joins it.
   */
  tx<T>(fn: (d: Db) => Promise<T>): Promise<T>;
}

export const bool = (v: boolean) => (v ? 1 : 0);
