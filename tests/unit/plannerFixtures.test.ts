import {
  emptyPlannerFixture,
  lightPlannerFixture,
  noisyPlannerFixture,
  populatedPlannerFixture
} from '@shared/fixtures/plannerFixtures';

describe('planner fixtures', () => {
  it('returns an empty local-first fixture', () => {
    expect(emptyPlannerFixture()).toEqual({
      focusAreas: [],
      tasks: [],
      pomodoroSessions: [],
      journalEntries: [],
      documentPages: [],
      providerConfigs: [],
      myDuckMessages: []
    });
  });

  it('returns deterministic seeded data with stable identifiers', () => {
    const fixture = populatedPlannerFixture();

    expect(fixture.focusAreas[0]?.id).toBe('4ca98660-ec95-40fc-a0f0-8201dd9e7dd1');
    expect(fixture.tasks[0]?.id).toBe('9277e33b-694e-4f95-87ef-0c8d54ca0f51');
    expect(fixture.documentPages[0]?.kind).toBe('Weekly Review');
    expect(fixture.myDuckMessages[0]?.relatedSectionId).toBe('home');
  });

  it('clones the fixture so callers cannot mutate shared state', () => {
    const firstFixture = populatedPlannerFixture();
    const secondFixture = populatedPlannerFixture();

    firstFixture.focusAreas[0]!.title = 'Mutated title';

    expect(secondFixture.focusAreas[0]?.title).toBe('Health');
    expect(firstFixture).not.toBe(secondFixture);
  });

  it('provides stable light and noisy fixture variants for visual coverage', () => {
    expect(lightPlannerFixture()).toMatchObject({
      focusAreas: [{ id: 'light-focus-area' }],
      tasks: [{ id: 'light-task' }]
    });

    const noisy = noisyPlannerFixture();
    expect(noisy.focusAreas).toHaveLength(4);
    expect(noisy.tasks.some((task) => task.id === 'noise-task-1')).toBe(true);
    expect(noisy.journalEntries).toHaveLength(0);
  });
});
