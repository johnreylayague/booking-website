'use client';

import { Search } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { useEffect, useState } from 'react';
import { useRouter, usePathname, useSearchParams } from 'next/navigation';
import { useDebounce } from '@/lib/hooks';

export function VenuesSearch() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const [searchValue, setSearchValue] = useState(
    searchParams.get('search') ?? ''
  );
  const debouncedSearch = useDebounce(searchValue, 500);

  // Sync URL → input when URL changes externally (pagination, back/forward)
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- intentional sync from URL
    setSearchValue(searchParams.get('search') ?? '');
  }, [searchParams]);

  // Push to URL when debounced value changes (user stopped typing)
  // eslint-disable-next-line react-hooks/set-state-in-effect -- router.push updates URL state, not component state
  // eslint-disable-next-line react-hooks/exhaustive-deps -- pathname/router are stable; debouncedSearch is the only trigger
  useEffect(() => {
    const params = new URLSearchParams(searchParams);
    if (debouncedSearch) {
      params.set('search', debouncedSearch);
    } else {
      params.delete('search');
    }
    params.set('page', '1');
    router.push(`${pathname}?${params.toString()}`);
  }, [debouncedSearch]);

  return (
    <div className="relative">
      <Search className="absolute left-2 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
      <Input
        type="search"
        placeholder="Search venues..."
        className="pl-8 w-62.5"
        value={searchValue}
        onChange={(e) => setSearchValue(e.target.value)}
      />
    </div>
  );
}
