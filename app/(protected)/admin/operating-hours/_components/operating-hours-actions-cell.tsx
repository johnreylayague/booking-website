'use client';

import { useState } from 'react';
import { PencilIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { EditOperatingHoursDialog } from './edit-operating-hours-dialog';
import { ConfirmDeleteDialog } from '@/app/(protected)/admin/rbac/_components/shared/confirm-delete-dialog';
import { deleteOperatingHours } from '@/actions/operating-hours-actions';
import type { OperatingHoursDTO } from '@/lib/queries/operating-hours';
import { DAYS } from '@/constants/booking';

interface OperatingHoursActionsCellProps {
  operatingHour: OperatingHoursDTO;
  courts: { uuid: string; name: string }[];
}

export function OperatingHoursActionsCell({
  operatingHour,
  courts,
}: OperatingHoursActionsCellProps) {
  const [editOpen, setEditOpen] = useState(false);

  const label = `${operatingHour.courtName} - ${DAYS[operatingHour.dayOfWeek]}`;

  return (
    <div className="flex justify-end gap-2">
      <Button variant="ghost" size="icon-sm" onClick={() => setEditOpen(true)}>
        <PencilIcon className="size-4" />
      </Button>
      <ConfirmDeleteDialog
        label={label}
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
