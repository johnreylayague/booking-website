'use client';

import { useEffect, useState } from 'react';
import { SearchIcon } from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { useDebounce } from '@/lib/hooks';
import {
  listTopCustomersForCashier,
  searchCustomersForCashier,
} from '@/actions/cashier-booking-actions';

interface CustomerSearchDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSelect: (customer: { kind: 'user'; data: { uuid: string; fullName: string; phoneNumber: string | null } }) => void;
  onAddWalkIn: () => void;
}

type CustomerItem = {
  uuid: string;
  fullName: string;
  phoneNumber: string | null;
  email: string | null;
  groupSlug: 'customers' | 'walkins';
};

export function CustomerSearchDialog({
  open,
  onOpenChange,
  onSelect,
  onAddWalkIn,
}: CustomerSearchDialogProps) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<CustomerItem[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  const debouncedQuery = useDebounce(query, 250);

  useEffect(() => {
    listTopCustomersForCashier()
      .then((res) => {
        setResults(res.items);
      })
      .catch(() => {
        setResults([]);
      });
  }, []);

  useEffect(() => {
    if (!debouncedQuery.trim()) {
      // Empty query: keep the top-5 list populated by the mount effect.
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    searchCustomersForCashier({ q: debouncedQuery })
      .then((res) => {
        setResults(res.items);
      })
      .finally(() => {
        setIsLoading(false);
      });
  }, [debouncedQuery]);

  const handleSelect = (customer: CustomerItem) => {
    onSelect({
      kind: 'user',
      data: {
        uuid: customer.uuid,
        fullName: customer.fullName,
        phoneNumber: customer.phoneNumber,
      },
    });
    setQuery('');
    setResults([]);
  };

  const handleOpenChange = (o: boolean) => {
    if (!o) {
      setQuery('');
      setResults([]);
    }
    onOpenChange(o);
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Search Customer</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <div className="relative">
            <SearchIcon className="absolute left-2 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              data-testid="cashier-customer-search-input"
              placeholder="Search by name or phone..."
              className="pl-8"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              autoFocus
            />
          </div>

          {/* Plain result list — was a shadcn <Command> (cmdk) whose
              `size-full bg-popover p-1` styling leaked outside the dialog
              when there were zero results. A simple list fits this search-
              then-click UX better than a command-palette primitive. */}
          <div
            role="listbox"
            aria-label="Customer results"
            className="max-h-72 overflow-y-auto rounded-lg border border-input"
          >
            {isLoading && (
              <div className="px-4 py-6 text-center text-sm text-muted-foreground">
                Searching...
              </div>
            )}
            {!isLoading && query.trim() && results.length === 0 && (
              <div className="px-4 py-6 text-center text-sm text-muted-foreground">
                No customers found.
              </div>
            )}
            {!isLoading && results.length > 0 && (
              <ul className="divide-y divide-border">
                {results.map((customer) => {
  return (
                  <li key={customer.uuid}>
                    <button
                      type="button"
                      role="option"
                      aria-selected="false"
                      onClick={() => handleSelect(customer)}
                      className="w-full cursor-pointer px-4 py-3 text-left transition-colors hover:bg-accent focus-visible:bg-accent focus-visible:outline-none"
                    >
                      <div className="flex flex-col gap-0.5">
                        <div className="flex items-center gap-1.5">
                          <span className="font-medium">{customer.fullName}</span>
                          {customer.groupSlug === 'walkins' && (
                            <span
                              data-testid="cashier-customer-walkin-badge"
                              className="inline-flex rounded-full bg-muted px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wider text-muted-foreground"
                            >
                              Walk-in
                            </span>
                          )}
                        </div>
                        <span className="text-xs text-muted-foreground">
                          {customer.phoneNumber ?? customer.email}
                        </span>
                      </div>
                    </button>
                  </li>
                );
})}
              </ul>
            )}
          </div>

          <div className="flex justify-center">
            <Button
              type="button"
              variant="outline"
              onClick={onAddWalkIn}
              data-testid="cashier-add-walk-in-btn"
            >
              Add Walk-in Customer
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
