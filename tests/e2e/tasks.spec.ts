import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';
import { launchDucktivity } from './app';

test.describe('Ducktivity tasks', () => {
  test('supports quick capture from an empty planner', async () => {
    const userDataPath = mkdtempSync(join(tmpdir(), 'ducktivity-tasks-empty-'));

    try {
      const { electronApp, page } = await launchDucktivity({ userDataPath });
      const sectionNav = page.getByRole('navigation', { name: 'Ducktivity sections' });

      try {
        await sectionNav.getByRole('button', { name: 'Tasks', exact: true }).click();
        await expect(page.getByRole('heading', { name: '0 open • 0 done', exact: true, level: 1 })).toBeVisible();
        await expect(page.getByText('No tasks yet')).toBeVisible();

        await page.getByLabel('What needs doing?', { exact: true }).fill('Capture first calm step');
        await page.getByRole('button', { name: '+', exact: true }).click();

        await expect(page.getByText('Capture first calm step')).toBeVisible();
        await expect(page.getByRole('heading', { name: '1 open • 0 done', exact: true, level: 1 })).toBeVisible();
        await expect(page.getByText('No tasks yet')).toHaveCount(0);
      } finally {
        await electronApp.close();
      }
    } finally {
      rmSync(userDataPath, { recursive: true, force: true });
    }
  });

  test('supports editing, filtering, completion flow, and recommendation routing', async () => {
    const userDataPath = mkdtempSync(join(tmpdir(), 'ducktivity-tasks-seeded-'));

    try {
      const { electronApp, page } = await launchDucktivity({ userDataPath });
      const sectionNav = page.getByRole('navigation', { name: 'Ducktivity sections' });

      try {
        await page.evaluate(async () => {
          await window.ducktivity.diagnostics.seedPopulated();
        });

        await sectionNav.getByRole('button', { name: 'Tasks', exact: true }).click();
        await expect(page.getByRole('heading', { name: '1 open • 1 done', exact: true, level: 1 })).toBeVisible();

        await page.getByRole('button', { name: 'Previous date range', exact: true }).click();
        const taskRow = page.getByTestId('task-row-9277e33b-694e-4f95-87ef-0c8d54ca0f51');
        await expect(taskRow).toBeVisible();

        await taskRow.click();
        await page.getByRole('button', { name: 'Open pomodoro', exact: true }).click();
        await expect(page.getByRole('heading', { name: 'Pomodoro', exact: true, level: 1 })).toBeVisible();

        await sectionNav.getByRole('button', { name: 'Tasks', exact: true }).click();
        await page.getByRole('button', { name: 'Previous date range', exact: true }).click();
        await taskRow.click();

        await page.getByLabel('Title', { exact: true }).fill('Refine the desktop shell');
        await page.getByLabel('Priority', { exact: true }).selectOption('Low');
        await page.getByLabel('Focus area', { exact: true }).selectOption('Health');
        await page.getByLabel('Notes', { exact: true }).fill('Keep the visual rhythm quiet.');
        await page.getByRole('button', { name: 'Save', exact: true }).click();

        await expect(page.getByText('Refine the desktop shell')).toBeVisible();

        await page.getByRole('button', { name: 'Show week task view', exact: true }).click();
        await expect(page.getByText('Refine the desktop shell')).toBeVisible();
        await page.getByRole('button', { name: 'Show month task view', exact: true }).click();
        await expect(page.getByText('Refine the desktop shell')).toBeVisible();
        await page.getByRole('button', { name: 'Show day task view', exact: true }).click();
        await expect(page.getByText('Refine the desktop shell')).toBeVisible();

        await page.getByLabel('Complete Refine the desktop shell', { exact: true }).click();
        await expect(page.getByRole('heading', { name: '0 open • 2 done', exact: true, level: 1 })).toBeVisible();
        await page.getByRole('button', { name: 'Today', exact: true }).click();
        await page.getByRole('button', { name: 'Show completed tasks', exact: true }).click();
        await expect(page.getByLabel('Reopen Refine the desktop shell', { exact: true })).toBeVisible();
        await page.getByLabel('Reopen Refine the desktop shell', { exact: true }).click();
        await expect(page.getByRole('heading', { name: '1 open • 1 done', exact: true, level: 1 })).toBeVisible();
        await page.getByRole('button', { name: 'Show open tasks', exact: true }).click();
        await page.getByRole('button', { name: 'Previous date range', exact: true }).click();
        await expect(page.getByText('Refine the desktop shell')).toBeVisible();

        await page.getByLabel('What needs doing?', { exact: true }).fill('Trim the backlog');
        await page.getByRole('button', { name: '+', exact: true }).click();
        await expect(page.getByText('Trim the backlog')).toBeVisible();
        await page.getByText('Trim the backlog').click();
        await page.getByRole('button', { name: 'Delete', exact: true }).click();
        await expect(page.getByText('Trim the backlog')).toHaveCount(0);
      } finally {
        await electronApp.close();
      }
    } finally {
      rmSync(userDataPath, { recursive: true, force: true });
    }
  });
});
