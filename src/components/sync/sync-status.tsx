"use client"

import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { useSync } from "@/hooks/use-sync"
import { Cloud, RefreshCw, Wifi, WifiOff, AlertTriangle } from "lucide-react"

export function SyncStatus() {
  const { syncState, forceSync } = useSync()

  const getSyncIcon = () => {
    if (!syncState.isOnline) {
      return <WifiOff className="w-4 h-4 text-muted-foreground" />
    }
    if (syncState.isSyncing) {
      return <RefreshCw className="w-4 h-4 animate-spin text-primary" />
    }
    if (syncState.pendingChanges > 0) {
      return <Cloud className="w-4 h-4 text-yellow-500" />
    }
    return <Cloud className="w-4 h-4 text-green-500" />
  }

  const getSyncText = () => {
    if (!syncState.isOnline) return "Offline"
    if (syncState.isSyncing) return "Syncing..."
    if (syncState.pendingChanges > 0) return `${syncState.pendingChanges} pending`
    return "Synced"
  }

  const getLastSyncText = () => {
    if (!syncState.lastSync) return "Never synced"
    const now = Date.now()
    const diff = now - syncState.lastSync
    const minutes = Math.floor(diff / 60000)
    const hours = Math.floor(minutes / 60)

    if (minutes < 1) return "Just now"
    if (minutes < 60) return `${minutes}m ago`
    if (hours < 24) return `${hours}h ago`
    return new Date(syncState.lastSync).toLocaleDateString()
  }

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="ghost" size="sm" className="gap-2 h-8">
          {getSyncIcon()}
          <span className="text-xs">{getSyncText()}</span>
          {syncState.conflicts.length > 0 && (
            <Badge variant="destructive" className="h-4 w-4 p-0 text-xs">
              {syncState.conflicts.length}
            </Badge>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-80" align="end">
        <div className="space-y-4">
          <div className="space-y-2">
            <h4 className="font-medium">Sync Status</h4>
            <div className="flex items-center justify-between text-sm">
              <span className="text-muted-foreground">Connection:</span>
              <div className="flex items-center gap-1">
                {syncState.isOnline ? (
                  <>
                    <Wifi className="w-3 h-3 text-green-500" />
                    <span className="text-green-500">Online</span>
                  </>
                ) : (
                  <>
                    <WifiOff className="w-3 h-3 text-red-500" />
                    <span className="text-red-500">Offline</span>
                  </>
                )}
              </div>
            </div>
            <div className="flex items-center justify-between text-sm">
              <span className="text-muted-foreground">Last sync:</span>
              <span>{getLastSyncText()}</span>
            </div>
            <div className="flex items-center justify-between text-sm">
              <span className="text-muted-foreground">Pending changes:</span>
              <span>{syncState.pendingChanges}</span>
            </div>
          </div>

          {syncState.conflicts.length > 0 && (
            <div className="space-y-2">
              <div className="flex items-center gap-2 text-sm font-medium text-destructive">
                <AlertTriangle className="w-4 h-4" />
                Sync Conflicts
              </div>
              <p className="text-xs text-muted-foreground">
                {syncState.conflicts.length} item(s) have conflicts that need resolution.
              </p>
              <Button variant="outline" size="sm" className="w-full bg-transparent">
                Resolve Conflicts
              </Button>
            </div>
          )}

          <div className="flex gap-2">
            <Button
              variant="outline"
              size="sm"
              className="flex-1 bg-transparent"
              onClick={forceSync}
              disabled={syncState.isSyncing || !syncState.isOnline}
            >
              {syncState.isSyncing ? (
                <>
                  <RefreshCw className="w-3 h-3 mr-1 animate-spin" />
                  Syncing...
                </>
              ) : (
                <>
                  <RefreshCw className="w-3 h-3 mr-1" />
                  Sync Now
                </>
              )}
            </Button>
          </div>
        </div>
      </PopoverContent>
    </Popover>
  )
}
