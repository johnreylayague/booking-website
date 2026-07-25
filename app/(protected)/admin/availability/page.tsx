"use client";

import { useState } from "react";
import { format } from "date-fns";
import { Calendar } from "@/components/ui/calendar";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { courts } from "@/lib/mock-data";
import { cn } from "@/lib/utils";

const TIME_SLOTS = [
  "06:00", "07:00", "08:00", "09:00", "10:00", "11:00",
  "12:00", "13:00", "14:00", "15:00", "16:00", "17:00",
  "18:00", "19:00", "20:00", "21:00", "22:00",
];

export default function AdminAvailabilityPage() {
  const [selectedCourtId, setSelectedCourtId] = useState<string>("");
  const [selectedDate, setSelectedDate] = useState<Date | undefined>(undefined);
  const [blockedSlots, setBlockedSlots] = useState<string[]>([]);

  const selectedCourt = courts.find((c) => c.id === selectedCourtId);

  const getSlotKey = (date: Date, time: string) => {
    return `${format(date, "yyyy-MM-dd")}-${time}`;
  };

  const isSlotBlocked = (date: Date, time: string) => {
    if (!date) return false;
    return blockedSlots.includes(getSlotKey(date, time));
  };

  const toggleSlot = (date: Date, time: string) => {
    const key = getSlotKey(date, time);
    if (blockedSlots.includes(key)) {
      setBlockedSlots(blockedSlots.filter((s) => s !== key));
    } else {
      setBlockedSlots([...blockedSlots, key]);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Manage Availability</h1>
        <p className="text-muted-foreground">
          Set blocked and available time slots for your courts
        </p>
      </div>

      <div className="flex flex-col gap-4 md:flex-row md:items-center">
        <div className="w-full md:w-64">
          <Select value={selectedCourtId} onValueChange={(value) => setSelectedCourtId(value || "")}>
            <SelectTrigger>
              <SelectValue placeholder="Select court" />
            </SelectTrigger>
            <SelectContent>
              {courts.map((court) => (
                <SelectItem key={court.id} value={court.id}>
                  {court.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {selectedCourt && (
          <Badge variant="outline" className="md:ml-2">
            {selectedCourt.venue}
          </Badge>
        )}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Select Date</CardTitle>
          </CardHeader>
          <CardContent>
            <Calendar
              mode="single"
              selected={selectedDate}
              onSelect={setSelectedDate}
              className="rounded-md border"
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>
              {selectedDate
                ? `Time Slots for ${format(selectedDate, "MMMM d, yyyy")}`
                : "Select a date to view time slots"}
            </CardTitle>
          </CardHeader>
          <CardContent>
            {!selectedDate ? (
              <p className="text-muted-foreground text-center py-8">
                Select a date from the calendar to view and manage time slots
              </p>
            ) : !selectedCourtId ? (
              <p className="text-muted-foreground text-center py-8">
                Select a court to view time slots
              </p>
            ) : (
              <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                {TIME_SLOTS.map((time) => {
                  const blocked = isSlotBlocked(selectedDate, time);
                  return (
                    <Button
                      key={time}
                      variant={blocked ? "secondary" : "outline"}
                      size="sm"
                      onClick={() => toggleSlot(selectedDate, time)}
                      className={cn(
                        "text-xs",
                        blocked && "bg-muted line-through opacity-60"
                      )}
                    >
                      {time}
                    </Button>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Legend</CardTitle>
        </CardHeader>
        <CardContent className="flex gap-4">
          <div className="flex items-center gap-2">
            <div className="w-4 h-4 rounded border border-input bg-background" />
            <span className="text-sm">Available</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-4 h-4 rounded bg-muted" />
            <span className="text-sm">Blocked</span>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
