import type { FocusArea, PomodoroSession, TaskItem } from './models.js';

export type PomodoroEditorInput = {
  plannedMinutes: number;
  breakMinutes: number;
  notes: string;
  selectedTaskId: string | null;
  selectedFocusAreaId: string | null;
};

export type PomodoroRecommendation = {
  title: string;
  body: string;
  actionTitle: string | null;
  actionId: 'openTasks' | 'newPomodoroSession' | null;
};

export function createDefaultPomodoroEditorInput(): PomodoroEditorInput {
  return {
    plannedMinutes: 25,
    breakMinutes: 5,
    notes: '',
    selectedTaskId: null,
    selectedFocusAreaId: null
  };
}

export function createPomodoroEditorInput(
  session?: PomodoroSession | null
): PomodoroEditorInput {
  if (!session) {
    return createDefaultPomodoroEditorInput();
  }

  return {
    plannedMinutes: session.plannedMinutes,
    breakMinutes: session.breakMinutes,
    notes: session.notes,
    selectedTaskId: session.linkedTaskId,
    selectedFocusAreaId: session.linkedFocusAreaId
  };
}

export function isPomodoroSaveDisabled(input: PomodoroEditorInput): boolean {
  return input.plannedMinutes <= 0;
}

export function normalizePomodoroEditorInput(input: PomodoroEditorInput): PomodoroEditorInput {
  return {
    ...input,
    plannedMinutes: clampToStep(input.plannedMinutes, 5, 120, 5),
    breakMinutes: clampToStep(input.breakMinutes, 0, 30, 5),
    notes: input.notes.trim()
  };
}

export function resolvePomodoroFocusAreaId(
  input: Pick<PomodoroEditorInput, 'selectedTaskId' | 'selectedFocusAreaId'>,
  tasks: readonly Pick<TaskItem, 'id' | 'focusAreaId'>[]
): string | null {
  if (input.selectedFocusAreaId) {
    return input.selectedFocusAreaId;
  }

  if (!input.selectedTaskId) {
    return null;
  }

  return tasks.find((task) => task.id === input.selectedTaskId)?.focusAreaId ?? null;
}

export function isPomodoroRunning(
  session: Pick<PomodoroSession, 'state'>
): boolean {
  return session.state === 'Running Work' || session.state === 'Running Break';
}

export function isPomodoroPaused(
  session: Pick<PomodoroSession, 'state'>
): boolean {
  return session.state === 'Paused Work' || session.state === 'Paused Break';
}

export function isPomodoroActive(
  session: Pick<PomodoroSession, 'state'>
): boolean {
  return isPomodoroRunning(session) || isPomodoroPaused(session);
}

export function isPomodoroBreakPhase(
  session: Pick<PomodoroSession, 'state'>
): boolean {
  return session.state === 'Running Break' || session.state === 'Paused Break';
}

export function findActivePomodoroSession(
  sessions: readonly PomodoroSession[]
): PomodoroSession | null {
  return (
    [...sessions]
      .filter(isPomodoroActive)
      .sort((lhs, rhs) => {
        const leftDate = lhs.phaseStartedAt ?? lhs.startedAt ?? lhs.createdAt;
        const rightDate = rhs.phaseStartedAt ?? rhs.startedAt ?? rhs.createdAt;

        if (leftDate !== rightDate) {
          return rightDate.localeCompare(leftDate);
        }

        return rhs.createdAt.localeCompare(lhs.createdAt);
      })[0] ?? null
  );
}

export function getPomodoroTotalWorkSeconds(
  session: Pick<PomodoroSession, 'plannedMinutes'>
): number {
  return session.plannedMinutes * 60;
}

export function getPomodoroTotalBreakSeconds(
  session: Pick<PomodoroSession, 'breakMinutes'>
): number {
  return session.breakMinutes * 60;
}

export function getPomodoroWorkSeconds(
  session: PomodoroSession,
  now: Date = new Date()
): number {
  const runningSeconds = session.state === 'Running Work' ? getElapsedSeconds(session, now) : 0;
  return Math.min(
    getPomodoroTotalWorkSeconds(session),
    session.workSecondsCompleted + runningSeconds
  );
}

export function getPomodoroBreakSeconds(
  session: PomodoroSession,
  now: Date = new Date()
): number {
  const runningSeconds = session.state === 'Running Break' ? getElapsedSeconds(session, now) : 0;
  return Math.min(
    getPomodoroTotalBreakSeconds(session),
    session.breakSecondsCompleted + runningSeconds
  );
}

export function getPomodoroRemainingSeconds(
  session: PomodoroSession,
  now: Date = new Date()
): number {
  const remaining =
    session.state === 'Running Break' || session.state === 'Paused Break'
      ? Math.max(0, getPomodoroTotalBreakSeconds(session) - getPomodoroBreakSeconds(session, now))
      : Math.max(0, getPomodoroTotalWorkSeconds(session) - getPomodoroWorkSeconds(session, now));

  return Math.ceil(remaining);
}

export function getPomodoroPhaseTitle(
  session: Pick<PomodoroSession, 'state'>
): string {
  switch (session.state) {
    case 'Idle':
      return 'Ready to start';
    case 'Running Work':
      return 'Focus block';
    case 'Paused Work':
      return 'Work paused';
    case 'Running Break':
      return 'Break';
    case 'Paused Break':
      return 'Break paused';
    case 'Completed':
      return 'Completed';
    case 'Cancelled':
      return 'Cancelled';
  }
}

export function formatPomodoroTime(remainingSeconds: number): string {
  const minutes = Math.floor(remainingSeconds / 60);
  const seconds = remainingSeconds % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

export function startPomodoroSession(
  session: PomodoroSession,
  now: Date = new Date()
): PomodoroSession {
  if (session.state === 'Idle' || session.state === 'Completed' || session.state === 'Cancelled') {
    return {
      ...session,
      startedAt: now.toISOString(),
      endedAt: null,
      phaseStartedAt: now.toISOString(),
      workSecondsCompleted: 0,
      breakSecondsCompleted: 0,
      state: 'Running Work'
    };
  }

  if (session.state === 'Paused Work') {
    return {
      ...session,
      phaseStartedAt: now.toISOString(),
      state: 'Running Work'
    };
  }

  if (session.state === 'Paused Break') {
    return {
      ...session,
      phaseStartedAt: now.toISOString(),
      state: 'Running Break'
    };
  }

  if (isPomodoroRunning(session) && session.phaseStartedAt === null) {
    return {
      ...session,
      phaseStartedAt: now.toISOString()
    };
  }

  return session;
}

export function pausePomodoroSession(
  session: PomodoroSession,
  now: Date = new Date()
): PomodoroSession {
  if (session.state === 'Running Work') {
    return {
      ...session,
      workSecondsCompleted: getPomodoroWorkSeconds(session, now),
      phaseStartedAt: null,
      state: 'Paused Work'
    };
  }

  if (session.state === 'Running Break') {
    return {
      ...session,
      breakSecondsCompleted: getPomodoroBreakSeconds(session, now),
      phaseStartedAt: null,
      state: 'Paused Break'
    };
  }

  return session;
}

export function resumePomodoroSession(
  session: PomodoroSession,
  now: Date = new Date()
): PomodoroSession {
  return startPomodoroSession(session, now);
}

export function completePomodoroSession(
  session: PomodoroSession,
  now: Date = new Date()
): PomodoroSession {
  if (session.state === 'Cancelled') {
    return {
      ...session,
      workSecondsCompleted: Math.max(
        session.workSecondsCompleted,
        getPomodoroTotalWorkSeconds(session)
      ),
      breakSecondsCompleted: getPomodoroTotalBreakSeconds(session),
      phaseStartedAt: null,
      endedAt: now.toISOString(),
      state: 'Completed'
    };
  }

  return {
    ...session,
    workSecondsCompleted: getPomodoroTotalWorkSeconds(session),
    breakSecondsCompleted: getPomodoroTotalBreakSeconds(session),
    phaseStartedAt: null,
    endedAt: now.toISOString(),
    state: 'Completed'
  };
}

export function cancelPomodoroSession(
  session: PomodoroSession,
  now: Date = new Date()
): PomodoroSession {
  if (session.state === 'Running Work') {
    return {
      ...session,
      workSecondsCompleted: getPomodoroWorkSeconds(session, now),
      phaseStartedAt: null,
      endedAt: now.toISOString(),
      state: 'Cancelled'
    };
  }

  if (session.state === 'Running Break') {
    return {
      ...session,
      breakSecondsCompleted: getPomodoroBreakSeconds(session, now),
      phaseStartedAt: null,
      endedAt: now.toISOString(),
      state: 'Cancelled'
    };
  }

  return {
    ...session,
    phaseStartedAt: null,
    endedAt: now.toISOString(),
    state: 'Cancelled'
  };
}

export function advancePomodoroSessionIfNeeded(
  session: PomodoroSession,
  now: Date = new Date()
): PomodoroSession {
  if (session.state === 'Running Work') {
    const currentWorkSeconds = session.workSecondsCompleted + getElapsedSeconds(session, now);
    const totalWorkSeconds = getPomodoroTotalWorkSeconds(session);

    if (currentWorkSeconds < totalWorkSeconds) {
      return session;
    }

    const totalBreakSeconds = getPomodoroTotalBreakSeconds(session);
    const overflowSeconds = currentWorkSeconds - totalWorkSeconds;

    if (totalBreakSeconds === 0) {
      return {
        ...session,
        workSecondsCompleted: totalWorkSeconds,
        breakSecondsCompleted: 0,
        phaseStartedAt: null,
        endedAt: now.toISOString(),
        state: 'Completed'
      };
    }

    if (overflowSeconds >= totalBreakSeconds) {
      return {
        ...session,
        workSecondsCompleted: totalWorkSeconds,
        breakSecondsCompleted: totalBreakSeconds,
        phaseStartedAt: null,
        endedAt: now.toISOString(),
        state: 'Completed'
      };
    }

    return {
      ...session,
      workSecondsCompleted: totalWorkSeconds,
      breakSecondsCompleted: overflowSeconds,
      phaseStartedAt: now.toISOString(),
      state: 'Running Break'
    };
  }

  if (session.state === 'Running Break') {
    const currentBreakSeconds = session.breakSecondsCompleted + getElapsedSeconds(session, now);
    const totalBreakSeconds = getPomodoroTotalBreakSeconds(session);

    if (currentBreakSeconds < totalBreakSeconds) {
      return session;
    }

    return {
      ...session,
      breakSecondsCompleted: totalBreakSeconds,
      phaseStartedAt: null,
      endedAt: now.toISOString(),
      state: 'Completed'
    };
  }

  return session;
}

export function getCompletedPomodoroSessionsCount(
  sessions: readonly Pick<PomodoroSession, 'state'>[]
): number {
  return sessions.filter((session) => session.state === 'Completed').length;
}

export function getRecentPomodoroSessions(
  sessions: readonly PomodoroSession[]
): PomodoroSession[] {
  return [...sessions].sort((lhs, rhs) => {
    const leftDate = lhs.endedAt ?? lhs.startedAt ?? lhs.createdAt;
    const rightDate = rhs.endedAt ?? rhs.startedAt ?? rhs.createdAt;
    return rightDate.localeCompare(leftDate);
  });
}

export function getTotalFocusedMinutes(
  sessions: readonly PomodoroSession[],
  now: Date = new Date()
): number {
  return Math.floor(
    sessions.reduce((total, session) => total + getPomodoroWorkSeconds(session, now), 0) / 60
  );
}

export function makePomodoroRecommendation({
  sessions,
  tasks,
  focusAreas,
  now = new Date()
}: {
  sessions: readonly PomodoroSession[];
  tasks: readonly TaskItem[];
  focusAreas: readonly FocusArea[];
  now?: Date;
}): PomodoroRecommendation {
  if (sessions.some(isPomodoroActive)) {
    return {
      title: 'Stay with the block already in progress.',
      body: 'There is an active or paused session. Finishing that one will do more than starting another timer.',
      actionTitle: null,
      actionId: null
    };
  }

  const focusedMinutesLast7Days = sessions
    .filter((session) => getPomodoroSessionAnchor(session) >= trailingWindowStartIso(7, now))
    .reduce((total, session) => total + Math.floor(getPomodoroWorkSeconds(session, now) / 60), 0);
  const openTasks = tasks.filter((task) => !task.isCompleted);
  const activeAreas = focusAreas.filter((area) => area.status === 'Active');

  if (openTasks.length === 0) {
    return {
      title: 'No task is queued for focused work yet.',
      body: 'Capture or pick a task before starting a timer so the session has an obvious landing point.',
      actionTitle: 'Open tasks',
      actionId: 'openTasks'
    };
  }

  if (focusedMinutesLast7Days === 0 && activeAreas.length > 0) {
    return {
      title: 'Start one short work block.',
      body: 'A single 25 minute session is enough to turn planning into momentum without committing the whole day.',
      actionTitle: 'New session',
      actionId: 'newPomodoroSession'
    };
  }

  return {
    title: 'Your timer rhythm is usable.',
    body: 'Keep linking sessions to real tasks so the timer stays attached to the rest of the system.',
    actionTitle: 'New session',
    actionId: 'newPomodoroSession'
  };
}

export function canStartPomodoroSession(
  sessionId: string,
  sessions: readonly PomodoroSession[]
): boolean {
  const activeSession = findActivePomodoroSession(sessions);

  return activeSession === null || activeSession.id === sessionId;
}

function getPomodoroSessionAnchor(
  session: Pick<PomodoroSession, 'endedAt' | 'startedAt' | 'createdAt'>
): string {
  return session.endedAt ?? session.startedAt ?? session.createdAt;
}

function getElapsedSeconds(
  session: Pick<PomodoroSession, 'phaseStartedAt'>,
  now: Date
): number {
  if (!session.phaseStartedAt) {
    return 0;
  }

  return Math.max(
    0,
    Math.floor((now.getTime() - new Date(session.phaseStartedAt).getTime()) / 1000)
  );
}

function trailingWindowStartIso(days: number, now: Date): string {
  const copy = new Date(now);
  copy.setHours(0, 0, 0, 0);
  copy.setDate(copy.getDate() - (days - 1));
  return copy.toISOString();
}

function clampToStep(value: number, min: number, max: number, step: number): number {
  const clamped = Math.max(min, Math.min(max, value));
  return Math.round(clamped / step) * step;
}
