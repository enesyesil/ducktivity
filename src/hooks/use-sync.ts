"use client"

import { useState, useEffect } from "react"
import { syncManager, type SyncState } from "../lib/sync" // Adjust the path based on the actual location of the sync module

export function useSync() {
  const [syncState, setSyncState] = useState<SyncState>(syncManager.getState())

  useEffect(() => {
    const unsubscribe = syncManager.subscribe(setSyncState)
    return unsubscribe
  }, [])

  const addChange = async (type: "task" | "event" | "habit" | "completion", data: any, id?: string) => {
    return await syncManager.addChange(type, data, id)
  }

  const forceSync = async () => {
    await syncManager.forcSync()
  }

  const resolveConflict = async (conflictId: string, resolution: "local" | "remote") => {
    await syncManager.resolveConflict(conflictId, resolution)
  }

  const getLocalData = (type: "task" | "event" | "habit" | "completion") => {
    return syncManager.getLocalData(type)
  }

  return {
    syncState,
    addChange,
    forceSync,
    resolveConflict,
    getLocalData,
  }
}
