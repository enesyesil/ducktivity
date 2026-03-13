import { contextBridge, ipcRenderer } from 'electron';
import type { DucktivityApi } from '../shared/api.js';

const api: DucktivityApi = {
  app: {
    async getBootstrap() {
      return ipcRenderer.invoke('app:getBootstrap');
    },
    async getHealth() {
      return ipcRenderer.invoke('app:getHealth');
    }
  },
  home: {
    async getSnapshot() {
      return ipcRenderer.invoke('home:getSnapshot');
    }
  },
  diagnostics: {
    async getSnapshot() {
      return ipcRenderer.invoke('diagnostics:getSnapshot');
    },
    async seedEmpty() {
      return ipcRenderer.invoke('diagnostics:seedEmpty');
    },
    async seedPopulated() {
      return ipcRenderer.invoke('diagnostics:seedPopulated');
    },
    async reset() {
      return ipcRenderer.invoke('diagnostics:reset');
    }
  },
  focusAreas: {
    async list() {
      return ipcRenderer.invoke('focusAreas:list');
    },
    async count() {
      return ipcRenderer.invoke('focusAreas:count');
    },
    async create(draft) {
      return ipcRenderer.invoke('focusAreas:create', draft);
    },
    async update(id, draft) {
      return ipcRenderer.invoke('focusAreas:update', { id, draft });
    },
    async adjustPriority(id, delta) {
      return ipcRenderer.invoke('focusAreas:adjustPriority', { id, delta });
    },
    async setStatus(id, status) {
      return ipcRenderer.invoke('focusAreas:setStatus', { id, status });
    },
    async setRole(id, focusRole) {
      return ipcRenderer.invoke('focusAreas:setRole', { id, focusRole });
    },
    async delete(id) {
      return ipcRenderer.invoke('focusAreas:delete', { id });
    },
    async getRecommendation() {
      return ipcRenderer.invoke('focusAreas:getRecommendation');
    }
  },
  tasks: {
    async list() {
      return ipcRenderer.invoke('tasks:list');
    },
    async count() {
      return ipcRenderer.invoke('tasks:count');
    },
    async create(draft) {
      return ipcRenderer.invoke('tasks:create', draft);
    },
    async update(id, draft) {
      return ipcRenderer.invoke('tasks:update', { id, draft });
    },
    async setCompleted(id, isCompleted) {
      return ipcRenderer.invoke('tasks:setCompleted', { id, isCompleted });
    },
    async delete(id) {
      return ipcRenderer.invoke('tasks:delete', { id });
    }
  },
  pomodoro: {
    async list() {
      return ipcRenderer.invoke('pomodoro:list');
    },
    async count() {
      return ipcRenderer.invoke('pomodoro:count');
    },
    async create(draft) {
      return ipcRenderer.invoke('pomodoro:create', draft);
    },
    async update(id, draft) {
      return ipcRenderer.invoke('pomodoro:update', { id, draft });
    },
    async start(id) {
      return ipcRenderer.invoke('pomodoro:start', { id });
    },
    async pause(id) {
      return ipcRenderer.invoke('pomodoro:pause', { id });
    },
    async resume(id) {
      return ipcRenderer.invoke('pomodoro:resume', { id });
    },
    async complete(id) {
      return ipcRenderer.invoke('pomodoro:complete', { id });
    },
    async cancel(id) {
      return ipcRenderer.invoke('pomodoro:cancel', { id });
    },
    async delete(id) {
      return ipcRenderer.invoke('pomodoro:delete', { id });
    },
    async getRecommendation() {
      return ipcRenderer.invoke('pomodoro:getRecommendation');
    }
  },
  journal: {
    async list() {
      return ipcRenderer.invoke('journal:list');
    },
    async count() {
      return ipcRenderer.invoke('journal:count');
    },
    async create(draft) {
      return ipcRenderer.invoke('journal:create', draft);
    },
    async update(id, draft) {
      return ipcRenderer.invoke('journal:update', { id, draft });
    },
    async delete(id) {
      return ipcRenderer.invoke('journal:delete', { id });
    },
    async generate(kind) {
      return ipcRenderer.invoke('journal:generate', { kind });
    },
    async getRecommendation() {
      return ipcRenderer.invoke('journal:getRecommendation');
    }
  },
  docs: {
    async list() {
      return ipcRenderer.invoke('docs:list');
    },
    async count() {
      return ipcRenderer.invoke('docs:count');
    },
    async create(draft) {
      return ipcRenderer.invoke('docs:create', draft);
    },
    async update(id, draft) {
      return ipcRenderer.invoke('docs:update', { id, draft });
    },
    async delete(id) {
      return ipcRenderer.invoke('docs:delete', { id });
    },
    async generate(kind) {
      return ipcRenderer.invoke('docs:generate', { kind });
    },
    async getRecommendation() {
      return ipcRenderer.invoke('docs:getRecommendation');
    }
  },
  providers: {
    async list() {
      return ipcRenderer.invoke('providers:list');
    },
    async count() {
      return ipcRenderer.invoke('providers:count');
    },
    async create(draft) {
      return ipcRenderer.invoke('providers:create', draft);
    },
    async update(id, draft) {
      return ipcRenderer.invoke('providers:update', { id, draft });
    },
    async delete(id) {
      return ipcRenderer.invoke('providers:delete', { id });
    },
    async setEnabled(id, enabled) {
      return ipcRenderer.invoke('providers:setEnabled', { id, enabled });
    },
    async validate(id) {
      return ipcRenderer.invoke('providers:validate', { id });
    }
  },
  myduck: {
    async list() {
      return ipcRenderer.invoke('myduck:list');
    },
    async count() {
      return ipcRenderer.invoke('myduck:count');
    },
    async getHealth() {
      return ipcRenderer.invoke('myduck:getHealth');
    },
    async getCapabilities() {
      return ipcRenderer.invoke('myduck:getCapabilities');
    },
    async getContextSummary(section) {
      return ipcRenderer.invoke('myduck:getContextSummary', { section });
    },
    async getPromptPresets() {
      return ipcRenderer.invoke('myduck:getPromptPresets');
    },
    async sendPrompt(prompt, section, providerId = null) {
      return ipcRenderer.invoke('myduck:sendPrompt', { prompt, section, providerId });
    },
    async applyProposal(messageId) {
      return ipcRenderer.invoke('myduck:applyProposal', { messageId });
    },
    async dismissProposal(messageId) {
      return ipcRenderer.invoke('myduck:dismissProposal', { messageId });
    },
    async upgradeRecommendation(input) {
      return ipcRenderer.invoke('myduck:upgradeRecommendation', input);
    }
  }
};

contextBridge.exposeInMainWorld('ducktivity', api);
