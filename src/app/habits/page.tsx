import { HabitsHeader } from "@/components/habits/habits-header"
import { HabitsOverview } from "@/components/habits/habits-overview"
import { HabitsList } from "@/components/habits/habits-list"
import { CreateHabitDialog } from "@/components/habits/create-habit-dialog"
import { AppSidebar } from "@/components/app-sidebar"
import { SidebarProvider } from "@/components/ui/sidebar"

export default function HabitsPage() {
  return (
    <SidebarProvider>
      <div className="flex min-h-screen w-full">
        <AppSidebar />
        <main className="flex-1 flex flex-col">
          <HabitsHeader />
          <div className="flex-1 p-6 space-y-6">
            <HabitsOverview />
            <HabitsList />
          </div>
        </main>
      </div>
      <CreateHabitDialog />
    </SidebarProvider>
  )
}
