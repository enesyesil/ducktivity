import { SidebarTrigger } from "@/components/ui/sidebar"
import { Button } from "@/components/ui/button"
import { Plus, Bell, Search } from "lucide-react"
import { Input } from "@/components/ui/input"
import { SyncStatus } from "@/components/sync/sync-status"

export function DashboardHeader() {
  const currentDate = new Date().toLocaleDateString("en-US", {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
  })

  return (
    <header className="border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
      <div className="flex h-16 items-center px-6 gap-4">
        <SidebarTrigger />

        <div className="flex-1">
          <div className="flex items-center gap-4">
            <div>
              <h1 className="text-xl font-semibold">Good morning!</h1>
              <p className="text-sm text-muted-foreground">{currentDate}</p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input placeholder="Search tasks, events..." className="pl-10 w-64" />
          </div>
          <SyncStatus />
          <Button variant="outline" size="icon">
            <Bell className="w-4 h-4" />
          </Button>
          <Button size="sm" className="gap-2">
            <Plus className="w-4 h-4" />
            Quick Add
          </Button>
        </div>
      </div>
    </header>
  )
}
