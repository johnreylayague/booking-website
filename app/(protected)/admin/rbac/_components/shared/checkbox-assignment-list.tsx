'use client';

import { useMemo, useState } from 'react';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';

export interface AssignmentItem {
  /**
   * Stable identifier. Surrogate Int IDs for RBAC tables (Group, Role,
   * Permission) and String IDs for User (Better Auth).
   */
  id: number | string;
  /**
   * Primary display label.
   */
  label: string;
  /**
   * Secondary display (slug, key, etc.) — shown muted next to label.
   */
  secondary?: string;
  /**
   * Optional grouping key (e.g. resource for permissions).
   */
  group?: string;
}

interface CheckboxAssignmentListProps {
  items: AssignmentItem[];
  selectedIds: (number | string)[];
  onChange: (next: (number | string)[]) => void;
  /**
   * Placeholder for the search input.
   */
  searchPlaceholder?: string;
  /**
   * Optional helper text shown above the list.
   */
  description?: string;
  /**
   * When true, items are disabled and the list is read-only.
   */
  disabled?: boolean;
  /**
   * `'multiple'` (default) — any number of items may be checked, and each
   * group offers "Select all" / "Clear".
   *
   * `'single'` — at most one item may be checked. Picking an item replaces
   * the current selection; picking the checked item clears it. "Select all"
   * is hidden because it cannot be satisfied by a single value.
   */
  selectionMode?: 'multiple' | 'single';
}

/**
 * Searchable, grouped, selectable list of checkboxes.
 * Used by role-permissions, group-roles, group-users, user-groups, user-roles dialogs.
 *
 * NOT a controlled-by-server component — caller owns the selection array
 * and passes back updates. This keeps the dialog simple to reset on cancel.
 */
export function CheckboxAssignmentList({
  items,
  selectedIds,
  onChange,
  searchPlaceholder = 'Search…',
  description,
  disabled = false,
  selectionMode = 'multiple',
}: CheckboxAssignmentListProps) {
  const [query, setQuery] = useState('');

  const selectedSet = useMemo(() => new Set<number | string>(selectedIds), [selectedIds]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (it) =>
        it.label.toLowerCase().includes(q) ||
        (it.secondary ?? '').toLowerCase().includes(q) ||
        (it.group ?? '').toLowerCase().includes(q)
    );
  }, [items, query]);

  const grouped = useMemo(() => {
    const map = new Map<string, AssignmentItem[]>();
    for (const it of filtered) {
      const g = it.group ?? '';
      const list = map.get(g);
      if (list) list.push(it);
      else map.set(g, [it]);
    }
    return [...map.entries()];
  }, [filtered]);

  const toggle = (id: number | string) => {
    if (disabled) return;
    // Single mode: the picked item becomes the whole selection, and picking
    // the already-checked item clears it (= "no value").
    if (selectionMode === 'single') {
      onChange(selectedSet.has(id) ? [] : [id]);
      return;
    }
    const next = new Set(selectedSet);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    onChange([...next]);
  };

  const selectAllInGroup = (groupItems: AssignmentItem[]) => {
    if (disabled) return;
    const next = new Set(selectedSet);
    for (const it of groupItems) next.add(it.id);
    onChange([...next]);
  };

  const clearAllInGroup = (groupItems: AssignmentItem[]) => {
    if (disabled) return;
    const next = new Set(selectedSet);
    for (const it of groupItems) next.delete(it.id);
    onChange([...next]);
  };

  return (
    <div className="space-y-3">
      {description && (
        <p className="text-sm text-muted-foreground">{description}</p>
      )}

      <Input
        placeholder={searchPlaceholder}
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        disabled={disabled}
        aria-label="Filter items"
      />

      <div className="text-xs text-muted-foreground">
        {selectedIds.length} of {items.length} selected
      </div>

      <div className="space-y-4 max-h-80 overflow-y-auto rounded-md border p-3">
        {grouped.length === 0 ? (
          <p className="text-sm text-muted-foreground text-center py-4">No matches.</p>
        ) : (
          grouped.map(([groupName, groupItems]) => (
            <div key={groupName || 'all'} className="space-y-2">
              {groupName && (
                <div className="flex items-center justify-between">
                  <Badge variant="secondary" className="uppercase text-xs">
                    {groupName}
                  </Badge>
                  <div className="flex gap-1">
                    {selectionMode === 'multiple' && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => selectAllInGroup(groupItems)}
                        disabled={disabled}
                      >
                        Select all
                      </Button>
                    )}
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => clearAllInGroup(groupItems)}
                      disabled={disabled}
                    >
                      Clear
                    </Button>
                  </div>
                </div>
              )}

              <div className="space-y-1">
                {groupItems.map((it) => {
                  const checked = selectedSet.has(it.id);
                  return (
                    <Label
                      key={it.id}
                      className="flex items-start gap-2 cursor-pointer rounded p-1 hover:bg-muted/50"
                    >
                      <Checkbox
                        checked={checked}
                        onCheckedChange={() => toggle(it.id)}
                        disabled={disabled}
                        aria-label={it.label}
                      />
                      <span className="flex flex-col text-sm leading-tight">
                        <span>{it.label}</span>
                        {it.secondary && (
                          <span className="text-xs text-muted-foreground">
                            {it.secondary}
                          </span>
                        )}
                      </span>
                    </Label>
                  );
                })}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}