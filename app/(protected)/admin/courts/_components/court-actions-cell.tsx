'use client';

import { useState, useTransition } from 'react';
import { PencilIcon, Trash2Icon, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { EditCourtDialog } from './edit-court-dialog';
import { deleteCourt } from '@/actions/court-actions';
import { showDeleteSuccess, showErrorToast } from '@/utils/toast-utils';
import { ActionResult } from '@/utils/action-result';
import type { CourtDTO } from '@/data/court-dto';
import type { VenueOption } from '@/data/venue-dto';
import type { SportTypeOption } from '@/data/sport-type-dto';

interface CourtActionsCellProps {
  court: CourtDTO;
  venues: VenueOption[];
  sportTypes: SportTypeOption[];
}

export function CourtActionsCell({
  court,
  venues,
  sportTypes,
}: CourtActionsCellProps) {
  const [editOpen, setEditOpen] = useState(false);
  const [isPending, startTransition] = useTransition();

  const handleDelete = () => {
    startTransition(async () => {
      try {
        const result = await deleteCourt(court.uuid);

        if (result.type === ActionResult.SUCCESS) {
          showDeleteSuccess(court.name);
          return;
        }

        if (result.type === ActionResult.UNAUTHORIZED) {
          showErrorToast(result.message);
          return;
        }
        if (result.type === ActionResult.FORBIDDEN) {
          showErrorToast(result.message);
          return;
        }
        if (result.type === ActionResult.UNEXPECTED) {
          showErrorToast(result.message);
          return;
        }
        if (result.type === ActionResult.BUSINESS_RULE_VIOLATION) {
          showErrorToast(result.message);
          return;
        }
      } catch (error) {
        showErrorToast('Something went wrong. Please try again.');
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
      <EditCourtDialog
        court={court}
        venues={venues}
        sportTypes={sportTypes}
        open={editOpen}
        onOpenChange={setEditOpen}
      />
    </div>
  );
}
