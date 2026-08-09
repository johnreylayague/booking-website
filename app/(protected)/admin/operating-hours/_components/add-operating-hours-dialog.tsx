'use client';

import { useState } from 'react';
import { PlusIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { OperatingHoursForm } from './operating-hours-form';

interface AddOperatingHoursDialogProps {
  courts: { uuid: string; name: string }[];
  defaultCourtUuid?: string;
  defaultDayOfWeek?: number;
  triggerLabel?: string;
  triggerVariant?: 'default' | 'destructive' | 'outline' | 'secondary' | 'ghost' | 'link';
  size?: 'default' | 'sm' | 'lg' | 'icon' | 'icon-sm';
}

export function AddOperatingHoursDialog({
  courts,
  defaultCourtUuid,
  defaultDayOfWeek,
  triggerLabel = 'Add Operating Hours',
  triggerVariant = 'default',
  size,
}: AddOperatingHoursDialogProps) {
  const [open, setOpen] = useState(false);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger
        render={
          <Button variant={triggerVariant} size={size}>
            <PlusIcon className="size-4 mr-2" />
            {triggerLabel}
          </Button>
        }
      />
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Add Operating Hours</DialogTitle>
        </DialogHeader>
        <OperatingHoursForm
          courts={courts}
          defaultCourtUuid={defaultCourtUuid}
          defaultDayOfWeek={defaultDayOfWeek}
          onSuccess={() => setOpen(false)}
        />
      </DialogContent>
    </Dialog>
  );
}
