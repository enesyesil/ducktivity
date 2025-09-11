"use client"

import { useState } from "react"
import { useParams, useRouter } from "next/navigation"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { AppSidebar } from "@/components/app-sidebar"
import { SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Badge } from "@/components/ui/badge"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { ArrowLeft, Calendar, Clock, Flag, FileText, Save, Trash2 } from "lucide-react"

// Mock task data - in real app this would come from API
const mockTask = {
  id: 1,
  title: "Complete project proposal",
  description: "Write and finalize the Q1 project proposal for the client presentation",
  notes:
    "Key points to cover:\n- Budget breakdown\n- Timeline milestones\n- Resource allocation\n- Risk assessment\n\nClient feedback from last meeting:\n- Focus on ROI metrics\n- Include competitive analysis\n- Add implementation phases",
  priority: "high",
  status: "in-progress",
  project: "Client Project Alpha",
  due_date: "2024-01-20",
  created_at: "2024-01-10T10:00:00Z",
  updated_at: "2024-01-15T14:30:00Z",
}

export default function TaskDetailPage() {
  const params = useParams()
  const router = useRouter()
  const [task, setTask] = useState(mockTask)
  const [isEditing, setIsEditing] = useState(false)

  const handleSave = () => {
    // In real app, this would make an API call
    setIsEditing(false)
    console.log("[v0] Saving task:", task)
  }

  const handleDelete = () => {
    // In real app, this would make an API call
    console.log("[v0] Deleting task:", task.id)
    router.push("/tasks")
  }

  const getPriorityColor = (priority: string) => {
    switch (priority) {
      case "high":
        return "bg-red-500"
      case "medium":
        return "bg-yellow-500"
      case "low":
        return "bg-green-500"
      default:
        return "bg-gray-500"
    }
  }

  const getStatusColor = (status: string) => {
    switch (status) {
      case "completed":
        return "bg-green-100 text-green-800"
      case "in-progress":
        return "bg-blue-100 text-blue-800"
      case "todo":
        return "bg-gray-100 text-gray-800"
      default:
        return "bg-gray-100 text-gray-800"
    }
  }

  return (
    <SidebarProvider>
      <div className="flex min-h-screen w-full">
        <AppSidebar />
        <main className="flex-1 flex flex-col">
          <header className="border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
            <div className="flex h-16 items-center px-6 gap-4">
              <SidebarTrigger />
              <Button variant="ghost" size="icon" onClick={() => router.push("/tasks")}>
                <ArrowLeft className="w-4 h-4" />
              </Button>
              <h1 className="text-xl font-semibold">Task Details</h1>
              <div className="flex-1" />
              <div className="flex items-center gap-2">
                <Button variant="outline" onClick={() => setIsEditing(!isEditing)}>
                  {isEditing ? "Cancel" : "Edit"}
                </Button>
                {isEditing && (
                  <Button onClick={handleSave}>
                    <Save className="w-4 h-4 mr-2" />
                    Save
                  </Button>
                )}
                <Button variant="destructive" size="icon" onClick={handleDelete}>
                  <Trash2 className="w-4 h-4" />
                </Button>
              </div>
            </div>
          </header>

          <div className="flex-1 p-6 space-y-6">
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {/* Main Content */}
              <div className="lg:col-span-2 space-y-6">
                {/* Task Info */}
                <Card>
                  <CardHeader>
                    <div className="flex items-start justify-between">
                      <div className="space-y-2">
                        {isEditing ? (
                          <Input
                            value={task.title}
                            onChange={(e) => setTask({ ...task, title: e.target.value })}
                            className="text-xl font-semibold"
                          />
                        ) : (
                          <CardTitle className="text-xl">{task.title}</CardTitle>
                        )}
                        <div className="flex items-center gap-2">
                          <Badge className={getPriorityColor(task.priority)}>
                            <Flag className="w-3 h-3 mr-1" />
                            {task.priority}
                          </Badge>
                          <Badge variant="outline" className={getStatusColor(task.status)}>
                            {task.status}
                          </Badge>
                        </div>
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div>
                      <Label htmlFor="description">Description</Label>
                      {isEditing ? (
                        <Textarea
                          id="description"
                          value={task.description}
                          onChange={(e) => setTask({ ...task, description: e.target.value })}
                          className="mt-2"
                          rows={3}
                        />
                      ) : (
                        <p className="mt-2 text-muted-foreground">{task.description}</p>
                      )}
                    </div>
                  </CardContent>
                </Card>

                {/* Notes Section */}
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <FileText className="w-5 h-5" />
                      Notes
                    </CardTitle>
                    <CardDescription>Add detailed notes, ideas, and progress updates for this task</CardDescription>
                  </CardHeader>
                  <CardContent>
                    {isEditing ? (
                      <Textarea
                        value={task.notes}
                        onChange={(e) => setTask({ ...task, notes: e.target.value })}
                        placeholder="Add your notes here..."
                        className="min-h-[200px]"
                      />
                    ) : (
                      <div className="whitespace-pre-wrap text-sm">{task.notes || "No notes added yet."}</div>
                    )}
                  </CardContent>
                </Card>
              </div>

              {/* Sidebar */}
              <div className="space-y-6">
                {/* Task Properties */}
                <Card>
                  <CardHeader>
                    <CardTitle>Properties</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div>
                      <Label>Priority</Label>
                      {isEditing ? (
                        <Select value={task.priority} onValueChange={(value) => setTask({ ...task, priority: value })}>
                          <SelectTrigger className="mt-2">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="low">Low</SelectItem>
                            <SelectItem value="medium">Medium</SelectItem>
                            <SelectItem value="high">High</SelectItem>
                          </SelectContent>
                        </Select>
                      ) : (
                        <p className="mt-2 capitalize">{task.priority}</p>
                      )}
                    </div>

                    <div>
                      <Label>Status</Label>
                      {isEditing ? (
                        <Select value={task.status} onValueChange={(value) => setTask({ ...task, status: value })}>
                          <SelectTrigger className="mt-2">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="todo">To Do</SelectItem>
                            <SelectItem value="in-progress">In Progress</SelectItem>
                            <SelectItem value="completed">Completed</SelectItem>
                          </SelectContent>
                        </Select>
                      ) : (
                        <p className="mt-2 capitalize">{task.status.replace("-", " ")}</p>
                      )}
                    </div>

                    <div>
                      <Label>Project</Label>
                      {isEditing ? (
                        <Input
                          value={task.project}
                          onChange={(e) => setTask({ ...task, project: e.target.value })}
                          className="mt-2"
                        />
                      ) : (
                        <p className="mt-2">{task.project}</p>
                      )}
                    </div>

                    <div>
                      <Label className="flex items-center gap-2">
                        <Calendar className="w-4 h-4" />
                        Due Date
                      </Label>
                      {isEditing ? (
                        <Input
                          type="date"
                          value={task.due_date}
                          onChange={(e) => setTask({ ...task, due_date: e.target.value })}
                          className="mt-2"
                        />
                      ) : (
                        <p className="mt-2">{new Date(task.due_date).toLocaleDateString()}</p>
                      )}
                    </div>
                  </CardContent>
                </Card>

                {/* Timestamps */}
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <Clock className="w-4 h-4" />
                      Timeline
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-2 text-sm">
                    <div>
                      <span className="text-muted-foreground">Created:</span>
                      <p>{new Date(task.created_at).toLocaleString()}</p>
                    </div>
                    <div>
                      <span className="text-muted-foreground">Last updated:</span>
                      <p>{new Date(task.updated_at).toLocaleString()}</p>
                    </div>
                  </CardContent>
                </Card>
              </div>
            </div>
          </div>
        </main>
      </div>
    </SidebarProvider>
  )
}
