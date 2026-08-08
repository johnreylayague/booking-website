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
}

export function AddOperatingHoursDialog({ courts }: AddOperatingHoursDialogProps) {
  const [open, setOpen] = useState(false);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger
        render={
          <Button>
            <PlusIcon className="size-4 mr-2" />
            Add Operating Hours
          </Button>
        }
      />
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Add Operating Hours</DialogTitle>
        </DialogHeader>
        <OperatingHoursForm
          courts={courts}
          onSuccess={() => setOpen(false)}
        />
      </DialogContent>
    </Dialog>
  );
}
