"use client"

// Data sync utilities for cross-device synchronization
export interface SyncItem {
  id: string
  type: "task" | "event" | "habit" | "completion"
  data: any
  lastModified: number
  version: number
  deviceId: string
}

export interface SyncState {
  isOnline: boolean
  isSyncing: boolean
  lastSync: number | null
  pendingChanges: number
  conflicts: SyncItem[]
}

class SyncManager {
  private deviceId: string
  private syncQueue: SyncItem[] = []
  private listeners: ((state: SyncState) => void)[] = []
  private state: SyncState = {
    isOnline: typeof navigator !== "undefined" ? navigator.onLine : true,
    isSyncing: false,
    lastSync: null,
    pendingChanges: 0,
    conflicts: [],
  }

  constructor() {
    this.deviceId = this.getOrCreateDeviceId()
    this.setupEventListeners()
    this.loadPendingChanges()
  }

  private getOrCreateDeviceId(): string {
    if (typeof window === "undefined") return "server"

    let deviceId = localStorage.getItem("deviceId")
    if (!deviceId) {
      deviceId = `device_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
      localStorage.setItem("deviceId", deviceId)
    }
    return deviceId
  }

  private setupEventListeners() {
    if (typeof window === "undefined") return

    window.addEventListener("online", () => {
      this.updateState({ isOnline: true })
      this.syncPendingChanges()
    })

    window.addEventListener("offline", () => {
      this.updateState({ isOnline: false })
    })

    // Auto-sync every 30 seconds when online
    setInterval(() => {
      if (this.state.isOnline && !this.state.isSyncing) {
        this.syncPendingChanges()
      }
    }, 30000)
  }

  private loadPendingChanges() {
    if (typeof window === "undefined") return

    const stored = localStorage.getItem("syncQueue")
    if (stored) {
      try {
        this.syncQueue = JSON.parse(stored)
        this.updateState({ pendingChanges: this.syncQueue.length })
      } catch (error) {
        console.error("Failed to load sync queue:", error)
      }
    }
  }

  private savePendingChanges() {
    if (typeof window === "undefined") return

    localStorage.setItem("syncQueue", JSON.stringify(this.syncQueue))
    this.updateState({ pendingChanges: this.syncQueue.length })
  }

  private updateState(updates: Partial<SyncState>) {
    this.state = { ...this.state, ...updates }
    this.listeners.forEach((listener) => listener(this.state))
  }

  public subscribe(listener: (state: SyncState) => void) {
    this.listeners.push(listener)
    return () => {
      this.listeners = this.listeners.filter((l) => l !== listener)
    }
  }

  public getState(): SyncState {
    return this.state
  }

  public async addChange(type: SyncItem["type"], data: any, id?: string) {
    const item: SyncItem = {
      id: id || `${type}_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      type,
      data,
      lastModified: Date.now(),
      version: 1,
      deviceId: this.deviceId,
    }

    // Store locally first
    this.storeLocally(item)

    // Add to sync queue
    this.syncQueue.push(item)
    this.savePendingChanges()

    // Try to sync immediately if online
    if (this.state.isOnline) {
      this.syncPendingChanges()
    }

    return item.id
  }

  private storeLocally(item: SyncItem) {
    if (typeof window === "undefined") return

    const key = `local_${item.type}_${item.id}`
    localStorage.setItem(key, JSON.stringify(item))
  }

  public getLocalData(type: SyncItem["type"]): SyncItem[] {
    if (typeof window === "undefined") return []

    const items: SyncItem[] = []
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i)
      if (key?.startsWith(`local_${type}_`)) {
        try {
          const item = JSON.parse(localStorage.getItem(key) || "")
          items.push(item)
        } catch (error) {
          console.error("Failed to parse local item:", error)
        }
      }
    }
    return items.sort((a, b) => b.lastModified - a.lastModified)
  }

  public async syncPendingChanges() {
    if (this.state.isSyncing || !this.state.isOnline || this.syncQueue.length === 0) {
      return
    }

    this.updateState({ isSyncing: true })

    try {
      // In a real app, this would sync with your backend
      await this.mockSyncToServer(this.syncQueue)

      // Clear synced items
      this.syncQueue = []
      this.savePendingChanges()

      this.updateState({
        isSyncing: false,
        lastSync: Date.now(),
        pendingChanges: 0,
      })
    } catch (error) {
      console.error("Sync failed:", error)
      this.updateState({ isSyncing: false })
    }
  }

  private async mockSyncToServer(items: SyncItem[]): Promise<void> {
    // Simulate network delay
    await new Promise((resolve) => setTimeout(resolve, 1000 + Math.random() * 2000))

    // Simulate occasional conflicts (10% chance)
    if (Math.random() < 0.1 && items.length > 0) {
      const conflictItem = { ...items[0], version: items[0].version + 1 }
      this.updateState({
        conflicts: [...this.state.conflicts, conflictItem],
      })
    }

    console.log("Synced items to server:", items)
  }

  public async resolveConflict(conflictId: string, resolution: "local" | "remote") {
    const conflicts = this.state.conflicts.filter((c) => c.id !== conflictId)
    this.updateState({ conflicts })

    // In a real app, you would apply the resolution
    console.log(`Resolved conflict ${conflictId} with ${resolution} version`)
  }

  public async forcSync() {
    await this.syncPendingChanges()
  }
}

export const syncManager = new SyncManager()
