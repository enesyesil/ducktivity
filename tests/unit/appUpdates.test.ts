import { AUTO_UPDATE_MODE, configureAutoUpdates } from '@main/services/appUpdates';

describe('app update configuration', () => {
  it('keeps packaged builds in explicit manual-release mode', () => {
    expect(AUTO_UPDATE_MODE).toBe('disabled');
    expect(configureAutoUpdates()).toEqual({
      mode: 'disabled',
      statusMessage:
        'Auto-updates are disabled. Release installs are distributed manually until a signed update channel exists.'
    });
  });
});
