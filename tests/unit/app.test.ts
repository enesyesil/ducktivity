import {
  createShellBootstrap,
  DUCKTIVITY_THEME,
  groupSectionsByCategory,
  SECTION_DEFINITIONS
} from '@shared/app';

describe('shell bootstrap', () => {
  it('exposes the canonical section order and copy', () => {
    const bootstrap = createShellBootstrap('0.1.0', 'darwin');

    expect(bootstrap.appName).toBe('Ducktivity');
    expect(bootstrap.platform).toBe('darwin');
    expect(bootstrap.sidebar.subtitle).toBe('Calm planner');
    expect(bootstrap.sidebar.footerBody).toBe('Clear, quiet planning with lower visual noise.');
    expect(bootstrap.sections.map((section) => section.id)).toEqual([
      'home',
      'tasks',
      'pomodoro',
      'journal',
      'docs',
      'focusAreas',
      'myDuck',
      'settings'
    ]);
    expect(bootstrap.sections.find((section) => section.id === 'myDuck')).toMatchObject({
      category: 'ACTION',
      primaryActionLabel: 'New prompt'
    });
    expect(bootstrap.sections.find((section) => section.id === 'settings')).toMatchObject({
      category: 'SETTINGS',
      title: 'Settings',
      primaryActionLabel: 'Add provider'
    });
  });

  it('groups sections by category without losing ordering', () => {
    const grouped = groupSectionsByCategory(SECTION_DEFINITIONS);

    expect(grouped.ACTION.map((section) => section.id)).toEqual([
      'home',
      'tasks',
      'pomodoro',
      'journal',
      'docs',
      'myDuck'
    ]);
    expect(grouped.PLANNING.map((section) => section.id)).toEqual(['focusAreas']);
    expect(grouped.SETTINGS.map((section) => section.id)).toEqual(['settings']);
  });

  it('keeps the palette aligned with the refreshed desktop theme', () => {
    expect(DUCKTIVITY_THEME.color).toEqual({
      bgBase: '#F8F5EF',
      bgSidebar: '#F3EFE7',
      surfaceWhite: '#FFFDFC',
      surfaceOffWhite: '#FCFAF6',
      accentOrange: '#EBDDCB',
      accentGreen: '#E5EEE1',
      accentBlue: '#E8EEF5',
      accentPurple: '#F0EAF3',
      accentYellow: '#F5ECCD',
      accentBronze: '#8D6543',
      accentMoss: '#4E6852',
      selectionFill: '#EEE6DA',
      selectionBorder: '#DCCEBE',
      textDark: '#1E1D1A',
      textMuted: '#67635B',
      textLight: '#9B958A',
      borderLight: '#E6E0D5',
      borderMedium: '#D9D1C4'
    });
  });
});
