'use client';

import { Search } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { useEffect, useState, useRef } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { useDebounce } from '@/lib/hooks';

export function OperatingHoursSearch() {
  const router = useRouter();
  const pathname = usePathname();

  // Track the previous debounced value so we only push when it actually changes.
  // This avoids an infinite loop where router.push → re-render → effect fires again.
  const prevDebouncedRef = useRef<string | undefined>(undefined);

  const [searchValue, setSearchValue] = useState('');
  const debouncedSearch = useDebounce(searchValue, 500);

  // Sync URL → input when URL changes externally (back/forward navigation)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    setSearchValue(params.get('search') ?? '');
  }, []);

  // Push to URL only when debounced value changes (user stopped typing)
  useEffect(() => {
    if (debouncedSearch === prevDebouncedRef.current) return;
    prevDebouncedRef.current = debouncedSearch;

    const params = new URLSearchParams(window.location.search);
    if (debouncedSearch) {
      params.set('search', debouncedSearch);
    } else {
      params.delete('search');
    }
    params.set('page', '1');

    const search = params.toString();
    const newUrl = search ? `${pathname}?${search}` : pathname;
    router.push(newUrl);
  }, [debouncedSearch, router, pathname]);

  return (
    <div className="relative">
      <Search className="absolute left-2 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
      <Input
        type="search"
        placeholder="Search by court name..."
        className="pl-8 w-62.5"
        value={searchValue}
        onChange={(e) => setSearchValue(e.target.value)}
      />
    </div>
  );
}
