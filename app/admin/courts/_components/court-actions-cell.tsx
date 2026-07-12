"use client";

import { useState } from "react";
import { PencilIcon, Trash2Icon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EditCourtDialog } from "./edit-court-dialog";
import { deleteCourt } from "@/lib/actions/court-actions";
import type { Court } from "@/lib/types";
import type { VenueOption, SportTypeOption } from "@/lib/queries/court";

interface CourtActionsCellProps {
  court: Court;
  venues: VenueOption[];
  sportTypes: SportTypeOption[];
}

export function CourtActionsCell({
  court,
  venues,
  sportTypes,
}: CourtActionsCellProps) {
  const [editOpen, setEditOpen] = useState(false);

  return (
    <div className="flex justify-end gap-2">
      <Button
        variant="ghost"
        size="icon-sm"
        onClick={() => setEditOpen(true)}
      >
        <PencilIcon className="size-4" />
      </Button>
      <form action={deleteCourt.bind(null, court.id)}>
        <Button variant="ghost" size="icon-sm" type="submit">
          <Trash2Icon className="size-4" />
        </Button>
      </form>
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
