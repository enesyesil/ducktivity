import type { SqliteDatabase, SqliteStatement } from './sqlite.js';
import { createEmptyEntityCounts, type DocumentPage, type EntityCounts, type FocusArea, type JournalEntry, type MyDuckMessage, type PlannerData, type PomodoroSession, type ProviderConfig, type TaskItem } from '../../shared/models.js';

function booleanToInteger(value: boolean): number {
  return value ? 1 : 0;
}

function integerToBoolean(value: number): boolean {
  return value === 1;
}

function readIdRows(
  database: SqliteDatabase,
  sql: string,
  id: string
): string[] {
  return (database.prepare(sql).all(id) as Array<{ id: string }>).map((row) => row.id);
}

function insertRelationIds(
  insertStatement: SqliteStatement,
  ownerId: string,
  ids: readonly string[]
): void {
  for (const id of ids) {
    insertStatement.run(ownerId, id);
  }
}

function replaceRelationIds(
  database: SqliteDatabase,
  deleteSql: string,
  insertStatement: SqliteStatement,
  ownerId: string,
  ids: readonly string[]
): void {
  database.prepare(deleteSql).run(ownerId);
  insertRelationIds(insertStatement, ownerId, ids);
}

class FocusAreaRepository {
  constructor(private readonly database: SqliteDatabase) {}

  list(): FocusArea[] {
    return (this.database
      .prepare(
        `
          SELECT
            id,
            title,
            subtitle,
            theme_hex AS themeHex,
            long_term_aims AS longTermAims,
            support_patterns AS supportPatterns,
            weekly_rhythm_text AS weeklyRhythmText,
            adaptability_notes AS adaptabilityNotes,
            priority_weight AS priorityWeight,
            status,
            focus_role AS focusRole,
            last_prioritized_at AS lastPrioritizedAt
          FROM focus_areas
          ORDER BY priority_weight DESC, last_prioritized_at DESC, title COLLATE NOCASE ASC
        `
      )
      .all() ?? []) as FocusArea[];
  }

  count(): number {
    return (this.database.prepare('SELECT COUNT(*) AS count FROM focus_areas').get() as { count: number })
      .count;
  }

  getById(id: string): FocusArea | null {
    return (
      (this.database
        .prepare(
          `
            SELECT
              id,
              title,
              subtitle,
              theme_hex AS themeHex,
              long_term_aims AS longTermAims,
              support_patterns AS supportPatterns,
              weekly_rhythm_text AS weeklyRhythmText,
              adaptability_notes AS adaptabilityNotes,
              priority_weight AS priorityWeight,
              status,
              focus_role AS focusRole,
              last_prioritized_at AS lastPrioritizedAt
            FROM focus_areas
            WHERE id = ?
          `
        )
        .get(id) as FocusArea | undefined) ?? null
    );
  }

  insertMany(items: readonly FocusArea[]): void {
    const statement = this.database.prepare(`
      INSERT INTO focus_areas (
        id,
        title,
        subtitle,
        theme_hex,
        long_term_aims,
        support_patterns,
        weekly_rhythm_text,
        adaptability_notes,
        priority_weight,
        status,
        focus_role,
        last_prioritized_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    for (const item of items) {
      statement.run(
        item.id,
        item.title,
        item.subtitle,
        item.themeHex,
        item.longTermAims,
        item.supportPatterns,
        item.weeklyRhythmText,
        item.adaptabilityNotes,
        item.priorityWeight,
        item.status,
        item.focusRole,
        item.lastPrioritizedAt
      );
    }
  }

  create(item: FocusArea): FocusArea {
    this.insertMany([item]);

    return item;
  }

  update(item: FocusArea): FocusArea {
    this.database
      .prepare(
        `
          UPDATE focus_areas
          SET
            title = ?,
            subtitle = ?,
            theme_hex = ?,
            long_term_aims = ?,
            support_patterns = ?,
            weekly_rhythm_text = ?,
            adaptability_notes = ?,
            priority_weight = ?,
            status = ?,
            focus_role = ?,
            last_prioritized_at = ?
          WHERE id = ?
        `
      )
      .run(
        item.title,
        item.subtitle,
        item.themeHex,
        item.longTermAims,
        item.supportPatterns,
        item.weeklyRhythmText,
        item.adaptabilityNotes,
        item.priorityWeight,
        item.status,
        item.focusRole,
        item.lastPrioritizedAt,
        item.id
      );

    return item;
  }

  delete(id: string): void {
    this.database.prepare('DELETE FROM focus_areas WHERE id = ?').run(id);
  }
}

class TaskRepository {
  constructor(private readonly database: SqliteDatabase) {}

  list(): TaskItem[] {
    return ((this.database
      .prepare(
        `
          SELECT
            id,
            title,
            is_completed AS isCompleted,
            target_date AS targetDate,
            focus_area_id AS focusAreaId,
            created_at AS createdAt,
            completed_at AS completedAt,
            notes,
            priority,
            sort_index AS sortIndex
          FROM tasks
          ORDER BY is_completed ASC, sort_index ASC, created_at DESC
        `
      )
      .all() as Array<Omit<TaskItem, 'isCompleted'> & { isCompleted: number }>) ?? []
    ).map((item) => ({
      ...item,
      isCompleted: integerToBoolean(item.isCompleted)
    }));
  }

  count(): number {
    return (this.database.prepare('SELECT COUNT(*) AS count FROM tasks').get() as { count: number }).count;
  }

  getById(id: string): TaskItem | null {
    const item =
      (this.database
        .prepare(
          `
            SELECT
              id,
              title,
              is_completed AS isCompleted,
              target_date AS targetDate,
              focus_area_id AS focusAreaId,
              created_at AS createdAt,
              completed_at AS completedAt,
              notes,
              priority,
              sort_index AS sortIndex
            FROM tasks
            WHERE id = ?
          `
        )
        .get(id) as
        | (Omit<TaskItem, 'isCompleted'> & {
            isCompleted: number;
          })
        | undefined) ?? null;

    if (!item) {
      return null;
    }

    return {
      ...item,
      isCompleted: integerToBoolean(item.isCompleted)
    };
  }

  insertMany(items: readonly TaskItem[]): void {
    const statement = this.database.prepare(`
      INSERT INTO tasks (
        id,
        title,
        is_completed,
        target_date,
        focus_area_id,
        created_at,
        completed_at,
        notes,
        priority,
        sort_index
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    for (const item of items) {
      statement.run(
        item.id,
        item.title,
        booleanToInteger(item.isCompleted),
        item.targetDate,
        item.focusAreaId,
        item.createdAt,
        item.completedAt,
        item.notes,
        item.priority,
        item.sortIndex
      );
    }
  }

  create(item: TaskItem): TaskItem {
    this.insertMany([item]);

    return item;
  }

  update(item: TaskItem): TaskItem {
    this.database
      .prepare(
        `
          UPDATE tasks
          SET
            title = ?,
            is_completed = ?,
            target_date = ?,
            focus_area_id = ?,
            completed_at = ?,
            notes = ?,
            priority = ?,
            sort_index = ?
          WHERE id = ?
        `
      )
      .run(
        item.title,
        booleanToInteger(item.isCompleted),
        item.targetDate,
        item.focusAreaId,
        item.completedAt,
        item.notes,
        item.priority,
        item.sortIndex,
        item.id
      );

    return item;
  }

  delete(id: string): void {
    this.database.prepare('DELETE FROM tasks WHERE id = ?').run(id);
  }
}

class PomodoroSessionRepository {
  constructor(private readonly database: SqliteDatabase) {}

  list(): PomodoroSession[] {
    return (this.database
      .prepare(
        `
          SELECT
            id,
            created_at AS createdAt,
            started_at AS startedAt,
            ended_at AS endedAt,
            phase_started_at AS phaseStartedAt,
            planned_minutes AS plannedMinutes,
            break_minutes AS breakMinutes,
            work_seconds_completed AS workSecondsCompleted,
            break_seconds_completed AS breakSecondsCompleted,
            state,
            notes,
            linked_task_id AS linkedTaskId,
            linked_focus_area_id AS linkedFocusAreaId
          FROM pomodoro_sessions
          ORDER BY created_at DESC
        `
      )
      .all() ?? []) as PomodoroSession[];
  }

  count(): number {
    return (this.database
      .prepare('SELECT COUNT(*) AS count FROM pomodoro_sessions')
      .get() as { count: number }).count;
  }

  getById(id: string): PomodoroSession | null {
    return (
      (this.database
        .prepare(
          `
            SELECT
              id,
              created_at AS createdAt,
              started_at AS startedAt,
              ended_at AS endedAt,
              phase_started_at AS phaseStartedAt,
              planned_minutes AS plannedMinutes,
              break_minutes AS breakMinutes,
              work_seconds_completed AS workSecondsCompleted,
              break_seconds_completed AS breakSecondsCompleted,
              state,
              notes,
              linked_task_id AS linkedTaskId,
              linked_focus_area_id AS linkedFocusAreaId
            FROM pomodoro_sessions
            WHERE id = ?
          `
        )
        .get(id) as PomodoroSession | undefined) ?? null
    );
  }

  insertMany(items: readonly PomodoroSession[]): void {
    const statement = this.database.prepare(`
      INSERT INTO pomodoro_sessions (
        id,
        created_at,
        started_at,
        ended_at,
        phase_started_at,
        planned_minutes,
        break_minutes,
        work_seconds_completed,
        break_seconds_completed,
        state,
        notes,
        linked_task_id,
        linked_focus_area_id
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    for (const item of items) {
      statement.run(
        item.id,
        item.createdAt,
        item.startedAt,
        item.endedAt,
        item.phaseStartedAt,
        item.plannedMinutes,
        item.breakMinutes,
        item.workSecondsCompleted,
        item.breakSecondsCompleted,
        item.state,
        item.notes,
        item.linkedTaskId,
        item.linkedFocusAreaId
      );
    }
  }

  create(item: PomodoroSession): PomodoroSession {
    this.insertMany([item]);

    return item;
  }

  update(item: PomodoroSession): PomodoroSession {
    this.database
      .prepare(
        `
          UPDATE pomodoro_sessions
          SET
            started_at = ?,
            ended_at = ?,
            phase_started_at = ?,
            planned_minutes = ?,
            break_minutes = ?,
            work_seconds_completed = ?,
            break_seconds_completed = ?,
            state = ?,
            notes = ?,
            linked_task_id = ?,
            linked_focus_area_id = ?
          WHERE id = ?
        `
      )
      .run(
        item.startedAt,
        item.endedAt,
        item.phaseStartedAt,
        item.plannedMinutes,
        item.breakMinutes,
        item.workSecondsCompleted,
        item.breakSecondsCompleted,
        item.state,
        item.notes,
        item.linkedTaskId,
        item.linkedFocusAreaId,
        item.id
      );

    return item;
  }

  delete(id: string): void {
    this.database.prepare('DELETE FROM pomodoro_sessions WHERE id = ?').run(id);
  }
}

class JournalEntryRepository {
  constructor(private readonly database: SqliteDatabase) {}

  list(): JournalEntry[] {
    const entries = (this.database
      .prepare(
        `
          SELECT
            id,
            entry_date AS entryDate,
            created_at AS createdAt,
            updated_at AS updatedAt,
            title,
            body_markdown AS bodyMarkdown,
            kind,
            mood_score AS moodScore,
            energy_score AS energyScore,
            generated_by_ai AS generatedByAI
          FROM journal_entries
          ORDER BY entry_date DESC, created_at DESC
        `
      )
      .all() as Array<Omit<JournalEntry, 'generatedByAI' | 'relatedTaskIds' | 'relatedFocusAreaIds' | 'relatedSessionIds'> & { generatedByAI: number }>) ?? [];

    return entries.map((entry) => ({
      ...entry,
      generatedByAI: integerToBoolean(entry.generatedByAI),
      relatedTaskIds: readIdRows(
        this.database,
        'SELECT task_id AS id FROM journal_related_tasks WHERE journal_entry_id = ? ORDER BY rowid ASC',
        entry.id
      ),
      relatedFocusAreaIds: readIdRows(
        this.database,
        'SELECT focus_area_id AS id FROM journal_related_focus_areas WHERE journal_entry_id = ? ORDER BY rowid ASC',
        entry.id
      ),
      relatedSessionIds: readIdRows(
        this.database,
        'SELECT pomodoro_session_id AS id FROM journal_related_sessions WHERE journal_entry_id = ? ORDER BY rowid ASC',
        entry.id
      )
    }));
  }

  count(): number {
    return (this.database
      .prepare('SELECT COUNT(*) AS count FROM journal_entries')
      .get() as { count: number }).count;
  }

  getById(id: string): JournalEntry | null {
    return this.list().find((entry) => entry.id === id) ?? null;
  }

  insertMany(items: readonly JournalEntry[]): void {
    const insertEntry = this.database.prepare(`
      INSERT INTO journal_entries (
        id,
        entry_date,
        created_at,
        updated_at,
        title,
        body_markdown,
        kind,
        mood_score,
        energy_score,
        generated_by_ai
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const insertTaskRelation = this.database.prepare(
      'INSERT INTO journal_related_tasks (journal_entry_id, task_id) VALUES (?, ?)'
    );
    const insertFocusRelation = this.database.prepare(
      'INSERT INTO journal_related_focus_areas (journal_entry_id, focus_area_id) VALUES (?, ?)'
    );
    const insertSessionRelation = this.database.prepare(
      'INSERT INTO journal_related_sessions (journal_entry_id, pomodoro_session_id) VALUES (?, ?)'
    );

    for (const item of items) {
      insertEntry.run(
        item.id,
        item.entryDate,
        item.createdAt,
        item.updatedAt,
        item.title,
        item.bodyMarkdown,
        item.kind,
        item.moodScore,
        item.energyScore,
        booleanToInteger(item.generatedByAI)
      );
      insertRelationIds(insertTaskRelation, item.id, item.relatedTaskIds);
      insertRelationIds(insertFocusRelation, item.id, item.relatedFocusAreaIds);
      insertRelationIds(insertSessionRelation, item.id, item.relatedSessionIds);
    }
  }

  create(item: JournalEntry): JournalEntry {
    this.insertMany([item]);

    return item;
  }

  update(item: JournalEntry): JournalEntry {
    this.database
      .prepare(
        `
          UPDATE journal_entries
          SET
            entry_date = ?,
            updated_at = ?,
            title = ?,
            body_markdown = ?,
            kind = ?,
            mood_score = ?,
            energy_score = ?,
            generated_by_ai = ?
          WHERE id = ?
        `
      )
      .run(
        item.entryDate,
        item.updatedAt,
        item.title,
        item.bodyMarkdown,
        item.kind,
        item.moodScore,
        item.energyScore,
        booleanToInteger(item.generatedByAI),
        item.id
      );

    const insertTaskRelation = this.database.prepare(
      'INSERT INTO journal_related_tasks (journal_entry_id, task_id) VALUES (?, ?)'
    );
    const insertFocusRelation = this.database.prepare(
      'INSERT INTO journal_related_focus_areas (journal_entry_id, focus_area_id) VALUES (?, ?)'
    );
    const insertSessionRelation = this.database.prepare(
      'INSERT INTO journal_related_sessions (journal_entry_id, pomodoro_session_id) VALUES (?, ?)'
    );

    replaceRelationIds(
      this.database,
      'DELETE FROM journal_related_tasks WHERE journal_entry_id = ?',
      insertTaskRelation,
      item.id,
      item.relatedTaskIds
    );
    replaceRelationIds(
      this.database,
      'DELETE FROM journal_related_focus_areas WHERE journal_entry_id = ?',
      insertFocusRelation,
      item.id,
      item.relatedFocusAreaIds
    );
    replaceRelationIds(
      this.database,
      'DELETE FROM journal_related_sessions WHERE journal_entry_id = ?',
      insertSessionRelation,
      item.id,
      item.relatedSessionIds
    );

    return item;
  }

  delete(id: string): void {
    this.database.prepare('DELETE FROM journal_entries WHERE id = ?').run(id);
  }
}

class DocumentPageRepository {
  constructor(private readonly database: SqliteDatabase) {}

  list(): DocumentPage[] {
    const pages = (this.database
      .prepare(
        `
          SELECT
            id,
            created_at AS createdAt,
            updated_at AS updatedAt,
            title,
            body_markdown AS bodyMarkdown,
            kind,
            generated_by_ai AS generatedByAI
          FROM document_pages
          ORDER BY updated_at DESC, created_at DESC
        `
      )
      .all() as Array<Omit<DocumentPage, 'generatedByAI' | 'relatedTaskIds' | 'relatedFocusAreaIds' | 'relatedJournalEntryIds' | 'relatedSessionIds'> & { generatedByAI: number }>) ?? [];

    return pages.map((page) => ({
      ...page,
      generatedByAI: integerToBoolean(page.generatedByAI),
      relatedTaskIds: readIdRows(
        this.database,
        'SELECT task_id AS id FROM document_related_tasks WHERE document_page_id = ? ORDER BY rowid ASC',
        page.id
      ),
      relatedFocusAreaIds: readIdRows(
        this.database,
        'SELECT focus_area_id AS id FROM document_related_focus_areas WHERE document_page_id = ? ORDER BY rowid ASC',
        page.id
      ),
      relatedJournalEntryIds: readIdRows(
        this.database,
        'SELECT journal_entry_id AS id FROM document_related_journal_entries WHERE document_page_id = ? ORDER BY rowid ASC',
        page.id
      ),
      relatedSessionIds: readIdRows(
        this.database,
        'SELECT pomodoro_session_id AS id FROM document_related_sessions WHERE document_page_id = ? ORDER BY rowid ASC',
        page.id
      )
    }));
  }

  count(): number {
    return (this.database
      .prepare('SELECT COUNT(*) AS count FROM document_pages')
      .get() as { count: number }).count;
  }

  getById(id: string): DocumentPage | null {
    return this.list().find((page) => page.id === id) ?? null;
  }

  insertMany(items: readonly DocumentPage[]): void {
    const insertPage = this.database.prepare(`
      INSERT INTO document_pages (
        id,
        created_at,
        updated_at,
        title,
        body_markdown,
        kind,
        generated_by_ai
      ) VALUES (?, ?, ?, ?, ?, ?, ?)
    `);
    const insertTaskRelation = this.database.prepare(
      'INSERT INTO document_related_tasks (document_page_id, task_id) VALUES (?, ?)'
    );
    const insertFocusRelation = this.database.prepare(
      'INSERT INTO document_related_focus_areas (document_page_id, focus_area_id) VALUES (?, ?)'
    );
    const insertJournalRelation = this.database.prepare(
      'INSERT INTO document_related_journal_entries (document_page_id, journal_entry_id) VALUES (?, ?)'
    );
    const insertSessionRelation = this.database.prepare(
      'INSERT INTO document_related_sessions (document_page_id, pomodoro_session_id) VALUES (?, ?)'
    );

    for (const item of items) {
      insertPage.run(
        item.id,
        item.createdAt,
        item.updatedAt,
        item.title,
        item.bodyMarkdown,
        item.kind,
        booleanToInteger(item.generatedByAI)
      );
      insertRelationIds(insertTaskRelation, item.id, item.relatedTaskIds);
      insertRelationIds(insertFocusRelation, item.id, item.relatedFocusAreaIds);
      insertRelationIds(insertJournalRelation, item.id, item.relatedJournalEntryIds);
      insertRelationIds(insertSessionRelation, item.id, item.relatedSessionIds);
    }
  }

  create(item: DocumentPage): DocumentPage {
    this.insertMany([item]);

    return item;
  }

  update(item: DocumentPage): DocumentPage {
    this.database
      .prepare(
        `
          UPDATE document_pages
          SET
            updated_at = ?,
            title = ?,
            body_markdown = ?,
            kind = ?,
            generated_by_ai = ?
          WHERE id = ?
        `
      )
      .run(
        item.updatedAt,
        item.title,
        item.bodyMarkdown,
        item.kind,
        booleanToInteger(item.generatedByAI),
        item.id
      );

    const insertTaskRelation = this.database.prepare(
      'INSERT INTO document_related_tasks (document_page_id, task_id) VALUES (?, ?)'
    );
    const insertFocusRelation = this.database.prepare(
      'INSERT INTO document_related_focus_areas (document_page_id, focus_area_id) VALUES (?, ?)'
    );
    const insertJournalRelation = this.database.prepare(
      'INSERT INTO document_related_journal_entries (document_page_id, journal_entry_id) VALUES (?, ?)'
    );
    const insertSessionRelation = this.database.prepare(
      'INSERT INTO document_related_sessions (document_page_id, pomodoro_session_id) VALUES (?, ?)'
    );

    replaceRelationIds(
      this.database,
      'DELETE FROM document_related_tasks WHERE document_page_id = ?',
      insertTaskRelation,
      item.id,
      item.relatedTaskIds
    );
    replaceRelationIds(
      this.database,
      'DELETE FROM document_related_focus_areas WHERE document_page_id = ?',
      insertFocusRelation,
      item.id,
      item.relatedFocusAreaIds
    );
    replaceRelationIds(
      this.database,
      'DELETE FROM document_related_journal_entries WHERE document_page_id = ?',
      insertJournalRelation,
      item.id,
      item.relatedJournalEntryIds
    );
    replaceRelationIds(
      this.database,
      'DELETE FROM document_related_sessions WHERE document_page_id = ?',
      insertSessionRelation,
      item.id,
      item.relatedSessionIds
    );

    return item;
  }

  delete(id: string): void {
    this.database.prepare('DELETE FROM document_pages WHERE id = ?').run(id);
  }
}

class ProviderConfigRepository {
  constructor(private readonly database: SqliteDatabase) {}

  list(): ProviderConfig[] {
    const configs = (this.database
      .prepare(
        `
          SELECT
            id,
            created_at AS createdAt,
            updated_at AS updatedAt,
            display_name AS displayName,
            provider_type AS providerType,
            base_url AS baseUrl,
            model_name AS modelName,
            enabled,
            api_key_reference AS apiKeyReference
          FROM provider_configs
          ORDER BY updated_at DESC, created_at DESC
        `
      )
      .all() as Array<Omit<ProviderConfig, 'enabled' | 'headersTemplate'> & { enabled: number }>) ?? [];

    return configs.map((config) => ({
      ...config,
      enabled: integerToBoolean(config.enabled),
      headersTemplate: Object.fromEntries(
        (
          this.database
            .prepare(
              `
                SELECT header_name AS headerName, header_value AS headerValue
                FROM provider_headers
                WHERE provider_config_id = ?
                ORDER BY header_name COLLATE NOCASE ASC
              `
            )
            .all(config.id) as Array<{ headerName: string; headerValue: string }>
        ).map((row) => [row.headerName, row.headerValue])
      )
    }));
  }

  count(): number {
    return (this.database
      .prepare('SELECT COUNT(*) AS count FROM provider_configs')
      .get() as { count: number }).count;
  }

  getById(id: string): ProviderConfig | null {
    return this.list().find((provider) => provider.id === id) ?? null;
  }

  insertMany(items: readonly ProviderConfig[]): void {
    const insertConfig = this.database.prepare(`
      INSERT INTO provider_configs (
        id,
        created_at,
        updated_at,
        display_name,
        provider_type,
        base_url,
        model_name,
        enabled,
        api_key_reference
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const insertHeader = this.database.prepare(
      'INSERT INTO provider_headers (provider_config_id, header_name, header_value) VALUES (?, ?, ?)'
    );

    for (const item of items) {
      insertConfig.run(
        item.id,
        item.createdAt,
        item.updatedAt,
        item.displayName,
        item.providerType,
        item.baseUrl,
        item.modelName,
        booleanToInteger(item.enabled),
        item.apiKeyReference
      );

      for (const [headerName, headerValue] of Object.entries(item.headersTemplate)) {
        insertHeader.run(item.id, headerName, headerValue);
      }
    }
  }

  create(item: ProviderConfig): ProviderConfig {
    this.insertMany([item]);

    return item;
  }

  update(item: ProviderConfig): ProviderConfig {
    const updateProvider = this.database.prepare(`
      UPDATE provider_configs
      SET
        updated_at = ?,
        display_name = ?,
        provider_type = ?,
        base_url = ?,
        model_name = ?,
        enabled = ?,
        api_key_reference = ?
      WHERE id = ?
    `);
    const insertHeader = this.database.prepare(
      'INSERT INTO provider_headers (provider_config_id, header_name, header_value) VALUES (?, ?, ?)'
    );

    const update = this.database.transaction(() => {
      updateProvider.run(
        item.updatedAt,
        item.displayName,
        item.providerType,
        item.baseUrl,
        item.modelName,
        booleanToInteger(item.enabled),
        item.apiKeyReference,
        item.id
      );

      this.database.prepare('DELETE FROM provider_headers WHERE provider_config_id = ?').run(item.id);

      for (const [headerName, headerValue] of Object.entries(item.headersTemplate)) {
        insertHeader.run(item.id, headerName, headerValue);
      }
    });

    update();

    return item;
  }

  delete(id: string): void {
    this.database.prepare('DELETE FROM provider_configs WHERE id = ?').run(id);
  }
}

class MyDuckMessageRepository {
  constructor(private readonly database: SqliteDatabase) {}

  list(): MyDuckMessage[] {
    return (this.database
      .prepare(
        `
          SELECT
            id,
            created_at AS createdAt,
            role,
            body,
            proposal_kind AS proposalKind,
            proposal_payload AS proposalPayload,
            applied_at AS appliedAt,
            dismissed_at AS dismissedAt,
            related_section_id AS relatedSectionId
          FROM myduck_messages
          ORDER BY created_at ASC
        `
      )
      .all() ?? []) as MyDuckMessage[];
  }

  count(): number {
    return (this.database
      .prepare('SELECT COUNT(*) AS count FROM myduck_messages')
      .get() as { count: number }).count;
  }

  getById(id: string): MyDuckMessage | null {
    return (
      (this.database
        .prepare(
          `
            SELECT
              id,
              created_at AS createdAt,
              role,
              body,
              proposal_kind AS proposalKind,
              proposal_payload AS proposalPayload,
              applied_at AS appliedAt,
              dismissed_at AS dismissedAt,
              related_section_id AS relatedSectionId
            FROM myduck_messages
            WHERE id = ?
          `
        )
        .get(id) as MyDuckMessage | undefined) ?? null
    );
  }

  insertMany(items: readonly MyDuckMessage[]): void {
    const statement = this.database.prepare(`
      INSERT INTO myduck_messages (
        id,
        created_at,
        role,
        body,
        proposal_kind,
        proposal_payload,
        applied_at,
        dismissed_at,
        related_section_id
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    for (const item of items) {
      statement.run(
        item.id,
        item.createdAt,
        item.role,
        item.body,
        item.proposalKind,
        item.proposalPayload,
        item.appliedAt,
        item.dismissedAt,
        item.relatedSectionId
      );
    }
  }

  create(item: MyDuckMessage): MyDuckMessage {
    this.insertMany([item]);

    return item;
  }

  update(item: MyDuckMessage): MyDuckMessage {
    this.database
      .prepare(
        `
          UPDATE myduck_messages
          SET
            created_at = ?,
            role = ?,
            body = ?,
            proposal_kind = ?,
            proposal_payload = ?,
            applied_at = ?,
            dismissed_at = ?,
            related_section_id = ?
          WHERE id = ?
        `
      )
      .run(
        item.createdAt,
        item.role,
        item.body,
        item.proposalKind,
        item.proposalPayload,
        item.appliedAt,
        item.dismissedAt,
        item.relatedSectionId,
        item.id
      );

    return item;
  }
}

export class DucktivityRepositories {
  readonly focusAreas: FocusAreaRepository;
  readonly tasks: TaskRepository;
  readonly pomodoro: PomodoroSessionRepository;
  readonly journal: JournalEntryRepository;
  readonly docs: DocumentPageRepository;
  readonly providers: ProviderConfigRepository;
  readonly myduck: MyDuckMessageRepository;

  constructor(private readonly database: SqliteDatabase) {
    this.focusAreas = new FocusAreaRepository(database);
    this.tasks = new TaskRepository(database);
    this.pomodoro = new PomodoroSessionRepository(database);
    this.journal = new JournalEntryRepository(database);
    this.docs = new DocumentPageRepository(database);
    this.providers = new ProviderConfigRepository(database);
    this.myduck = new MyDuckMessageRepository(database);
  }

  listPlannerData(): PlannerData {
    return {
      focusAreas: this.focusAreas.list(),
      tasks: this.tasks.list(),
      pomodoroSessions: this.pomodoro.list(),
      journalEntries: this.journal.list(),
      documentPages: this.docs.list(),
      providerConfigs: this.providers.list(),
      myDuckMessages: this.myduck.list()
    };
  }

  transaction<T>(operation: () => T): T {
    return this.database.transaction(operation)();
  }

  countEntities(): EntityCounts {
    return {
      ...createEmptyEntityCounts(),
      focusAreas: this.focusAreas.count(),
      tasks: this.tasks.count(),
      pomodoroSessions: this.pomodoro.count(),
      journalEntries: this.journal.count(),
      documentPages: this.docs.count(),
      providerConfigs: this.providers.count(),
      myDuckMessages: this.myduck.count()
    };
  }

  replacePlannerData(data: PlannerData): void {
    const replaceAll = this.database.transaction(() => {
      this.clearAll();
      this.focusAreas.insertMany(data.focusAreas);
      this.tasks.insertMany(data.tasks);
      this.pomodoro.insertMany(data.pomodoroSessions);
      this.journal.insertMany(data.journalEntries);
      this.docs.insertMany(data.documentPages);
      this.providers.insertMany(data.providerConfigs);
      this.myduck.insertMany(data.myDuckMessages);
    });

    replaceAll();
  }

  clearAll(): void {
    const clearTables = this.database.transaction(() => {
      const deleteStatements = [
        'DELETE FROM document_related_sessions',
        'DELETE FROM document_related_journal_entries',
        'DELETE FROM document_related_focus_areas',
        'DELETE FROM document_related_tasks',
        'DELETE FROM journal_related_sessions',
        'DELETE FROM journal_related_focus_areas',
        'DELETE FROM journal_related_tasks',
        'DELETE FROM myduck_messages',
        'DELETE FROM provider_headers',
        'DELETE FROM provider_configs',
        'DELETE FROM document_pages',
        'DELETE FROM journal_entries',
        'DELETE FROM pomodoro_sessions',
        'DELETE FROM tasks',
        'DELETE FROM focus_areas'
      ];

      for (const statement of deleteStatements) {
        this.database.prepare(statement).run();
      }
    });

    clearTables();
  }
}
