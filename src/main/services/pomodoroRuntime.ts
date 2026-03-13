import { randomUUID } from 'node:crypto';
import type { DucktivityRepositories } from '../persistence/repositories.js';
import type { PomodoroEditorInputContract } from '../../shared/contracts/pomodoro.js';
import type { PomodoroSession } from '../../shared/models.js';
import {
  advancePomodoroSessionIfNeeded,
  cancelPomodoroSession,
  canStartPomodoroSession,
  completePomodoroSession,
  makePomodoroRecommendation,
  normalizePomodoroEditorInput,
  pausePomodoroSession,
  resolvePomodoroFocusAreaId,
  resumePomodoroSession,
  startPomodoroSession,
  type PomodoroRecommendation
} from '../../shared/pomodoro.js';

type SessionMutation = (session: PomodoroSession, now: Date) => PomodoroSession;

export class PomodoroRuntimeService {
  private syncTimer: ReturnType<typeof setInterval> | null = null;

  constructor(private readonly repositories: DucktivityRepositories) {}

  start(): void {
    this.sync();

    if (this.syncTimer) {
      return;
    }

    this.syncTimer = setInterval(() => {
      this.sync();
    }, 1000);
  }

  stop(): void {
    if (!this.syncTimer) {
      return;
    }

    clearInterval(this.syncTimer);
    this.syncTimer = null;
  }

  sync(now: Date = new Date()): PomodoroSession[] {
    const sessions = this.repositories.pomodoro.list();
    let changed = false;

    for (const session of sessions) {
      const nextSession = advancePomodoroSessionIfNeeded(session, now);

      if (JSON.stringify(nextSession) !== JSON.stringify(session)) {
        this.repositories.pomodoro.update(nextSession);
        changed = true;
      }
    }

    return changed ? this.repositories.pomodoro.list() : sessions;
  }

  list(now: Date = new Date()): PomodoroSession[] {
    return this.sync(now);
  }

  count(now: Date = new Date()): number {
    return this.list(now).length;
  }

  createSession(draft: PomodoroEditorInputContract, now: Date = new Date()): PomodoroSession {
    const normalized = normalizePomodoroEditorInput(draft);
    const session = {
      id: randomUUID(),
      createdAt: now.toISOString(),
      startedAt: null,
      endedAt: null,
      phaseStartedAt: null,
      plannedMinutes: normalized.plannedMinutes,
      breakMinutes: normalized.breakMinutes,
      workSecondsCompleted: 0,
      breakSecondsCompleted: 0,
      state: 'Idle',
      notes: normalized.notes,
      linkedTaskId: normalized.selectedTaskId,
      linkedFocusAreaId: resolvePomodoroFocusAreaId(normalized, this.repositories.tasks.list())
    } satisfies PomodoroSession;

    return this.repositories.pomodoro.create(session);
  }

  updateSession(
    id: string,
    draft: PomodoroEditorInputContract,
    now: Date = new Date()
  ): PomodoroSession {
    const existing = this.getSession(id);
    const normalized = normalizePomodoroEditorInput(draft);
    const updated = {
      ...existing,
      plannedMinutes: normalized.plannedMinutes,
      breakMinutes: normalized.breakMinutes,
      notes: normalized.notes,
      linkedTaskId: normalized.selectedTaskId,
      linkedFocusAreaId: resolvePomodoroFocusAreaId(normalized, this.repositories.tasks.list()),
      endedAt:
        existing.state === 'Completed' || existing.state === 'Cancelled'
          ? existing.endedAt ?? now.toISOString()
          : existing.endedAt
    } satisfies PomodoroSession;

    return this.repositories.pomodoro.update(updated);
  }

  startSession(id: string, now: Date = new Date()): PomodoroSession {
    return this.applyAction(id, now, (session, currentNow) => {
      this.assertCanStart(id, currentNow);
      return startPomodoroSession(session, currentNow);
    });
  }

  pauseSession(id: string, now: Date = new Date()): PomodoroSession {
    return this.applyAction(id, now, pausePomodoroSession);
  }

  resumeSession(id: string, now: Date = new Date()): PomodoroSession {
    return this.applyAction(id, now, (session, currentNow) => {
      this.assertCanStart(id, currentNow);
      return resumePomodoroSession(session, currentNow);
    });
  }

  completeSession(id: string, now: Date = new Date()): PomodoroSession {
    return this.applyAction(id, now, completePomodoroSession);
  }

  cancelSession(id: string, now: Date = new Date()): PomodoroSession {
    return this.applyAction(id, now, cancelPomodoroSession);
  }

  deleteSession(id: string, now: Date = new Date()): void {
    this.sync(now);
    this.getSession(id);
    this.repositories.pomodoro.delete(id);
  }

  getRecommendation(now: Date = new Date()): PomodoroRecommendation {
    return makePomodoroRecommendation({
      sessions: this.list(now),
      tasks: this.repositories.tasks.list(),
      focusAreas: this.repositories.focusAreas.list(),
      now
    });
  }

  private applyAction(id: string, now: Date, mutation: SessionMutation): PomodoroSession {
    this.sync(now);
    const existing = this.getSession(id);
    const updated = mutation(existing, now);

    return this.repositories.pomodoro.update(updated);
  }

  private assertCanStart(id: string, now: Date): void {
    const sessions = this.sync(now);

    if (!canStartPomodoroSession(id, sessions)) {
      throw new Error('Finish, pause, or cancel the active session before starting another one.');
    }
  }

  private getSession(id: string): PomodoroSession {
    const session = this.repositories.pomodoro.getById(id);

    if (!session) {
      throw new Error(`Pomodoro session not found: ${id}`);
    }

    return session;
  }
}
