import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';
import { launchDucktivity } from './app';

test.describe('Ducktivity journal', () => {
  test('supports generated entries from an empty planner', async () => {
    const userDataPath = mkdtempSync(join(tmpdir(), 'ducktivity-journal-empty-'));

    try {
      const { electronApp, page } = await launchDucktivity({ userDataPath });
      const sectionNav = page.getByRole('navigation', { name: 'Ducktivity sections' });

      try {
        await sectionNav.getByRole('button', { name: 'Journal', exact: true }).click();
        await expect(page.getByRole('heading', { name: 'Journal', exact: true, level: 1 })).toBeVisible();
        await expect(page.getByRole('heading', { name: 'No journal entries yet', exact: true, level: 2 })).toBeVisible();

        await page.getByRole('button', { name: 'Daily reflection', exact: true }).first().click();
        await expect(page.locator('.knowledge-detail-panel').getByRole('heading', { name: /Daily Reflection -/, level: 2 })).toBeVisible();
        await expect(page.locator('.knowledge-detail-panel')).toContainText('Today');

        await page.locator('.knowledge-detail-panel').getByRole('button', { name: 'Delete', exact: true }).click();
        await expect(page.getByRole('heading', { name: 'No journal entries yet', exact: true, level: 2 })).toBeVisible();
      } finally {
        await electronApp.close();
      }
    } finally {
      rmSync(userDataPath, { recursive: true, force: true });
    }
  });

  test('supports create, edit, filtering, delete, and weekly generation from seeded data', async () => {
    const userDataPath = mkdtempSync(join(tmpdir(), 'ducktivity-journal-seeded-'));

    try {
      const { electronApp, page } = await launchDucktivity({ userDataPath });
      const sectionNav = page.getByRole('navigation', { name: 'Ducktivity sections' });

      try {
        await page.evaluate(async () => {
          await window.ducktivity.diagnostics.seedPopulated();
        });

        await sectionNav.getByRole('button', { name: 'Journal', exact: true }).click();
        await page.getByRole('button', { name: 'New entry', exact: true }).first().click();
        await page.getByLabel('Title', { exact: true }).fill('Planning note');
        await page.getByLabel('Body', { exact: true }).fill('Quiet progress with a smaller scope.');
        await page.getByLabel('Include mood', { exact: true }).check();
        await page.getByLabel('Mood score', { exact: true }).selectOption('5');
        await page.getByLabel('Include energy', { exact: true }).check();
        await page.getByLabel('Energy score', { exact: true }).selectOption('4');
        await page.getByRole('dialog').locator('.relation-card').filter({ hasText: 'Tasks' }).getByLabel('Refine the planner shell').check();
        await page.getByRole('dialog').locator('.relation-card').filter({ hasText: 'Focus areas' }).getByLabel('Deep work').check();
        await page.getByRole('button', { name: 'Save', exact: true }).click();

        const detailPanel = page.locator('.knowledge-detail-panel');
        await expect(detailPanel.getByRole('heading', { name: 'Planning note', exact: true, level: 2 })).toBeVisible();
        await expect(detailPanel.getByText('Quiet progress with a smaller scope.')).toBeVisible();
        await expect(detailPanel.getByText('Refine the planner shell')).toBeVisible();
        await expect(detailPanel.getByText('Deep work - Secondary')).toBeVisible();

        await page.getByRole('button', { name: 'Back to library', exact: true }).click();
        await page.getByRole('button', { name: 'Notes', exact: true }).click();
        await expect(page.locator('.knowledge-list-panel').getByText('Planning note', { exact: true })).toBeVisible();

        await page.getByRole('button', { name: 'Weekly', exact: true }).click();
        await expect(page.getByRole('heading', { name: 'No entries match this view', exact: true, level: 2 })).toBeVisible();

        await page.getByRole('button', { name: 'All', exact: true }).click();
        await page.locator('.knowledge-list-panel').getByText('Planning note', { exact: true }).click();
        await detailPanel.getByRole('button', { name: 'Edit', exact: true }).click();
        await page.getByLabel('Title', { exact: true }).fill('Planning note updated');
        await page.getByRole('button', { name: 'Save', exact: true }).click();
        await expect(detailPanel.getByRole('heading', { name: 'Planning note updated', exact: true, level: 2 })).toBeVisible();

        await detailPanel.getByRole('button', { name: 'Delete', exact: true }).click();
        await expect(page.getByText('Planning note updated', { exact: true })).toHaveCount(0);
        await expect(detailPanel.getByRole('heading', { name: 'Daily Reflection - Mar 10', exact: true, level: 2 })).toBeVisible();

        await page.getByRole('button', { name: 'Back to library', exact: true }).click();
        await page.getByRole('button', { name: 'Weekly reflection', exact: true }).first().click();
        await expect(detailPanel.getByRole('heading', { name: /Weekly Reflection -/, level: 2 })).toBeVisible();
        await expect(detailPanel).toContainText('Weekly Reflection');
      } finally {
        await electronApp.close();
      }
    } finally {
      rmSync(userDataPath, { recursive: true, force: true });
    }
  });
});
