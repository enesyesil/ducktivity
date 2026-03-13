import type { DucktivityApi } from '@shared/api';

declare global {
  interface Window {
    ducktivity: DucktivityApi;
  }
}

export {};
