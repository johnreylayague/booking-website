'use client';

import { useState, useTransition } from 'react';
import { PencilIcon, Trash2Icon, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { EditSportTypeDialog } from './edit-sport-type-dialog';
import { deleteSportType } from '@/actions/sport-type-actions';
import { showSportTypeDeleteSuccess, showErrorToast } from '@/lib/utils/toast-utils';
import type { SportType } from '@/lib/queries/sport-type';

interface SportTypeActionsCellProps {
  sportType: SportType;
}

export function SportTypeActionsCell({ sportType }: SportTypeActionsCellProps) {
  const [editOpen, setEditOpen] = useState(false);
  const [isPending, startTransition] = useTransition();

  const handleDelete = () => {
    startTransition(async () => {
      const result = await deleteSportType(sportType.uuid);

      if (result.type === 'success') {
        showSportTypeDeleteSuccess(sportType.name);
        return;
      }

      if (result.type === 'validation') {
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
      <EditSportTypeDialog
        sportType={sportType}
        open={editOpen}
        onOpenChange={setEditOpen}
      />
    </div>
  );
}
