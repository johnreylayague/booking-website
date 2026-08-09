'use client';

import { useState } from 'react';
import { PencilIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { EditOperatingHoursDialog } from './edit-operating-hours-dialog';
import { ConfirmDeleteDialog } from '@/app/(protected)/admin/rbac/_components/shared/confirm-delete-dialog';
import { deleteOperatingHours } from '@/actions/operating-hours-actions';
import type { OperatingHoursDTO } from '@/lib/queries/operating-hours';
import { DAYS } from '@/constants/booking';

interface OperatingHoursDayActionsProps {
  operatingHour: OperatingHoursDTO;
  courts: { uuid: string; name: string }[];
}

export function OperatingHoursDayActions({
  operatingHour,
  courts,
}: OperatingHoursDayActionsProps) {
  const [editOpen, setEditOpen] = useState(false);

  const dayLabel = DAYS[operatingHour.dayOfWeek];
  const editLabel = `${operatingHour.courtName} ${dayLabel} hours`;
  const deleteLabel = `${operatingHour.courtName} - ${dayLabel}`;

  return (
    <div className="flex gap-2">
      <Button
        variant="ghost"
        size="icon-sm"
        onClick={() => setEditOpen(true)}
        aria-label={`Edit ${editLabel}`}
      >
        <PencilIcon className="size-4" />
      </Button>
      <ConfirmDeleteDialog
        label={deleteLabel}
        entity="operating hours"
        onConfirm={async () => deleteOperatingHours(operatingHour.uuid)}
      />
      <EditOperatingHoursDialog
        operatingHour={operatingHour}
        courts={courts}
        open={editOpen}
        onOpenChange={setEditOpen}
      />
    </div>
  );
}
