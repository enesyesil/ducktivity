import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createDucktivityPersistence } from '@main/persistence/database';
import { populatedPlannerFixture } from '@shared/fixtures/plannerFixtures';

function createTempUserDataPath(): string {
  return mkdtempSync(join(tmpdir(), 'ducktivity-unit-'));
}

describe('Ducktivity persistence', () => {
  const createdPaths: string[] = [];

  afterEach(() => {
    for (const directory of createdPaths.splice(0)) {
      rmSync(directory, { recursive: true, force: true });
    }
  });

  it('creates the sqlite file and reruns migrations idempotently', () => {
    const userDataPath = createTempUserDataPath();
    createdPaths.push(userDataPath);

    const firstPersistence = createDucktivityPersistence(userDataPath);

    expect(existsSync(firstPersistence.databasePath)).toBe(true);
    expect(firstPersistence.schemaVersion).toBe(1);
    expect(firstPersistence.repositories.countEntities()).toEqual({
      focusAreas: 0,
      tasks: 0,
      pomodoroSessions: 0,
      journalEntries: 0,
      documentPages: 0,
      providerConfigs: 0,
      myDuckMessages: 0
    });

    firstPersistence.close();

    const secondPersistence = createDucktivityPersistence(userDataPath);

    expect(secondPersistence.schemaVersion).toBe(1);
    expect(secondPersistence.repositories.countEntities().tasks).toBe(0);

    secondPersistence.close();
  });

  it('persists seeded planner entities and relation tables', () => {
    const userDataPath = createTempUserDataPath();
    createdPaths.push(userDataPath);

    const persistence = createDucktivityPersistence(userDataPath);
    const fixture = populatedPlannerFixture();

    persistence.repositories.replacePlannerData(fixture);

    expect(persistence.repositories.countEntities()).toEqual({
      focusAreas: 2,
      tasks: 2,
      pomodoroSessions: 1,
      journalEntries: 1,
      documentPages: 1,
      providerConfigs: 1,
      myDuckMessages: 1
    });

    const plannerData = persistence.repositories.listPlannerData();

    expect(plannerData.focusAreas[0]?.title).toBe('Health');
    expect(plannerData.tasks[0]?.title).toBe('Refine the planner shell');
    expect(plannerData.journalEntries[0]?.relatedTaskIds).toEqual([
      '9277e33b-694e-4f95-87ef-0c8d54ca0f51'
    ]);
    expect(plannerData.documentPages[0]?.relatedJournalEntryIds).toEqual([
      '1f7728f1-062b-4d0b-a295-af1e2ec89887'
    ]);
    expect(plannerData.providerConfigs[0]?.headersTemplate).toEqual({});

    persistence.close();
  });

  it('rolls back seeded replacement when foreign keys are invalid', () => {
    const userDataPath = createTempUserDataPath();
    createdPaths.push(userDataPath);

    const persistence = createDucktivityPersistence(userDataPath);
    const fixture = populatedPlannerFixture();

    persistence.repositories.replacePlannerData(fixture);

    const brokenFixture = populatedPlannerFixture();
    brokenFixture.tasks[0] = {
      ...brokenFixture.tasks[0]!,
      focusAreaId: 'missing-focus-area'
    };

    expect(() => persistence.repositories.replacePlannerData(brokenFixture)).toThrow();
    expect(persistence.repositories.countEntities()).toEqual({
      focusAreas: 2,
      tasks: 2,
      pomodoroSessions: 1,
      journalEntries: 1,
      documentPages: 1,
      providerConfigs: 1,
      myDuckMessages: 1
    });
    expect(persistence.repositories.listPlannerData().tasks[0]?.focusAreaId).toBe(
      '5a70d925-e978-4fbb-a9b9-baf74ddaa274'
    );

    persistence.close();
  });

  it('supports focus area CRUD and clears linked task foreign keys on delete', () => {
    const userDataPath = createTempUserDataPath();
    createdPaths.push(userDataPath);

    const persistence = createDucktivityPersistence(userDataPath);
    const fixture = populatedPlannerFixture();

    persistence.repositories.replacePlannerData(fixture);

    const focusArea = persistence.repositories.focusAreas.getById(
      '4ca98660-ec95-40fc-a0f0-8201dd9e7dd1'
    );

    if (!focusArea) {
      throw new Error('Expected the seeded Health focus area to exist.');
    }

    persistence.repositories.focusAreas.update({
      ...focusArea,
      title: 'Health and recovery',
      priorityWeight: 90,
      lastPrioritizedAt: '2026-03-10T15:00:00.000Z'
    });

    expect(
      persistence.repositories.focusAreas.getById('4ca98660-ec95-40fc-a0f0-8201dd9e7dd1')?.title
    ).toBe('Health and recovery');

    persistence.repositories.focusAreas.delete('5a70d925-e978-4fbb-a9b9-baf74ddaa274');

    expect(
      persistence.repositories.tasks
        .list()
        .find((task) => task.id === '9277e33b-694e-4f95-87ef-0c8d54ca0f51')?.focusAreaId
    ).toBeNull();

    persistence.close();
  });

  it('supports task CRUD, completion toggles, relinking, and deletion', () => {
    const userDataPath = createTempUserDataPath();
    createdPaths.push(userDataPath);

    const persistence = createDucktivityPersistence(userDataPath);
    const fixture = populatedPlannerFixture();

    persistence.repositories.replacePlannerData(fixture);

    const createdTask = persistence.repositories.tasks.create({
      id: 'e3d3fd10-0eb5-4f4e-a45c-9fe3e30b6fef',
      title: 'Write task view tests',
      isCompleted: false,
      targetDate: null,
      focusAreaId: null,
      createdAt: '2026-03-10T17:00:00.000Z',
      completedAt: null,
      notes: '',
      priority: 'Medium',
      sortIndex: 5
    });

    expect(createdTask.title).toBe('Write task view tests');
    expect(persistence.repositories.tasks.count()).toBe(3);

    const seededTask = persistence.repositories.tasks.getById(
      '9277e33b-694e-4f95-87ef-0c8d54ca0f51'
    );

    if (!seededTask) {
      throw new Error('Expected the seeded planner task to exist.');
    }

    persistence.repositories.tasks.update({
      ...seededTask,
      title: 'Refine the desktop planner shell',
      priority: 'Low',
      focusAreaId: '4ca98660-ec95-40fc-a0f0-8201dd9e7dd1',
      isCompleted: true,
      completedAt: '2026-03-10T18:00:00.000Z'
    });

    expect(
      persistence.repositories.tasks.getById('9277e33b-694e-4f95-87ef-0c8d54ca0f51')
    ).toMatchObject({
      title: 'Refine the desktop planner shell',
      priority: 'Low',
      focusAreaId: '4ca98660-ec95-40fc-a0f0-8201dd9e7dd1',
      isCompleted: true,
      completedAt: '2026-03-10T18:00:00.000Z'
    });

    persistence.repositories.tasks.delete('e3d3fd10-0eb5-4f4e-a45c-9fe3e30b6fef');

    expect(persistence.repositories.tasks.getById('e3d3fd10-0eb5-4f4e-a45c-9fe3e30b6fef')).toBeNull();
    expect(persistence.repositories.tasks.count()).toBe(2);

    persistence.close();
  });

  it('supports pomodoro CRUD, timer mutations, and deletion', () => {
    const userDataPath = createTempUserDataPath();
    createdPaths.push(userDataPath);

    const persistence = createDucktivityPersistence(userDataPath);
    const fixture = populatedPlannerFixture();

    persistence.repositories.replacePlannerData(fixture);

    const createdSession = persistence.repositories.pomodoro.create({
      id: '8bc9e55c-577a-4a99-9d0d-f14fbcc5f4fd',
      createdAt: '2026-03-11T13:00:00.000Z',
      startedAt: null,
      endedAt: null,
      phaseStartedAt: null,
      plannedMinutes: 25,
      breakMinutes: 5,
      workSecondsCompleted: 0,
      breakSecondsCompleted: 0,
      state: 'Idle',
      notes: 'Test the runtime path.',
      linkedTaskId: '9277e33b-694e-4f95-87ef-0c8d54ca0f51',
      linkedFocusAreaId: '5a70d925-e978-4fbb-a9b9-baf74ddaa274'
    });

    expect(createdSession.state).toBe('Idle');
    expect(persistence.repositories.pomodoro.count()).toBe(2);

    const updatedSession = persistence.repositories.pomodoro.getById(
      '8bc9e55c-577a-4a99-9d0d-f14fbcc5f4fd'
    );

    if (!updatedSession) {
      throw new Error('Expected the created pomodoro session to exist.');
    }

    persistence.repositories.pomodoro.update({
      ...updatedSession,
      startedAt: '2026-03-11T13:00:00.000Z',
      phaseStartedAt: '2026-03-11T13:00:00.000Z',
      workSecondsCompleted: 900,
      state: 'Paused Work'
    });

    expect(
      persistence.repositories.pomodoro.getById('8bc9e55c-577a-4a99-9d0d-f14fbcc5f4fd')
    ).toMatchObject({
      state: 'Paused Work',
      workSecondsCompleted: 900
    });

    persistence.repositories.pomodoro.delete('8bc9e55c-577a-4a99-9d0d-f14fbcc5f4fd');

    expect(
      persistence.repositories.pomodoro.getById('8bc9e55c-577a-4a99-9d0d-f14fbcc5f4fd')
    ).toBeNull();
    expect(persistence.repositories.pomodoro.count()).toBe(1);

    persistence.close();
  });

  it('supports journal CRUD and relation updates', () => {
    const userDataPath = createTempUserDataPath();
    createdPaths.push(userDataPath);

    const persistence = createDucktivityPersistence(userDataPath);
    persistence.repositories.replacePlannerData(populatedPlannerFixture());

    const createdEntry = persistence.repositories.journal.create({
      id: '16b4fcfd-441d-4c48-b18b-6c1981f14cc7',
      entryDate: '2026-03-11T12:00:00.000Z',
      createdAt: '2026-03-11T12:00:00.000Z',
      updatedAt: '2026-03-11T12:00:00.000Z',
      title: 'Quiet progress',
      bodyMarkdown: 'Protected one small block.',
      kind: 'Note',
      moodScore: 4,
      energyScore: 3,
      generatedByAI: false,
      relatedTaskIds: ['9277e33b-694e-4f95-87ef-0c8d54ca0f51'],
      relatedFocusAreaIds: ['5a70d925-e978-4fbb-a9b9-baf74ddaa274'],
      relatedSessionIds: ['a3c6c31c-bd08-484c-bf1a-c76334f20987']
    });

    expect(createdEntry.title).toBe('Quiet progress');

    persistence.repositories.journal.update({
      ...createdEntry,
      updatedAt: '2026-03-11T12:30:00.000Z',
      title: 'Quiet progress, updated',
      relatedTaskIds: ['f2fd06a7-2ff6-4d59-a4b2-f1fd7c2c04eb'],
      relatedFocusAreaIds: ['4ca98660-ec95-40fc-a0f0-8201dd9e7dd1'],
      relatedSessionIds: []
    });

    expect(
      persistence.repositories.journal.getById('16b4fcfd-441d-4c48-b18b-6c1981f14cc7')
    ).toMatchObject({
      title: 'Quiet progress, updated',
      relatedTaskIds: ['f2fd06a7-2ff6-4d59-a4b2-f1fd7c2c04eb'],
      relatedFocusAreaIds: ['4ca98660-ec95-40fc-a0f0-8201dd9e7dd1'],
      relatedSessionIds: []
    });

    persistence.repositories.journal.delete('16b4fcfd-441d-4c48-b18b-6c1981f14cc7');
    expect(
      persistence.repositories.journal.getById('16b4fcfd-441d-4c48-b18b-6c1981f14cc7')
    ).toBeNull();

    persistence.close();
  });

  it('supports document CRUD and relation updates', () => {
    const userDataPath = createTempUserDataPath();
    createdPaths.push(userDataPath);

    const persistence = createDucktivityPersistence(userDataPath);
    persistence.repositories.replacePlannerData(populatedPlannerFixture());

    const createdPage = persistence.repositories.docs.create({
      id: 'a62337dc-76f8-4e77-a089-7d9bf57d8c99',
      createdAt: '2026-03-11T12:00:00.000Z',
      updatedAt: '2026-03-11T12:00:00.000Z',
      title: 'Plan',
      bodyMarkdown: '# Plan',
      kind: 'Plan',
      generatedByAI: false,
      relatedTaskIds: ['9277e33b-694e-4f95-87ef-0c8d54ca0f51'],
      relatedFocusAreaIds: ['5a70d925-e978-4fbb-a9b9-baf74ddaa274'],
      relatedJournalEntryIds: ['1f7728f1-062b-4d0b-a295-af1e2ec89887'],
      relatedSessionIds: ['a3c6c31c-bd08-484c-bf1a-c76334f20987']
    });

    expect(createdPage.kind).toBe('Plan');

    persistence.repositories.docs.update({
      ...createdPage,
      updatedAt: '2026-03-11T12:45:00.000Z',
      title: 'Plan updated',
      relatedTaskIds: [],
      relatedFocusAreaIds: ['4ca98660-ec95-40fc-a0f0-8201dd9e7dd1'],
      relatedJournalEntryIds: [],
      relatedSessionIds: []
    });

    expect(
      persistence.repositories.docs.getById('a62337dc-76f8-4e77-a089-7d9bf57d8c99')
    ).toMatchObject({
      title: 'Plan updated',
      relatedTaskIds: [],
      relatedFocusAreaIds: ['4ca98660-ec95-40fc-a0f0-8201dd9e7dd1']
    });

    persistence.repositories.docs.delete('a62337dc-76f8-4e77-a089-7d9bf57d8c99');
    expect(
      persistence.repositories.docs.getById('a62337dc-76f8-4e77-a089-7d9bf57d8c99')
    ).toBeNull();

    persistence.close();
  });

  it('supports provider CRUD, header replacement, and cascaded header deletion', () => {
    const userDataPath = createTempUserDataPath();
    createdPaths.push(userDataPath);

    const persistence = createDucktivityPersistence(userDataPath);
    persistence.repositories.replacePlannerData(populatedPlannerFixture());

    const createdProvider = persistence.repositories.providers.create({
      id: 'a8c2e16b-4b58-44ef-bd6f-b10dfdf6ee2c',
      createdAt: '2026-03-11T12:00:00.000Z',
      updatedAt: '2026-03-11T12:00:00.000Z',
      displayName: 'Anthropic work',
      providerType: 'Anthropic',
      baseUrl: '',
      modelName: 'claude-3-7-sonnet',
      headersTemplate: {
        'X-Team': 'Planner'
      },
      enabled: true,
      apiKeyReference: 'provider.anthropic'
    });

    expect(createdProvider.displayName).toBe('Anthropic work');
    expect(persistence.repositories.providers.count()).toBe(2);

    persistence.repositories.providers.update({
      ...createdProvider,
      updatedAt: '2026-03-11T12:30:00.000Z',
      baseUrl: 'https://api.anthropic.com',
      headersTemplate: {
        Authorization: 'Bearer preset',
        'X-Team': 'Focus'
      },
      enabled: false
    });

    expect(
      persistence.repositories.providers.getById('a8c2e16b-4b58-44ef-bd6f-b10dfdf6ee2c')
    ).toMatchObject({
      baseUrl: 'https://api.anthropic.com',
      enabled: false,
      headersTemplate: {
        Authorization: 'Bearer preset',
        'X-Team': 'Focus'
      }
    });

    persistence.repositories.providers.delete('a8c2e16b-4b58-44ef-bd6f-b10dfdf6ee2c');

    expect(
      persistence.repositories.providers.getById('a8c2e16b-4b58-44ef-bd6f-b10dfdf6ee2c')
    ).toBeNull();
    expect(
      persistence.database
        .prepare('SELECT COUNT(*) AS count FROM provider_headers WHERE provider_config_id = ?')
        .get('a8c2e16b-4b58-44ef-bd6f-b10dfdf6ee2c')
    ).toEqual({ count: 0 });

    persistence.close();
  });

  it('supports MyDuck message CRUD, lookup, and transactional updates', () => {
    const userDataPath = createTempUserDataPath();
    createdPaths.push(userDataPath);

    const persistence = createDucktivityPersistence(userDataPath);
    persistence.repositories.replacePlannerData(populatedPlannerFixture());

    const created = persistence.repositories.myduck.create({
      id: 'message-created',
      createdAt: '2026-03-11T12:00:00.000Z',
      role: 'User',
      body: 'Create task to book labs',
      proposalKind: null,
      proposalPayload: null,
      appliedAt: null,
      dismissedAt: null,
      relatedSectionId: 'tasks'
    });

    expect(created.body).toBe('Create task to book labs');
    expect(persistence.repositories.myduck.getById('message-created')).toMatchObject({
      role: 'User'
    });

    persistence.repositories.transaction(() => {
      persistence.repositories.myduck.update({
        ...created,
        body: 'Create task to book labs today'
      });
      persistence.repositories.myduck.create({
        id: 'message-system',
        createdAt: '2026-03-11T12:00:01.000Z',
        role: 'System',
        body: 'Applied task proposal: book labs today.',
        proposalKind: null,
        proposalPayload: null,
        appliedAt: null,
        dismissedAt: null,
        relatedSectionId: 'tasks'
      });
    });

    expect(persistence.repositories.myduck.getById('message-created')).toMatchObject({
      body: 'Create task to book labs today'
    });
    expect(persistence.repositories.myduck.getById('message-system')).toMatchObject({
      role: 'System'
    });

    persistence.close();
  });
});
