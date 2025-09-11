"use client"

import type React from "react"

import { useState } from "react"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Calendar, CheckSquare } from "lucide-react"

interface CreateItemDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  selectedDate: Date | null
}

export function CreateItemDialog({ open, onOpenChange, selectedDate }: CreateItemDialogProps) {
  const [itemType, setItemType] = useState<"event" | "task">("event")
  const [title, setTitle] = useState("")
  const [description, setDescription] = useState("")
  const [location, setLocation] = useState("")
  const [startTime, setStartTime] = useState("")
  const [endTime, setEndTime] = useState("")
  const [priority, setPriority] = useState("medium")

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    if (itemType === "event") {
      // Create event
      const eventData = {
        title,
        description,
        location,
        start_time: selectedDate
          ? new Date(`${selectedDate.toISOString().split("T")[0]}T${startTime}:00Z`).toISOString()
          : new Date().toISOString(),
        end_time: selectedDate
          ? new Date(`${selectedDate.toISOString().split("T")[0]}T${endTime}:00Z`).toISOString()
          : new Date().toISOString(),
        type: "meeting",
        color: "#0891b2",
      }

      try {
        await fetch("/api/calendar", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(eventData),
        })
      } catch (error) {
        console.error("Error creating event:", error)
      }
    } else {
      // Create task
      const taskData = {
        title,
        description,
        priority,
        due_date: selectedDate ? selectedDate.toISOString().split("T")[0] : new Date().toISOString().split("T")[0],
        status: "todo",
      }

      try {
        await fetch("/api/tasks", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(taskData),
        })
      } catch (error) {
        console.error("Error creating task:", error)
      }
    }

    // Reset form and close dialog
    setTitle("")
    setDescription("")
    setLocation("")
    setStartTime("")
    setEndTime("")
    setPriority("medium")
    onOpenChange(false)
  }

  const formatDate = (date: Date | null) => {
    if (!date) return ""
    return date.toLocaleDateString("en-US", {
      weekday: "long",
      year: "numeric",
      month: "long",
      day: "numeric",
    })
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle>Create New Item for {formatDate(selectedDate)}</DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Item Type Selection */}
          <div className="flex gap-2">
            <Button
              type="button"
              variant={itemType === "event" ? "default" : "outline"}
              onClick={() => setItemType("event")}
              className="flex-1"
            >
              <Calendar className="w-4 h-4 mr-2" />
              Event
            </Button>
            <Button
              type="button"
              variant={itemType === "task" ? "default" : "outline"}
              onClick={() => setItemType("task")}
              className="flex-1"
            >
              <CheckSquare className="w-4 h-4 mr-2" />
              Task
            </Button>
          </div>

          {/* Title */}
          <div className="space-y-2">
            <Label htmlFor="title">Title</Label>
            <Input
              id="title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={itemType === "event" ? "Event title" : "Task title"}
              required
            />
          </div>

          {/* Description */}
          <div className="space-y-2">
            <Label htmlFor="description">Description</Label>
            <Textarea
              id="description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder={itemType === "event" ? "Event description" : "Task description"}
              rows={3}
            />
          </div>

          {itemType === "event" ? (
            <>
              {/* Location */}
              <div className="space-y-2">
                <Label htmlFor="location">Location</Label>
                <Input
                  id="location"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  placeholder="Event location"
                />
              </div>

              {/* Time */}
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="startTime">Start Time</Label>
                  <Input
                    id="startTime"
                    type="time"
                    value={startTime}
                    onChange={(e) => setStartTime(e.target.value)}
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="endTime">End Time</Label>
                  <Input
                    id="endTime"
                    type="time"
                    value={endTime}
                    onChange={(e) => setEndTime(e.target.value)}
                    required
                  />
                </div>
              </div>
            </>
          ) : (
            <>
              {/* Priority */}
              <div className="space-y-2">
                <Label htmlFor="priority">Priority</Label>
                <Select value={priority} onValueChange={setPriority}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="low">Low</SelectItem>
                    <SelectItem value="medium">Medium</SelectItem>
                    <SelectItem value="high">High</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </>
          )}

          {/* Actions */}
          <div className="flex gap-2 pt-4">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)} className="flex-1">
              Cancel
            </Button>
            <Button type="submit" className="flex-1">
              Create {itemType === "event" ? "Event" : "Task"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}
