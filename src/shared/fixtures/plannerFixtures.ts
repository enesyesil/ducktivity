import type {
  DocumentPage,
  FocusArea,
  JournalEntry,
  MyDuckMessage,
  PlannerData,
  PomodoroSession,
  ProviderConfig,
  TaskItem
} from '@shared/models';

export type FocusAreaFixture = FocusArea;
export type TaskFixture = TaskItem;
export type PomodoroSessionFixture = PomodoroSession;
export type JournalEntryFixture = JournalEntry;
export type DocumentPageFixture = DocumentPage;
export type ProviderConfigFixture = ProviderConfig;
export type MyDuckMessageFixture = MyDuckMessage;
export type PlannerFixture = PlannerData;

const FIXTURE_EPOCH = '2026-03-10T12:00:00.000Z';

function cloneFixture<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

const EMPTY_FIXTURE: PlannerFixture = {
  focusAreas: [],
  tasks: [],
  pomodoroSessions: [],
  journalEntries: [],
  documentPages: [],
  providerConfigs: [],
  myDuckMessages: []
};

const POPULATED_FIXTURE: PlannerFixture = {
  focusAreas: [
    {
      id: '4ca98660-ec95-40fc-a0f0-8201dd9e7dd1',
      title: 'Health',
      subtitle: 'Protect energy first.',
      themeHex: '#A8C49D',
      longTermAims: 'Keep routines light enough to repeat.',
      supportPatterns: 'Prepare the easy version before the ideal one.',
      weeklyRhythmText: 'Check in twice a week.',
      adaptabilityNotes: 'Scale down before skipping entirely.',
      priorityWeight: 85,
      status: 'Active',
      focusRole: 'Primary',
      lastPrioritizedAt: FIXTURE_EPOCH
    },
    {
      id: '5a70d925-e978-4fbb-a9b9-baf74ddaa274',
      title: 'Deep work',
      subtitle: 'Protect strategic time.',
      themeHex: '#D7C1A6',
      longTermAims: 'Finish meaningful work without constant thrash.',
      supportPatterns: 'Time-block one protected session every weekday.',
      weeklyRhythmText: 'Reserve three focused blocks.',
      adaptabilityNotes: 'Use shorter sessions on overloaded days.',
      priorityWeight: 72,
      status: 'Active',
      focusRole: 'Secondary',
      lastPrioritizedAt: FIXTURE_EPOCH
    }
  ],
  tasks: [
    {
      id: '9277e33b-694e-4f95-87ef-0c8d54ca0f51',
      title: 'Refine the planner shell',
      isCompleted: false,
      targetDate: '2026-03-11T09:00:00.000Z',
      focusAreaId: '5a70d925-e978-4fbb-a9b9-baf74ddaa274',
      createdAt: '2026-03-09T10:00:00.000Z',
      completedAt: null,
      notes: 'Keep the visual rhythm quiet.',
      priority: 'High',
      sortIndex: 0
    },
    {
      id: 'f2fd06a7-2ff6-4d59-a4b2-f1fd7c2c04eb',
      title: 'Book the next physio check-in',
      isCompleted: true,
      targetDate: null,
      focusAreaId: '4ca98660-ec95-40fc-a0f0-8201dd9e7dd1',
      createdAt: '2026-03-08T09:00:00.000Z',
      completedAt: '2026-03-09T16:00:00.000Z',
      notes: '',
      priority: 'Medium',
      sortIndex: 1
    }
  ],
  pomodoroSessions: [
    {
      id: 'a3c6c31c-bd08-484c-bf1a-c76334f20987',
      createdAt: '2026-03-09T13:00:00.000Z',
      startedAt: '2026-03-09T13:00:00.000Z',
      endedAt: '2026-03-09T13:30:00.000Z',
      phaseStartedAt: null,
      plannedMinutes: 25,
      breakMinutes: 5,
      workSecondsCompleted: 1500,
      breakSecondsCompleted: 300,
      state: 'Completed',
      notes: 'Focus block for Refine the planner shell',
      linkedTaskId: '9277e33b-694e-4f95-87ef-0c8d54ca0f51',
      linkedFocusAreaId: '5a70d925-e978-4fbb-a9b9-baf74ddaa274'
    }
  ],
  journalEntries: [
    {
      id: '1f7728f1-062b-4d0b-a295-af1e2ec89887',
      entryDate: FIXTURE_EPOCH,
      createdAt: FIXTURE_EPOCH,
      updatedAt: FIXTURE_EPOCH,
      title: 'Daily Reflection - Mar 10',
      bodyMarkdown: 'The quieter flow made the planner easier to trust.',
      kind: 'Daily Reflection',
      moodScore: 4,
      energyScore: 3,
      generatedByAI: false,
      relatedTaskIds: ['9277e33b-694e-4f95-87ef-0c8d54ca0f51'],
      relatedFocusAreaIds: ['5a70d925-e978-4fbb-a9b9-baf74ddaa274'],
      relatedSessionIds: ['a3c6c31c-bd08-484c-bf1a-c76334f20987']
    }
  ],
  documentPages: [
    {
      id: '6cd130d6-c0ff-4ebe-bc73-645417aa3d30',
      createdAt: FIXTURE_EPOCH,
      updatedAt: FIXTURE_EPOCH,
      title: 'Weekly Review',
      bodyMarkdown: '# Weekly Review\n\nKeep the system small and revisit it often.',
      kind: 'Weekly Review',
      generatedByAI: false,
      relatedTaskIds: ['9277e33b-694e-4f95-87ef-0c8d54ca0f51'],
      relatedFocusAreaIds: ['5a70d925-e978-4fbb-a9b9-baf74ddaa274'],
      relatedJournalEntryIds: ['1f7728f1-062b-4d0b-a295-af1e2ec89887'],
      relatedSessionIds: ['a3c6c31c-bd08-484c-bf1a-c76334f20987']
    }
  ],
  providerConfigs: [
    {
      id: 'af913f76-c016-4ff4-a424-8b00a537fdbb',
      createdAt: FIXTURE_EPOCH,
      updatedAt: FIXTURE_EPOCH,
      displayName: 'Local Fallback',
      providerType: 'OpenAI Compatible',
      baseUrl: 'http://127.0.0.1:7427',
      modelName: 'ducktivity-local',
      headersTemplate: {},
      enabled: false,
      apiKeyReference: 'provider.local-fallback'
    }
  ],
  myDuckMessages: [
    {
      id: 'f1a1fd34-dbc0-4626-85ae-f7212d96f5af',
      createdAt: FIXTURE_EPOCH,
      role: 'Assistant',
      body: 'I drafted a smaller next step for the planner shell.',
      proposalKind: null,
      proposalPayload: null,
      appliedAt: null,
      dismissedAt: null,
      relatedSectionId: 'home'
    }
  ]
};

export function emptyPlannerFixture(): PlannerFixture {
  return cloneFixture(EMPTY_FIXTURE);
}

export function populatedPlannerFixture(): PlannerFixture {
  return cloneFixture(POPULATED_FIXTURE);
}

export function lightPlannerFixture(): PlannerFixture {
  const fixture = cloneFixture(EMPTY_FIXTURE);

  fixture.focusAreas = [
    {
      id: 'light-focus-area',
      title: 'Health',
      subtitle: 'Protect recovery first.',
      themeHex: '#A8C49D',
      longTermAims: 'Keep the baseline easy to repeat.',
      supportPatterns: '',
      weeklyRhythmText: 'Review once midweek.',
      adaptabilityNotes: '',
      priorityWeight: 80,
      status: 'Active',
      focusRole: 'Primary',
      lastPrioritizedAt: FIXTURE_EPOCH
    }
  ];

  fixture.tasks = [
    {
      id: 'light-task',
      title: 'Book the next physio check-in',
      isCompleted: false,
      targetDate: '2026-03-11T09:00:00.000Z',
      focusAreaId: 'light-focus-area',
      createdAt: '2026-03-10T09:00:00.000Z',
      completedAt: null,
      notes: '',
      priority: 'Medium',
      sortIndex: 0
    }
  ];

  return fixture;
}

export function noisyPlannerFixture(): PlannerFixture {
  const fixture = cloneFixture(POPULATED_FIXTURE);

  fixture.focusAreas.push(
    {
      ...fixture.focusAreas[0]!,
      id: 'noise-focus-1',
      title: 'Relationships',
      priorityWeight: 68
    },
    {
      ...fixture.focusAreas[1]!,
      id: 'noise-focus-2',
      title: 'Admin',
      priorityWeight: 61
    }
  );

  fixture.tasks = [
    ...fixture.tasks.map((task) =>
      task.id === '9277e33b-694e-4f95-87ef-0c8d54ca0f51'
        ? { ...task, targetDate: '2026-03-10T01:00:00.000Z' }
        : task
    ),
    {
      id: 'noise-task-1',
      title: 'Rescope the week',
      isCompleted: false,
      targetDate: '2026-03-09T12:00:00.000Z',
      focusAreaId: null,
      createdAt: '2026-03-09T08:00:00.000Z',
      completedAt: null,
      notes: '',
      priority: 'High',
      sortIndex: 3
    }
  ];

  fixture.journalEntries = [];

  return fixture;
}
