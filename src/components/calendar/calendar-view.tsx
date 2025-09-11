"use client"
import { useState } from "react"
import { Card, CardContent } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Clock, MapPin, MoreHorizontal } from "lucide-react"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { CreateItemDialog } from "./create-item-dialog"

const mockEvents = [
  {
    id: 1,
    title: "Team Standup",
    description: "Daily team synchronization meeting",
    start_time: "2024-01-15T09:00:00Z",
    end_time: "2024-01-15T09:30:00Z",
    location: "Conference Room A",
    color: "#0891b2",
    type: "meeting",
  },
  {
    id: 2,
    title: "Client Presentation",
    description: "Present Q1 proposal to the client",
    start_time: "2024-01-17T14:00:00Z",
    end_time: "2024-01-17T15:00:00Z",
    location: "Client Office",
    color: "#dc2626",
    type: "meeting",
  },
  {
    id: 3,
    title: "Lunch with Sarah",
    description: "Catch up lunch with college friend",
    start_time: "2024-01-16T12:00:00Z",
    end_time: "2024-01-16T13:00:00Z",
    location: "Downtown Cafe",
    color: "#6366f1",
    type: "personal",
  },
  {
    id: 4,
    title: "Complete project proposal",
    description: "Task deadline",
    start_time: "2024-01-15T17:00:00Z",
    end_time: "2024-01-15T17:00:00Z",
    color: "#f59e0b",
    type: "task",
  },
]

interface CalendarViewProps {
  currentDate: Date
  view: "day" | "week" | "month"
}

export function CalendarView({ currentDate, view }: CalendarViewProps) {
  // Generate calendar grid
  const startOfMonth = new Date(currentDate.getFullYear(), currentDate.getMonth(), 1)
  const endOfMonth = new Date(currentDate.getFullYear(), currentDate.getMonth() + 1, 0)
  const startOfCalendar = new Date(startOfMonth)
  startOfCalendar.setDate(startOfCalendar.getDate() - startOfCalendar.getDay())

  const days: any[] = []
  const current = new Date(startOfCalendar)

  for (let i = 0; i < 42; i++) {
    days.push(new Date(current))
    current.setDate(current.getDate() + 1)
  }

  const getEventsForDay = (date: Date) => {
    return mockEvents.filter((event) => {
      const eventDate = new Date(event.start_time)
      return (
        eventDate.getDate() === date.getDate() &&
        eventDate.getMonth() === date.getMonth() &&
        eventDate.getFullYear() === date.getFullYear()
      )
    })
  }

  const isToday = (date: Date) => {
    const today = new Date()
    return (
      date.getDate() === today.getDate() &&
      date.getMonth() === today.getMonth() &&
      date.getFullYear() === today.getFullYear()
    )
  }

  const isCurrentMonth = (date: Date) => {
    return date.getMonth() === currentDate.getMonth()
  }

  const [dialogOpen, setDialogOpen] = useState(false)
  const [selectedDate, setSelectedDate] = useState<Date | null>(null)

  const handleDateClick = (date: Date) => {
    setSelectedDate(date)
    setDialogOpen(true)
  }

  // Day view component
  const DayView = () => {
    const dayEvents = getEventsForDay(currentDate)
    const hours = Array.from({ length: 24 }, (_, i) => i)

    return (
      <Card>
        <CardContent className="p-0">
          <div className="grid grid-cols-[80px_1fr]">
            {/* Time column */}
            <div className="border-r">
              {hours.map((hour) => (
                <div key={hour} className="h-16 border-b p-2 text-sm text-muted-foreground">
                  {hour === 0 ? "12 AM" : hour < 12 ? `${hour} AM` : hour === 12 ? "12 PM" : `${hour - 12} PM`}
                </div>
              ))}
            </div>

            {/* Events column */}
            <div className="relative">
              {hours.map((hour) => (
                <div
                  key={hour}
                  className="h-16 border-b relative cursor-pointer hover:bg-muted/20"
                  onClick={() => handleDateClick(currentDate)}
                >
                  {dayEvents
                    .filter((event) => new Date(event.start_time).getHours() === hour)
                    .map((event) => (
                      <div
                        key={event.id}
                        className="absolute left-1 right-1 p-2 rounded text-white text-sm cursor-pointer hover:opacity-80"
                        style={{
                          backgroundColor: event.color,
                          top: "4px",
                          height: "calc(100% - 8px)",
                        }}
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="font-medium truncate">{event.title}</div>
                        <div className="text-xs opacity-90 truncate">{event.location}</div>
                      </div>
                    ))}
                </div>
              ))}
            </div>
          </div>
        </CardContent>
      </Card>
    )
  }

  // Week view component
  const WeekView = () => {
    const startOfWeek = new Date(currentDate)
    startOfWeek.setDate(currentDate.getDate() - currentDate.getDay())

    const weekDays = Array.from({ length: 7 }, (_, i) => {
      const day = new Date(startOfWeek)
      day.setDate(startOfWeek.getDate() + i)
      return day
    })

    const hours = Array.from({ length: 24 }, (_, i) => i)

    return (
      <Card>
        <CardContent className="p-0">
          <div className="grid grid-cols-[80px_repeat(7,1fr)]">
            {/* Time column */}
            <div className="border-r">
              <div className="h-12 border-b"></div>
              {hours.map((hour) => (
                <div key={hour} className="h-16 border-b p-2 text-sm text-muted-foreground">
                  {hour === 0 ? "12 AM" : hour < 12 ? `${hour} AM` : hour === 12 ? "12 PM" : `${hour - 12} PM`}
                </div>
              ))}
            </div>

            {/* Day columns */}
            {weekDays.map((day, dayIndex) => (
              <div key={dayIndex} className="border-r last:border-r-0">
                {/* Day header */}
                <div
                  className="h-12 border-b p-2 text-center cursor-pointer hover:bg-muted/20"
                  onClick={() => handleDateClick(day)}
                >
                  <div className="text-sm font-medium">{day.toLocaleDateString("en-US", { weekday: "short" })}</div>
                  <div
                    className={`text-lg ${isToday(day) ? "bg-primary text-primary-foreground w-6 h-6 rounded-full flex items-center justify-center mx-auto" : ""}`}
                  >
                    {day.getDate()}
                  </div>
                </div>

                {/* Hour slots */}
                {hours.map((hour) => {
                  const dayEvents = getEventsForDay(day).filter(
                    (event) => new Date(event.start_time).getHours() === hour,
                  )

                  return (
                    <div
                      key={hour}
                      className="h-16 border-b relative cursor-pointer hover:bg-muted/20"
                      onClick={() => handleDateClick(day)}
                    >
                      {dayEvents.map((event) => (
                        <div
                          key={event.id}
                          className="absolute left-1 right-1 p-1 rounded text-white text-xs cursor-pointer hover:opacity-80"
                          style={{
                            backgroundColor: event.color,
                            top: "2px",
                            height: "calc(100% - 4px)",
                          }}
                          onClick={(e) => e.stopPropagation()}
                        >
                          <div className="font-medium truncate">{event.title}</div>
                        </div>
                      ))}
                    </div>
                  )
                })}
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    )
  }

  // Month view component
  const MonthView = () => {
    return (
      <Card>
        <CardContent className="p-0">
          {/* Days of week header */}
          <div className="grid grid-cols-7 border-b">
            {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((day) => (
              <div
                key={day}
                className="p-4 text-center text-sm font-medium text-muted-foreground border-r last:border-r-0"
              >
                {day}
              </div>
            ))}
          </div>

          {/* Calendar days */}
          <div className="grid grid-cols-7">
            {days.map((day, index) => {
              const dayEvents = getEventsForDay(day)
              return (
                <div
                  key={index}
                  className={`min-h-[120px] p-2 border-r border-b last:border-r-0 cursor-pointer hover:bg-muted/20 ${
                    !isCurrentMonth(day) ? "bg-muted/20" : ""
                  }`}
                  onClick={() => handleDateClick(day)}
                >
                  <div className="flex items-center justify-between mb-2">
                    <span
                      className={`text-sm font-medium ${
                        isToday(day)
                          ? "bg-primary text-primary-foreground w-6 h-6 rounded-full flex items-center justify-center"
                          : !isCurrentMonth(day)
                            ? "text-muted-foreground"
                            : ""
                      }`}
                    >
                      {day.getDate()}
                    </span>
                  </div>

                  <div className="space-y-1">
                    {dayEvents.slice(0, 3).map((event) => (
                      <div
                        key={event.id}
                        className="text-xs p-1 rounded text-white truncate cursor-pointer hover:opacity-80"
                        style={{ backgroundColor: event.color }}
                        title={event.title}
                        onClick={(e) => e.stopPropagation()}
                      >
                        {event.title}
                      </div>
                    ))}
                    {dayEvents.length > 3 && (
                      <div className="text-xs text-muted-foreground">+{dayEvents.length - 3} more</div>
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        </CardContent>
      </Card>
    )
  }

  return (
    <div className="space-y-4">
      {view === "day" && <DayView />}
      {view === "week" && <WeekView />}
      {view === "month" && <MonthView />}

      {/* Upcoming Events - only show in month view */}
      {view === "month" && (
        <Card>
          <CardContent className="p-6">
            <h3 className="text-lg font-semibold mb-4">Upcoming Events</h3>
            <div className="space-y-3">
              {mockEvents
                .filter((event) => new Date(event.start_time) >= new Date())
                .slice(0, 5)
                .map((event) => (
                  <div key={event.id} className="flex items-center gap-3 p-3 rounded-lg bg-muted/50">
                    <div className="w-3 h-3 rounded-full" style={{ backgroundColor: event.color }}></div>
                    <div className="flex-1">
                      <div className="flex items-center justify-between">
                        <h4 className="font-medium">{event.title}</h4>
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
                      <div className="flex items-center gap-4 text-sm text-muted-foreground mt-1">
                        <div className="flex items-center gap-1">
                          <Clock className="w-3 h-3" />
                          <span>
                            {new Date(event.start_time).toLocaleDateString()} at{" "}
                            {new Date(event.start_time).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                          </span>
                        </div>
                        {event.location && (
                          <div className="flex items-center gap-1">
                            <MapPin className="w-3 h-3" />
                            <span>{event.location}</span>
                          </div>
                        )}
                        <Badge variant="outline" className="text-xs">
                          {event.type}
                        </Badge>
                      </div>
                    </div>
                  </div>
                ))}
            </div>
          </CardContent>
        </Card>
      )}

      <CreateItemDialog open={dialogOpen} onOpenChange={setDialogOpen} selectedDate={selectedDate} />
    </div>
  )
}
