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
import { AddCourtForm } from './add-court-form';
import type { VenueOption } from '@/lib/queries/venue';
import type { SportTypeOption } from '@/lib/queries/sport-type';

interface AddCourtDialogProps {
  venues: VenueOption[];
  sportTypes: SportTypeOption[];
}

export function AddCourtDialog({ venues, sportTypes }: AddCourtDialogProps) {
  const [open, setOpen] = useState(false);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger
        render={
          <Button>
            <PlusIcon className="size-4 mr-2" />
            Add Court
          </Button>
        }
      />
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Add New Court</DialogTitle>
        </DialogHeader>
        <AddCourtForm
          venues={venues}
          sportTypes={sportTypes}
          onSuccess={() => setOpen(false)}
        />
      </DialogContent>
    </Dialog>
  );
}
