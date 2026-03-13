import { populatedPlannerFixture } from '@shared/fixtures/plannerFixtures';
import {
  createDefaultJournalEditorInput,
  createJournalEditorInput,
  filterJournalEntries,
  generateJournalEntry,
  groupJournalEntries,
  makeJournalEntryFromInput,
  makeJournalRecommendation,
  normalizeJournalEditorInput
} from '@shared/journal';

describe('shared journal helpers', () => {
  it('builds, normalizes, and saves journal editor drafts with fallback titles', () => {
    const defaults = createDefaultJournalEditorInput(new Date('2026-03-11T13:00:00.000Z'));

    expect(defaults.kind).toBe('Note');
    expect(defaults.includeMood).toBe(false);

    const normalized = normalizeJournalEditorInput({
      ...defaults,
      title: '  ',
      bodyMarkdown: '  Keep it short.  ',
      kind: 'Daily Reflection',
      includeMood: true,
      moodScore: 6,
      includeEnergy: true,
      energyScore: 0,
      relatedTaskIds: ['task-1', 'task-1']
    });

    expect(normalized).toMatchObject({
      bodyMarkdown: 'Keep it short.',
      moodScore: 5,
      energyScore: 1,
      relatedTaskIds: ['task-1']
    });

    const entry = makeJournalEntryFromInput(
      'entry-1',
      normalized,
      '2026-03-11T13:00:00.000Z',
      '2026-03-11T13:00:00.000Z'
    );

    expect(entry.title).toBe('Daily Reflection - Mar 11, 2026');

    const draft = createJournalEditorInput(entry);
    expect(draft.kind).toBe('Daily Reflection');
    expect(draft.includeMood).toBe(true);
  });

  it('filters and groups entries by scope, search, and day', () => {
    const fixture = populatedPlannerFixture();
    const manual = makeJournalEntryFromInput(
      'entry-2',
      {
        ...createDefaultJournalEditorInput(new Date('2026-03-09T13:00:00.000Z')),
        title: 'Manual note',
        bodyMarkdown: 'Quiet progress.',
        relatedTaskIds: ['9277e33b-694e-4f95-87ef-0c8d54ca0f51']
      },
      '2026-03-09T13:00:00.000Z',
      '2026-03-09T13:00:00.000Z'
    );
    const entries = [...fixture.journalEntries, manual];

    expect(filterJournalEntries(entries, 'Notes', '').map((entry) => entry.title)).toEqual([
      'Manual note'
    ]);
    expect(filterJournalEntries(entries, 'All', 'quiet').length).toBe(2);

    const groups = groupJournalEntries(entries);
    expect(groups).toHaveLength(2);
    expect(groups[0]?.items[0]?.title).toBe('Daily Reflection - Mar 10');
  });

  it('generates deterministic reflections and recommendation states', () => {
    const fixture = populatedPlannerFixture();

    const daily = generateJournalEntry({
      kind: 'Daily Reflection',
      referenceDate: new Date('2026-03-09T12:00:00.000Z'),
      tasks: fixture.tasks,
      focusAreas: fixture.focusAreas,
      sessions: fixture.pomodoroSessions
    });

    expect(daily.title).toBe('Daily Reflection - Mar 9, 2026');
    expect(daily.bodyMarkdown).toContain('# Today');
    expect(daily.bodyMarkdown).toContain('Completed tasks: 1');
    expect(daily.relatedTaskIds).toContain('f2fd06a7-2ff6-4d59-a4b2-f1fd7c2c04eb');
    expect(daily.relatedSessionIds).toContain('a3c6c31c-bd08-484c-bf1a-c76334f20987');

    const weekly = generateJournalEntry({
      kind: 'Weekly Reflection',
      referenceDate: new Date('2026-03-10T12:00:00.000Z'),
      tasks: fixture.tasks,
      focusAreas: fixture.focusAreas,
      sessions: fixture.pomodoroSessions
    });

    expect(weekly.title).toBe('Weekly Reflection - Mar 10, 2026');
    expect(weekly.bodyMarkdown).toContain('# Weekly Reflection');
    expect(weekly.relatedFocusAreaIds).toHaveLength(2);

    expect(
      makeJournalRecommendation({
        entries: [],
        tasks: fixture.tasks,
        focusAreas: fixture.focusAreas,
        sessions: fixture.pomodoroSessions,
        now: new Date('2026-03-11T12:00:00.000Z')
      })
    ).toMatchObject({
      actionId: 'newJournalEntry'
    });

    expect(
      makeJournalRecommendation({
        entries: fixture.journalEntries,
        tasks: fixture.tasks,
        focusAreas: fixture.focusAreas.map((area) =>
          area.id === '4ca98660-ec95-40fc-a0f0-8201dd9e7dd1'
            ? { ...area, longTermAims: '' }
            : area
        ),
        sessions: fixture.pomodoroSessions,
        now: new Date('2026-03-15T12:00:00.000Z')
      })
    ).toMatchObject({
      actionId: 'newJournalEntry'
    });
  });
});
