'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Input } from '@/components/ui/input';

interface UsersSearchProps {
  initialValue: string;
}

/**
 * Debounced search input for the Users tab.
 * Pushes the query to ?search= in the URL; page rerenders with new results.
 */
export function UsersSearch({ initialValue }: UsersSearchProps) {
  const router = useRouter();
  const [value, setValue] = useState(initialValue);

  useEffect(() => {
    const handle = setTimeout(() => {
      const params = new URLSearchParams(window.location.search);
      if (value) {
        params.set('search', value);
      } else {
        params.delete('search');
      }
      params.delete('page'); // reset to first page on new search
      const qs = params.toString();
      router.replace(`/admin/rbac?tab=users${qs ? `&${qs}` : ''}`, { scroll: false });
    }, 400);
    return () => clearTimeout(handle);
  }, [value, router]);

  return (
    <Input
      placeholder="Search by email or name…"
      value={value}
      onChange={(e) => setValue(e.target.value)}
      className="max-w-sm"
      aria-label="Search users"
    />
  );
}