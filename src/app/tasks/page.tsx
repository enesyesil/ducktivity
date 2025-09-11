import { TasksHeader } from "@/components/tasks/tasks-header"
import { TasksFilters } from "@/components/tasks/tasks-filters"
import { TasksList } from "@/components/tasks/tasks-list"
import { CreateTaskDialog } from "@/components/tasks/create-task-dialog"
import { AppSidebar } from "@/components/app-sidebar"
import { SidebarProvider } from "@/components/ui/sidebar"

export default function TasksPage() {
  return (
    <SidebarProvider>
      <div className="flex min-h-screen w-full">
        <AppSidebar />
        <main className="flex-1 flex flex-col">
          <TasksHeader />
          <div className="flex-1 p-6 space-y-6">
            <TasksFilters />
            <TasksList />
          </div>
        </main>
      </div>
      <CreateTaskDialog />
    </SidebarProvider>
  )
}
