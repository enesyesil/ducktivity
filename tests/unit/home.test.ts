import { populatedPlannerFixture } from '@shared/fixtures/plannerFixtures';
import {
  getHomeNextUpTasks,
  getHomeTopFocusAreas,
  makeHomeAnalyticsSnapshot,
  makeHomeRecommendation,
  makeHomeSignals,
  makeHomeSnapshot
} from '@shared/home';

describe('shared home helpers', () => {
  it('builds the populated analytics snapshot and previews deterministically', () => {
    const fixture = populatedPlannerFixture();
    const snapshot = makeHomeSnapshot({
      tasks: fixture.tasks,
      focusAreas: fixture.focusAreas,
      sessions: fixture.pomodoroSessions,
      journalEntries: fixture.journalEntries,
      counts: {
        focusAreas: fixture.focusAreas.length,
        tasks: fixture.tasks.length,
        pomodoroSessions: fixture.pomodoroSessions.length,
        journalEntries: fixture.journalEntries.length,
        documentPages: fixture.documentPages.length,
        providerConfigs: fixture.providerConfigs.length,
        myDuckMessages: fixture.myDuckMessages.length
      },
      now: new Date('2026-03-11T12:00:00.000Z')
    });

    expect(snapshot.analytics).toMatchObject({
      openTasksCount: 1,
      completedTasksCount: 1,
      completedLast7Days: 1,
      overdueTasksCount: 0,
      activeFocusAreasCount: 2,
      areasNeedingSetupCount: 0,
      focusedMinutesLast7Days: 25,
      journalEntriesLast7Days: 1,
      journalStreakDays: 1,
      completionRatePercent: 33,
      moodAverage: 4,
      energyAverage: 3,
      statusTitle: 'The system is stable enough.'
    });

    expect(snapshot.recommendation).toMatchObject({
      actionId: 'openTasks'
    });
    expect(snapshot.nextUpTasks[0]).toMatchObject({
      title: 'Refine the planner shell',
      focusAreaTitle: 'Deep work',
      isOverdue: false
    });
    expect(snapshot.topFocusAreas[0]).toMatchObject({
      title: 'Health',
      openTasksCount: 0,
      needsSetup: false
    });
    expect(snapshot.signals.map((signal) => signal.title)).toEqual([
      'Task pressure is contained',
      'Focus areas have enough structure',
      'Reflection is present'
    ]);
  });

  it('selects the correct warning and recommendation branches for noisy planners', () => {
    const fixture = populatedPlannerFixture();
    const tasks = fixture.tasks.map((task) =>
      task.id === '9277e33b-694e-4f95-87ef-0c8d54ca0f51'
        ? { ...task, targetDate: '2026-03-10T01:00:00.000Z' }
        : task
    );
    const focusAreas = [
      ...fixture.focusAreas,
      {
        ...fixture.focusAreas[0]!,
        id: 'area-3',
        title: 'Relationships',
        priorityWeight: 68
      },
      {
        ...fixture.focusAreas[0]!,
        id: 'area-4',
        title: 'Admin',
        priorityWeight: 60
      }
    ];

    const analytics = makeHomeAnalyticsSnapshot({
      tasks,
      focusAreas,
      sessions: fixture.pomodoroSessions,
      journalEntries: [],
      now: new Date('2026-03-11T12:00:00.000Z')
    });

    expect(analytics.statusTitle).toBe('A few tasks are dragging behind.');
    expect(makeHomeRecommendation(analytics)).toMatchObject({
      actionId: 'openTasks'
    });
    expect(makeHomeSignals(analytics)[0]).toMatchObject({
      tone: 'warning'
    });
  });

  it('orders next-up tasks and top focus areas using the shared planners rules', () => {
    const fixture = populatedPlannerFixture();
    const extraTasks = [
      ...fixture.tasks,
      {
        ...fixture.tasks[0]!,
        id: 'task-3',
        title: 'Schedule recovery block',
        targetDate: '2026-03-11T06:00:00.000Z',
        priority: 'Low' as const,
        sortIndex: 4
      },
      {
        ...fixture.tasks[0]!,
        id: 'task-4',
        title: 'Write review note',
        targetDate: null,
        priority: 'High' as const,
        sortIndex: 2
      }
    ];
    const nextUp = getHomeNextUpTasks(
      extraTasks,
      fixture.focusAreas,
      new Date('2026-03-11T12:00:00.000Z')
    );
    const topAreas = getHomeTopFocusAreas(fixture.focusAreas, extraTasks);

    expect(nextUp.map((task) => task.title)).toEqual([
      'Schedule recovery block',
      'Refine the planner shell',
      'Write review note'
    ]);
    expect(topAreas.map((area) => area.title)).toEqual(['Health', 'Deep work']);
  });
});
