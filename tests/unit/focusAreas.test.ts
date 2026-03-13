import {
  createDefaultFocusAreaEditorInput,
  createFocusAreaEditorInput,
  focusAreaNeedsSetup,
  getFocusAreaOpenTasksCount,
  isFocusAreaSaveDisabled,
  makeFocusAreasRecommendation,
  orderFocusAreas
} from '@shared/focusAreas';
import { populatedPlannerFixture } from '@shared/fixtures/plannerFixtures';

describe('focus area logic', () => {
  it('matches the current planning sort ordering', () => {
    const fixture = populatedPlannerFixture();
    const [health, deepWork] = fixture.focusAreas;

    if (!health || !deepWork) {
      throw new Error('Expected the populated fixture to include two focus areas.');
    }

    const ordered = orderFocusAreas([
      { ...health, status: 'Paused', priorityWeight: 100, focusRole: 'Supporting' },
      deepWork,
      { ...health, id: 'third', title: 'Admin', status: 'Active', priorityWeight: 72, focusRole: 'Primary' }
    ]);

    expect(ordered.map((area) => area.title)).toEqual(['Admin', 'Deep work', 'Health']);
  });

  it('detects setup gaps and linked open task counts', () => {
    const fixture = populatedPlannerFixture();
    const [health] = fixture.focusAreas;

    if (!health) {
      throw new Error('Expected the populated fixture to include a focus area.');
    }

    expect(focusAreaNeedsSetup(health)).toBe(false);
    expect(
      focusAreaNeedsSetup({
        ...health,
        longTermAims: '',
        weeklyRhythmText: 'Twice a week'
      })
    ).toBe(true);
    expect(getFocusAreaOpenTasksCount('5a70d925-e978-4fbb-a9b9-baf74ddaa274', fixture.tasks)).toBe(1);
  });

  it('uses the current editor defaults and recommendation branches', () => {
    const defaultDraft = createDefaultFocusAreaEditorInput();

    expect(defaultDraft).toEqual({
      title: '',
      subtitle: '',
      themeHex: '#007AFF',
      priorityWeight: 50,
      status: 'Active',
      focusRole: 'Primary',
      longTermAims: '',
      supportPatterns: '',
      weeklyRhythmText: '',
      adaptabilityNotes: ''
    });
    expect(isFocusAreaSaveDisabled(defaultDraft)).toBe(true);
    expect(
      createFocusAreaEditorInput({
        ...populatedPlannerFixture().focusAreas[0]!,
        title: 'Health'
      }).title
    ).toBe('Health');

    expect(makeFocusAreasRecommendation([])).toMatchObject({
      title: 'Bring one life area into focus.',
      actionId: null
    });

    expect(
      makeFocusAreasRecommendation([
        {
          ...populatedPlannerFixture().focusAreas[0]!,
          focusRole: 'Secondary',
          weeklyRhythmText: '',
          longTermAims: ''
        }
      ])
    ).toMatchObject({
      title: 'Choose one primary area.',
      actionId: null
    });

    expect(
      makeFocusAreasRecommendation([
        {
          ...populatedPlannerFixture().focusAreas[0]!,
          focusRole: 'Primary',
          weeklyRhythmText: '',
          longTermAims: ''
        }
      ])
    ).toMatchObject({
      title: 'Finish one active area’s scaffolding.',
      actionId: 'openTasks'
    });
  });
});
