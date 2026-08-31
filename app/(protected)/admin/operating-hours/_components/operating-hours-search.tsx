'use client';

import { Search } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { useEffect, useState } from 'react';
import { useRouter, usePathname, useSearchParams } from 'next/navigation';
import { useDebounce } from '@/hooks/use-debounce';

export function OperatingHoursSearch() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  // Initial value seeded from the URL. The input is locally controlled after
  // mount; external URL changes (back/forward) are not synced back into the
  // input — the user can re-type or clear to reset. This avoids the
  // `setState in effect` lint that the equivalent sync effect would trigger.
  const [searchValue, setSearchValue] = useState(
    searchParams.get('search') ?? ''
  );
  const debouncedSearch = useDebounce(searchValue, 500);

  // Push to URL when debounced value changes (user stopped typing).
  // Guard against pushing the same URL: React StrictMode (dev default)
  // double-invokes this effect on mount, and Next.js router.push to the
  // current URL still triggers an RSC re-fetch, which would cause
  // repeated requests on initial load.
  useEffect(() => {
    const params = new URLSearchParams(searchParams.toString());
    if (debouncedSearch) {
      params.set('search', debouncedSearch);
    } else {
      params.delete('search');
    }
    const queryString = params.toString();
    const newUrl = queryString ? `${pathname}?${queryString}` : pathname;
    if (
      typeof window !== 'undefined' &&
      window.location.pathname + window.location.search === newUrl
    ) {
      return;
    }
    router.push(newUrl);
  }, [debouncedSearch]);

  return (
    <div className="relative">
      <Search className="absolute left-2 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
      <Input
        type="search"
        placeholder="Search courts..."
        className="pl-8 w-62.5"
        value={searchValue}
        onChange={(e) => setSearchValue(e.target.value)}
      />
    </div>
  );
}
