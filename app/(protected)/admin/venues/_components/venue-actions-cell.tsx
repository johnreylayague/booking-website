'use client';

import { useState, useTransition } from 'react';
import { PencilIcon, Trash2Icon, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { EditVenueDialog } from './edit-venue-dialog';
import { deleteVenue } from '@/actions/venue-actions';
import { showVenueDeleteSuccess, showErrorToast } from '@/lib/utils/toast-utils';
import type { Venue } from '@/lib/queries/venue';

interface VenueActionsCellProps {
  venue: Venue;
}

export function VenueActionsCell({ venue }: VenueActionsCellProps) {
  const [editOpen, setEditOpen] = useState(false);
  const [isPending, startTransition] = useTransition();

  const handleDelete = () => {
    startTransition(async () => {
      const result = await deleteVenue(venue.uuid);
      if (result?.success) {
        showVenueDeleteSuccess(venue.name);
      } else if ('error' in result) {
        showErrorToast(result.error);
      }
    });
  };

  return (
    <div className="flex justify-end gap-2">
      <Button variant="ghost" size="icon-sm" onClick={() => setEditOpen(true)}>
        <PencilIcon className="size-4" />
      </Button>
      <Button
        variant="ghost"
        size="icon-sm"
        onClick={handleDelete}
        disabled={isPending}
      >
        {isPending ? (
          <Loader2 className="size-4 animate-spin" />
        ) : (
          <Trash2Icon className="size-4" />
        )}
      </Button>
      <EditVenueDialog
        venue={venue}
        open={editOpen}
        onOpenChange={setEditOpen}
      />
    </div>
  );
}
