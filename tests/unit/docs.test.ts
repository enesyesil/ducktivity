import { populatedPlannerFixture } from '@shared/fixtures/plannerFixtures';
import {
  createDefaultDocumentEditorInput,
  createDocumentEditorInput,
  filterDocumentPages,
  generateDocumentPage,
  makeDocsRecommendation,
  makeDocumentFallbackTitle,
  makeDocumentPageFromInput,
  normalizeDocumentEditorInput
} from '@shared/docs';

describe('shared docs helpers', () => {
  it('builds, normalizes, and saves document editor drafts with fallback titles', () => {
    const defaults = createDefaultDocumentEditorInput();
    expect(defaults.kind).toBe('Note');

    const normalized = normalizeDocumentEditorInput({
      ...defaults,
      title: '  ',
      bodyMarkdown: '  Keep it specific.  ',
      kind: 'Plan',
      relatedTaskIds: ['task-1', 'task-1']
    });

    expect(normalized).toMatchObject({
      bodyMarkdown: 'Keep it specific.',
      relatedTaskIds: ['task-1']
    });
    expect(makeDocumentFallbackTitle('Plan')).toBe('Plan');

    const page = makeDocumentPageFromInput(
      'page-1',
      normalized,
      '2026-03-11T13:00:00.000Z',
      '2026-03-11T13:00:00.000Z'
    );

    expect(page.title).toBe('Plan');

    const draft = createDocumentEditorInput(page);
    expect(draft.kind).toBe('Plan');
  });

  it('filters document pages by scope, kind, and search', () => {
    const fixture = populatedPlannerFixture();
    const manual = makeDocumentPageFromInput(
      'page-2',
      {
        ...createDefaultDocumentEditorInput(),
        title: 'Manual note',
        bodyMarkdown: 'Archive the calm system.',
        kind: 'Note'
      },
      '2026-03-11T13:00:00.000Z',
      '2026-03-11T13:00:00.000Z'
    );
    const pages = [...fixture.documentPages, manual];

    expect(filterDocumentPages(pages, 'Notes', null, '').map((page) => page.title)).toEqual([
      'Manual note'
    ]);
    expect(filterDocumentPages(pages, 'All', 'Weekly Review', '').map((page) => page.title)).toEqual([
      'Weekly Review'
    ]);
    expect(filterDocumentPages(pages, 'All', null, 'archive')).toHaveLength(1);
  });

  it('generates deterministic document kinds and recommendation states', () => {
    const fixture = populatedPlannerFixture();
    const referenceDate = new Date('2026-03-10T12:00:00.000Z');

    const daily = generateDocumentPage({
      kind: 'Daily Summary',
      referenceDate,
      tasks: fixture.tasks,
      focusAreas: fixture.focusAreas,
      sessions: fixture.pomodoroSessions,
      journalEntries: fixture.journalEntries
    });
    expect(daily.title).toBe('Daily Summary - Mar 10, 2026');
    expect(daily.bodyMarkdown).toContain('# Daily Summary');

    const weekly = generateDocumentPage({
      kind: 'Weekly Review',
      referenceDate,
      tasks: fixture.tasks,
      focusAreas: fixture.focusAreas,
      sessions: fixture.pomodoroSessions,
      journalEntries: fixture.journalEntries
    });
    expect(weekly.bodyMarkdown).toContain('## Journal signals');

    const brief = generateDocumentPage({
      kind: 'Focus Brief',
      referenceDate,
      tasks: fixture.tasks,
      focusAreas: fixture.focusAreas,
      sessions: fixture.pomodoroSessions,
      journalEntries: fixture.journalEntries
    });
    expect(brief.title).toBe('Focus Brief - Health');

    const snapshot = generateDocumentPage({
      kind: 'Life Snapshot',
      referenceDate,
      tasks: fixture.tasks,
      focusAreas: fixture.focusAreas,
      sessions: fixture.pomodoroSessions,
      journalEntries: fixture.journalEntries
    });
    expect(snapshot.bodyMarkdown).toContain('# Life Snapshot');

    expect(
      makeDocsRecommendation({
        pages: [],
        journalEntries: fixture.journalEntries,
        tasks: fixture.tasks,
        focusAreas: fixture.focusAreas,
        now: new Date('2026-03-11T12:00:00.000Z')
      })
    ).toMatchObject({
      actionId: 'newDocument'
    });

    expect(
      makeDocsRecommendation({
        pages: [manualize(fixture.documentPages[0]!)],
        journalEntries: fixture.journalEntries,
        tasks: fixture.tasks,
        focusAreas: fixture.focusAreas,
        now: new Date('2026-03-11T12:00:00.000Z')
      })
    ).toMatchObject({
      actionId: 'generateWeeklyReview'
    });
  });
});

function manualize(page: ReturnType<typeof populatedPlannerFixture>['documentPages'][number]) {
  return {
    ...page,
    kind: 'Note' as const,
    title: 'Manual note'
  };
}
