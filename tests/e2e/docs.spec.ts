import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';
import { launchDucktivity } from './app';

test.describe('Ducktivity docs', () => {
  test('supports manual docs from an empty planner', async () => {
    const userDataPath = mkdtempSync(join(tmpdir(), 'ducktivity-docs-empty-'));

    try {
      const { electronApp, page } = await launchDucktivity({ userDataPath });
      const sectionNav = page.getByRole('navigation', { name: 'Ducktivity sections' });

      try {
        await sectionNav.getByRole('button', { name: 'Docs', exact: true }).click();
        await expect(page.getByRole('heading', { name: 'Docs', exact: true, level: 1 })).toBeVisible();
        await expect(page.getByRole('heading', { name: 'No docs yet', exact: true, level: 2 })).toBeVisible();

        await page.getByRole('button', { name: 'New doc', exact: true }).first().click();
        await page.getByLabel('Title', { exact: true }).fill('Calm systems note');
        await page.getByLabel('Body', { exact: true }).fill('Keep the system small and review it weekly.');
        await page.getByRole('button', { name: 'Save', exact: true }).click();

        const detailPanel = page.locator('.knowledge-detail-panel');
        await expect(detailPanel.getByRole('heading', { name: 'Calm systems note', exact: true, level: 2 })).toBeVisible();
        await expect(detailPanel.getByText('Keep the system small and review it weekly.')).toBeVisible();

        await detailPanel.getByRole('button', { name: 'Delete', exact: true }).click();
        await expect(page.getByRole('heading', { name: 'No docs yet', exact: true, level: 2 })).toBeVisible();
      } finally {
        await electronApp.close();
      }
    } finally {
      rmSync(userDataPath, { recursive: true, force: true });
    }
  });

  test('supports create, edit, filtering, delete, and generated docs from seeded data', async () => {
    const userDataPath = mkdtempSync(join(tmpdir(), 'ducktivity-docs-seeded-'));

    try {
      const { electronApp, page } = await launchDucktivity({ userDataPath });
      const sectionNav = page.getByRole('navigation', { name: 'Ducktivity sections' });

      try {
        await page.evaluate(async () => {
          await window.ducktivity.diagnostics.seedPopulated();
        });

        await sectionNav.getByRole('button', { name: 'Docs', exact: true }).click();
        await page.getByRole('button', { name: 'New doc', exact: true }).first().click();
        await page.getByLabel('Title', { exact: true }).fill('Manual planning note');
        await page.getByLabel('Body', { exact: true }).fill('Use the weekly review as the source of truth.');
        await page.getByRole('dialog').locator('.relation-card').filter({ hasText: 'Tasks' }).getByLabel('Refine the planner shell').check();
        await page.getByRole('dialog').locator('.relation-card').filter({ hasText: 'Journal' }).getByLabel('Daily Reflection - Mar 10').check();
        await page.getByRole('button', { name: 'Save', exact: true }).click();

        const detailPanel = page.locator('.knowledge-detail-panel');
        await expect(detailPanel.getByRole('heading', { name: 'Manual planning note', exact: true, level: 2 })).toBeVisible();
        await expect(detailPanel.getByText('Refine the planner shell')).toBeVisible();
        await expect(detailPanel.getByText('Daily Reflection - Mar 10')).toBeVisible();

        await page.getByRole('button', { name: 'Back to library', exact: true }).click();
        await page.getByRole('button', { name: 'Notes', exact: true }).click();
        await expect(page.locator('.knowledge-list-panel').getByText('Manual planning note', { exact: true })).toBeVisible();

        await page.getByRole('button', { name: 'Generated', exact: true }).click();
        await expect(page.locator('.knowledge-list-panel').locator('.knowledge-row')).toHaveCount(1);
        await page.locator('.knowledge-list-panel').locator('.knowledge-row').first().click();
        await expect(detailPanel.getByRole('heading', { name: 'Weekly Review', exact: true, level: 2 })).toBeVisible();

        await page.getByRole('button', { name: 'Back to library', exact: true }).click();
        await page.getByRole('button', { name: 'All', exact: true }).click();
        await page.locator('.knowledge-list-panel').getByText('Manual planning note', { exact: true }).click();
        await detailPanel.getByRole('button', { name: 'Edit', exact: true }).click();
        await page.getByLabel('Title', { exact: true }).fill('Manual planning note updated');
        await page.getByRole('button', { name: 'Save', exact: true }).click();
        await expect(detailPanel.getByRole('heading', { name: 'Manual planning note updated', exact: true, level: 2 })).toBeVisible();

        await detailPanel.getByRole('button', { name: 'Delete', exact: true }).click();
        await expect(page.getByText('Manual planning note updated', { exact: true })).toHaveCount(0);
        await expect(detailPanel.getByRole('heading', { name: 'Weekly Review', exact: true, level: 2 })).toBeVisible();

        await page.getByRole('button', { name: 'Back to library', exact: true }).click();
        await page.getByRole('button', { name: 'Focus Brief', exact: true }).click();
        await expect(detailPanel.getByRole('heading', { name: /Focus Brief -/, level: 2 })).toBeVisible();
        await page.getByRole('button', { name: 'Back to library', exact: true }).click();
        await page.getByLabel('Kind filter', { exact: true }).selectOption('Focus Brief');
        await expect(page.locator('.knowledge-list-panel').locator('.knowledge-row')).toHaveCount(1);
        await page.locator('.knowledge-list-panel').locator('.knowledge-row').first().click();
        await expect(detailPanel.getByRole('heading', { name: /Focus Brief -/, level: 2 })).toBeVisible();
      } finally {
        await electronApp.close();
      }
    } finally {
      rmSync(userDataPath, { recursive: true, force: true });
    }
  });
});
