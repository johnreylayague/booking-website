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

      if (result.type === 'success') {
        showVenueDeleteSuccess(venue.name);
        return;
      }

      if (result.type === 'validation') {
        // Prefer the user-facing form-level error (e.g. "active bookings")
        // over the internal message used by setError callers.
        const formMessage = result.errors.form?.[0];
        showErrorToast(formMessage ?? result.message);
        return;
      }

      if (result.type === 'unauthorized') {
        showErrorToast(result.message);
        return;
      }

      if (result.type === 'forbidden') {
        showErrorToast(result.message);
        return;
      }

      if (result.type === 'unexpected') {
        showErrorToast(result.message);
        return;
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
