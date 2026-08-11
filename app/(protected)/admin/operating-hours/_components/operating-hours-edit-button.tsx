'use client';

import { useState } from 'react';
import { PencilIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { EditOperatingHoursDialog } from './edit-operating-hours-dialog';
import type { OperatingHoursDTO } from '@/lib/queries/operating-hours';

interface OperatingHoursEditButtonProps {
  operatingHour: OperatingHoursDTO;
}

export function OperatingHoursEditButton({
  operatingHour,
}: OperatingHoursEditButtonProps) {
  const [editOpen, setEditOpen] = useState(false);

  return (
    <>
      <Button
        variant="ghost"
        size="icon-sm"
        onClick={() => setEditOpen(true)}
        aria-label={`Edit ${operatingHour.courtName} ${operatingHour.dayOfWeek} hours`}
      >
        <PencilIcon className="size-4" />
      </Button>
      <EditOperatingHoursDialog
        key={`${operatingHour.uuid}-${operatingHour.openTime}-${operatingHour.closeTime}-${String(operatingHour.closed)}`}
        operatingHour={operatingHour}
        open={editOpen}
        onOpenChange={setEditOpen}
      />
    </>
  );
}
