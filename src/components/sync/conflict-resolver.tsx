"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Badge } from "@/components/ui/badge"
import { useSync } from "../../hooks/use-sync"
import { AlertTriangle, Clock, Smartphone, Cloud } from "lucide-react"

export function ConflictResolver() {
  const { syncState, resolveConflict } = useSync()
  const [selectedConflict, setSelectedConflict] = useState<string | null>(null)

  if (syncState.conflicts.length === 0) return null

  const conflict = syncState.conflicts.find((c) => c.id === selectedConflict)

  return (
    <>
      {/* Conflict notification */}
      <Card className="border-destructive/50 bg-destructive/5">
        <CardHeader className="pb-3">
          <CardTitle className="text-sm flex items-center gap-2 text-destructive">
            <AlertTriangle className="w-4 h-4" />
            Sync Conflicts Detected
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <p className="text-sm text-muted-foreground">
            {syncState.conflicts.length} item(s) have been modified on multiple devices and need your attention.
          </p>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={() => setSelectedConflict(syncState.conflicts[0]?.id)}>
              Review Conflicts
            </Button>
            <Button variant="outline" size="sm">
              Auto-resolve (Keep Latest)
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Conflict resolution dialog */}
      <Dialog open={!!selectedConflict} onOpenChange={() => setSelectedConflict(null)}>
        <DialogContent className="sm:max-w-[600px]">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <AlertTriangle className="w-5 h-5 text-destructive" />
              Resolve Sync Conflict
            </DialogTitle>
          </DialogHeader>

          {conflict && (
            <div className="space-y-4">
              <div className="text-sm text-muted-foreground">
                This {conflict.type} has been modified on multiple devices. Choose which version to keep:
              </div>

              <div className="grid grid-cols-2 gap-4">
                {/* Local version */}
                <Card className="cursor-pointer hover:ring-2 hover:ring-primary/20">
                  <CardHeader className="pb-3">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <Smartphone className="w-4 h-4" />
                        <span className="font-medium">This Device</span>
                      </div>
                      <Badge variant="outline">Local</Badge>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-2">
                    <div className="text-sm">
                      <div className="font-medium">{conflict.data.title || conflict.data.name}</div>
                      <div className="text-muted-foreground">{conflict.data.description?.substring(0, 100)}...</div>
                    </div>
                    <div className="flex items-center gap-1 text-xs text-muted-foreground">
                      <Clock className="w-3 h-3" />
                      Modified {new Date(conflict.lastModified).toLocaleString()}
                    </div>
                    <Button
                      variant="outline"
                      size="sm"
                      className="w-full bg-transparent"
                      onClick={() => {
                        resolveConflict(conflict.id, "local")
                        setSelectedConflict(null)
                      }}
                    >
                      Keep This Version
                    </Button>
                  </CardContent>
                </Card>

                {/* Remote version */}
                <Card className="cursor-pointer hover:ring-2 hover:ring-primary/20">
                  <CardHeader className="pb-3">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <Cloud className="w-4 h-4" />
                        <span className="font-medium">Other Device</span>
                      </div>
                      <Badge variant="outline">Remote</Badge>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-2">
                    <div className="text-sm">
                      <div className="font-medium">{conflict.data.title || conflict.data.name}</div>
                      <div className="text-muted-foreground">{conflict.data.description?.substring(0, 100)}...</div>
                    </div>
                    <div className="flex items-center gap-1 text-xs text-muted-foreground">
                      <Clock className="w-3 h-3" />
                      Modified {new Date(conflict.lastModified + 60000).toLocaleString()}
                    </div>
                    <Button
                      variant="outline"
                      size="sm"
                      className="w-full bg-transparent"
                      onClick={() => {
                        resolveConflict(conflict.id, "remote")
                        setSelectedConflict(null)
                      }}
                    >
                      Keep This Version
                    </Button>
                  </CardContent>
                </Card>
              </div>

              <div className="flex justify-end gap-2 pt-4 border-t">
                <Button variant="outline" onClick={() => setSelectedConflict(null)}>
                  Cancel
                </Button>
                <Button variant="destructive">Merge Manually</Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  )
}
