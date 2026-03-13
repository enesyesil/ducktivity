import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createDucktivityPersistence } from '@main/persistence/database';
import { MyDuckRuntimeService } from '@main/services/myduckRuntime';
import { MyDuckService } from '@main/services/myduckService';
import { InMemoryProviderSecretStore } from '@main/services/providerSecrets';
import { populatedPlannerFixture } from '@shared/fixtures/plannerFixtures';

function createTempUserDataPath(): string {
  return mkdtempSync(join(tmpdir(), 'ducktivity-myduck-service-'));
}

describe('MyDuck service', () => {
  const createdPaths: string[] = [];

  afterEach(() => {
    for (const directory of createdPaths.splice(0)) {
      rmSync(directory, { recursive: true, force: true });
    }
  });

  it('persists chat messages and proposal drafts in transcript order', async () => {
    const userDataPath = createTempUserDataPath();
    createdPaths.push(userDataPath);

    const persistence = createDucktivityPersistence(userDataPath);
    persistence.repositories.replacePlannerData(populatedPlannerFixture());

    const runtime = new MyDuckRuntimeService(
      persistence.repositories,
      new InMemoryProviderSecretStore()
    );
    const service = new MyDuckService(persistence.repositories, runtime);

    const result = await service.sendPrompt({
      prompt: 'Create task to organize errands today',
      section: 'tasks'
    });

    expect(result.createdMessages.map((message) => message.role)).toEqual([
      'User',
      'Assistant',
      'Assistant'
    ]);
    expect(result.createdMessages[2]).toMatchObject({
      proposalKind: 'Create Task'
    });
    expect(
      persistence.repositories.myduck.list().slice(-3).map((message) => message.role)
    ).toEqual(['User', 'Assistant', 'Assistant']);

    persistence.close();
  });

  it('applies and dismisses proposals while mutating planner data only after confirmation', async () => {
    const userDataPath = createTempUserDataPath();
    createdPaths.push(userDataPath);

    const persistence = createDucktivityPersistence(userDataPath);
    persistence.repositories.replacePlannerData(populatedPlannerFixture());

    const runtime = new MyDuckRuntimeService(
      persistence.repositories,
      new InMemoryProviderSecretStore()
    );
    const service = new MyDuckService(persistence.repositories, runtime);

    const createTaskDraft = await service.sendPrompt({
      prompt: 'Create task to book my labs today',
      section: 'tasks'
    });
    const createTaskProposal = createTaskDraft.createdMessages.find(
      (message) => message.proposalKind === 'Create Task'
    );

    if (!createTaskProposal) {
      throw new Error('Expected a Create Task proposal message.');
    }

    expect(persistence.repositories.tasks.count()).toBe(2);

    const applied = service.applyProposal(createTaskProposal.id);

    expect(applied.targetSectionId).toBe('tasks');
    expect(applied.updatedMessage.appliedAt).not.toBeNull();
    expect(applied.systemMessage.body).toBe('Applied task proposal: to book my labs today.');
    expect(persistence.repositories.tasks.count()).toBe(3);
    expect(
      persistence.repositories.tasks.list().find((task) => task.title === 'to book my labs today')
    ).toMatchObject({
      priority: 'Medium'
    });

    const reprioritizeDraft = await service.sendPrompt({
      prompt: 'Reprioritize my focus areas and promote Health.',
      section: 'focusAreas'
    });
    const reprioritizeProposal = reprioritizeDraft.createdMessages.find(
      (message) => message.proposalKind === 'Reprioritize Focus Area'
    );

    if (!reprioritizeProposal) {
      throw new Error('Expected a reprioritization proposal message.');
    }

    const dismissed = service.dismissProposal(reprioritizeProposal.id);

    expect(dismissed.updatedMessage.dismissedAt).not.toBeNull();
    expect(dismissed.systemMessage.body).toContain('Dismissed proposal:');
    expect(
      persistence.repositories.focusAreas.getById('4ca98660-ec95-40fc-a0f0-8201dd9e7dd1')
    ).toMatchObject({
      priorityWeight: 85
    });

    persistence.repositories.myduck.create({
      id: 'broken-proposal',
      createdAt: '2026-03-11T12:00:00.000Z',
      role: 'Assistant',
      body: 'Broken task proposal',
      proposalKind: 'Create Task',
      proposalPayload: '{bad json',
      appliedAt: null,
      dismissedAt: null,
      relatedSectionId: 'tasks'
    });

    expect(() => service.applyProposal('broken-proposal')).toThrow(
      'Malformed MyDuck proposal payload.'
    );

    persistence.close();
  });
});
