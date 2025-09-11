"use client"

import { useState } from "react"
import { Card, CardContent } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Progress } from "@/components/ui/progress"
import { Badge } from "@/components/ui/badge"
import { Check, Plus, Minus, MoreHorizontal, Flame } from "lucide-react"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"

const mockHabits = [
  {
    id: 1,
    name: "Morning Meditation",
    description: "Start the day with 10 minutes of mindfulness",
    frequency: "daily",
    target_count: 1,
    current_count: 1,
    color: "#6366f1",
    streak: 12,
    completed_today: true,
  },
  {
    id: 2,
    name: "Read for 30 minutes",
    description: "Read books or articles for personal development",
    frequency: "daily",
    target_count: 1,
    current_count: 0,
    color: "#0891b2",
    streak: 8,
    completed_today: false,
  },
  {
    id: 3,
    name: "Exercise",
    description: "Any form of physical activity for at least 30 minutes",
    frequency: "daily",
    target_count: 1,
    current_count: 1,
    color: "#10b981",
    streak: 5,
    completed_today: true,
  },
  {
    id: 4,
    name: "Drink 8 glasses of water",
    description: "Stay hydrated throughout the day",
    frequency: "daily",
    target_count: 8,
    current_count: 6,
    color: "#06b6d4",
    streak: 15,
    completed_today: false,
  },
  {
    id: 5,
    name: "Weekly planning",
    description: "Plan and review the upcoming week",
    frequency: "weekly",
    target_count: 1,
    current_count: 1,
    color: "#8b5cf6",
    streak: 4,
    completed_today: true,
  },
]

export function HabitsList() {
  const [habits, setHabits] = useState(mockHabits)

  const updateHabitCount = (habitId: number, increment: boolean) => {
    setHabits((prev) =>
      prev.map((habit) => {
        if (habit.id === habitId) {
          const newCount = increment
            ? Math.min(habit.current_count + 1, habit.target_count)
            : Math.max(habit.current_count - 1, 0)
          return {
            ...habit,
            current_count: newCount,
            completed_today: newCount >= habit.target_count,
          }
        }
        return habit
      }),
    )
  }

  const getProgressPercentage = (current: number, target: number) => {
    return Math.min((current / target) * 100, 100)
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold">Today's Habits</h2>
        <Badge variant="outline">
          {habits.filter((h) => h.completed_today).length} of {habits.length} completed
        </Badge>
      </div>

      <div className="grid gap-4">
        {habits.map((habit) => (
          <Card key={habit.id} className={`transition-all ${habit.completed_today ? "ring-2 ring-green-500/20" : ""}`}>
            <CardContent className="p-6">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-3">
                  <div className="w-4 h-4 rounded-full" style={{ backgroundColor: habit.color }}></div>
                  <div>
                    <h3 className="font-medium">{habit.name}</h3>
                    <p className="text-sm text-muted-foreground">{habit.description}</p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  {habit.streak > 0 && (
                    <Badge variant="outline" className="gap-1">
                      <Flame className="w-3 h-3" />
                      {habit.streak}
                    </Badge>
                  )}
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="ghost" size="icon" className="h-8 w-8">
                        <MoreHorizontal className="w-4 h-4" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem>Edit</DropdownMenuItem>
                      <DropdownMenuItem>View History</DropdownMenuItem>
                      <DropdownMenuItem className="text-destructive">Delete</DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>
              </div>

              <div className="space-y-3">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-muted-foreground">Progress</span>
                  <span className="font-medium">
                    {habit.current_count} / {habit.target_count}
                    {habit.frequency === "daily" && habit.target_count > 1 && " times"}
                  </span>
                </div>

                <Progress value={getProgressPercentage(habit.current_count, habit.target_count)} className="h-2" />

                <div className="flex items-center justify-between">
                  <Badge variant={habit.frequency === "daily" ? "default" : "secondary"} className="text-xs">
                    {habit.frequency}
                  </Badge>

                  <div className="flex items-center gap-2">
                    {habit.target_count > 1 && (
                      <>
                        <Button
                          variant="outline"
                          size="icon"
                          className="h-8 w-8 bg-transparent"
                          onClick={() => updateHabitCount(habit.id, false)}
                          disabled={habit.current_count === 0}
                        >
                          <Minus className="w-3 h-3" />
                        </Button>
                        <Button
                          variant="outline"
                          size="icon"
                          className="h-8 w-8 bg-transparent"
                          onClick={() => updateHabitCount(habit.id, true)}
                          disabled={habit.current_count >= habit.target_count}
                        >
                          <Plus className="w-3 h-3" />
                        </Button>
                      </>
                    )}

                    <Button
                      variant={habit.completed_today ? "default" : "outline"}
                      size="sm"
                      className="gap-2"
                      onClick={() => updateHabitCount(habit.id, !habit.completed_today)}
                    >
                      <Check className="w-3 h-3" />
                      {habit.completed_today ? "Done" : "Mark Done"}
                    </Button>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  )
}
