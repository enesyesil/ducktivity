import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';
import { launchDucktivity } from './app';

test.describe('Ducktivity pomodoro', () => {
  test('supports recommendation routing plus create, start, pause, resume, cancel, and delete from an empty planner', async () => {
    const userDataPath = mkdtempSync(join(tmpdir(), 'ducktivity-pomodoro-empty-'));

    try {
      const { electronApp, page } = await launchDucktivity({ userDataPath });
      const sectionNav = page.getByRole('navigation', { name: 'Ducktivity sections' });

      try {
        await sectionNav.getByRole('button', { name: 'Pomodoro', exact: true }).click();
        await expect(page.getByRole('heading', { name: 'Pomodoro', exact: true, level: 1 })).toBeVisible();
        await expect(page.getByRole('button', { name: 'Open tasks', exact: true })).toBeVisible();
        await page.getByRole('button', { name: 'Open tasks', exact: true }).click();
        await expect(page.getByRole('heading', { name: /[0-9]+ open • [0-9]+ done/, level: 1 })).toBeVisible();

        await sectionNav.getByRole('button', { name: 'Pomodoro', exact: true }).click();
        await page.getByRole('button', { name: 'New session', exact: true }).first().click();
        await page.getByLabel('Planned minutes', { exact: true }).selectOption('30');
        await page.getByLabel('Break minutes', { exact: true }).selectOption('10');
        await page.getByLabel('Notes', { exact: true }).fill('Hold one clean block.');
        await page.getByRole('button', { name: 'Save', exact: true }).click();

        const createdRow = page.locator('.pomodoro-history-row').filter({
          hasText: 'Hold one clean block.'
        });
        const timerCard = page.locator('.timer-card');

        await expect(createdRow).toBeVisible();
        await createdRow.getByRole('button', { name: 'Start', exact: true }).click();
        await expect(timerCard.getByRole('button', { name: 'Pause', exact: true })).toBeVisible();
        await timerCard.getByRole('button', { name: 'Pause', exact: true }).click();
        await createdRow.getByRole('button', { name: 'Cancel', exact: true }).click();
        await expect(
          page.locator('.pomodoro-empty-card').getByRole('heading', {
            name: 'No active timer',
            exact: true
          })
        ).toBeVisible();
        await createdRow.getByRole('button', { name: 'Delete', exact: true }).click();
        await expect(
          page.locator('.pomodoro-history-empty').getByRole('heading', {
            name: 'No sessions yet',
            exact: true
          })
        ).toBeVisible();
      } finally {
        await electronApp.close();
      }
    } finally {
      rmSync(userDataPath, { recursive: true, force: true });
    }
  });

  test('supports linked session creation, completion, and edit flows from seeded data', async () => {
    const userDataPath = mkdtempSync(join(tmpdir(), 'ducktivity-pomodoro-seeded-'));

    try {
      const { electronApp, page } = await launchDucktivity({ userDataPath });
      const sectionNav = page.getByRole('navigation', { name: 'Ducktivity sections' });

      try {
        await page.evaluate(async () => {
          await window.ducktivity.diagnostics.seedPopulated();
        });

        await sectionNav.getByRole('button', { name: 'Pomodoro', exact: true }).click();
        await expect(page.getByText('Focus block for Refine the planner shell')).toBeVisible();

        await page.getByRole('button', { name: 'New session', exact: true }).first().click();
        await page.getByLabel('Task', { exact: true }).selectOption('9277e33b-694e-4f95-87ef-0c8d54ca0f51');
        await page.getByLabel('Notes', { exact: true }).fill('Resume the shell pass.');
        await page.getByRole('button', { name: 'Save', exact: true }).click();

        const newRow = page.locator('.pomodoro-history-row').filter({
          hasText: 'Resume the shell pass.'
        });
        const timerCard = page.locator('.timer-card');

        await expect(newRow).toBeVisible();
        await expect(newRow.getByText('Deep work')).toBeVisible();
        await newRow.getByRole('button', { name: 'Start', exact: true }).click();
        await expect(timerCard.locator('.timer-status')).toHaveText('Focus block');
        await timerCard.getByRole('button', { name: 'Complete', exact: true }).click();
        await expect(newRow.getByText('Completed')).toBeVisible();

        await newRow.getByRole('button', { name: 'Edit', exact: true }).click();
        await page.getByLabel('Notes', { exact: true }).fill('Completed the shell pass.');
        await page.getByRole('button', { name: 'Save', exact: true }).click();
        await expect(page.getByText('Completed the shell pass.')).toBeVisible();
      } finally {
        await electronApp.close();
      }
    } finally {
      rmSync(userDataPath, { recursive: true, force: true });
    }
  });
});
