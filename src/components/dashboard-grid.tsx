import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Progress } from "@/components/ui/progress"
import { CheckSquare, Calendar, Target, TrendingUp, Clock, Plus } from "lucide-react"
import { ConflictResolver } from "@/components/sync/conflict-resolver"

export function DashboardGrid() {
  return (
    <div className="space-y-6">
      <ConflictResolver />

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {/* Today's Tasks */}
        <Card className="col-span-1 md:col-span-2 lg:col-span-1">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-base font-medium flex items-center gap-2">
              <CheckSquare className="w-4 h-4 text-primary" />
              Today's Tasks
            </CardTitle>
            <Button variant="ghost" size="sm">
              <Plus className="w-4 h-4" />
            </Button>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-2xl font-bold">5</span>
              <span className="text-sm text-muted-foreground">3 completed</span>
            </div>
            <Progress value={60} className="h-2" />
            <div className="space-y-2">
              <div className="flex items-center gap-2 p-2 rounded-lg bg-muted/50">
                <div className="w-2 h-2 rounded-full bg-primary"></div>
                <span className="text-sm flex-1">Complete project proposal</span>
                <Badge variant="secondary" className="text-xs">
                  High
                </Badge>
              </div>
              <div className="flex items-center gap-2 p-2 rounded-lg bg-muted/50">
                <div className="w-2 h-2 rounded-full bg-accent"></div>
                <span className="text-sm flex-1">Review team feedback</span>
                <Badge variant="outline" className="text-xs">
                  Medium
                </Badge>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Upcoming Events */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-base font-medium flex items-center gap-2">
              <Calendar className="w-4 h-4 text-accent" />
              Upcoming Events
            </CardTitle>
            <Button variant="ghost" size="sm">
              <Plus className="w-4 h-4" />
            </Button>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="space-y-2">
              <div className="flex items-start gap-3 p-2 rounded-lg bg-muted/50">
                <div className="text-center min-w-[40px]">
                  <div className="text-xs text-muted-foreground">Today</div>
                  <div className="text-sm font-medium">9:00</div>
                </div>
                <div className="flex-1">
                  <div className="text-sm font-medium">Team Standup</div>
                  <div className="text-xs text-muted-foreground">Conference Room A</div>
                </div>
              </div>
              <div className="flex items-start gap-3 p-2 rounded-lg bg-muted/50">
                <div className="text-center min-w-[40px]">
                  <div className="text-xs text-muted-foreground">Thu</div>
                  <div className="text-sm font-medium">14:00</div>
                </div>
                <div className="flex-1">
                  <div className="text-sm font-medium">Client Presentation</div>
                  <div className="text-xs text-muted-foreground">Client Office</div>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Habit Tracker */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-base font-medium flex items-center gap-2">
              <Target className="w-4 h-4 text-chart-3" />
              Today's Habits
            </CardTitle>
            <Button variant="ghost" size="sm">
              <Plus className="w-4 h-4" />
            </Button>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="w-3 h-3 rounded-full bg-chart-1"></div>
                  <span className="text-sm">Morning Meditation</span>
                </div>
                <div className="w-5 h-5 rounded border-2 border-primary bg-primary flex items-center justify-center">
                  <div className="w-2 h-2 bg-primary-foreground rounded-full"></div>
                </div>
              </div>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="w-3 h-3 rounded-full bg-chart-2"></div>
                  <span className="text-sm">Read 30 minutes</span>
                </div>
                <div className="w-5 h-5 rounded border-2 border-muted-foreground"></div>
              </div>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="w-3 h-3 rounded-full bg-chart-3"></div>
                  <span className="text-sm">Exercise</span>
                </div>
                <div className="w-5 h-5 rounded border-2 border-muted-foreground"></div>
              </div>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="w-3 h-3 rounded-full bg-chart-4"></div>
                  <span className="text-sm">Water (6/8 glasses)</span>
                </div>
                <Progress value={75} className="h-2 flex-1 mx-2" />
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Weekly Overview */}
        <Card className="col-span-1 md:col-span-2">
          <CardHeader>
            <CardTitle className="text-base font-medium flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-chart-1" />
              Weekly Overview
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div className="text-center">
                <div className="text-2xl font-bold text-primary">23</div>
                <div className="text-xs text-muted-foreground">Tasks Completed</div>
              </div>
              <div className="text-center">
                <div className="text-2xl font-bold text-accent">8</div>
                <div className="text-xs text-muted-foreground">Events Attended</div>
              </div>
              <div className="text-center">
                <div className="text-2xl font-bold text-chart-3">85%</div>
                <div className="text-xs text-muted-foreground">Habit Success</div>
              </div>
              <div className="text-center">
                <div className="text-2xl font-bold text-chart-2">32h</div>
                <div className="text-xs text-muted-foreground">Focus Time</div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Quick Actions */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base font-medium flex items-center gap-2">
              <Clock className="w-4 h-4 text-muted-foreground" />
              Quick Actions
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            <Button variant="outline" className="w-full justify-start gap-2 bg-transparent">
              <Plus className="w-4 h-4" />
              Add Task
            </Button>
            <Button variant="outline" className="w-full justify-start gap-2 bg-transparent">
              <Calendar className="w-4 h-4" />
              Schedule Event
            </Button>
            <Button variant="outline" className="w-full justify-start gap-2 bg-transparent">
              <Target className="w-4 h-4" />
              Log Habit
            </Button>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
