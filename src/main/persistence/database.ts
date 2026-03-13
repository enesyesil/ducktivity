import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { runMigrations } from './migrations.js';
import { DucktivityRepositories } from './repositories.js';
import { BetterSqlite, type SqliteDatabase } from './sqlite.js';

export type DucktivityPersistence = {
  database: SqliteDatabase;
  databasePath: string;
  userDataPath: string;
  schemaVersion: number;
  repositories: DucktivityRepositories;
  close(): void;
};

export function createDucktivityPersistence(userDataPath: string): DucktivityPersistence {
  mkdirSync(userDataPath, { recursive: true });

  const databasePath = join(userDataPath, 'ducktivity.sqlite');
  const database = new BetterSqlite(databasePath);

  database.pragma('journal_mode = WAL');
  database.pragma('foreign_keys = ON');

  const schemaVersion = runMigrations(database);
  const repositories = new DucktivityRepositories(database);

  return {
    database,
    databasePath,
    userDataPath,
    schemaVersion,
    repositories,
    close() {
      database.close();
    }
  };
}
