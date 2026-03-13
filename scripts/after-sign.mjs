import { existsSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import process from 'node:process';

function run(command, args, options = {}) {
  const result = spawnSync(command, args, {
    stdio: 'inherit',
    ...options
  });

  if (result.status !== 0) {
    throw new Error(`Command failed: ${command} ${args.join(' ')}`);
  }
}

export default async function afterSign(context) {
  if (context.electronPlatformName !== 'darwin') {
    return;
  }

  const { APPLE_ID, APPLE_APP_SPECIFIC_PASSWORD, APPLE_TEAM_ID } = process.env;

  if (!APPLE_ID || !APPLE_APP_SPECIFIC_PASSWORD || !APPLE_TEAM_ID) {
    globalThis.console.log(
      '[after-sign] Skipping notarization because APPLE_ID, APPLE_APP_SPECIFIC_PASSWORD, or APPLE_TEAM_ID is missing.'
    );
    return;
  }

  const appName = `${context.packager.appInfo.productFilename}.app`;
  const appPath = join(context.appOutDir, appName);

  if (!existsSync(appPath)) {
    throw new Error(`[after-sign] Signed app not found at ${appPath}`);
  }

  const archivePath = join(context.appOutDir, `${context.packager.appInfo.productFilename}-notarize.zip`);

  try {
    run('ditto', ['-c', '-k', '--sequesterRsrc', '--keepParent', appPath, archivePath]);
    run('xcrun', [
      'notarytool',
      'submit',
      archivePath,
      '--apple-id',
      APPLE_ID,
      '--password',
      APPLE_APP_SPECIFIC_PASSWORD,
      '--team-id',
      APPLE_TEAM_ID,
      '--wait'
    ]);
    run('xcrun', ['stapler', 'staple', appPath]);
  } finally {
    rmSync(archivePath, { force: true });
  }
}
