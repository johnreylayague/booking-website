'use client';

import { useEffect, useState } from 'react';
import { useRouter, usePathname, useSearchParams } from 'next/navigation';
import { SearchIcon } from 'lucide-react';
import { BookingStatus } from '@/prisma/generated/prisma/enums';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

type CashierStatusFilter =
  | 'all'
  | 'upcoming'
  | typeof BookingStatus.CHECKED_IN
  | typeof BookingStatus.NO_SHOW
  | typeof BookingStatus.CANCELLED
  | typeof BookingStatus.COMPLETED
  | typeof BookingStatus.REFUNDED;

const STATUS_OPTIONS: { value: CashierStatusFilter; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'upcoming', label: 'Upcoming' },
  { value: BookingStatus.CHECKED_IN, label: 'Checked In' },
  { value: BookingStatus.NO_SHOW, label: 'No Show' },
  { value: BookingStatus.CANCELLED, label: 'Cancelled' },
  { value: BookingStatus.COMPLETED, label: 'Completed' },
  { value: BookingStatus.REFUNDED, label: 'Refunded' },
];

function todayInPht(): string {
  const shifted = new Date(Date.now() + 8 * 60 * 60 * 1000);
  return shifted.toISOString().split('T')[0];
}

export function CashierBookingsFilters() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const dateParam = searchParams.get('date') ?? todayInPht();
  const searchParam = searchParams.get('search') ?? '';
  const statusParam =
    (searchParams.get('status') as CashierStatusFilter | null) ?? 'all';

  const [searchValue, setSearchValue] = useState(searchParam);

  // Debounce search input → URL
  useEffect(() => {
    const handle = setTimeout(() => {
      const params = new URLSearchParams(searchParams.toString());
      if (searchValue) {
        params.set('search', searchValue);
      } else {
        params.delete('search');
      }
      params.set('page', '1');
      const queryString = params.toString();
      const newUrl = queryString ? `${pathname}?${queryString}` : pathname;
      if (
        typeof window !== 'undefined' &&
        window.location.pathname + window.location.search === newUrl
      ) {
        return;
      }
      router.push(newUrl);
    }, 300);
    return () => clearTimeout(handle);
  }, [searchValue]);

  function updateParam(key: string, value: string | null) {
    const params = new URLSearchParams(searchParams.toString());
    if (value) {
      params.set(key, value);
    } else {
      params.delete(key);
    }
    params.set('page', '1');
    router.push(`${pathname}?${params.toString()}`);
  }

  return (
    <div className="flex flex-wrap items-center gap-3">
      <Input
        type="date"
        value={dateParam}
        onChange={(e) => updateParam('date', e.target.value)}
        className="w-[180px]"
        aria-label="Booking date"
      />

      <div className="relative w-full max-w-sm">
        <SearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input
          placeholder="Search by reference, name, phone, or email..."
          className="pl-9"
          value={searchValue}
          onChange={(e) => setSearchValue(e.target.value)}
          aria-label="Search bookings"
        />
      </div>

      <Select
        value={statusParam}
        onValueChange={(v) => updateParam('status', v === 'all' ? null : v)}
      >
        <SelectTrigger className="w-[180px]" aria-label="Status filter">
          <SelectValue placeholder="Status" />
        </SelectTrigger>
        <SelectContent>
          {STATUS_OPTIONS.map((opt) => {
  return (
            <SelectItem key={opt.value} value={opt.value}>
              {opt.label}
            </SelectItem>
          );
})}
        </SelectContent>
      </Select>
    </div>
  );
}
