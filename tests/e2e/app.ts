import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { _electron as electron, expect, type ElectronApplication, type Page } from '@playwright/test';

export async function launchDucktivity(): Promise<{
  electronApp: ElectronApplication;
  page: Page;
}>;
export async function launchDucktivity(options?: {
  userDataPath?: string;
}): Promise<{
  electronApp: ElectronApplication;
  page: Page;
}> {
  const mainEntry = join(process.cwd(), 'out/main/index.js');

  if (!existsSync(mainEntry)) {
    throw new Error(`Missing built Electron entrypoint at ${mainEntry}. Run "pnpm build" first.`);
  }

  let lastError: unknown;

  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      const electronApp = await electron.launch({
        args: [mainEntry],
        env: {
          ...process.env,
          ...(options?.userDataPath
            ? { DUCKTIVITY_USER_DATA_PATH: options.userDataPath }
            : {}),
          NODE_ENV: 'test'
        }
      });

      const page = await electronApp.firstWindow();
      await page.waitForLoadState('domcontentloaded');
      await expect(page.getByRole('button', { name: 'Home' })).toBeVisible();

      return { electronApp, page };
    } catch (error) {
      lastError = error;

      if (attempt < 2) {
        await new Promise((resolve) => {
          setTimeout(resolve, 250);
        });
      }
    }
  }

  throw lastError instanceof Error ? lastError : new Error('Failed to launch Ducktivity.');
}
