'use client';

import { TableBody, TableCell, TableRow } from '@/components/ui/table';
import { SportTypeActionsCell } from './sport-type-actions-cell';
import type { SportType } from '@/data/sport-type-dto';

interface SportTypesTableProps {
  sportTypes: SportType[];
  search: string;
}

export function SportTypesTable({ sportTypes, search }: SportTypesTableProps) {
  return (
    <TableBody>
      {sportTypes.length === 0 ? (
        <TableRow>
          <TableCell colSpan={4} className="h-24 text-center">
            {search
              ? `No sport types found for "${search}"`
              : 'No sport types found'}
          </TableCell>
        </TableRow>
      ) : (
        sportTypes.map((sportType) => {
          return (
            <TableRow key={sportType.uuid}>
              <TableCell className="font-medium">{sportType.name}</TableCell>
              <TableCell>{sportType.description ?? '—'}</TableCell>
              <TableCell>{sportType.courtCount}</TableCell>
              <TableCell className="text-right">
                <SportTypeActionsCell sportType={sportType} />
              </TableCell>
            </TableRow>
          );
        })
      )}
    </TableBody>
  );
}
