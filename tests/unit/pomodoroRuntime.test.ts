import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createDucktivityPersistence } from '@main/persistence/database';
import { PomodoroRuntimeService } from '@main/services/pomodoroRuntime';
import { populatedPlannerFixture } from '@shared/fixtures/plannerFixtures';

function createTempUserDataPath(): string {
  return mkdtempSync(join(tmpdir(), 'ducktivity-pomodoro-runtime-'));
}

describe('PomodoroRuntimeService', () => {
  const createdPaths: string[] = [];

  afterEach(() => {
    for (const directory of createdPaths.splice(0)) {
      rmSync(directory, { recursive: true, force: true });
    }
  });

  it('creates sessions, resolves linked focus areas, and prevents starting a second active session', () => {
    const userDataPath = createTempUserDataPath();
    createdPaths.push(userDataPath);

    const persistence = createDucktivityPersistence(userDataPath);
    persistence.repositories.replacePlannerData(populatedPlannerFixture());

    const runtime = new PomodoroRuntimeService(persistence.repositories);
    const created = runtime.createSession({
      plannedMinutes: 25,
      breakMinutes: 5,
      notes: 'Stay with the shell pass.',
      selectedTaskId: '9277e33b-694e-4f95-87ef-0c8d54ca0f51',
      selectedFocusAreaId: null
    }, new Date('2026-03-11T13:00:00.000Z'));

    expect(created.linkedFocusAreaId).toBe('5a70d925-e978-4fbb-a9b9-baf74ddaa274');

    runtime.startSession(created.id, new Date('2026-03-11T13:00:00.000Z'));

    const second = runtime.createSession({
      plannedMinutes: 25,
      breakMinutes: 5,
      notes: '',
      selectedTaskId: null,
      selectedFocusAreaId: null
    }, new Date('2026-03-11T13:01:00.000Z'));

    expect(() => runtime.startSession(second.id, new Date('2026-03-11T13:01:30.000Z'))).toThrow(
      'Finish, pause, or cancel the active session before starting another one.'
    );

    persistence.close();
  });

  it('recovers a running session into completed state during sync', () => {
    const userDataPath = createTempUserDataPath();
    createdPaths.push(userDataPath);

    const persistence = createDucktivityPersistence(userDataPath);
    const runtime = new PomodoroRuntimeService(persistence.repositories);

    const session = runtime.createSession({
      plannedMinutes: 25,
      breakMinutes: 0,
      notes: 'Recovery case',
      selectedTaskId: null,
      selectedFocusAreaId: null
    }, new Date('2026-03-11T09:00:00.000Z'));

    runtime.startSession(session.id, new Date('2026-03-11T09:00:00.000Z'));
    const sessions = runtime.sync(new Date('2026-03-11T09:26:00.000Z'));
    const recovered = sessions.find((item) => item.id === session.id);

    expect(recovered).toMatchObject({
      state: 'Completed',
      workSecondsCompleted: 1500,
      breakSecondsCompleted: 0
    });

    persistence.close();
  });
});
