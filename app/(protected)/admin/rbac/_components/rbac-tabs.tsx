'use client';

import { useRouter } from 'next/navigation';
import { useTransition } from 'react';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import type { RbacTab } from '@/app/(protected)/admin/rbac/_schemas/rbac-schema';

interface RbacTabsProps {
  activeTab: RbacTab;
}

/**
 * Tab switcher for /admin/rbac. Updates ?tab= in URL without losing
 * history (router.replace). Server component reads searchParams.tab and
 * renders the matching tab content.
 */
export function RbacTabs({ activeTab }: RbacTabsProps) {
  const router = useRouter();
  const [, startTransition] = useTransition();

  const onValueChange = (value: string) => {
    startTransition(() => {
      router.replace(`/admin/rbac?tab=${value}`, { scroll: false });
    });
  };

  return (
    <Tabs value={activeTab} onValueChange={onValueChange}>
      <TabsList>
        <TabsTrigger value="roles">Roles</TabsTrigger>
        <TabsTrigger value="permissions">Permissions</TabsTrigger>
        <TabsTrigger value="groups">Groups</TabsTrigger>
        <TabsTrigger value="users">Users</TabsTrigger>
      </TabsList>
    </Tabs>
  );
}
