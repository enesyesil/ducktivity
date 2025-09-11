import { Card, CardContent } from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Calendar, Flag, MoreHorizontal, Tag } from "lucide-react"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"

const mockTasks = [
  {
    id: 1,
    title: "Complete project proposal",
    description: "Finish the Q1 project proposal for the new client",
    completed: false,
    priority: "high",
    dueDate: "2024-01-15",
    project: "Work",
    tags: ["urgent", "client"],
  },
  {
    id: 2,
    title: "Review team feedback",
    description: "Go through the feedback from last week's sprint review",
    completed: false,
    priority: "medium",
    dueDate: "2024-01-14",
    project: "Work",
    tags: ["team", "review"],
  },
  {
    id: 3,
    title: "Plan weekend trip",
    description: "Research and book accommodation for the weekend getaway",
    completed: false,
    priority: "low",
    dueDate: "2024-01-18",
    project: "Personal",
    tags: ["travel", "leisure"],
  },
  {
    id: 4,
    title: "Grocery shopping",
    description: "Buy ingredients for meal prep this week",
    completed: false,
    priority: "medium",
    dueDate: "2024-01-14",
    project: "Personal",
    tags: ["shopping", "food"],
  },
  {
    id: 5,
    title: "Morning workout",
    description: "Complete 30-minute cardio session",
    completed: true,
    priority: "medium",
    dueDate: "2024-01-13",
    project: "Health",
    tags: ["exercise", "cardio"],
  },
]

const priorityColors = {
  low: "bg-chart-4",
  medium: "bg-chart-2",
  high: "bg-chart-1",
  urgent: "bg-destructive",
}

const priorityLabels = {
  low: "Low",
  medium: "Medium",
  high: "High",
  urgent: "Urgent",
}

export function TasksList() {
  return (
    <div className="space-y-3">
      {mockTasks.map((task) => (
        <Card key={task.id} className={`transition-all hover:shadow-md ${task.completed ? "opacity-60" : ""}`}>
          <CardContent className="p-4">
            <div className="flex items-start gap-3">
              <Checkbox checked={task.completed} className="mt-1" />

              <div className="flex-1 space-y-2">
                <div className="flex items-start justify-between">
                  <div className="space-y-1">
                    <h3 className={`font-medium ${task.completed ? "line-through text-muted-foreground" : ""}`}>
                      {task.title}
                    </h3>
                    {task.description && <p className="text-sm text-muted-foreground">{task.description}</p>}
                  </div>

                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="ghost" size="icon" className="h-8 w-8">
                        <MoreHorizontal className="w-4 h-4" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem>Edit</DropdownMenuItem>
                      <DropdownMenuItem>Duplicate</DropdownMenuItem>
                      <DropdownMenuItem className="text-destructive">Delete</DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>

                <div className="flex items-center gap-4 text-sm text-muted-foreground">
                  <div className="flex items-center gap-1">
                    <Flag className="w-3 h-3" />
                    <div
                      className={`w-2 h-2 rounded-full ${priorityColors[task.priority as keyof typeof priorityColors]}`}
                    ></div>
                    <span>{priorityLabels[task.priority as keyof typeof priorityLabels]}</span>
                  </div>

                  <div className="flex items-center gap-1">
                    <Calendar className="w-3 h-3" />
                    <span>{new Date(task.dueDate).toLocaleDateString()}</span>
                  </div>

                  <Badge variant="outline" className="text-xs">
                    {task.project}
                  </Badge>
                </div>

                {task.tags.length > 0 && (
                  <div className="flex items-center gap-1 flex-wrap">
                    <Tag className="w-3 h-3 text-muted-foreground" />
                    {task.tags.map((tag) => (
                      <Badge key={tag} variant="secondary" className="text-xs">
                        {tag}
                      </Badge>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  )
}
