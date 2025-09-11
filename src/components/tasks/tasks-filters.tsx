import { Badge } from "@/components/ui/badge"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Calendar, CheckSquare, Clock, Flag } from "lucide-react"

export function TasksFilters() {
  return (
    <div className="flex flex-col sm:flex-row gap-4 items-start sm:items-center justify-between">
      <div className="flex flex-wrap gap-2">
        <Badge variant="default" className="gap-1">
          <CheckSquare className="w-3 h-3" />
          All Tasks
          <span className="ml-1 text-xs">24</span>
        </Badge>
        <Badge variant="outline" className="gap-1">
          <Clock className="w-3 h-3" />
          Due Today
          <span className="ml-1 text-xs">5</span>
        </Badge>
        <Badge variant="outline" className="gap-1">
          <Flag className="w-3 h-3" />
          High Priority
          <span className="ml-1 text-xs">3</span>
        </Badge>
        <Badge variant="outline" className="gap-1">
          <Calendar className="w-3 h-3" />
          This Week
          <span className="ml-1 text-xs">12</span>
        </Badge>
      </div>

      <div className="flex gap-2">
        <Select defaultValue="all">
          <SelectTrigger className="w-32">
            <SelectValue placeholder="Project" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Projects</SelectItem>
            <SelectItem value="work">Work</SelectItem>
            <SelectItem value="personal">Personal</SelectItem>
            <SelectItem value="health">Health</SelectItem>
          </SelectContent>
        </Select>

        <Select defaultValue="due-date">
          <SelectTrigger className="w-32">
            <SelectValue placeholder="Sort by" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="due-date">Due Date</SelectItem>
            <SelectItem value="priority">Priority</SelectItem>
            <SelectItem value="created">Created</SelectItem>
            <SelectItem value="updated">Updated</SelectItem>
          </SelectContent>
        </Select>
      </div>
    </div>
  )
}
