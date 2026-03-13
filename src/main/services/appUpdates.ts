export const AUTO_UPDATE_MODE = 'disabled' as const;

export type AutoUpdateConfig = {
  mode: typeof AUTO_UPDATE_MODE;
  statusMessage: string;
};

export function configureAutoUpdates(): AutoUpdateConfig {
  return {
    mode: AUTO_UPDATE_MODE,
    statusMessage:
      'Auto-updates are disabled. Release installs are distributed manually until a signed update channel exists.'
  };
}
