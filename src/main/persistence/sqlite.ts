import { createRequire } from 'node:module';

export type SqliteStatement = {
  run(...params: unknown[]): unknown;
  get(...params: unknown[]): unknown;
  all(...params: unknown[]): unknown;
};

export type SqliteDatabase = {
  pragma(statement: string): unknown;
  exec(statement: string): unknown;
  prepare(statement: string): SqliteStatement;
  transaction<T extends (...args: never[]) => unknown>(fn: T): T;
  close(): void;
};

type BetterSqliteConstructor = new (filename: string) => SqliteDatabase;

const require = createRequire(import.meta.url);

export const BetterSqlite = require('better-sqlite3') as BetterSqliteConstructor;
