import {
  buildTaskCalendarDay,
  buildTaskCalendarMonth,
  buildTaskCalendarWeek,
  createDefaultTaskEditorInput,
  createTaskEditorInput,
  getScheduledOpenTasks,
  getTemporalUnscheduledTasks,
  getUnscheduledOpenTasks,
  isTaskEditorSaveDisabled,
  isTaskOverdue,
  makeTasksRecommendation,
  normalizeTaskEditorInput,
  taskCompletedSort,
  taskPlanningSort
} from '@shared/tasks';
import { populatedPlannerFixture } from '@shared/fixtures/plannerFixtures';

describe('task logic', () => {
  it('matches the current planning and completed sort rules', () => {
    const fixture = populatedPlannerFixture();
    const [openTask, completedTask] = fixture.tasks;

    if (!openTask || !completedTask) {
      throw new Error('Expected the populated fixture to include two tasks.');
    }

    const orderedOpen = [
      { ...openTask, id: 'low-later', title: 'Admin sweep', priority: 'Low', targetDate: null, sortIndex: 3 },
      { ...openTask, id: 'high-now', title: 'Deep work block', priority: 'High', targetDate: '2026-03-10T05:00:00.000Z', sortIndex: 2 },
      { ...openTask, id: 'medium', title: 'Inbox cleanup', priority: 'Medium', targetDate: null, sortIndex: 1 }
    ].sort(taskPlanningSort);

    expect(orderedOpen.map((task) => task.title)).toEqual([
      'Deep work block',
      'Inbox cleanup',
      'Admin sweep'
    ]);

    const orderedCompleted = [
      { ...completedTask, id: 'older', title: 'Archive old notes', completedAt: '2026-03-08T16:00:00.000Z' },
      { ...completedTask, id: 'newer', title: 'Book the next physio check-in', completedAt: '2026-03-09T16:00:00.000Z' }
    ].sort(taskCompletedSort);

    expect(orderedCompleted.map((task) => task.id)).toEqual(['newer', 'older']);
  });

  it('uses the current editor defaults and normalization', () => {
    const defaultDraft = createDefaultTaskEditorInput(new Date('2026-03-10T16:30:00.000Z'));

    expect(defaultDraft).toEqual({
      title: '',
      notes: '',
      priority: 'Medium',
      hasDueDate: false,
      targetDate: '2026-03-10T04:00:00.000Z',
      selectedFocusAreaId: null
    });
    expect(isTaskEditorSaveDisabled(defaultDraft)).toBe(true);

    expect(
      normalizeTaskEditorInput({
        ...defaultDraft,
        title: '  Refine the planner shell  ',
        notes: '  Keep the visual rhythm quiet.  '
      })
    ).toMatchObject({
      title: 'Refine the planner shell',
      notes: 'Keep the visual rhythm quiet.'
    });

    expect(createTaskEditorInput(populatedPlannerFixture().tasks[0])).toMatchObject({
      title: 'Refine the planner shell',
      priority: 'High',
      selectedFocusAreaId: '5a70d925-e978-4fbb-a9b9-baf74ddaa274'
    });
  });

  it('keeps recommendation branches intact', () => {
    const fixture = populatedPlannerFixture();
    const openTask = fixture.tasks[0];

    if (!openTask) {
      throw new Error('Expected the populated fixture to include an open task.');
    }

    expect(
      makeTasksRecommendation({
        tasks: [],
        selectedFocusAreaId: null,
        hasActivePomodoro: false
      })
    ).toMatchObject({
      actionId: 'newTask'
    });

    expect(
      makeTasksRecommendation({
        tasks: [{ ...openTask, targetDate: '2026-03-09T05:00:00.000Z' }],
        selectedFocusAreaId: null,
        hasActivePomodoro: false,
        now: new Date('2026-03-10T16:30:00.000Z')
      })
    ).toMatchObject({
      title: 'Reset the overdue queue first.',
      actionId: null
    });

    expect(
      makeTasksRecommendation({
        tasks: [
          { ...openTask, id: 'a', focusAreaId: null, targetDate: '2026-03-11T05:00:00.000Z' },
          {
            ...openTask,
            id: 'b',
            title: 'Write one test',
            focusAreaId: null,
            targetDate: '2026-03-11T05:00:00.000Z',
            sortIndex: 1
          },
          {
            ...openTask,
            id: 'c',
            title: 'Book a review',
            focusAreaId: null,
            targetDate: '2026-03-11T05:00:00.000Z',
            sortIndex: 2
          }
        ],
        selectedFocusAreaId: null,
        hasActivePomodoro: false,
        now: new Date('2026-03-10T16:30:00.000Z')
      })
    ).toMatchObject({
      actionId: 'openFocusAreas'
    });

    expect(
      isTaskOverdue(
        {
          isCompleted: false,
          targetDate: '2026-03-09T05:00:00.000Z'
        },
        new Date('2026-03-10T16:30:00.000Z')
      )
    ).toBe(true);
  });

  it('builds day, week, and month calendar buckets for all status filters', () => {
    const fixture = populatedPlannerFixture();
    const openTask = fixture.tasks[0];
    const completedTask = fixture.tasks[1];

    if (!openTask || !completedTask) {
      throw new Error('Expected the populated fixture to include open and completed tasks.');
    }

    const scheduled = [
      { ...openTask, id: 'mon', title: 'Monday task', targetDate: '2026-03-09T04:00:00.000Z' },
      { ...openTask, id: 'wed-open', title: 'Wednesday open', targetDate: '2026-03-11T04:00:00.000Z', sortIndex: 2 },
      { ...openTask, id: 'unscheduled', title: 'Loose task', targetDate: null, sortIndex: 3 },
      {
        ...completedTask,
        id: 'wed-done',
        title: 'Wednesday done',
        completedAt: '2026-03-11T14:00:00.000Z',
        createdAt: '2026-03-10T09:00:00.000Z'
      },
      {
        ...completedTask,
        id: 'fri-done-fallback',
        title: 'Friday done fallback',
        completedAt: null,
        createdAt: '2026-03-13T14:00:00.000Z'
      }
    ];

    expect(getScheduledOpenTasks(scheduled).map((task) => task.id)).toEqual(['mon', 'wed-open']);
    expect(getUnscheduledOpenTasks(scheduled).map((task) => task.id)).toEqual(['unscheduled']);
    expect(getTemporalUnscheduledTasks(scheduled, 'All').map((task) => task.id)).toEqual(['unscheduled']);
    expect(getTemporalUnscheduledTasks(scheduled, 'Open').map((task) => task.id)).toEqual(['unscheduled']);
    expect(getTemporalUnscheduledTasks(scheduled, 'Completed')).toEqual([]);

    expect(
      buildTaskCalendarDay(scheduled, new Date('2026-03-11T16:30:00.000Z'), 'Open').items.map((task) => task.id)
    ).toEqual(['wed-open']);
    expect(
      buildTaskCalendarDay(scheduled, new Date('2026-03-11T16:30:00.000Z'), 'Completed').items.map((task) => task.id)
    ).toEqual(['wed-done']);
    expect(
      buildTaskCalendarDay(scheduled, new Date('2026-03-11T16:30:00.000Z'), 'All').items.map((task) => task.id)
    ).toEqual(['wed-open', 'wed-done']);

    const week = buildTaskCalendarWeek(scheduled, new Date('2026-03-11T16:30:00.000Z'), 'All');
    expect(week).toHaveLength(7);
    expect(week.find((bucket) => bucket.items.some((task) => task.id === 'mon'))?.dateIso.startsWith('2026-03-09')).toBe(true);
    expect(week.find((bucket) => bucket.items.some((task) => task.id === 'wed-open'))?.dateIso.startsWith('2026-03-11')).toBe(true);
    expect(week.find((bucket) => bucket.items.some((task) => task.id === 'fri-done-fallback'))?.dateIso.startsWith('2026-03-13')).toBe(true);

    const month = buildTaskCalendarMonth(scheduled, new Date('2026-03-11T16:30:00.000Z'), 'All');
    expect(month).toHaveLength(42);
    expect(month.filter((bucket) => bucket.isCurrentMonth)).toHaveLength(31);
    expect(month.some((bucket) => bucket.items.map((task) => task.id).join(',') === 'wed-open,wed-done')).toBe(true);
  });
});
