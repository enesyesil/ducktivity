"use client"

import { useState } from "react"
import { CalendarHeader } from "@/components/calendar/calendar-header"
import { CalendarView } from "@/components/calendar/calendar-view"
import { CreateEventDialog } from "@/components/calendar/create-event-dialog"
import { AppSidebar } from "@/components/app-sidebar"
import { SidebarProvider } from "@/components/ui/sidebar"

export default function CalendarPage() {
  const [currentDate, setCurrentDate] = useState(new Date())
  const [view, setView] = useState<"day" | "week" | "month">("month")
  const [showCreateDialog, setShowCreateDialog] = useState(false)

  return (
    <SidebarProvider>
      <div className="flex min-h-screen w-full">
        <AppSidebar />
        <main className="flex-1 flex flex-col">
          <CalendarHeader
            currentDate={currentDate}
            view={view}
            onDateChange={setCurrentDate}
            onViewChange={setView}
            onCreateEvent={() => setShowCreateDialog(true)}
          />
          <div className="flex-1 p-6">
            <CalendarView currentDate={currentDate} view={view} />
          </div>
        </main>
      </div>
      <CreateEventDialog open={showCreateDialog} onOpenChange={setShowCreateDialog} />
    </SidebarProvider>
  )
}
