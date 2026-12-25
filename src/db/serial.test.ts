import { expect, test } from 'vitest';
import { migrate } from './schema';
import { openMigratedTestDb, openTestDb } from './testDb';

const pause = () => new Promise((r) => setTimeout(r, 1));
const names = async (db: Awaited<ReturnType<typeof openTestDb>>) =>
  (await db.all<{ v: string }>('SELECT v FROM t ORDER BY rowid')).map((r) => r.v);

async function withTable() {
  const db = openTestDb();
  await db.exec('CREATE TABLE t (v TEXT)');
  return db;
}

test('two transactions at the same time both succeed', async () => {
  const db = await withTable();
  const add = (v: string) =>
    db.tx(async (d) => {
      await d.run('INSERT INTO t VALUES (?)', [`${v}1`]);
      await pause();
      await d.run('INSERT INTO t VALUES (?)', [`${v}2`]);
    });
  await Promise.all([add('a'), add('b')]);
  expect(await names(db)).toEqual(['a1', 'a2', 'b1', 'b2']);
});

test('a failed transaction undoes only its own writes', async () => {
  const db = await withTable();
  const failing = db.tx(async (d) => {
    await d.run("INSERT INTO t VALUES ('lost')");
    await pause();
    throw new Error('stop');
  });
  const other = db.run("INSERT INTO t VALUES ('kept')");
  await expect(failing).rejects.toThrow('stop');
  await other;
  expect(await names(db)).toEqual(['kept']);
});

test('a transaction inside a transaction joins it, and tx returns a value', async () => {
  const db = await withTable();
  const n = await db.tx(async (d) => {
    await d.tx((e) => e.run("INSERT INTO t VALUES ('in')"));
    return 7;
  });
  expect(n).toBe(7);
  await expect(
    db.tx(async (d) => {
      await d.tx((e) => e.run("INSERT INTO t VALUES ('gone')"));
      throw new Error('outer');
    }),
  ).rejects.toThrow('outer');
  expect(await names(db)).toEqual(['in']);
});

test('a migration that fails halfway leaves the old version, and can run again', async () => {
  const db = await openMigratedTestDb();
  const first = ''; // version 1 is already applied
  await expect(migrate(db, [first, 'CREATE TABLE extra (id INTEGER); CREATE TABLE tracks (id INTEGER);'])).rejects.toThrow();
  expect(await db.get('SELECT version FROM schema_version')).toMatchObject({ version: 1 });
  expect(await db.all("SELECT name FROM sqlite_master WHERE name = 'extra'")).toEqual([]);
  await migrate(db, [first, 'CREATE TABLE extra (id INTEGER);']);
  expect(await db.get('SELECT version FROM schema_version')).toMatchObject({ version: 2 });
});
