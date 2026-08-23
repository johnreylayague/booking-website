'use client';

import { useState, useTransition, useEffect } from 'react';
import { format } from 'date-fns';
import { enUS } from 'date-fns/locale';
import { Calendar } from '@/components/ui/calendar';
import { Button } from '@/components/ui/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Field, FieldError, FieldLabel } from '@/components/ui/field';
import { cn } from '@/lib/utils';
import { showErrorToast } from '@/utils/toast-utils';
import { ActionResult } from '@/utils/action-result';
import {
  getCourtsAction,
  getBlockedSlotsAction,
  toggleBlockedSlotAction,
} from '@/actions/availability-actions';
import type { CourtDTO, BlockedSlotDTO } from '@/types/availability';

const TIME_SLOTS = [
  '06:00',
  '07:00',
  '08:00',
  '09:00',
  '10:00',
  '11:00',
  '12:00',
  '13:00',
  '14:00',
  '15:00',
  '16:00',
  '17:00',
  '18:00',
  '19:00',
  '20:00',
  '21:00',
  '22:00',
];

export function AvailabilityClient() {
  const [courts, setCourts] = useState<CourtDTO[]>([]);
  const [selectedCourtId, setSelectedCourtId] = useState<string>('');
  const [selectedDate, setSelectedDate] = useState<Date | undefined>(undefined);
  const [blockedSlots, setBlockedSlots] = useState<string[]>([]);
  const [pendingBlockedSlots, setPendingBlockedSlots] = useState<string[]>([]);
  const [isLoadingCourts, setIsLoadingCourts] = useState(true);
  const [courtsError, setCourtsError] = useState<string | null>(null);
  const [isLoadingSlots, setIsLoadingSlots] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const result = await getCourtsAction();
      if (cancelled) return;
      if (result.type === ActionResult.SUCCESS) {
        setCourts(result.data);
        setCourtsError(null);
      } else {
        setCourts([]);
        setCourtsError(result.message);
      }
      setIsLoadingCourts(false);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!selectedCourtId || !selectedDate) return;

    setIsLoadingSlots(true);
    const dateStr = format(selectedDate, 'yyyy-MM-dd');
    const courtId = parseInt(selectedCourtId, 10);

    getBlockedSlotsAction(courtId, dateStr)
      .then((result) => {
        if (result.type === ActionResult.SUCCESS) {
          const slotKeys = result.data.map((s) => `${s.date}-${s.time}`);
          setBlockedSlots(slotKeys);
          setPendingBlockedSlots(slotKeys);
        } else {
          setBlockedSlots([]);
          setPendingBlockedSlots([]);
          showErrorToast(result.message);
        }
      })
      .finally(() => setIsLoadingSlots(false));
  }, [selectedCourtId, selectedDate]);

  const selectedCourt = courts.find((c) => c.id.toString() === selectedCourtId);

  const getSlotKey = (date: Date, time: string) => {
    return `${format(date, 'yyyy-MM-dd')}-${time}`;
  };

  const isSlotBlocked = (date: Date, time: string) => {
    if (!date) return false;
    return pendingBlockedSlots.includes(getSlotKey(date, time));
  };

  const toggleSlot = (date: Date, time: string) => {
    const key = getSlotKey(date, time);
    if (pendingBlockedSlots.includes(key)) {
      setPendingBlockedSlots(pendingBlockedSlots.filter((s) => s !== key));
    } else {
      setPendingBlockedSlots([...pendingBlockedSlots, key]);
    }
  };

  const hasUnsavedChanges =
    JSON.stringify(pendingBlockedSlots.sort()) !==
    JSON.stringify(blockedSlots.sort());

  const handleSaveChanges = () => {
    if (!selectedCourtId || !selectedDate) return;

    try {
      setIsSaving(true);
      const dateStr = format(selectedDate, 'yyyy-MM-dd');
      const courtId = parseInt(selectedCourtId, 10);

      const addedSlots = pendingBlockedSlots.filter(
        (s) => !blockedSlots.includes(s)
      );
      const removedSlots = blockedSlots.filter(
        (s) => !pendingBlockedSlots.includes(s)
      );

      const creates = addedSlots.map((key) => {
        const parts = key.split('-');
        return { time: parts[3] };
      });
      const deletes = removedSlots.map((key) => {
        const parts = key.split('-');
        return { time: parts[3] };
      });

      startTransition(async () => {
        // Deletes first
        for (const { time } of deletes) {
          const result = await toggleBlockedSlotAction(
            courtId,
            dateStr,
            time,
            false
          );
          if (
            result.type === ActionResult.FORBIDDEN ||
            result.type === ActionResult.UNAUTHORIZED
          ) {
            showErrorToast(result.message);
            setIsSaving(false);
            return;
          }
          if (result.type === ActionResult.UNEXPECTED) {
            showErrorToast(result.message);
            setIsSaving(false);
            return;
          }
        }

        // Then creates
        for (const { time } of creates) {
          const result = await toggleBlockedSlotAction(
            courtId,
            dateStr,
            time,
            true
          );
          if (
            result.type === ActionResult.FORBIDDEN ||
            result.type === ActionResult.UNAUTHORIZED
          ) {
            showErrorToast(result.message);
            setIsSaving(false);
            return;
          }
          if (result.type === ActionResult.UNEXPECTED) {
            showErrorToast(result.message);
            setIsSaving(false);
            return;
          }
        }

        // Refresh data on success
        const updated = await getBlockedSlotsAction(courtId, dateStr);
        if (updated.type === ActionResult.SUCCESS) {
          const slotKeys = updated.data.map((s) => `${s.date}-${s.time}`);
          setBlockedSlots(slotKeys);
          setPendingBlockedSlots(slotKeys);
        } else {
          showErrorToast(updated.message);
        }
        setIsSaving(false);
      });
    } catch (error) {
      showErrorToast(
        (error as Error)?.message ?? 'Action failed. Please try again.'
      );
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
          <Field aria-busy={isLoadingCourts}>
            <FieldLabel htmlFor="court-select">Court</FieldLabel>
            <Select
              value={selectedCourtId}
              onValueChange={(value) => {
                setSelectedCourtId(value || '');
                setBlockedSlots([]);
                setPendingBlockedSlots([]);
              }}
              disabled={isLoadingCourts || !!courtsError}
            >
              <SelectTrigger
                id="court-select"
                aria-busy={isLoadingCourts}
                aria-invalid={!!courtsError}
              >
                <SelectValue>
                  {selectedCourt?.name ||
                    (isLoadingCourts ? 'Loading courts…' : 'Select court')}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                {courts.map((court) => {
                  return (
                    <SelectItem key={court.id} value={court.id.toString()}>
                      {court.name}
                    </SelectItem>
                  );
                })}
              </SelectContent>
            </Select>
            {courtsError && <FieldError errors={[{ message: courtsError }]} />}
          </Field>
        </div>

        {selectedCourt && (
          <Badge variant="outline" className="md:ml-2">
            {selectedCourt.venueName}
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
              onSelect={(date) => {
                setSelectedDate(date);
              }}
              locale={enUS}
              className="rounded-md border"
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>
              {selectedDate
                ? `Time Slots for ${format(selectedDate, 'MMMM d, yyyy')}`
                : 'Select a date to view time slots'}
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
            ) : isLoadingSlots ? (
              <p className="text-muted-foreground text-center py-8">
                Loading...
              </p>
            ) : (
              <div className="space-y-4">
                <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                  {TIME_SLOTS.map((time) => {
                    const blocked = isSlotBlocked(selectedDate, time);
                    return (
                      <Button
                        key={time}
                        variant={blocked ? 'secondary' : 'outline'}
                        size="sm"
                        onClick={() => toggleSlot(selectedDate, time)}
                        className={cn(
                          'text-xs',
                          blocked && 'bg-muted line-through opacity-60'
                        )}
                      >
                        {time}
                      </Button>
                    );
                  })}
                </div>

                {hasUnsavedChanges && (
                  <div className="flex justify-end">
                    <Button
                      onClick={handleSaveChanges}
                      disabled={isSaving || isPending}
                    >
                      {isSaving ? 'Saving...' : 'Save Changes'}
                    </Button>
                  </div>
                )}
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
