import keytar from 'keytar';

const KEYCHAIN_SERVICE = 'com.ducktivity.myduck.provider';

export interface ProviderSecretStore {
  readSecret(reference: string): Promise<string | null>;
  saveSecret(secret: string, reference: string): Promise<void>;
  deleteSecret(reference: string): Promise<void>;
}

export class KeytarProviderSecretStore implements ProviderSecretStore {
  async readSecret(reference: string): Promise<string | null> {
    const normalizedReference = reference.trim();

    if (normalizedReference.length === 0) {
      return null;
    }

    return keytar.getPassword(KEYCHAIN_SERVICE, normalizedReference);
  }

  async saveSecret(secret: string, reference: string): Promise<void> {
    const normalizedReference = reference.trim();

    if (normalizedReference.length === 0) {
      return;
    }

    await keytar.setPassword(KEYCHAIN_SERVICE, normalizedReference, secret);
  }

  async deleteSecret(reference: string): Promise<void> {
    const normalizedReference = reference.trim();

    if (normalizedReference.length === 0) {
      return;
    }

    await keytar.deletePassword(KEYCHAIN_SERVICE, normalizedReference);
  }
}

export class InMemoryProviderSecretStore implements ProviderSecretStore {
  private readonly secrets = new Map<string, string>();

  async readSecret(reference: string): Promise<string | null> {
    return this.secrets.get(reference) ?? null;
  }

  async saveSecret(secret: string, reference: string): Promise<void> {
    this.secrets.set(reference, secret);
  }

  async deleteSecret(reference: string): Promise<void> {
    this.secrets.delete(reference);
  }
}

export function createProviderSecretStore(): ProviderSecretStore {
  if (process.env.NODE_ENV === 'test') {
    return new InMemoryProviderSecretStore();
  }

  return new KeytarProviderSecretStore();
}
