import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';
import { launchDucktivity } from './app';

test.describe.configure({ mode: 'serial' });

test.describe('Ducktivity visual shell', () => {
  test('captures the canonical shell routes', async () => {
    const userDataPath = mkdtempSync(join(tmpdir(), 'ducktivity-visual-shell-'));
    const { electronApp, page } = await launchDucktivity({ userDataPath });
    const sectionNav = page.getByRole('navigation', { name: 'Ducktivity sections' });

    try {
      await page.setViewportSize({ width: 1440, height: 960 });

      for (const sectionLabel of [
        'Home',
        'Tasks',
        'Pomodoro',
        'Journal',
        'Docs',
        'Focus areas',
        'MyDuck',
        'Settings'
      ] as const) {
        await sectionNav.getByRole('button', { name: sectionLabel, exact: true }).click();
        await expect(page).toHaveScreenshot(
          `${sectionLabel.toLowerCase().replace(/\s+/g, '-')}-shell.png`,
          { maxDiffPixelRatio: 0.02 }
        );
      }
    } finally {
      await electronApp.close();
      rmSync(userDataPath, { recursive: true, force: true });
    }
  });

  test('captures populated focus areas and task states', async () => {
    const userDataPath = mkdtempSync(join(tmpdir(), 'ducktivity-visual-'));
    const { electronApp, page } = await launchDucktivity({ userDataPath });
    const sectionNav = page.getByRole('navigation', { name: 'Ducktivity sections' });

    try {
      await page.evaluate(async () => {
        await window.ducktivity.diagnostics.seedPopulated();
      });

      await sectionNav.getByRole('button', { name: 'Tasks', exact: true }).click();
      await sectionNav.getByRole('button', { name: 'Home', exact: true }).click();

      await page.setViewportSize({ width: 1440, height: 960 });
      await expect(page).toHaveScreenshot('home-populated.png', { maxDiffPixelRatio: 0.02 });

      await sectionNav.getByRole('button', { name: 'Focus areas', exact: true }).click();

      await expect(page).toHaveScreenshot('focus-areas-populated.png', { maxDiffPixelRatio: 0.02 });

      await page.setViewportSize({ width: 920, height: 960 });
      await expect(page).toHaveScreenshot('focus-areas-narrow.png', { maxDiffPixelRatio: 0.02 });

      await page.setViewportSize({ width: 1440, height: 960 });
      await sectionNav.getByRole('button', { name: 'Tasks', exact: true }).click();
      await page.getByRole('button', { name: 'Previous date range', exact: true }).click();
      await expect(page).toHaveScreenshot('tasks-populated.png', { maxDiffPixelRatio: 0.02 });

      await page.getByRole('button', { name: 'Show completed tasks', exact: true }).click();
      await page.getByRole('button', { name: 'Show month task view', exact: true }).click();
      await expect(page).toHaveScreenshot('tasks-completed.png', { maxDiffPixelRatio: 0.02 });

      await sectionNav.getByRole('button', { name: 'Pomodoro', exact: true }).click();
      await expect(page).toHaveScreenshot('pomodoro-populated.png', { maxDiffPixelRatio: 0.02 });

      await page.evaluate(async () => {
        const created = await window.ducktivity.pomodoro.create({
          plannedMinutes: 25,
          breakMinutes: 5,
          notes: 'Paused visual session',
          selectedTaskId: '9277e33b-694e-4f95-87ef-0c8d54ca0f51',
          selectedFocusAreaId: null
        });
        await window.ducktivity.pomodoro.start(created.id);
        await window.ducktivity.pomodoro.pause(created.id);
      });
      await sectionNav.getByRole('button', { name: 'Tasks', exact: true }).click();
      await sectionNav.getByRole('button', { name: 'Pomodoro', exact: true }).click();
      await expect(page).toHaveScreenshot('pomodoro-paused.png', { maxDiffPixelRatio: 0.02 });

      await sectionNav.getByRole('button', { name: 'Journal', exact: true }).click();
      await expect(page).toHaveScreenshot('journal-populated.png', { maxDiffPixelRatio: 0.02 });

      await sectionNav.getByRole('button', { name: 'Docs', exact: true }).click();
      await expect(page).toHaveScreenshot('docs-populated.png', { maxDiffPixelRatio: 0.02 });

      await page.evaluate(async () => {
        await window.ducktivity.myduck.sendPrompt(
          'Create task for my next smallest useful step.',
          'tasks',
          null
        );
      });
      await sectionNav.getByRole('button', { name: 'MyDuck', exact: true }).click();
      await expect(page).toHaveScreenshot('myduck-populated.png', { maxDiffPixelRatio: 0.02 });

      await sectionNav.getByRole('button', { name: 'Settings', exact: true }).click();
      await expect(page).toHaveScreenshot('settings-populated.png', { maxDiffPixelRatio: 0.02 });
    } finally {
      await electronApp.close();
      rmSync(userDataPath, { recursive: true, force: true });
    }
  });
});
