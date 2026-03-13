import { populatedPlannerFixture } from '@shared/fixtures/plannerFixtures';
import {
  advancePomodoroSessionIfNeeded,
  canStartPomodoroSession,
  cancelPomodoroSession,
  completePomodoroSession,
  createDefaultPomodoroEditorInput,
  createPomodoroEditorInput,
  findActivePomodoroSession,
  formatPomodoroTime,
  getPomodoroRemainingSeconds,
  makePomodoroRecommendation,
  normalizePomodoroEditorInput,
  pausePomodoroSession,
  resolvePomodoroFocusAreaId,
  resumePomodoroSession,
  startPomodoroSession
} from '@shared/pomodoro';
import type { PomodoroSession } from '@shared/models';

function makeIdleSession(): PomodoroSession {
  return {
    id: 'session-1',
    createdAt: '2026-03-11T13:00:00.000Z',
    startedAt: null,
    endedAt: null,
    phaseStartedAt: null,
    plannedMinutes: 25,
    breakMinutes: 5,
    workSecondsCompleted: 0,
    breakSecondsCompleted: 0,
    state: 'Idle',
    notes: '',
    linkedTaskId: null,
    linkedFocusAreaId: null
  };
}

describe('shared pomodoro helpers', () => {
  it('builds default and session-backed editor drafts', () => {
    const defaultDraft = createDefaultPomodoroEditorInput();

    expect(defaultDraft).toEqual({
      plannedMinutes: 25,
      breakMinutes: 5,
      notes: '',
      selectedTaskId: null,
      selectedFocusAreaId: null
    });

    const sessionDraft = createPomodoroEditorInput({
      ...makeIdleSession(),
      plannedMinutes: 50,
      breakMinutes: 10,
      notes: 'Protect the quiet block.',
      linkedTaskId: 'task-1',
      linkedFocusAreaId: 'focus-1'
    });

    expect(sessionDraft).toEqual({
      plannedMinutes: 50,
      breakMinutes: 10,
      notes: 'Protect the quiet block.',
      selectedTaskId: 'task-1',
      selectedFocusAreaId: 'focus-1'
    });
  });

  it('normalizes draft values and resolves the fallback focus area from the linked task', () => {
    const fixture = populatedPlannerFixture();
    const normalized = normalizePomodoroEditorInput({
      plannedMinutes: 52,
      breakMinutes: 28,
      notes: '  Keep it small.  ',
      selectedTaskId: '9277e33b-694e-4f95-87ef-0c8d54ca0f51',
      selectedFocusAreaId: null
    });

    expect(normalized).toMatchObject({
      plannedMinutes: 50,
      breakMinutes: 30,
      notes: 'Keep it small.'
    });
    expect(resolvePomodoroFocusAreaId(normalized, fixture.tasks)).toBe(
      '5a70d925-e978-4fbb-a9b9-baf74ddaa274'
    );
  });

  it('supports start, pause, resume, and time formatting', () => {
    const running = startPomodoroSession(makeIdleSession(), new Date('2026-03-11T13:00:00.000Z'));

    expect(running.state).toBe('Running Work');
    expect(running.startedAt).toBe('2026-03-11T13:00:00.000Z');

    const paused = pausePomodoroSession(running, new Date('2026-03-11T13:10:30.000Z'));

    expect(paused.state).toBe('Paused Work');
    expect(paused.workSecondsCompleted).toBe(630);
    expect(getPomodoroRemainingSeconds(paused, new Date('2026-03-11T13:11:00.000Z'))).toBe(870);
    expect(formatPomodoroTime(870)).toBe('14:30');

    const resumed = resumePomodoroSession(paused, new Date('2026-03-11T13:12:00.000Z'));

    expect(resumed.state).toBe('Running Work');
    expect(resumed.phaseStartedAt).toBe('2026-03-11T13:12:00.000Z');
  });

  it('advances from work into break and then to completed', () => {
    const running = startPomodoroSession(makeIdleSession(), new Date('2026-03-11T13:00:00.000Z'));

    const breakPhase = advancePomodoroSessionIfNeeded(
      running,
      new Date('2026-03-11T13:25:30.000Z')
    );

    expect(breakPhase).toMatchObject({
      state: 'Running Break',
      workSecondsCompleted: 1500,
      breakSecondsCompleted: 30
    });

    const completed = advancePomodoroSessionIfNeeded(
      breakPhase,
      new Date('2026-03-11T13:30:00.000Z')
    );

    expect(completed).toMatchObject({
      state: 'Completed',
      breakSecondsCompleted: 300
    });
    expect(completed.endedAt).toBe('2026-03-11T13:30:00.000Z');
  });

  it('handles explicit complete and cancel transitions', () => {
    const running = startPomodoroSession(makeIdleSession(), new Date('2026-03-11T13:00:00.000Z'));

    const cancelled = cancelPomodoroSession(running, new Date('2026-03-11T13:05:00.000Z'));
    expect(cancelled).toMatchObject({
      state: 'Cancelled',
      workSecondsCompleted: 300
    });

    const completed = completePomodoroSession(cancelled, new Date('2026-03-11T13:06:00.000Z'));
    expect(completed).toMatchObject({
      state: 'Completed',
      breakSecondsCompleted: 300
    });
  });

  it('finds the active session, blocks concurrent starts, and produces the expected recommendations', () => {
    const fixture = populatedPlannerFixture();
    const running = startPomodoroSession(makeIdleSession(), new Date('2026-03-11T13:00:00.000Z'));
    const paused = pausePomodoroSession(running, new Date('2026-03-11T13:05:00.000Z'));
    const activeSessions = [fixture.pomodoroSessions[0]!, paused];

    expect(findActivePomodoroSession(activeSessions)?.id).toBe('session-1');
    expect(canStartPomodoroSession('session-1', activeSessions)).toBe(true);
    expect(canStartPomodoroSession('other-session', activeSessions)).toBe(false);

    expect(
      makePomodoroRecommendation({
        sessions: [],
        tasks: [],
        focusAreas: fixture.focusAreas,
        now: new Date('2026-03-11T13:00:00.000Z')
      })
    ).toMatchObject({
      actionId: 'openTasks'
    });

    expect(
      makePomodoroRecommendation({
        sessions: [],
        tasks: fixture.tasks,
        focusAreas: fixture.focusAreas,
        now: new Date('2026-03-11T13:00:00.000Z')
      })
    ).toMatchObject({
      actionId: 'newPomodoroSession'
    });

    expect(
      makePomodoroRecommendation({
        sessions: activeSessions,
        tasks: fixture.tasks,
        focusAreas: fixture.focusAreas,
        now: new Date('2026-03-11T13:00:00.000Z')
      })
    ).toMatchObject({
      actionId: null,
      title: 'Stay with the block already in progress.'
    });
  });
});
