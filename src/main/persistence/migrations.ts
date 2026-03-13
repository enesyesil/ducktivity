import type { SqliteDatabase } from './sqlite.js';

type Migration = {
  version: number;
  statements: string[];
};

const MIGRATIONS: Migration[] = [
  {
    version: 1,
    statements: [
      `
        CREATE TABLE IF NOT EXISTS focus_areas (
          id TEXT PRIMARY KEY,
          title TEXT NOT NULL,
          subtitle TEXT NOT NULL,
          theme_hex TEXT NOT NULL,
          long_term_aims TEXT NOT NULL,
          support_patterns TEXT NOT NULL,
          weekly_rhythm_text TEXT NOT NULL,
          adaptability_notes TEXT NOT NULL,
          priority_weight INTEGER NOT NULL,
          status TEXT NOT NULL,
          focus_role TEXT NOT NULL,
          last_prioritized_at TEXT NOT NULL
        )
      `,
      `
        CREATE TABLE IF NOT EXISTS tasks (
          id TEXT PRIMARY KEY,
          title TEXT NOT NULL,
          is_completed INTEGER NOT NULL,
          target_date TEXT,
          focus_area_id TEXT REFERENCES focus_areas(id) ON DELETE SET NULL,
          created_at TEXT NOT NULL,
          completed_at TEXT,
          notes TEXT NOT NULL,
          priority TEXT NOT NULL,
          sort_index INTEGER NOT NULL
        )
      `,
      `
        CREATE TABLE IF NOT EXISTS pomodoro_sessions (
          id TEXT PRIMARY KEY,
          created_at TEXT NOT NULL,
          started_at TEXT,
          ended_at TEXT,
          phase_started_at TEXT,
          planned_minutes INTEGER NOT NULL,
          break_minutes INTEGER NOT NULL,
          work_seconds_completed INTEGER NOT NULL,
          break_seconds_completed INTEGER NOT NULL,
          state TEXT NOT NULL,
          notes TEXT NOT NULL,
          linked_task_id TEXT REFERENCES tasks(id) ON DELETE SET NULL,
          linked_focus_area_id TEXT REFERENCES focus_areas(id) ON DELETE SET NULL
        )
      `,
      `
        CREATE TABLE IF NOT EXISTS journal_entries (
          id TEXT PRIMARY KEY,
          entry_date TEXT NOT NULL,
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL,
          title TEXT NOT NULL,
          body_markdown TEXT NOT NULL,
          kind TEXT NOT NULL,
          mood_score INTEGER,
          energy_score INTEGER,
          generated_by_ai INTEGER NOT NULL
        )
      `,
      `
        CREATE TABLE IF NOT EXISTS document_pages (
          id TEXT PRIMARY KEY,
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL,
          title TEXT NOT NULL,
          body_markdown TEXT NOT NULL,
          kind TEXT NOT NULL,
          generated_by_ai INTEGER NOT NULL
        )
      `,
      `
        CREATE TABLE IF NOT EXISTS provider_configs (
          id TEXT PRIMARY KEY,
          created_at TEXT NOT NULL,
          updated_at TEXT NOT NULL,
          display_name TEXT NOT NULL,
          provider_type TEXT NOT NULL,
          base_url TEXT NOT NULL,
          model_name TEXT NOT NULL,
          enabled INTEGER NOT NULL,
          api_key_reference TEXT NOT NULL
        )
      `,
      `
        CREATE TABLE IF NOT EXISTS provider_headers (
          provider_config_id TEXT NOT NULL REFERENCES provider_configs(id) ON DELETE CASCADE,
          header_name TEXT NOT NULL,
          header_value TEXT NOT NULL,
          PRIMARY KEY (provider_config_id, header_name)
        )
      `,
      `
        CREATE TABLE IF NOT EXISTS myduck_messages (
          id TEXT PRIMARY KEY,
          created_at TEXT NOT NULL,
          role TEXT NOT NULL,
          body TEXT NOT NULL,
          proposal_kind TEXT,
          proposal_payload TEXT,
          applied_at TEXT,
          dismissed_at TEXT,
          related_section_id TEXT
        )
      `,
      `
        CREATE TABLE IF NOT EXISTS journal_related_tasks (
          journal_entry_id TEXT NOT NULL REFERENCES journal_entries(id) ON DELETE CASCADE,
          task_id TEXT NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
          PRIMARY KEY (journal_entry_id, task_id)
        )
      `,
      `
        CREATE TABLE IF NOT EXISTS journal_related_focus_areas (
          journal_entry_id TEXT NOT NULL REFERENCES journal_entries(id) ON DELETE CASCADE,
          focus_area_id TEXT NOT NULL REFERENCES focus_areas(id) ON DELETE CASCADE,
          PRIMARY KEY (journal_entry_id, focus_area_id)
        )
      `,
      `
        CREATE TABLE IF NOT EXISTS journal_related_sessions (
          journal_entry_id TEXT NOT NULL REFERENCES journal_entries(id) ON DELETE CASCADE,
          pomodoro_session_id TEXT NOT NULL REFERENCES pomodoro_sessions(id) ON DELETE CASCADE,
          PRIMARY KEY (journal_entry_id, pomodoro_session_id)
        )
      `,
      `
        CREATE TABLE IF NOT EXISTS document_related_tasks (
          document_page_id TEXT NOT NULL REFERENCES document_pages(id) ON DELETE CASCADE,
          task_id TEXT NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
          PRIMARY KEY (document_page_id, task_id)
        )
      `,
      `
        CREATE TABLE IF NOT EXISTS document_related_focus_areas (
          document_page_id TEXT NOT NULL REFERENCES document_pages(id) ON DELETE CASCADE,
          focus_area_id TEXT NOT NULL REFERENCES focus_areas(id) ON DELETE CASCADE,
          PRIMARY KEY (document_page_id, focus_area_id)
        )
      `,
      `
        CREATE TABLE IF NOT EXISTS document_related_journal_entries (
          document_page_id TEXT NOT NULL REFERENCES document_pages(id) ON DELETE CASCADE,
          journal_entry_id TEXT NOT NULL REFERENCES journal_entries(id) ON DELETE CASCADE,
          PRIMARY KEY (document_page_id, journal_entry_id)
        )
      `,
      `
        CREATE TABLE IF NOT EXISTS document_related_sessions (
          document_page_id TEXT NOT NULL REFERENCES document_pages(id) ON DELETE CASCADE,
          pomodoro_session_id TEXT NOT NULL REFERENCES pomodoro_sessions(id) ON DELETE CASCADE,
          PRIMARY KEY (document_page_id, pomodoro_session_id)
        )
      `,
      'CREATE INDEX IF NOT EXISTS idx_tasks_focus_area_id ON tasks(focus_area_id)',
      'CREATE INDEX IF NOT EXISTS idx_tasks_created_at ON tasks(created_at)',
      'CREATE INDEX IF NOT EXISTS idx_tasks_completed_at ON tasks(completed_at)',
      'CREATE INDEX IF NOT EXISTS idx_pomodoro_sessions_created_at ON pomodoro_sessions(created_at)',
      'CREATE INDEX IF NOT EXISTS idx_pomodoro_sessions_linked_task_id ON pomodoro_sessions(linked_task_id)',
      'CREATE INDEX IF NOT EXISTS idx_journal_entries_entry_date ON journal_entries(entry_date)',
      'CREATE INDEX IF NOT EXISTS idx_document_pages_updated_at ON document_pages(updated_at)',
      'CREATE INDEX IF NOT EXISTS idx_provider_configs_updated_at ON provider_configs(updated_at)',
      'CREATE INDEX IF NOT EXISTS idx_myduck_messages_created_at ON myduck_messages(created_at)'
    ]
  }
];

function ensureMigrationTable(database: SqliteDatabase): void {
  database.exec(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      version INTEGER PRIMARY KEY,
      applied_at TEXT NOT NULL
    )
  `);
}

export function getCurrentSchemaVersion(database: SqliteDatabase): number {
  ensureMigrationTable(database);
  const row = database
    .prepare('SELECT COALESCE(MAX(version), 0) AS version FROM schema_migrations')
    .get() as { version: number };

  return row.version;
}

export function runMigrations(database: SqliteDatabase): number {
  ensureMigrationTable(database);

  const applyPendingMigrations = database.transaction(() => {
    const currentVersion = getCurrentSchemaVersion(database);
    const pendingMigrations = MIGRATIONS.filter((migration) => migration.version > currentVersion);

    for (const migration of pendingMigrations) {
      for (const statement of migration.statements) {
        database.exec(statement);
      }

      database
        .prepare('INSERT INTO schema_migrations (version, applied_at) VALUES (?, ?)')
        .run(migration.version, new Date().toISOString());
    }
  });

  applyPendingMigrations();

  return getCurrentSchemaVersion(database);
}
