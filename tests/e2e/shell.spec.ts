import { expect, test } from '@playwright/test';
import { launchDucktivity } from './app';

test.describe('Ducktivity shell', () => {
  test('launches with a secure preload bridge and navigable sections', async () => {
    const { electronApp, page } = await launchDucktivity();
    const sectionNav = page.getByRole('navigation', { name: 'Ducktivity sections' });

    try {
      await expect(page.getByRole('heading', { name: 'Today', exact: true, level: 1 })).toBeVisible();

      const bridgeShape = await page.evaluate(() => ({
        hasBridge: Boolean(window.ducktivity?.app),
        hasRequire: typeof (window as Window & { require?: unknown }).require !== 'undefined'
      }));

      expect(bridgeShape).toEqual({
        hasBridge: true,
        hasRequire: false
      });

      for (const [label, heading] of [
        ['Tasks', 'Tasks'],
        ['Pomodoro', 'Pomodoro'],
        ['Journal', 'Journal'],
        ['Docs', 'Docs'],
        ['Focus areas', 'Focus areas'],
        ['MyDuck', 'MyDuck'],
        ['Settings', 'Settings']
      ] as const) {
        await sectionNav.getByRole('button', { name: label, exact: true }).click();
        await expect(
          page.getByRole('heading', {
            name: heading === 'Tasks' ? /[0-9]+ open • [0-9]+ done/ : heading,
            exact: heading === 'Tasks' ? undefined : true,
            level: 1
          })
        ).toBeVisible();
      }
    } finally {
      await electronApp.close();
    }
  });
});
